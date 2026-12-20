import {encodeBC1} from './textures.js'
import {STRIDE} from '../core/mesh.js'
import {MAIN,CAST,MIRROR,BLEND,INSTANCE} from './batch.js'
import {programs,uniformSize,makeShader,attributes} from './shaders.js'

export class GPUBackend {
 constructor(canvas,adapter,device){
  this.canvas=canvas;this.device=device;this.context=canvas.getContext('webgpu')
  if(!this.context)throw Error('No WebGPU canvas')
  const info=adapter.info||{}
  this.name='WebGPU'
  this.deviceName=info.description||[info.vendor,info.architecture].filter(Boolean).join(' ')||'GPU'
  this.ram=0;this.targets=[];this.meshes=new Set();this.capacity=0
  this.format=navigator.gpu.getPreferredCanvasFormat()
  this.sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'})
 }
 async init(sources,wantMS=false){
  const d=this.device
  d.pushErrorScope('validation')
  this.context.configure({device:d,format:this.format,alphaMode:'opaque'})
  const VF=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT
  const constants=this.constantLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:VF,buffer:{type:'uniform'}}]})
  const makeLayout=(types,multi=false)=>d.createBindGroupLayout({entries:[
   {binding:0,visibility:GPUShaderStage.FRAGMENT,sampler:{type:'filtering'}},
   ...types.map((sampleType,i)=>({binding:i+1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:sampleType==='array'||sampleType==='cube'?'float':sampleType,viewDimension:sampleType==='array'?'2d-array':sampleType==='cube'?'cube':'2d',multisampled:multi&&sampleType==='depth'}}))
  ]})
  const resources=this.resourceLayout=makeLayout(['float','float','depth','float','float','float','array','array','float','float','cube'])
  this.palmLayout=makeLayout(['float'])
  const postTextures=this.postLayout=makeLayout(['float','depth'])
  this.msPostLayout=makeLayout(['float','depth'],true)
  const alloc=()=>{
    const buffer=d.createBuffer({size:uniformSize*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const bind=d.createBindGroup({layout:constants,entries:[{binding:0,resource:{buffer}}]})
    return {buffer,bind}
  }
  this.normal=alloc();this.flipped=alloc();this.cubeConstants=Array.from({length:6},alloc)
  this.bc=d.features.has('texture-compression-bc')
  this.noise=this.upload(sources[0]);this.art=this.upload(sources[1],this.bc)
  const vAttr=Object.values(attributes).map(([,offset,format],shaderLocation)=>({shaderLocation,offset,format}))
  const layouts=[
    {arrayStride:STRIDE,attributes:vAttr.slice(0,4)},
    {arrayStride:INSTANCE,stepMode:'instance',attributes:vAttr.slice(4)}
  ]
  this.materials=[null,null]
  this.descriptors={}
  this.hdrPipes={}
  this.pipes={}
  await Promise.all(programs.map(async name=>{
    const shader=makeShader(name,true)
    const masked=name==='palmShadow',shadow=name==='shadow'||masked,post=name==='post',screen=post||name==='sky'
    const layout=d.createPipelineLayout({bindGroupLayouts:masked||name==='capture'?[constants,this.palmLayout]:shadow?[constants]:[constants,post?postTextures:resources]})
    const descriptor={
      label:name,layout,
      vertex:{module:d.createShaderModule({code:shader.vs}),entryPoint:'vs',buffers:screen?[]:layouts},
      primitive:{topology:'triangle-list',cullMode:'none'}
    }
    if(!post)descriptor.depthStencil={format:'depth24plus',depthWriteEnabled:name!=='blend'&&name!=='sky',depthCompare:'less-equal'}
    if(masked)descriptor.fragment={module:d.createShaderModule({code:shader.fs}),entryPoint:'fs',targets:[]}
    if(!shadow){
      const target={format:name==='capture'?'rgba8unorm':this.format}
      if(name==='blend')target.blend={
        color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
        alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}
      }
      descriptor.fragment={module:d.createShaderModule({code:shader.fs}),entryPoint:'fs',targets:[target]}
    }
    this.descriptors[name]=descriptor
    this.pipes[name]=await d.createRenderPipelineAsync(descriptor)
    if(!shadow&&!post&&!['capture','compact','leaves'].includes(name)){
      descriptor.fragment.targets[0].format='rgba16float'
      this.hdrPipes[name]=await d.createRenderPipelineAsync(descriptor)
    }
  }))
  const error=await d.popErrorScope()
  if(error)throw Error(error.message)
  if(wantMS)await this.buildMS()
  return this
 }
 msDescriptors(){
   const d=this.device
   const out={}
   for(const name of ['world','sky','blend']){
     const desc=this.descriptors[name]
     const color=desc.fragment.targets[0]
     const variant=format=>({...desc,label:name+' 4× '+format,
       fragment:{...desc.fragment,targets:[{...color,format}]},multisample:{count:4}})
     out[name]=variant(this.format)
     out[name+'Hdr']=variant('rgba16float')
   }
   const layout=d.createPipelineLayout({bindGroupLayouts:[this.constantLayout,this.msPostLayout]})
   const shader=makeShader('post',true,true)
   const {fragment}=this.descriptors.post
   out.post={...this.descriptors.post,label:'4× post',layout,
      fragment:{...fragment,module:d.createShaderModule({code:shader.fs})}}
   return out
 }
 async buildMS(){
   const pipes={}
   await Promise.all(Object.entries(this.msDescriptors()).map(async([name,descriptor])=>{
     pipes[name]=await this.device.createRenderPipelineAsync(descriptor)
   }))
   this.msPipes=pipes
 }
 ensureMS(){
   // When changing a preset with the game already running, prepare only the
   // MS variants. The shadow map and planar mirror always use single samples.
   if(!this.msPipes)this.msPipes=Object.fromEntries(Object.entries(this.msDescriptors())
      .map(([name,descriptor])=>[name,this.device.createRenderPipeline(descriptor)]))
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
 target(w,h,color=true,ms=false){
  const alloc=(format,sampleCount=1,transient=false)=>{
    const t=this.device.createTexture({size:[w,h],format,sampleCount,usage:GPUTextureUsage.RENDER_ATTACHMENT|(transient?0:GPUTextureUsage.TEXTURE_BINDING)})
    this.targets.push(t)
    return t.createView()
  }
  const format=this.hdr?'rgba16float':this.format
  return {rgb:color?alloc(format):null,depth:alloc('depth24plus',ms?4:1),multi:ms?alloc(format,4,true):null}
 }
 cubeMap(n){
   if(this.street?.size===n)return
   this.street?.color.destroy()
   this.street?.depth.destroy()
   const d=this.device
   const color=d.createTexture({label:'Vehicle environment',size:[n,n,6],format:'rgba8unorm',
     usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING})
   const depth=d.createTexture({size:[n,n],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT})
   const views=Array.from({length:6},(_,i)=>color.createView({dimension:'2d',baseArrayLayer:i,arrayLayerCount:1}))
   this.street={color,depth,size:n,map:color.createView({dimension:'cube'}),views,target:{depth:depth.createView(),cube:true}}
 }
 resize(w,h,shadow,res,post,hdr=false,ms=false,cube=0){
  this.cubeMap(cube||1)
  this.hdr=hdr&&post
  this.msaa=ms&&post
  if(this.msaa)this.ensureMS()
  this.targets.forEach(t=>t.destroy())
  this.targets=[]
  this.w=this.canvas.width=w;this.h=this.canvas.height=h
  this.shadow=this.target(shadow||1,shadow||1,false)
  this.reflection=this.target(Math.max(1,Math.floor(w*res)),Math.max(1,Math.floor(h*res)))
  this.main=this.target(w,h,post,this.msaa)
  this.targetBytes=28*this.street.size**2+this.targets.reduce((n,t)=>n+t.width*t.height*t.sampleCount*(t.format==='rgba16float'?8:4),0)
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
  maps.push(...this.photos.arrays.map(a=>a.view))
  const palm=this.trees.maps[0]?.createView()||shared[0]
  this.alphaGroup=group(this.palmLayout,[palm])
  maps.push(palm,this.trees.maps[1]?.createView()||shared[0],this.street.map)
  this.worldGroup=group(this.resourceLayout,[...shared,this.reflection.rgb,...maps])
  this.mirrorGroup=group(this.resourceLayout,[...shared,shared[0],...maps])
  this.postGroup=this.main.rgb?group(this.msaa?this.msPostLayout:this.postLayout,[this.main.rgb,this.main.depth]):null
 }
 start(encoder,t,output){
  const desc={colorAttachments:[]}
  if(output)desc.colorAttachments.push({view:t?.multi||output,resolveTarget:t?.multi?output:undefined,
    loadOp:'clear',storeOp:t?.multi?'discard':'store',clearValue:t?.cube?{r:0,g:0,b:0,a:0}:{r:0.35,g:0.65,b:0.82,a:1}})
  if(t?.depth)desc.depthStencilAttachment={view:t.depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}
  this.timer.pass(desc,!t||t===this.main&&!this.postGroup)
  this.isMulti=!!t?.multi
  return encoder.beginRenderPass(desc)
 }
 pipe(name){
   if(this.isMulti)return this.msPipes[name+(this.hdr?'Hdr':'')]
   if(name==='post'&&this.msaa)return this.msPipes.post
   return this.hdr&&this.hdrPipes[name]||this.pipes[name]
 }
 drawPass(pass,batch,flags,name){
  pass.setPipeline(this.pipe(name))
  pass.setVertexBuffer(1,this.instances)
  let masked=false
  for(const g of batch.draws){
    if(!(g.flags&flags))continue
    const m=g.mesh
    if(name==='compact'&&!!m.leafMask!==masked){
      masked=!!m.leafMask
      pass.setPipeline(this.pipes[masked?'leaves':'compact'])
    }
    if(name==='shadow'&&!!m.leafMask!==masked){
      masked=!!m.leafMask
      pass.setPipeline(this.pipes[masked?'palmShadow':'shadow'])
      if(masked)pass.setBindGroup(1,this.alphaGroup)
    }
    pass.setVertexBuffer(0,m.vb)
    pass.setIndexBuffer(m.ib,m.type)
    pass.drawIndexed(m.count,g.count,0,0,g.start)
    this.calls++
  }
 }
 screen(pass,name){
  pass.setPipeline(this.pipe(name));pass.draw(3)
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
  for(const f of frame.faces||[]){
    const binding=this.cubeConstants[f.id]
    d.queue.writeBuffer(binding.buffer,0,f.u.data)
    const p=this.start(encoder,this.street.target,this.street.views[f.id])
    p.setBindGroup(0,binding.bind)
    p.setBindGroup(1,this.alphaGroup)
    this.drawPass(p,batch,f.flag,'capture')
    p.end()
  }
  if(frame.cast){
    const p=this.start(encoder,this.shadow)
    p.setBindGroup(0,this.normal.bind)
    this.drawPass(p,batch,CAST,'shadow')
    this.portraits?.draw(p,'shadow')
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
  this.drawPass(main,batch,MAIN,frame.compact?'compact':'world')
  this.portraits?.draw(main,'solid')
  this.screen(main,'sky')
  this.portraits?.draw(main,'glass')
  this.drawPass(main,batch,BLEND,'blend')
  main.end()
  if(this.postGroup){
    const post=this.start(encoder,null,screen)
    post.setBindGroup(0,this.normal.bind);post.setBindGroup(1,this.postGroup)
    this.screen(post,'post')
    post.end()
  }
  this.timer.resolve(encoder)
  d.queue.submit([encoder.finish()])
 }
 dispose(){
   for(const m of this.meshes)this.free(m)
   for(const t of this.targets)t.destroy()
   this.street?.color.destroy();this.street?.depth.destroy()
   this.context.unconfigure()
   this.device.destroy()
 }
}
