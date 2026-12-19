import {encodeBC1} from './textures.js'
import {STRIDE} from '../core/mesh.js'
import {MAIN,CAST,MIRROR,BLEND,INSTANCE} from './batch.js'
import {programs,uniformSize,makeShader,attributes} from './shaders.js'

export class GPUBackend {
 constructor(canvas,adapter,device){
  this.canvas=canvas;this.device=device;this.context=canvas.getContext('webgpu')
  if(!this.context)throw Error('Geen WebGPU-canvas')
  const info=adapter.info||{}
  this.name='WebGPU'
  this.deviceName=info.description||[info.vendor,info.architecture].filter(Boolean).join(' ')||'GPU'
  this.ram=0;this.targets=[];this.meshes=new Set();this.capacity=0
  this.format=navigator.gpu.getPreferredCanvasFormat()
  this.sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'})
 }
 async init(sources){
  const d=this.device
  d.pushErrorScope('validation')
  this.context.configure({device:d,format:this.format,alphaMode:'opaque'})
  const VF=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT
  const constants=this.constantLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:VF,buffer:{type:'uniform'}}]})
  const makeLayout=types=>d.createBindGroupLayout({entries:[
   {binding:0,visibility:GPUShaderStage.FRAGMENT,sampler:{type:'filtering'}},
   ...types.map((sampleType,i)=>({binding:i+1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType}}))
  ]})
  const resources=this.resourceLayout=makeLayout(['float','float','depth','float','float','float'])
  const postTextures=this.postLayout=makeLayout(['float','depth'])
  const alloc=()=>{
    const buffer=d.createBuffer({size:uniformSize*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const bind=d.createBindGroup({layout:constants,entries:[{binding:0,resource:{buffer}}]})
    return {buffer,bind}
  }
  this.normal=alloc();this.flipped=alloc()
  this.bc=d.features.has('texture-compression-bc')
  this.noise=this.upload(sources[0]);this.art=this.upload(sources[1],this.bc)
  const vAttr=Object.values(attributes).map(([,offset,format],shaderLocation)=>({shaderLocation,offset,format}))
  const layouts=[
    {arrayStride:STRIDE,attributes:vAttr.slice(0,4)},
    {arrayStride:INSTANCE,stepMode:'instance',attributes:vAttr.slice(4)}
  ]
  this.materials=[null,null]
  this.hdrPipes={}
  this.pipes={}
  await Promise.all(programs.map(async name=>{
    const shader=makeShader(name,true)
    const shadow=name==='shadow',post=name==='post',screen=post||name==='sky'
    const layout=d.createPipelineLayout({bindGroupLayouts:shadow?[constants]:[constants,post?postTextures:resources]})
    const descriptor={
      label:name,layout,
      vertex:{module:d.createShaderModule({code:shader.vs}),entryPoint:'vs',buffers:screen?[]:layouts},
      primitive:{topology:'triangle-list',cullMode:'none'}
    }
    if(!post)descriptor.depthStencil={format:'depth24plus',depthWriteEnabled:name!=='blend'&&name!=='sky',depthCompare:'less-equal'}
    if(!shadow){
      const target={format:this.format}
      if(name==='blend')target.blend={
        color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
        alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}
      }
      descriptor.fragment={module:d.createShaderModule({code:shader.fs}),entryPoint:'fs',targets:[target]}
    }
    this.pipes[name]=await d.createRenderPipelineAsync(descriptor)
    if(!shadow&&!post){
      descriptor.fragment.targets[0].format='rgba16float'
      this.hdrPipes[name]=await d.createRenderPipelineAsync(descriptor)
    }
  }))
  const error=await d.popErrorScope()
  if(error)throw Error(error.message)
  return this
 }
 upload(levels,bc){
  const d=this.device
  const {size}=levels[0]
  const tex=d.createTexture({size:[size,size],format:bc?'bc1-rgba-unorm':'rgba8unorm',mipLevelCount:levels.length,usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING})
  levels.forEach(({size,data},i)=>{
   const n=bc?Math.max(4,size):size
   d.queue.writeTexture({texture:tex,mipLevel:i},bc?encodeBC1({size,data}):data,{bytesPerRow:bc?n*2:n*4},[n,n])
  })
  return tex
 }
 createMesh({vertices,indices}){
  if(!indices.length)return null
  const upload=(array,usage)=>{
    const b=this.device.createBuffer({size:(array.byteLength+3)&~3,usage,mappedAtCreation:true})
    new Uint8Array(b.getMappedRange()).set(new Uint8Array(array.buffer,array.byteOffset,array.byteLength))
    b.unmap()
    return b
  }
  const mesh={vb:upload(vertices,GPUBufferUsage.VERTEX),ib:upload(indices,GPUBufferUsage.INDEX),
    bytes:vertices.byteLength+indices.byteLength,type:indices.BYTES_PER_ELEMENT===2?'uint16':'uint32',count:indices.length}
  this.meshes.add(mesh);this.ram+=mesh.bytes
  return mesh
 }
 free(m){
  if(!m||!this.meshes.delete(m))return
  m.vb.destroy();m.ib.destroy();this.ram-=m.bytes
 }
 target(w,h,color=true){
  const alloc=format=>{
    const t=this.device.createTexture({size:[w,h],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING})
    this.targets.push(t)
    return t.createView()
  }
  return {rgb:color?alloc(this.hdr?'rgba16float':this.format):null,depth:alloc('depth24plus')}
 }
 resize(w,h,shadow,res,post,hdr=false){
  this.hdr=hdr&&post
  this.targets.forEach(t=>t.destroy())
  this.targets=[]
  this.w=this.canvas.width=w;this.h=this.canvas.height=h
  this.shadow=this.target(shadow||1,shadow||1,false)
  this.reflection=this.target(Math.max(1,Math.floor(w*res)),Math.max(1,Math.floor(h*res)))
  this.main=this.target(w,h,post)
  this.targetBytes=this.targets.reduce((n,t)=>n+t.width*t.height*(t.format==='rgba16float'?8:4),0)
  this.refreshBindings()
 }
 setMaterial(i,levels){
   this.materials[i]?.destroy()
   this.materials[i]=levels?this.upload(levels):null
   if(this.main)this.refreshBindings()
 }
 refreshBindings(){
  const group=(layout,entries)=>this.device.createBindGroup({layout,entries:[{binding:0,resource:this.sampler},...entries.map((resource,i)=>({binding:i+1,resource}))]})
  const shared=[this.noise.createView(),this.art.createView(),this.shadow.depth]
  const maps=this.materials.map(t=>t?.createView()||shared[0])
  this.worldGroup=group(this.resourceLayout,[...shared,this.reflection.rgb,...maps])
  this.mirrorGroup=group(this.resourceLayout,[...shared,shared[0],...maps])
  this.postGroup=this.main.rgb?group(this.postLayout,[this.main.rgb,this.main.depth]):null
 }
 start(encoder,t,output){
  const desc={colorAttachments:[]}
  if(output)desc.colorAttachments.push({view:output,loadOp:'clear',storeOp:'store',clearValue:{r:0.35,g:0.65,b:0.82,a:1}})
  if(t?.depth)desc.depthStencilAttachment={view:t.depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}
  return encoder.beginRenderPass(desc)
 }
 drawPass(pass,batch,flags,name){
  pass.setPipeline(this.hdr&&this.hdrPipes[name]||this.pipes[name])
  pass.setVertexBuffer(1,this.instances)
  for(const g of batch.draws){
    if(!(g.flags&flags))continue
    const m=g.mesh
    pass.setVertexBuffer(0,m.vb)
    pass.setIndexBuffer(m.ib,m.type)
    pass.drawIndexed(m.count,g.count,0,0,g.start)
    this.calls++
  }
 }
 screen(pass,name){
  pass.setPipeline(this.hdr&&this.hdrPipes[name]||this.pipes[name]);pass.draw(3)
  this.calls++
 }
 render(batch,frame){
  this.calls=0
  const d=this.device
  const data=batch.finish()
  if(data.byteLength>this.capacity){
    this.instances?.destroy()
    this.capacity=data.byteLength*2
    this.instances=d.createBuffer({size:this.capacity,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.VERTEX})
  }
  d.queue.writeBuffer(this.instances,0,data)
  d.queue.writeBuffer(this.normal.buffer,0,frame.main)
  const encoder=d.createCommandEncoder()
  if(frame.cast){
    const p=this.start(encoder,this.shadow)
    p.setBindGroup(0,this.normal.bind)
    this.drawPass(p,batch,CAST,'shadow')
    p.end()
  }
  if(frame.mirror){
    d.queue.writeBuffer(this.flipped.buffer,0,frame.mirror)
    const p=this.start(encoder,this.reflection,this.reflection.rgb)
    p.setBindGroup(0,this.flipped.bind);p.setBindGroup(1,this.mirrorGroup)
    this.drawPass(p,batch,MIRROR,'world');this.screen(p,'sky')
    p.end()
  }
  const screen=this.context.getCurrentTexture().createView()
  const main=this.start(encoder,this.main,this.main.rgb||screen)
  main.setBindGroup(0,this.normal.bind);main.setBindGroup(1,this.worldGroup)
  this.drawPass(main,batch,MAIN,'world')
  this.screen(main,'sky')
  this.drawPass(main,batch,BLEND,'blend')
  main.end()
  if(this.postGroup){
    const post=this.start(encoder,null,screen)
    post.setBindGroup(0,this.normal.bind);post.setBindGroup(1,this.postGroup)
    this.screen(post,'post')
    post.end()
  }
  d.queue.submit([encoder.finish()])
 }
 dispose(){
   for(const m of this.meshes)this.free(m)
   for(const t of this.targets)t.destroy()
   this.context.unconfigure()
   this.device.destroy()
 }
}
