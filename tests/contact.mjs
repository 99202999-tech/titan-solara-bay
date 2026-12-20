// Read the actual shader, not a JS reimplementation. Three pieces of test
// scenery have analytic depth, so there is no occlusion on the infinite plane.
import {testBrowser,result} from './browser.mjs'
import {glsl} from '../src/render/shaders.js'
import {ambientLib} from '../src/render/contact.js'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {go,page,close,errors}=await testBrowser({width:320,height:180})
try{
 await go()
 const samples=await page.evaluate(lib=>{
   const w=256,h=144,canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const gl=canvas.getContext('webgl2',{antialias:false})
   const vs=`#version 300 es
   void main(){
     vec2 q=vec2(gl_VertexID%2,gl_VertexID/2);
     gl_Position=vec4(q*4.-1.,0.,1.);
   }`
   const fs=`#version 300 es
   precision highp float;
   out vec4 colour;
   uniform int which;
   uniform float intensity;
   uniform float detail;
   struct Global {mat4 vp;vec4 params,view,misc,scan,fx;};
   Global u;
   float depthRead(vec2 st){
      float z=1.5;
      if(which==1)z=1.5/(1.+st.y*.82);
      if(st.x>.5){
       if(which==2)z-=.095;
       if(which==3)z-=.84;
      }
      float n=u.misc.x,f=u.params.x*1.48;
      return (1.-n/z)/(1.-n/f);
   }
   ${lib}
   void main(){
      u.vp=mat4(1.);
      u.vp[1][1]=2.;
      u.misc.x=.12;
      u.params.x=1500.;
      u.view.xy=vec2(256.,144.);
      u.scan.z=detail;
      u.fx.x=intensity;
      vec2 uv=gl_FragCoord.xy/u.view.xy;
      float k=contactVisibility(uv,1./u.view.xy,viewZ(depthRead(uv)));
      colour=vec4(vec3(k),1.);
   }`
   const p=gl.createProgram()
   for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const stage=gl.createShader(kind)
      gl.shaderSource(stage,src)
      gl.compileShader(stage)
      if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage))
      gl.attachShader(p,stage)
   }
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   gl.useProgram(p)
   const stats=[]
   for(const detail of [1.28,1.56,2]){
    for(const which of [0,1,2,3,4]){
       gl.uniform1i(gl.getUniformLocation(p,'which'),which===4?2:which)
       gl.uniform1f(gl.getUniformLocation(p,'detail'),detail)
       gl.uniform1f(gl.getUniformLocation(p,'intensity'),which===4?0:.79)
       gl.drawArrays(gl.TRIANGLES,0,3)
       const pixels=new Uint8Array(w*h*4)
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
       if(gl.getError()!==0)throw Error('WebGL error')
       const at=x=>{
         let sum=0
         for(let j=12;j<h-12;j++)sum+=pixels[(j*w+x)*4]
         return Math.round(sum/(h-24)*100)/100
       }
       stats.push({detail,which,far:at(85),near:at(126),edge:at(127),front:at(129)})
    }
   }
   return stats
 },glsl(ambientLib))
 console.log(JSON.stringify(samples))
 for(const s of samples){
    assert.ok(s.far>254.5)
    assert.ok(s.front>254.5)
    if(s.which===2){assert.ok(s.edge<229);assert.ok(s.near<239)}
    else {assert.ok(s.edge>254.5);assert.ok(s.near>254.5)}
 }
 assert.deepEqual(errors,[])
 await writeFile(result+'/contact.json',JSON.stringify(samples,null,2))
}finally{await close()}

