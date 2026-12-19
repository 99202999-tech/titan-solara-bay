// Standalone visual regressions for dynamic effects. Build the game first,
// then run node tests/effects.mjs [preset] [scene ...].
// GPU=1 selects WebGPU. The default is WebGL 2.
// Set PROVE_PIXELS=1 to compare every scene against a frozen, effect-free
// frame. By default the script does this for key scenes and safety checks.
// The CPU stress sweep prepares effect instances only, without drawing a
// world or issuing GPU draw calls. It is not a game FPS benchmark.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {PNG} from 'pngjs'
import {testBrowser} from './browser.mjs'

const source=String.raw`
import {Renderer} from './src/render/renderer.js'
import {Models} from './src/render/models.js'
import {Effects} from './src/render/effects.js'
import {probe,preferences,applyPreset,PRESETS} from './src/core/config.js'
import {Stream} from './src/world/stream.js'
import {Simulation,restingInput} from './src/game/game.js'
import {Camera} from './src/game/camera.js'
import {fresh} from './src/game/profile.js'
import {transform} from './src/core/math.js'

window.prepareFX=async (gpu,preset)=>{
 const cfg=preferences(probe())
 if(!PRESETS[preset])throw Error('Unknown preset '+preset)
 applyPreset(cfg,preset)
 Object.assign(cfg,{dynamic:false,scale:100,backend:gpu?'WebGPU':'WebGL 2',traffic:0,people:0})
 const renderer=await Renderer.create(document.querySelector('#scene'),cfg,probe(),console.error)
 const stream=new Stream(renderer)
 await stream.boot()
 const models=new Models(renderer,stream)
 const fx=new Effects()
 const sim=new Simulation(stream,cfg,fresh('sandbox'))
 const camera=new Camera(cfg)
 let dt=1/60,len,calls
 document.querySelector('#home').hidden=true
 sim.drawExtras=(models,cam)=>{
    const l=renderer.batch.length,d=renderer.batch.draws.length
    fx.draw(models,sim,cam,dt)
    len=renderer.batch.length-l;calls=renderer.batch.draws.length-d
 }
 const setup=async(options,warm=false)=>{
   const {x=220,z=714.4,key='comet',speed=0,altitude=0,heading=-90,weather='clear',
     hour=16,slip=0,boost=false,damage=0,spin=0,drop=0,angle=0,pitch,zoom,first=false,particles,reduced=false,flashes=true}=options
   fx.reset()
   cfg.reduced=reduced;cfg.flashes=flashes
   cfg.particles=particles??PRESETS[preset].particles
   sim.weather.change(weather,true)
   sim.weather.hour=hour;sim.weather.flash=0
   sim.moveTo(key,{x,z,dir:heading*Math.PI/180})
   const o=sim.focus
   o.y+=altitude
   const dir=o.dir+angle*Math.PI/180
   Object.assign(o,{speed,slip,boosting:boost,damage,rotorSpeed:spin,rotor:1.75,
     vx:Math.sin(dir)*speed,vz:-Math.cos(dir)*speed,vy:drop,rpm:.82,model:transform()})
   if(o.swimming)o.y=0
   if(key)o.light=hour>18||hour<6||sim.weather.rain>.3
   o.action=o.swimming?'swim':'run'
   sim.first=first
   camera.reset(sim)
   camera.yaw+=options.orbit||0
   camera.pitch=pitch??camera.pitch
   camera.manual=999
   if(zoom)camera.zoom=zoom
   sim.time=0
   if(warm)await stream.warm(x,z)
   return o
 }
 const frame=(o,x,z,sec)=>{
    o.x=x;o.z=z;o.phase=sec*4.8
    sim.time=sec
    if(sim.vehicle)transform(x,o.y,z,o.pitch,-o.dir,o.roll,1,1,1,o.model)
    if(o.kind==='car'||o.kind==='moto'||o.kind==='truck')o.road=sim.roads.nearest(x,z,16)
    const cam=camera.calculate(sim,dt,restingInput)
    renderer.begin(cam,sim.weather,sec,dt)
    fx.draw(models,sim,cam,dt)
    return cam
 }
 window.fxStress=async scenarios=>{
   const samples=[]
   let maxInstances=0,maxCalls=0,maxParticles=0,maxTracks=0,checked=0
   for(const scene of scenarios){
     const o=await setup({...scene,particles:200})
     const {x,z}=o
     const n=360
     const ids=fx.particles.slice()
     const before=performance.now()
     for(let j=0;j<n;j++){
       if(j%21===0)fx.impact({x:o.x,y:o.y,z:o.z,force:28})
       frame(o,x+o.vx*(j/60%1),z+o.vz*(j/60%1),j/60)
       const b=renderer.batch
       b.finish()
       maxInstances=Math.max(maxInstances,b.length-1)
       maxCalls=Math.max(maxCalls,b.draws.length)
       maxParticles=Math.max(maxParticles,fx.count)
       maxTracks=Math.max(maxTracks,fx.trackCount)
       if(j%60===42||j===n-1){
         checked++
         for(let k=0;k<b.length;k++)for(let a=0;a<16;a++){
           // Slots 12 and 13 are four packed 8-bit values each.
           if(a!==12&&a!==13&&!Number.isFinite(b.f[16*k+a]))throw Error('Nonfinite instance transform')
         }
       }
     }
     if(ids.some(p=>!fx.particles.includes(p)))throw Error('Effects pool grew')
     samples.push((performance.now()-before)/n)
     // Freeze the visual state for a photo. Camera and simulation stay put.
     dt=0
     const snap=()=>{
       frame(o,o.x,o.z,sim.time)
       return renderer.batch.finish().slice()
     }
     const a=snap(),b=snap()
     dt=1/60
     if(a.length!==b.length||a.some((val,i)=>b[i]!==val))throw Error('Effects changed during photo pause')
     cfg.particles=0
     frame(o,x,z,0)
     if(fx.count||fx.trackCount||renderer.batch.length!==1)throw Error('Effects stayed active at zero quality')
   }
   return {ticks:scenarios.length*360,checked,maxInstances,maxCalls,maxParticles,maxTracks,samples}
 }
 window.fxDrive=async ()=>{
   await setup({particles:150})
   const stats={boostTicks:0,smoke:0,skidMarks:0,airspray:0,boatfoam:0,swim:0}
   const ride=(input,n)=>{
     for(let i=0;i<n;i++){
        sim.update({...restingInput,...input},dt)
        const o=sim.focus
        frame(o,o.x,o.z,sim.time)
        stats.boostTicks+=o.boosting?1:0
        if(o.slip>.3)stats.smoke=Math.max(stats.smoke,fx.count)
        stats.skidMarks=Math.max(stats.skidMarks,fx.trackCount)
        if(o.kind==='heli')stats.airspray=Math.max(stats.airspray,fx.count)
        if(o.kind==='boat')stats.boatfoam=Math.max(stats.boatfoam,fx.count)
        if(o.swimming)stats.swim=Math.max(stats.swim,fx.count)
     }
   }
   ride({gas:1,sprint:true},87)
   ride({gas:1,jump:true,turn:.61},27)
   await setup({key:'heli',x:2290,z:226,heading:0,particles:150})
   ride({lift:1},96)
   await setup({key:'jet',x:720,z:1050,particles:150})
   ride({gas:1,sprint:true},240)
   await setup({key:null,x:407,z:865,particles:150})
   ride({gas:1,yaw:-Math.PI/2,sprint:true},96)
   const sat=await setup({speed:36,slip:1,weather:'storm',particles:200,boost:true})
   dt=.1
   stats.peak=0
   for(let j=0;j<20;j++){
     for(let i=0;i<5;i++)fx.impact({x:sat.x,y:sat.y,z:sat.z,force:30})
     frame(sat,sat.x-1.6,sat.z,j*dt)
     stats.peak=Math.max(stats.peak,fx.count)
   }
   dt=1/60
   fx.reset()
   if(fx.count||fx.trackCount||fx.hitCount)throw Error('Effects survived reset')
   return stats
 }
 window.fxShow=async options=>{
   const o=await setup(options,true)
   const {x,z}=o
   const count=options.count||100
   for(let j=1;j<count;j++){
      frame(o,x+o.vx*(j-count)*dt,z+o.vz*(j-count)*dt,j*dt)
   }
   o.x=x;o.z=z;sim.time=count*dt
   if(options.hit)fx.impact({force:options.hit,x,y:o.y,z})
   sim.weather.flash=options.flash||0
   const cameraState=camera.calculate(sim,dt,restingInput)
   renderer.frames=0
   models.draw(sim,cameraState,dt)
   if(options.hit)for(let k=0;k<8;k++)frame(o,x,z,sim.time+dt)
   if(options.hit)models.draw(sim,cameraState,dt)
   if(renderer.backend.device)await renderer.backend.device.queue.onSubmittedWorkDone()
   window.fxQuiet=async()=>{
      const saved=sim.drawExtras,accept=stream.accept
      stream.accept=()=>{}
      sim.drawExtras=null
      renderer.frames=0
      try{
        models.draw(sim,cameraState,dt)
        if(renderer.backend.device)await renderer.backend.device.queue.onSubmittedWorkDone()
      }finally{
        sim.drawExtras=saved
        stream.accept=accept
      }
   }
   return {backend:renderer.backend.name,len,calls,particles:fx.count,tracks:fx.trackCount,quality:cfg.particles,
     first:cameraState.first,sheltered:fx.sheltered,y:o.y,glError:renderer.backend.gl?.getError()}
 }
 return {backend:renderer.backend.name,warning:renderer.warning}
}
`
const script=(await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'iife'})).outputFiles[0].text
const preset=process.argv[2]||'Medium',gpu=!!process.env.GPU
const shots={
 spawn:{x:280,hour:17.44},nitro:{speed:34,boost:true},bike:{speed:28,boost:true,key:'moto',orbit:.38},
 sun:{x:-1120,z:946,key:'jet',speed:22,hour:17.59,heading:-82},
 haze:{x:-1138,z:-1594,hour:9,heading:-18,weather:'mist',speed:10},
 skid:{speed:22,angle:16,slip:.96,pitch:-.39},sand:{z:767,speed:14,key:'dune',hour:12.5,pitch:-.34},
 hits:{hit:25,damage:.82,orbit:1.52},rain:{speed:23,weather:'rain',hour:14},
 downpour:{x:4,z:330,heading:0,weather:'storm',hour:21,speed:22},
 flash:{x:110,z:787,heading:180,weather:'storm',hour:19,flash:.12},
 dim:{x:110,z:787,heading:180,weather:'storm',hour:19,flash:.12,flashes:false},
 cover:{x:3,z:-1690,heading:0,weather:'storm',hour:13},
 inside:{x:300,z:674,key:null,first:true,weather:'storm',hour:13},
 jet:{x:710,z:1040,key:'jet',speed:28,hour:14,pitch:-.38},
 captain:{x:710,z:1040,key:'jet',speed:30,hour:15,first:true},
 gale:{x:710,z:1040,key:'jet',speed:30,hour:16,weather:'storm',first:true},
 wake:{x:710,z:1040,key:'jet',speed:23,hour:15,pitch:-.62,orbit:1.93,zoom:1.54},
 swimmer:{x:407,z:865,key:null,speed:4,hour:14,pitch:-.42,heading:0},
 heli:{x:2290,z:226,key:'heli',spin:1,altitude:2.1,hour:16,pitch:-.44},
 pilot:{x:2290,z:226,key:'heli',spin:1,altitude:2.1,hour:16,first:true},
 clouds:{x:-559,z:-1645,key:'heli',spin:1,altitude:160,hour:7.25,heading:39,first:true,weather:'mist'},
 squall:{x:34,z:373,key:'heli',spin:1,altitude:52,hour:18.7,heading:30,first:true,weather:'storm'},
 wash:{x:635,z:960,key:'heli',spin:1,altitude:2.6,hour:11,pitch:-.49},
 forest:{x:-1138,z:-1594,hour:21,heading:-18},
 fp:{speed:28,weather:'rain',hour:14,first:true},
 truck:{speed:21,key:'freight',weather:'storm',hour:17,first:true,count:27},
 storm:{speed:32,weather:'storm',hour:17,first:true,count:27},
 calm:{speed:32,weather:'storm',hour:17,first:true,count:27,reduced:true},
 shore:{x:390,z:813,key:null,speed:2.1,hour:14,pitch:-.39,heading:171},
 gulls:{x:214,z:761.5,key:'heli',altitude:10.1,hour:15,pitch:.124,heading:0,zoom:.78},
 off:{speed:31,boost:true,weather:'storm',particles:0}
}
const {page,go,snap,errors,close}=await testBrowser({gpu,width:Number(process.env.WIDTH)||1152,height:Number(process.env.HEIGHT)||648})
try{
 await page.route(/\/main\.js(?:\?.*)?$/,route=>route.fulfill({contentType:'application/javascript',body:script}))
 await go()
 const init=await page.evaluate(([gpu,preset])=>window.prepareFX(gpu,preset),[gpu,preset])
 console.log(init)
 assert.equal(init.backend,gpu?'WebGPU':'WebGL 2')
 if(!process.env.NO_STRESS){
   const stress=await page.evaluate(data=>window.fxStress(data),Object.values(shots))
   console.log(stress)
   assert.ok(stress.maxInstances<2200)
   assert.ok(stress.maxCalls<=13)
   assert.ok(stress.maxParticles<=832)
   assert.ok(stress.maxTracks<=336)
   const driving=await page.evaluate(()=>window.fxDrive())
   console.log('simulation',driving)
   for(const [key,value] of Object.entries(driving))assert.ok(value>0,key)
   assert.equal(driving.peak,832)
 }
 for(const name of (process.argv.length>3?process.argv.slice(3):Object.keys(shots))){
    assert.ok(Object.hasOwn(shots,name))
    const result=await page.evaluate(scene=>window.fxShow(scene),shots[name])
    console.log(name,result)
    assert.ok(!result.glError)
    if(name==='off')assert.equal(result.len,0)
    if(['cover','inside'].includes(name))assert.ok(result.sheltered&&result.len===0)
    if(name==='skid'&&result.quality)assert.ok(result.tracks>2)
    if(shots[name].first)assert.ok(result.first)
    const empty=!result.quality||['cover','inside','off'].includes(name)
    if(!empty)assert.ok(result.len>0)
    const shot=await snap('fx-'+preset+(gpu?'-gpu':'')+'-'+name)
    if(process.env.PROVE_PIXELS||empty||['skid','wake','storm','nitro'].includes(name)){
       await page.evaluate(()=>window.fxQuiet())
       const a=PNG.sync.read(shot).data,b=PNG.sync.read(await page.screenshot()).data
       let changed=0
       for(let i=0;i<a.length;i+=4){
         if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>18)changed++
       }
       console.log('pixels',name,changed)
       if(empty)assert.equal(changed,0,name)
       else assert.ok(changed>0,name)
    }
 }
 assert.deepEqual(errors,[])
} finally{await close()}
