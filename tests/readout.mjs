import {testBrowser,result} from './browser.mjs'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const code=(await build({entryPoints:['tests/readout.js'],write:false,bundle:true,format:'iife'})).outputFiles[0].text
for(const gpu of (process.argv[2]?[process.argv[2]==='gpu']:[true,false])){
 const {page,go,errors,warnings,close}=await testBrowser({width:384,height:216,gpu})
 try{
    await go();await page.addScriptTag({content:code})
    const data=await page.evaluate(gpu=>window.measurePipelines(gpu),gpu)
    await writeFile(path.join(result,'readout-'+(gpu?'gpu':'gl')+'.json'),JSON.stringify({...data,errors,warnings},null,2))
    console.log(JSON.stringify(data))
    assert.deepEqual(data.issues,[])
    for(const sample of data.out){
       assert.equal(sample.mode,gpu?'WebGPU':'WebGL 2')
       assert.equal(sample.samples,sample.aa.startsWith('MSAA')?4:1)
       assert.equal(sample.layerCount,sample.samples===4?13:0)
       assert.equal(sample.canopy,sample.samples===4?1024:512)
       assert.equal(sample.probe,sample.aa==='Off'?1:sample.hdr?192:128)
       assert.ok(!sample.glError&&!sample.treeError)
       assert.deepEqual(sample.photos,[])
    }
    const last=data.out.at(-1),first=data.out[0]
    assert.equal(first.size,last.size)
    assert.equal(first.textures,last.textures)
    if(last.timer)assert.ok(last.median>0)
    assert.deepEqual(errors,[])
 }finally{await close()}
}

