import {testBrowser} from './browser.mjs'
import {portraitProgram} from '../src/render/portrait-shader.js'
import assert from 'node:assert/strict'
const {page,go,close,errors}=await testBrowser({gpu:true,width:340,height:220})
try{
  await go()
  const shaders=[true,false].flatMap(shadow=>[true,false].map(gpu=>({gpu,shadow,...portraitProgram(gpu,shadow)})))
  const out=await page.evaluate(async shaders=>{
    const d=await (await navigator.gpu.requestAdapter()).requestDevice()
    const gl=document.createElement('canvas').getContext('webgl2')
    const issues=[]
    for(const entry of shaders){
       const p=gl.createProgram()
       for(const stage of ['vs','fs']){
          const code=entry[stage]
          if(!code)continue
          if(entry.gpu){
            const result=await d.createShaderModule({code}).getCompilationInfo()
            for(const msg of result.messages)issues.push([entry.shadow,stage,'wgsl',msg.lineNum,msg.message,code.split('\n')[msg.lineNum-1]])
          }else{
            const shader=gl.createShader(stage==='vs'?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER)
            gl.shaderSource(shader,code);gl.compileShader(shader)
            if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))issues.push([entry.shadow,stage,'glsl',gl.getShaderInfoLog(shader)])
            gl.attachShader(p,shader)
          }
       }
       if(!entry.gpu){
          gl.linkProgram(p)
          if(!gl.getProgramParameter(p,gl.LINK_STATUS))issues.push(['link',gl.getProgramInfoLog(p)])
       }
    }
    d.destroy()
    return issues
  },shaders)
  for(const problem of out)console.log(JSON.stringify(problem))
  assert.deepEqual(out,[])
  assert.deepEqual(errors,[])
  console.log('Both portrait pipelines compile in WGSL and GLSL')
}finally{await close()}
