import test from 'node:test'
import assert from 'node:assert/strict'
import {PRESETS,AutoScale,estimateRefresh,tuneLaptop,isFastRTX,wantsMSAA,wantsFXAA,recommend,preferences} from '../src/core/config.js'
import {photoBytes,photoNames,photoOrder} from '../src/render/photographs.js'
import {leafResolution} from '../src/render/canopy.js'
import {GPUTime} from '../src/render/timings.js'
import {readFile} from 'node:fs/promises'

test('Laptop actions retain save preferences and do not alter Chromebook presets',()=>{
  const before=JSON.stringify(PRESETS)
  const cfg={...PRESETS.Low,volume:0,subtitleLanguage:'nl',autoSave:true}
  assert.equal(isFastRTX('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU Direct3D11)'),true)
  assert.equal(isFastRTX('Intel UHD Graphics 720'),false)
  assert.equal(isFastRTX('RTX 4060 Ti'),false)
  assert.equal(tuneLaptop(cfg,'constructor'),false)
  assert.equal(tuneLaptop(cfg,'fast'),true)
  assert.equal(cfg.backend,'WebGPU')
  assert.equal(cfg.limit,144)
  assert.equal(cfg.goal,144)
  assert.equal(cfg.preset,'Custom')
  assert.equal(cfg.volume,0)
  assert.equal(cfg.subtitleLanguage,'nl')
  assert.equal(cfg.autoSave,true)
  tuneLaptop(cfg,'half')
  assert.equal(cfg.limit,72)
  assert.equal(cfg.goal,72)
  tuneLaptop(cfg,'max')
  assert.equal(cfg.scale,100)
  assert.equal(cfg.dynamic,false)
  assert.equal(cfg.limit,0)
  assert.equal(wantsFXAA(cfg.aa)&&wantsMSAA(cfg.aa),true)
  assert.equal(wantsFXAA('Off')||wantsMSAA('SSAA'),false)
  recommend(cfg,{preset:'Ultra',fastRTX:true})
  assert.equal(cfg.goal,144)
  recommend(cfg,{preset:'Low'})
  assert.equal(cfg.goal,30)
  assert.equal(cfg.scans,0)
  assert.equal(JSON.stringify(PRESETS),before)
})
test('Refresh budget uses a stable rAF cluster and tolerates occasional missed frames',()=>{
  for(const hz of [60,72,90,120,144,165,240]){
    const time=1000/hz,frames=Array.from({length:36},(_,i)=>(i%7?time:time*2)+Math.sin(i)*.08)
    assert.equal(estimateRefresh(frames),hz)
  }
  assert.equal(estimateRefresh([]),null)
  assert.equal(estimateRefresh([16.7,16.9,17.1]),null)
  assert.equal(estimateRefresh(Array.from({length:36},(_,i)=>i+5)),null)
  const governor=new AutoScale({...PRESETS.Ultra,goal:144},{refresh:60})
  for(let i=0;i<500;i++)governor.sample(1/60)
  assert.equal(governor.scale,1)
  for(let i=0;i<240;i++)governor.sample(1/34)
  assert.ok(governor.scale<1)
})
test('Photo layer indices, transfer tiers and memory accounting match the shipped metadata',async()=>{
  const info=JSON.parse(await readFile('tools/textures/photo-layers.json','utf8'))
  assert.deepEqual(info.map(x=>x.id),photoNames)
  assert.deepEqual(photoOrder.slice().sort((x,y)=>x-y),info.map(x=>x.index))
  for(const [id,p] of Object.entries(PRESETS)){
    if(id==='Potato'||id==='Low'){assert.equal(p.scans,0);assert.equal(leafResolution(p.detail),512)}
    else assert.ok(p.scans>0)
    if(p.scans){
       let bytes=0
       for(let n=p.scans;n>=1;n/=2)bytes+=n*n*8*info.length
       assert.equal(photoBytes(p.scans),bytes)
    }
  }
})
test('GPU timer keeps old readings out of new scenes and reports missing measurements honestly',()=>{
  const timer=new GPUTime({})
  assert.equal(timer.kind,null);assert.equal(timer.median(),null)
  timer.start(true);timer.finish()
  timer.report(2.2,0);timer.report(5.2,0);timer.report(3,0)
  assert.equal(timer.median(),3)
  timer.reset()
  for(const [ms,e] of [[15,0],[-1,1],[0,1],[Infinity,1],[NaN,1]])timer.report(ms,e)
  assert.equal(timer.median(),null)
  timer.report(8.799,1)
  assert.equal(timer.median(),8.8)
  timer.dispose()
})


test('Dynamic rendering scales through sustained multi-second stalls, leaving isolated spikes alone',()=>{
 const cfg={...PRESETS.Low}
 const a=new AutoScale(cfg),base=a.scale
 for(const span of [4,1/60,.97,1/60,30,.12,.17,.98,0,NaN,-.1])a.sample(span)
 assert.equal(a.scale,base)
 for(let i=0;i<16;i++)a.sample(1.7)
 assert.ok(a.scale>=.36&&a.scale<=base*.56)
 for(let i=0;i<12000;i++)a.sample(.016)
 assert.equal(a.scale,base)
 const b=new AutoScale({...cfg,dynamic:false})
 for(let i=0;i<20;i++)b.sample(1.7)
 assert.equal(b.scale,base)
})


test('Upgrading an earlier save keeps the chosen preset even on another class of device',()=>{
 const mm=Object.getOwnPropertyDescriptor(globalThis,'matchMedia')
 const ls=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 let previous={}
 try{
    Object.defineProperty(globalThis,'matchMedia',{configurable:true,value:()=>({matches:false})})
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(previous)}})
    for(const preset of ['Low','High','Cinematic','Custom']){
       previous={preset,autoQuality:false,autoSave:false,volume:9,subtitles:false}
       for(const adapter of ['Potato','Ultra']){
          const cfg=preferences({preset:adapter})
          assert.equal(cfg.probe,PRESETS[preset]?.probe??0)
          assert.equal(cfg.scans,PRESETS[preset]?.scans??0)
          assert.equal(cfg.subtitles,false)
          assert.equal(cfg.autoSave,false)
          assert.equal(cfg.volume,9)
       }
    }
    previous={preset:'Custom',probe:192,scans:512}
    assert.equal(preferences({preset:'Low'}).probe,192)
    assert.equal(preferences({preset:'Low'}).scans,512)
 }finally{
   if(mm)Object.defineProperty(globalThis,'matchMedia',mm);else delete globalThis.matchMedia
   if(ls)Object.defineProperty(globalThis,'localStorage',ls);else delete globalThis.localStorage
 }
})

