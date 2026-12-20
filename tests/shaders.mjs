import {testBrowser} from './browser.mjs'
import {makeShader,programs} from '../src/render/shaders.js'
import {writeFile} from 'node:fs/promises'
import {result} from './browser.mjs'
import {verifyDepth} from './shader-depth.js'
const {page,go,close}=await testBrowser({gpu:true})
try{
  await go()
  for(const gpu of [false,true])for(const name of programs){
    let {vs,fs}=makeShader(name,gpu)
    await writeFile(result+'/'+name+'.'+(gpu?'wgsl':'glsl')+'.txt',vs+'\n\n'+fs)
    const messages=await page.evaluate(async({gpu,vs,fs})=>{
      const output=[]
      if(gpu){
        if(!window.gdev){
          const adapter=await navigator.gpu?.requestAdapter()
          if(!adapter)return ['No WebGPU adapter']
          window.gdev=await adapter.requestDevice()
        }
        for(const [stage,code] of Object.entries({vs,fs}))if(code){
          gdev.pushErrorScope('validation')
          const m=gdev.createShaderModule({code})
          for(const msg of (await m.getCompilationInfo()).messages){
           output.push([stage,msg.lineNum,msg.message,code.split('\n')[msg.lineNum-1]])
          }
          await gdev.popErrorScope()
        }
      } else {
        const gl=window.tgl??=document.createElement('canvas').getContext('webgl2')
        const p=gl.createProgram()
        for(const [stage,code] of Object.entries({vs,fs})){
         const sh=gl.createShader(stage==='vs'?gl.VERTEX_SHADER:gl.FRAGMENT_SHADER)
         gl.shaderSource(sh,code)
         gl.compileShader(sh)
         if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))output.push([stage,gl.getShaderInfoLog(sh)])
         gl.attachShader(p,sh)
        }
        gl.linkProgram(p)
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))output.push(gl.getProgramInfoLog(p))
      }
      return output
    },{gpu,vs,fs})
    console.log(gpu?'WebGPU':'WebGL2',name,messages.length?messages.slice(0,7):'OK')
    if(messages.length)process.exitCode=1
  }
  await verifyDepth(page)
}finally{await close()}
