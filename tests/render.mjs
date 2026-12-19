import {build} from 'esbuild'
import {PNG} from 'pngjs'
function checkImage(buffer){
 const {data}=PNG.sync.read(buffer)
 let low=255,hi=0,total=0
 for(let i=0;i<data.length;i+=4){
   const brightness=(data[i]+data[i+1]+data[i+2])/3
   low=Math.min(low,brightness);hi=Math.max(hi,brightness);total+=brightness
 }
 assert(hi-low>60 && total/data.length>1, 'Image has no meaningful variation')
}
import {testBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const code=(await build({entryPoints:['tests/scene.js'],write:false,bundle:true,format:'iife'})).outputFiles[0].text
for(const gpu of process.env.GPU?[true]:[false,true]){
 for(const preset of process.argv.length>2?process.argv.slice(2):['High','Low']){
  const {page,go,snap,errors,warnings,close}=await testBrowser({gpu,width:960,height:540})
  try{
    await go();await page.addScriptTag({content:code})
    const meta=await page.evaluate(([gpu,preset])=>window.sceneTest(gpu,preset),[gpu,preset])
    console.log(meta)
    assert.equal(meta.backend,gpu?'WebGPU':'WebGL 2')
    assert.ok(!meta.glError)
    assert.deepEqual(meta.issues,[])
    const prefix=(gpu?'gpu':'gl')+'-'+preset
    checkImage(await snap(prefix))
    for(const [hour,wet] of [[12,0],[20.3,1]]){
      const stat=await page.evaluate(([h,r])=>window.nextFrame(h,r),[hour,wet])
      assert.ok(!stat.glError)
      checkImage(await snap(prefix+'-'+hour))
    }
    console.log(warnings.slice(0,3))
    assert.deepEqual(errors,[])
  } finally {await close()}
 }
}
