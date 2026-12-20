import {faceFields,portraitProgram} from './portrait-shader.js'
const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}}
const mipShader=`
 @group(0) @binding(0) var bilinear:sampler;
 @group(0) @binding(1) var img:texture_2d<f32>;
 struct Texel{
    @builtin(position) clip:vec4f,
    @location(0) uv:vec2f,
 }
 @vertex fn vs(@builtin(vertex_index) n:u32)->Texel {
    var p:Texel;
    let xy=vec2f(f32((n<<1u)&2u),f32(n&2u));
    p.clip=vec4f(xy*2.0-vec2f(1.0),0.0,1.0);
    p.uv=vec2f(xy.x,1.0-xy.y);
    return p;
 }
 @fragment fn fs(v:Texel)->@location(0) vec4f {
    return textureSample(img,bilinear,v.uv);
 }
`
export class PortraitGPU{
 constructor(backend){
   this.b=backend
   this.d=backend.device
   this.pipes={}
 }
 async init(){
   const d=this.d
   d.pushErrorScope('validation')
   const all=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,frag=GPUShaderStage.FRAGMENT
   this.poseLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:all,buffer:{type:'uniform'}}]})
   this.textureLayout=d.createBindGroupLayout({entries:[
     {binding:0,visibility:frag,sampler:{type:'filtering'}},
     {binding:1,visibility:frag,texture:{sampleType:'float'}},
     {binding:2,visibility:frag,texture:{sampleType:'float'}},
     {binding:3,visibility:frag,texture:{sampleType:'depth'}}]})
   this.sampler=d.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'})
   let offset=0
   const attributes=Object.values(faceFields).map((n,i)=>{
      const a={shaderLocation:i,offset,format:'float32x'+n}
      offset+=n*4
      return a
   })
   const buffers=[{arrayStride:160,attributes}]
   const groups=[this.b.constantLayout,this.poseLayout]
   const jobs=[]
   const add=(name,descriptor)=>jobs.push(d.createRenderPipelineAsync(descriptor).then(p=>this.pipes[name]=p))
   for(const shadow of [true,false]){
     const source=portraitProgram(true,shadow)
     const layout=d.createPipelineLayout({bindGroupLayouts:shadow?groups:[...groups,this.textureLayout]})
     const vertex={module:d.createShaderModule({code:source.vs}),entryPoint:'vs',buffers}
     const depthStencil={format:'depth24plus',depthWriteEnabled:true,depthCompare:'less-equal'}
     if(shadow){add('shadow',{label:'Cast sunlight',layout,vertex,depthStencil});continue}
     const module=d.createShaderModule({code:source.fs})
     for(const format of [this.b.format,'rgba16float']){
       for(const glass of [false,true]){
          const kind=glass?'glass':'solid',label=kind+format
          const fragment={module,entryPoint:'fs',targets:[{format,blend:glass?blend:undefined}]}
          const desc={label,layout,vertex,fragment,depthStencil:{...depthStencil,depthWriteEnabled:!glass}}
          add(label,desc)
          add(label+'4',{...desc,multisample:{count:4}})
       }
     }
   }
   const module=d.createShaderModule({code:mipShader})
   add('mip',{layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:'rgba8unorm'}]}})
   const scope=d.popErrorScope()
   await Promise.all(jobs)
   const error=await scope
   if(error)throw Error(error.message)
   return this
 }
 texture(bitmap){
   const d=this.d,{width,height}=bitmap
   const levels=Math.min(8,1+Math.floor(Math.log2(Math.min(width,height))))
   const format='rgba8unorm'
   const tex=d.createTexture({size:[width,height],format,mipLevelCount:levels,
     usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT})
   d.queue.copyExternalImageToTexture({source:bitmap},{texture:tex,premultipliedAlpha:false},[width,height])
   const mip=this.pipes.mip
   const encoder=d.createCommandEncoder()
   const view=i=>tex.createView({baseMipLevel:i,mipLevelCount:1})
   for(let i=1;i<levels;i++){
      const bind=d.createBindGroup({layout:mip.getBindGroupLayout(0),entries:[
        {binding:0,resource:this.sampler},{binding:1,resource:view(i-1)}]})
      const pass=encoder.beginRenderPass({colorAttachments:[{view:view(i),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}]})
      pass.setPipeline(mip);pass.setBindGroup(0,bind);pass.draw(3);pass.end()
   }
   d.queue.submit([encoder.finish()])
   return tex
 }
 upload({vertices,indices,solid},maps){
   const d=this.d
   const alloc=(bytes,usage)=>{
     const buffer=d.createBuffer({size:bytes.byteLength,usage,mappedAtCreation:true})
     new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength))
     buffer.unmap();return buffer
   }
   const vb=alloc(vertices,GPUBufferUsage.VERTEX),ib=alloc(indices,GPUBufferUsage.INDEX)
   const params=d.createBuffer({size:112,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
   const pose=d.createBindGroup({layout:this.poseLayout,entries:[{binding:0,resource:{buffer:params}}]})
   const textures=maps.map(m=>this.texture(m))
   return {vb,ib,params,pose,textures,solid,count:indices.length}
 }
 free(obj){
   for(const b of [obj.vb,obj.ib,obj.params,...obj.textures])b.destroy()
 }
 prepare(e,data){
   this.d.queue.writeBuffer(e.params,0,data)
   if(e.shadow!==this.b.shadow.depth){
     e.shadow=this.b.shadow.depth
     e.maps=this.d.createBindGroup({layout:this.textureLayout,entries:[
       {binding:0,resource:this.sampler},{binding:1,resource:e.textures[0].createView()},
       {binding:2,resource:e.textures[1].createView()},{binding:3,resource:e.shadow}]})
   }
 }
 draw(entries,pass,kind){
   const glass=kind==='glass',shadow=kind==='shadow'
   const format=this.b.hdr?'rgba16float':this.b.format
   pass.setPipeline(this.pipes[shadow?kind:kind+format+(this.b.msaa?'4':'')])
   pass.setBindGroup(0,this.b.normal.bind)
   for(const e of entries){
      const n=glass?e.count-e.solid:e.solid
      if(!n)continue
      pass.setBindGroup(1,e.pose)
      if(!shadow)pass.setBindGroup(2,e.maps)
      pass.setVertexBuffer(0,e.vb);pass.setIndexBuffer(e.ib,'uint32')
      pass.drawIndexed(n,1,glass?e.solid:0)
      this.b.calls++
   }
   if(!shadow)pass.setBindGroup(1,this.b.worldGroup)
 }
 dispose(){}
}
