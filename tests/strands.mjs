// TITAN_RESULTS=.cache/hair WIDTH=1920 HEIGHT=1080 GPU=1 node tests/strands.mjs High
// Add MEASURE=1 for a cold sample and three 20s warm pairs. No real saves.
import {build} from 'esbuild'
import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const code=(await build({entryPoints:['tests/strands.js'],write:false,bundle:true,format:'iife'})).outputFiles[0].text
const preset=process.argv[2]||'High',gpu=!!process.env.GPU
const width=Number(process.env.WIDTH)||1920,height=Number(process.env.HEIGHT)||1080
const root=preset+'-'+(gpu?'wg':'gl')+'-'+width
const {page,go,snap,errors,warnings,requests,close}=await testBrowser({gpu,width,height})
const stats={pairs:[],frames:[]}
const write=async()=>writeFile(path.join(result,root+'.json'),JSON.stringify(stats,null,2))
const frame=(idx,t,on,step)=>page.evaluate(params=>window.frameAt(...params),[idx,t,on,step])
const p95=v=>[...v].sort((a,b)=>a-b)[Math.ceil(.95*v.length)-1]
try{
  await go()
  await page.addScriptTag({content:code})
  const meta=stats.meta=await page.evaluate(opts=>window.strandTest(...opts),[gpu,preset,Number(process.env.ALEX)||0])
  console.log(meta)
  assert.equal(meta.renderer,gpu?'WebGPU':'WebGL 2')
  assert.deepEqual([meta.w,meta.h],[width,height])
  if(process.env.MEASURE){
    for(const on of [false,true]){
      const init=performance.now()
      const f=await frame(0,0,on,1/60)
      const sample={on,time:performance.now()-init,tri:f.tri,MB:f.MB}
      ;(stats.first??=[]).push(sample)
      console.log('first per variation',sample)
    }
    for(let i=0;i<6;i++){
      const on=[false,true,true,false,false,true][i]
      const raw=await page.evaluate(on=>window.segment(on),on)
      const data=raw.frames.map(v=>v.ms)
      const hitches=raw.frames.filter(v=>v.ms>50).map(({idx,t})=>[idx,+t.toFixed(2)])
      const cold={on,pair:1+Math.floor(i/2),n:data.length,p95:p95(data),worst:Math.max(...data),hitches:hitches.length,
          avg:raw.elapsed/data.length,drain:raw.drain,coverage:new Set(raw.frames.map(q=>q.idx)).size}
      assert.deepEqual(raw.issues,[])
      console.log('warm rAF',JSON.stringify(cold))
      stats.pairs.push({summary:cold,hitches,raw})
      await write()
    }
    stats.scatter=[false,true].map(on=>{
      const times=stats.pairs.filter(p=>p.summary.on===on).map(p=>p.summary.p95)
      return {on,times,range:Math.max(...times)-Math.min(...times)}
    })
  }
  const moments=process.env.MOMENTS?process.env.MOMENTS.split(',').map(Number):[0,2,5]
  for(const idx of (process.env.SHOTS||'0123').split('').map(Number)){
    for(const t of moments){
      const samples=[]
      for(const on of process.env.ONLY?[process.env.ONLY==='B']:[false,true]){
        const info=await frame(idx,t,on,1/60)
        const id=root+'-'+idx+'-'+String(t).replace('.','_')+'-'+(on?'B':'A')
        assert.deepEqual(info.issues,[])
        assert.equal(info.err,0)
        assert.deepEqual(info.res,[width,height])
        samples.push(info)
        console.log(id,info.tri,info.calls,info.MB.toFixed(2))
        await snap(id)
        stats.frames.push({id,on,...info})
        await write()
      }
      if(samples.length===2){
        const [a,b]=samples
        for(const k of ['eye','target','res','phase','focus','mouth','hour','calls','shot','t'])assert.deepEqual(a[k],b[k],k)
        if(['Low','Medium','Potato'].includes(preset))assert.equal(a.tri,b.tri)
        else assert.ok(a.tri<b.tri)
      }
    }
  }
  assert.equal(requests.some(p=>p.endsWith('.ogg')),false)
  stats.errors=errors;stats.warnings=warnings
  assert.deepEqual(errors,[])
  await write()
}finally{await close()}
