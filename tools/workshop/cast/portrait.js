import {mat4,vec3} from 'gl-matrix'
import {decodeFace} from './src/assets/face-format.js'
const radians=v=>v*Math.PI/180
function initGL(canvas,early,fast,packed,opaque){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:false})
  if(!gl)throw Error('WebGL 2 unavailable')
  function compile(kind,source){
    const s=gl.createShader(kind)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    return s
  }
  function program(vert,frag){
    const p=gl.createProgram()
    gl.attachShader(p,compile(gl.VERTEX_SHADER,vert))
    gl.attachShader(p,compile(gl.FRAGMENT_SHADER,frag))
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    const uniforms={}
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name}=gl.getActiveUniform(p,i)
      uniforms[name]=gl.getUniformLocation(p,name)
    }
    return {p,u:uniforms}
  }
  const options={premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'}
  async function texture(path,slot){
    const bytes=await fetch(path).then(r=>r.blob())
    const bmp=await createImageBitmap(bytes,options)
    gl.activeTexture(gl.TEXTURE0+slot)
    const tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bmp)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    const f=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,f)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    const sample=new Uint8Array(4)
    gl.readPixels(Math.floor(491*bmp.width/768),Math.floor(787*bmp.height/1536),1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.deleteFramebuffer(f)
    const result={path,w:bmp.width,h:bmp.height,sample:[...sample]}
    bmp.close()
    return result
  }
  async function load(){
    const [vert,frag,file,skin,detail]=await Promise.all([
      fetch('./portrait.vert').then(r=>r.text()),
      fetch('./portrait.frag').then(r=>r.text()),
      fetch('./out/head.bin').then(r=>r.arrayBuffer()),
      texture('./out/skin.png',0),texture('./out/detail.png',1)])
    const optimized=fast?frag.replace('int j=0;j<12;j++','int j=0;j<4;j++').replace('1./13.5','1./5.5'):frag
    const main=program(vert,optimized),pre=program(vert,'#version 300 es\nprecision highp float;void main(){}')
    let count,nFaces,vertices,indices,expectedSolid
    if(packed){
      const start=performance.now()
      const mesh=await decodeFace(file)
      vertices=mesh.vertices
      indices=mesh.indices
      expectedSolid=mesh.solid
      count=vertices.length/40
      nFaces=indices.length/3
      console.info('Inflated TFC1 in '+(performance.now()-start).toFixed(2)+' ms including scheduler stalls')
    }else{
      const dims=new Uint32Array(file,0,2)
      count=dims[0]
      nFaces=dims[1]
      vertices=new Float32Array(file,8,count*40)
      indices=new Uint32Array(file,8+vertices.byteLength,nFaces*3)
    }
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    let offset=0
    const dims=[3,3,2,4,4,3,3,3,3,3,3,3,3]
    for(let i=0;i<dims.length;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,dims[i],gl.FLOAT,false,160,offset)
      offset+=dims[i]*4
    }
    let solid=indices.length
    for(let i=0;i<indices.length;i+=3)if(vertices[indices[i]*40+11]===7){solid=i;break}
    if(packed&&expectedSolid!==solid)throw Error('Unexpected glass group')
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1024,1024,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    const shadowFBO=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFBO)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete shadow framebuffer')
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    function camera(center,yaw,pitch,distance){
      const pan=radians(yaw),el=radians(pitch)
      const eye=[center[0]+distance*Math.cos(el)*Math.sin(pan),center[1]+distance*Math.sin(el),center[2]-distance*Math.cos(el)*Math.cos(pan)]
      const view=mat4.lookAt(mat4.create(),eye,center,[0,1,0])
      return {eye,view}
    }
    window.draw=({
      time=0,center=[0,67,-11],yaw=14,pitch=2,distance=720,fov=26.5,
      blink=0,mouth=0,round=0,smile=0,brow=0,focus=0,target=[.104,.035],key=[-.558,.672,-.693],sun=[1.296,1.016,.826],gain=.778,normalScale=1.13,test=0
    }={})=>{
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      const {eye,view}=camera(center,yaw,pitch,distance)
      const vp=mat4.perspective(mat4.create(),radians(fov),w/h,4,2300)
      mat4.multiply(vp,vp,view)
      const L=vec3.normalize(vec3.create(),key),look=[0,64,-12]
      const lightPos=vec3.scaleAndAdd(vec3.create(),look,L,500)
      const light=mat4.lookAt(mat4.create(),lightPos,look,[0,1,0])
      const lightVP=mat4.ortho(mat4.create(),-171,171,-171,171,50,896)
      mat4.multiply(lightVP,lightVP,light)
      function transform({p,u},matrix){
        gl.useProgram(p)
        gl.uniformMatrix4fv(u.vp,false,matrix)
        gl.uniform4f(u.channels,blink,mouth,round,smile)
        gl.uniform2f(u.expression,brow,focus)
      }
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFBO)
      gl.viewport(0,0,1024,1024)
      gl.clearDepth(1)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      transform(pre,lightVP)
      gl.drawElements(gl.TRIANGLES,solid,gl.UNSIGNED_INT,0)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.viewport(0,0,w,h)
      if(opaque)gl.clearColor(.206,.292,.325,1.)
      else gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      if(early){
        gl.colorMask(false,false,false,false)
        transform(pre,vp)
        gl.drawElements(gl.TRIANGLES,solid,gl.UNSIGNED_INT,0)
        gl.colorMask(true,true,true,true)
        gl.depthMask(false)
      }
      transform(main,vp)
      const u=main.u
      gl.uniformMatrix4fv(u.lightVP,false,lightVP)
      gl.uniform1i(u.pigment,0)
      gl.uniform1i(u.surface,1)
      gl.uniform1i(u.shadow,2)
      gl.uniform3fv(u.eye,eye)
      gl.uniform3fv(u.key,L)
      gl.uniform3fv(u.sunColor,sun)
      gl.uniform1f(u.t??null,time)
      gl.uniform1f(u.gain,gain)
      gl.uniform1f(u.test,test)
      gl.uniform1f(u.normalScale,normalScale)
      gl.uniform2fv(u.target,target)
      gl.drawElements(gl.TRIANGLES,solid,gl.UNSIGNED_INT,0)
      if(solid<indices.length){
        gl.enable(gl.BLEND)
        gl.depthMask(false)
        gl.drawElements(gl.TRIANGLES,indices.length-solid,gl.UNSIGNED_INT,4*solid)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
      }
      const err=gl.getError()
      if(err)throw Error('WebGL error '+err)
    }
    return {skin,detail,count,nFaces,solid,packed,version:gl.getParameter(gl.VERSION)}
  }
  return load()
}
window.start=async({width=448,height=544,early=false,fast=false,packed=false,opaque=false})=>{
  const canvas=document.querySelector('canvas')
  canvas.width=width
  canvas.height=height
  return initGL(canvas,early,fast,packed,opaque)
}
