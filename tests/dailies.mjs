import {build} from 'esbuild'
import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const code=(await build({entryPoints:['tests/dailies.js'],write:false,bundle:true,format:'iife'})).outputFiles[0].text
const preset=process.argv[2]||'Medium',gpu=!!process.env.GPU
const {page,go,snap,errors,warnings,close}=await testBrowser({gpu,width:Number(process.env.WIDTH)||1152,height:Number(process.env.HEIGHT)||648})
const log={}
try{
 await go()
 await page.addScriptTag({content:code})
 const mode=await page.evaluate(opt=>window.dailies(...opt),[preset,gpu,!!process.env.PORTRAITS,process.env.AA])
 assert.equal(mode,gpu?'WebGPU':'WebGL 2')
 for(const entry of (process.argv.length>3?process.argv.slice(3):['pier.wide','pier.two','pier.detail','pier.face','pier.close','studio.portrait','live.guest','live.wheel'])){
    const [where,shot,h=17.51,player=0,mouth=.34,t=.84]=entry.split('.')
    const stat=await page.evaluate(params=>window.rush(...params),[where,shot,+h,+player,+mouth,+t])
    console.log(entry,JSON.stringify(stat));log[entry]=stat
    assert.deepEqual(stat.issues,[])
    if(process.env.AA?.includes('MSAA'))assert.equal(stat.samples,4)
    assert.ok(!stat.err&&stat.focus>.05)
    await snap('rush-'+preset+(gpu?'-gpu-':'-')+entry)
 }
 assert.deepEqual(errors,[])
 await writeFile(path.join(result,'dailies-'+preset+(gpu?'-gpu':'')+'.json'),JSON.stringify(log,null,2))
}finally{await close()}
