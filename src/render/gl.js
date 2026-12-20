import {encodeBC1} from './textures.js'
import {STRIDE} from '../core/mesh.js'
import {MAIN,CAST,MIRROR,BLEND,INSTANCE} from './batch.js'
import {programs,uniformSize,makeShader,texnames,attributes} from './shaders.js'

export class GLBackend {
 constructor(canvas){
  this.canvas=canvas
  const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false,depth:true,stencil:false,powerPreference:'high-performance'})
  if(!gl)throw Error('WebGL 2 is disabled. Check graphics acceleration in Chrome.')
  this.name='WebGL 2'
  this.ram=0
  this.targets=[];this.textures=[];this.meshes=new Set()
  this.constants=gl.createBuffer()
  gl.bindBuffer(gl.UNIFORM_BUFFER,this.constants)
  gl.bufferData(gl.UNIFORM_BUFFER,uniformSize*4,gl.DYNAMIC_DRAW)
  gl.bindBufferBase(gl.UNIFORM_BUFFER,0,this.constants)
  this.instances=gl.createBuffer();this.capacity=0
  this.vao=gl.createVertexArray()
  this.pipes={}
  this.attr=Object.values(attributes).map(([v,offset,fmt],i)=>[i,Number(v[3]),fmt==='snorm8x4'?gl.BYTE:fmt==='unorm8x4'?gl.UNSIGNED_BYTE:gl.FLOAT,!fmt.startsWith('float'),i<4?STRIDE:INSTANCE,offset])
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  this.deviceName=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'WebGL'
 }
 async init(sources){
  const gl=this.gl
  this.materials=[null,null]
  this.half=!!gl.getExtension('EXT_color_buffer_float')
  const has4=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)?.includes(4)
  this.msColor=has4(gl.DEPTH_COMPONENT24)&&has4(gl.RGBA8)
  this.msHdr=this.msColor&&this.half&&has4(gl.RGBA16F)
  const ext=gl.getExtension('KHR_parallel_shader_compile')
  const shaders=[]
  for(const name of programs){
    const src=makeShader(name,false)
    const p=gl.createProgram()
    for(const kind of ['vs','fs']){
      const s=gl.createShader(kind==='vs'?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER)
      gl.shaderSource(s,src[kind])
      gl.compileShader(s)
      gl.attachShader(p,s);shaders.push(s)
    }
    gl.linkProgram(p);this.pipes[name]=p
  }
  this.bc=gl.getExtension('WEBGL_compressed_texture_s3tc')
  this.sourceTex=sources.map((levels,i)=>this.upload(levels,i&&this.bc))
  for(const p of Object.values(this.pipes)){
    if(ext)while(!gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,12))
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)+' '+shaders.map(s=>gl.getShaderInfoLog(s)).join(' '))
    gl.useProgram(p)
    gl.uniformBlockBinding(p,gl.getUniformBlockIndex(p,'Global'),0)
    texnames(p===this.pipes.post).forEach((n,i)=>{const u=gl.getUniformLocation(p,n);if(u!==null)gl.uniform1i(u,i)})
  }
  for(const sh of shaders)gl.deleteShader(sh)
  gl.depthFunc(gl.LEQUAL);gl.clearColor(0.35,0.65,0.82,1)
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  gl.disable(gl.CULL_FACE)
  return this
 }
 upload(levels,bc){
  const gl=this.gl
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  const {size}=levels[0]
  if(bc)levels.forEach((level,i)=>gl.compressedTexImage2D(gl.TEXTURE_2D,i,bc.COMPRESSED_RGB_S3TC_DXT1_EXT,level.size,level.size,0,encodeBC1(level)))
  else {
  gl.texStorage2D(gl.TEXTURE_2D,levels.length,gl.RGBA8,size,size)
  levels.forEach(({size,data},i)=>gl.texSubImage2D(gl.TEXTURE_2D,i,0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,data))
  }
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  this.textures.push(tex)
  return tex
 }
 setMaterial(i,levels){
  const old=this.materials[i]
  this.materials[i]=levels?this.upload(levels,false):null
  if(old){this.gl.deleteTexture(old);this.textures.splice(this.textures.indexOf(old),1)}
 }
 createMesh({vertices,indices}){
  if(!indices.length)return null
  const gl=this.gl
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,vb)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(...this.attr[i])}
  gl.bindBuffer(gl.ARRAY_BUFFER,this.instances)
  for(let i=4;i<10;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(...this.attr[i]);gl.vertexAttribDivisor(i,1)
  }
  const mesh={vao,vb,ib,start:0,count:indices.length,bytes:vertices.byteLength+indices.byteLength,type:indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT}
  this.meshes.add(mesh);this.ram+=mesh.bytes
  return mesh
 }
 free(m){
  if(!m||!this.meshes.delete(m))return
  const gl=this.gl
  gl.deleteBuffer(m.vb);gl.deleteBuffer(m.ib);gl.deleteVertexArray(m.vao)
  this.ram-=m.bytes
 }
 target(w,h,color=true){
  const gl=this.gl,fb=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  const create=(attachment,format,filter)=>{
    const tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,tex,0)
    return tex
  }
  const depth=create(gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,gl.NEAREST)
  const rgb=color?create(gl.COLOR_ATTACHMENT0,this.hdr?gl.RGBA16F:gl.RGBA8,gl.LINEAR):null
  if(!color){gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Unsupported framebuffer format')
  const t={fb,depth,rgb,w,h}
  this.targets.push(t)
  return t
 }
 clearTargets(){
  const gl=this.gl
  for(const t of this.targets){
    gl.deleteFramebuffer(t.fb)
    if(t.ms){gl.deleteRenderbuffer(t.depth);gl.deleteRenderbuffer(t.rgb)}
    else{gl.deleteTexture(t.depth);if(t.rgb)gl.deleteTexture(t.rgb)}
  }
  this.targets.length=0
 }
 multisample(w,h){
   const gl=this.gl,fb=gl.createFramebuffer()
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
   const make=(format,slot)=>{
      const rb=gl.createRenderbuffer()
      gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,4,format,w,h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,rb)
      return rb
   }
   const rgb=make(this.hdr?gl.RGBA16F:gl.RGBA8,gl.COLOR_ATTACHMENT0)
   const depth=make(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT)
   gl.bindRenderbuffer(gl.RENDERBUFFER,null)
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
      gl.deleteRenderbuffer(rgb);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fb)
      return null
   }
   const ms={ms:true,fb,rgb,depth,w,h}
   this.targets.push(ms)
   return ms
 }
 freeCube(){
  if(!this.street)return
  const gl=this.gl,{tex,depth,fb}=this.street
  gl.deleteTexture(tex);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fb)
  this.street=null
 }
 cubeMap(size){
  if(this.street?.size===size)return
  this.freeCube()
  const gl=this.gl,fb=gl.createFramebuffer(),depth=gl.createRenderbuffer(),tex=gl.createTexture(),cube=gl.TEXTURE_CUBE_MAP
  gl.bindTexture(cube,tex)
  gl.texStorage2D(cube,1,gl.RGBA8,size,size)
  gl.texParameteri(cube,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(cube,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(cube,k,gl.CLAMP_TO_EDGE)
  gl.bindTexture(cube,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,size,size)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X,tex,0)
  gl.bindRenderbuffer(gl.RENDERBUFFER,null)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Unsupported vehicle reflection format')
  this.street={size,tex,depth,fb}
 }
 resize(w,h,shadow,res,post,hdr=false,ms=false,cube=0){
  this.cubeMap(cube||1)
  this.hdr=hdr&&this.half&&post
  this.clearTargets()
  this.w=this.canvas.width=w;this.h=this.canvas.height=h
  this.shadow=this.target(shadow||1,shadow||1,false)
  this.reflection=this.target(Math.max(1,Math.floor(w*res)),Math.max(1,Math.floor(h*res)))
  this.main=post?this.target(w,h):{fb:null,w,h}
  this.multisampled=ms&&post&&(this.hdr?this.msHdr:this.msColor)?this.multisample(w,h):null
  this.msaa=!!this.multisampled
  this.targetBytes=28*this.street.size**2+this.targets.reduce((n,t)=>n+t.w*t.h*(t.ms?4:1)*(t.rgb?(this.hdr?12:8):4),0)
 }
 bind(t){
  const gl=this.gl
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb)
  gl.viewport(0,0,t.w,t.h)
  gl.clear(t.rgb?gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT:gl.DEPTH_BUFFER_BIT)
 }
 uniforms(values){
  const gl=this.gl
  gl.bindBuffer(gl.UNIFORM_BUFFER,this.constants)
  gl.bufferSubData(gl.UNIFORM_BUFFER,0,values)
 }
 texture(i,tex){
  const gl=this.gl
  gl.activeTexture(gl.TEXTURE0+i)
  gl.bindTexture(gl.TEXTURE_2D,tex)
 }
 drawPass(batch,flags,name){
  const gl=this.gl
  gl.useProgram(this.pipes[name])
  let masked=false
  for(const g of batch.draws){
   if(!(g.flags&flags))continue
   const m=g.mesh
   if(name==='compact'&&!!m.leafMask!==masked){
     masked=!!m.leafMask
     gl.useProgram(this.pipes[masked?'leaves':'compact'])
   }
   if(name==='shadow'&&!!m.leafMask!==masked){
     masked=!!m.leafMask
     gl.useProgram(this.pipes[masked?'palmShadow':'shadow'])
   }
   gl.bindVertexArray(m.vao)
   if(m.start!==g.start){
    for(let i=4;i<10;i++){
      const a=this.attr[i]
      gl.vertexAttribPointer(i,a[1],a[2],a[3],INSTANCE,g.start*INSTANCE+a[5])
    }
    m.start=g.start
   }
   gl.drawElementsInstanced(gl.TRIANGLES,m.count,m.type,0,g.count)
   this.calls++
  }
 }
 screen(name){
  const gl=this.gl
  gl.bindVertexArray(this.vao)
  gl.useProgram(this.pipes[name])
  gl.drawArrays(gl.TRIANGLES,0,3)
  this.calls++
 }
 render(batch,frame){
  const gl=this.gl
  this.calls=0
  const data=batch.finish()
  gl.bindBuffer(gl.ARRAY_BUFFER,this.instances)
  if(data.byteLength>this.capacity){
    this.capacity=data.byteLength*2
    gl.bufferData(gl.ARRAY_BUFFER,this.capacity,gl.DYNAMIC_DRAW)
  }
  gl.bufferSubData(gl.ARRAY_BUFFER,0,data)
  gl.enable(gl.DEPTH_TEST)
  gl.depthMask(true)
  this.texture(8,this.trees.maps[0]||this.sourceTex[0]);this.texture(9,this.trees.maps[1]||this.sourceTex[0])
  gl.activeTexture(gl.TEXTURE0+10)
  if(frame.faces?.length){
     const {fb,size,tex}=this.street
     gl.bindTexture(gl.TEXTURE_CUBE_MAP,null)
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
     gl.viewport(0,0,size,size)
     gl.clearColor(0,0,0,0)
     for(const f of frame.faces){
       gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f.id,tex,0)
       gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
       this.uniforms(f.u.data)
       this.drawPass(batch,f.flag,'capture')
     }
     gl.clearColor(.35,.65,.82,1)
  }
  gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.street.tex)
  this.uniforms(frame.main)
  if(frame.cast){
    this.bind(this.shadow)
    this.drawPass(batch,CAST,'shadow')
    this.portraits?.draw(null,'shadow')
  }
  this.texture(0,this.sourceTex[0]);this.texture(1,this.sourceTex[1]);this.texture(2,this.shadow.depth)
  this.texture(4,this.materials[0]||this.sourceTex[0]);this.texture(5,this.materials[1]||this.sourceTex[0])
  this.photos.bind(6)
  if(frame.mirror){
    this.texture(3,this.sourceTex[0])
    this.uniforms(frame.mirror)
    this.bind(this.reflection)
    this.drawPass(batch,MIRROR,'world');this.screen('sky')
    this.uniforms(frame.main)
  }
  this.texture(3,this.reflection.rgb)
  this.bind(this.multisampled||this.main)
  this.drawPass(batch,MAIN,frame.compact?'compact':'world');this.portraits?.draw(null,'solid');this.screen('sky')
  gl.enable(gl.BLEND);gl.depthMask(false)
  this.portraits?.draw(null,'glass');this.drawPass(batch,BLEND,'blend')
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
  if(this.multisampled){
    // Identical sample formats and dimensions are required for the depth blit.
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.main.fb)
    gl.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT])
  }
  if(this.main.rgb){
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    this.texture(0,this.main.rgb);this.texture(1,this.main.depth)
    this.screen('post')
  }
 }
 dispose(){
  const gl=this.gl
  for(const m of this.meshes)this.free(m)
  this.clearTargets()
  this.freeCube()
  for(const tex of this.textures)gl.deleteTexture(tex)
  for(const p of Object.values(this.pipes))gl.deleteProgram(p)
  gl.deleteBuffer(this.instances);gl.deleteBuffer(this.constants);gl.deleteVertexArray(this.vao)
 }
}
