import {cabinets} from '../src/world/cabinets.js'
import {makeShader,fields,uniformSize} from '../src/render/shaders.js'
import {mat4} from 'gl-matrix'
import assert from 'node:assert/strict'

// Place two planes 1.1 mm apart like two trims on a cabinet. The rear plane
// is red, the raised one green. Each camera renders a single pixel twice,
// reversing draw order to catch both depth ties and occlusion inversions.
function positions(){
 const cases=[]
 for(const near of [.045,.06,.12])for(const draw of [650,1000,3600]){
   for(const {x,z} of cabinets){
     for(const dx of [-1.4,-.07,0,.4,1.08])for(const dz of [2.4,5.11,7.23]){
       const eye=[x+dx,7.1,z+dz],target=[x,7.16,z+.3965]
       const vp=mat4.create(),view=mat4.create()
       mat4.lookAt(view,eye,target,[0,1,0])
       mat4.perspective(vp,1.12,1.78,near,draw*1.48)
       mat4.multiply(vp,vp,view)
       const globals={vp,eye,params:[draw,0,0,1],misc:[near]}
       const values=new Float32Array(uniformSize)
       let offset=0
       for(const [k,type] of Object.entries(fields)){
         if(globals[k])values.set(globals[k],offset)
         offset+=type==='mat4x4f'?16:4
       }
       cases.push({x,z,values:[...values]})
     }
   }
 }
 return cases
}
function testDepth({vs,cases}){
 const canvas=document.createElement('canvas')
 canvas.width=cases.length*2;canvas.height=1
 const gl=canvas.getContext('webgl2',{antialias:false})
 // Use a known 24-bit target even on devices with a 16-bit default buffer.
 gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
 for(const [where,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]){
   const rb=gl.createRenderbuffer()
   gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
   gl.renderbufferStorage(gl.RENDERBUFFER,format,canvas.width,1)
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,where,gl.RENDERBUFFER,rb)
 }
 const p=gl.createProgram()
 const fs='#version 300 es\nprecision highp float;in vec4 io_paint;out vec4 c;void main(){c=vec4(io_paint.rgb,1.);}'
 for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(kind)
    gl.shaderSource(sh,source)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(p,sh)
 }
 gl.linkProgram(p)
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 gl.useProgram(p)
 gl.enable(gl.DEPTH_TEST)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const u=gl.createBuffer()
 gl.bindBufferBase(gl.UNIFORM_BUFFER,0,u)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 // Wide panels cover the pixel centre even on low subpixel precision hardware.
 const points=[]
 for(const z of [.3954,.3965])for(const [x,y] of [[-2,-2],[2,-2],[-2,2],[2,2]])points.push(x,y,z)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
 gl.vertexAttrib4f(1,0,0,1,1)
 gl.vertexAttrib4f(7,1,1,1,0)
 gl.vertexAttrib4f(5,0,1,0,7.16)
 for(const [i,{x,z,values}] of cases.entries()){
   gl.vertexAttrib4f(4,1,0,0,x)
   gl.vertexAttrib4f(6,0,0,1,z)
   gl.bufferData(gl.UNIFORM_BUFFER,new Float32Array(values),gl.DYNAMIC_DRAW)
   for(let j=0;j<2;j++){
     gl.viewport(i*2+j,0,1,1)
     for(const k of [j,1-j]){
       gl.vertexAttrib4f(2,1-k,k,0,0)
       gl.drawArrays(gl.TRIANGLE_STRIP,k*4,4)
     }
   }
 }
 const pixels=new Uint8Array(canvas.width*4)
 gl.readPixels(0,0,canvas.width,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 let fail=0,blank=0
 for(let i=0;i<canvas.width;i++){
    if(pixels[i*4+1]!==255)fail++
    if(!pixels[i*4+1]&&!pixels[i*4])blank++
 }
 return {samples:canvas.width,fail,blank,depth:gl.getParameter(gl.DEPTH_BITS),error:gl.getError()}
}

export async function verifyDepth(page){
 const {vs}=makeShader('world',false)
 const stats=await page.evaluate(testDepth,{vs,cases:positions()})
 assert.equal(stats.error,0)
 assert.equal(stats.depth,24)
 assert.ok(stats.samples>0)
 assert.equal(stats.blank,0,'Each test ray should intersect both layers')
 assert.equal(stats.fail,0,'Rear layer bled through a foreground detail')
 console.log('WebGL2 depth',stats.samples,'samples OK')
}
