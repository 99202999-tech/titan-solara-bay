import {faceFields,portraitProgram} from './portrait-shader.js'

export class PortraitGL{
 constructor(backend){
   this.b=backend
   this.gl=backend.gl
   this.programs=[]
 }
 async init(){
   const gl=this.gl,ext=gl.getExtension('KHR_parallel_shader_compile')
   for(const shadow of [false,true]){
     const p=gl.createProgram()
     this.programs.push(p)
     const source=portraitProgram(false,shadow)
     const stages=[]
     for(const stage of ['vs','fs']){
       const shader=gl.createShader(stage==='vs'?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER)
       gl.shaderSource(shader,source[stage]);gl.compileShader(shader)
       gl.attachShader(p,shader);stages.push(shader)
     }
     gl.linkProgram(p)
     if(ext)while(!gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR))await new Promise(ok=>setTimeout(ok,18))
     if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)+' '+stages.map(s=>gl.getShaderInfoLog(s)).join(' '))
     for(const shader of stages)gl.deleteShader(shader)
     gl.uniformBlockBinding(p,gl.getUniformBlockIndex(p,'Global'),0)
     gl.uniformBlockBinding(p,gl.getUniformBlockIndex(p,'Actor'),1)
     if(!shadow){
       gl.useProgram(p)
       for(const [i,name] of ['skin','relief','shadeTex'].entries())gl.uniform1i(gl.getUniformLocation(p,name),i)
     }
   }
   return this
 }
 texture(bitmap){
   const gl=this.gl,tex=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bitmap)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.generateMipmap(gl.TEXTURE_2D)
   return tex
 }
 upload({vertices,indices,solid},maps){
   const gl=this.gl,vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   const vb=gl.createBuffer(),ib=gl.createBuffer(),params=gl.createBuffer()
   gl.bindBuffer(gl.ARRAY_BUFFER,vb)
   gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib)
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
   let offset=0
   for(const [i,n] of Object.values(faceFields).entries()){
     gl.enableVertexAttribArray(i)
     gl.vertexAttribPointer(i,n,gl.FLOAT,false,160,offset)
     offset+=n*4
   }
   gl.bindBuffer(gl.UNIFORM_BUFFER,params)
   gl.bufferData(gl.UNIFORM_BUFFER,112,gl.DYNAMIC_DRAW)
   const textures=maps.map(m=>this.texture(m))
   const count=indices.length
   return {vb,ib,params,vao,textures,solid,count}
 }
 free(obj){
   const gl=this.gl
   gl.deleteVertexArray(obj.vao)
   for(const b of [obj.vb,obj.ib,obj.params])gl.deleteBuffer(b)
   for(const t of obj.textures)gl.deleteTexture(t)
 }
 prepare(actor,data){
   const gl=this.gl
   gl.bindBuffer(gl.UNIFORM_BUFFER,actor.params)
   gl.bufferSubData(gl.UNIFORM_BUFFER,0,data)
 }
 draw(entries,pass,kind){
   const gl=this.gl
   const glass=kind==='glass',shadow=kind==='shadow'
   gl.useProgram(this.programs[shadow?1:0])
   for(const e of entries){
     const n=glass?e.count-e.solid:e.solid
     if(!n)continue
     gl.bindBufferBase(gl.UNIFORM_BUFFER,1,e.params)
     gl.bindVertexArray(e.vao)
     if(!shadow){
       this.b.texture(0,e.textures[0]);this.b.texture(1,e.textures[1])
       this.b.texture(2,this.b.shadow.depth)
     }
     gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,glass?e.solid*4:0)
     this.b.calls++
   }
   if(!shadow){
     this.b.texture(0,this.b.sourceTex[0])
     this.b.texture(1,this.b.sourceTex[1])
   }
 }
 dispose(){
   for(const p of this.programs)this.gl.deleteProgram(p)
 }
}
