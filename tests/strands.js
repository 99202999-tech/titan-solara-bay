// An isolated comparison in the production renderer. No microphone or dialogue
// files are involved. All passes use the same head, jaw and camera transforms.
import {Renderer} from '../src/render/renderer.js'
import {Stream} from '../src/world/stream.js'
import {Models} from '../src/render/models.js'
import {Effects} from '../src/render/effects.js'
import {probe,preferences,applyPreset} from '../src/core/config.js'
import {fresh} from '../src/game/profile.js'
import {story} from '../src/game/story.js'
import {Simulation} from '../src/game/game.js'
import {ShotList} from '../src/game/shots.js'
import {scenes} from '../src/game/cinema.js'
const wait=t=>new Promise(ok=>setTimeout(ok,t))
const next=()=>new Promise(ok=>requestAnimationFrame(ok))
const names=['close','face','close','face']
const hours=[17.51,17.51,22,22]
const stage=story[0].steps.find(q=>q.id==='pier')
window.strandTest=async(gpu,preset,style=0)=>{
  const t0=performance.now(),hw=probe(),cfg=preferences(hw,true)
  applyPreset(cfg,preset)
  Object.assign(cfg,{dynamic:false,scale:100,reduced:false,backend:gpu?'WebGPU':'WebGL 2',fineHair:false})
  const issues=[]
  const renderer=await Renderer.create(document.getElementById('scene'),cfg,hw,msg=>{issues.push(msg);console.error(msg)})
  await renderer.surfaces.ready
  await Promise.all([renderer.photos.ready,renderer.backend.trees.ready])
  if(renderer.surfaces.error)throw Error(renderer.surfaces.error)
  const {backend}=renderer,scene=new Stream(renderer)
  await scene.boot()
  const models=new Models(renderer,scene)
  await Promise.all([models.palmLoad,models.forestLoad])
  const sim=new Simulation(scene,cfg,{...fresh(),intro:true})
  const fx=new Effects()
  sim.drawExtras=(models,c)=>fx.draw(models,sim,c,1/60)
  sim.player.style=style;sim.player.accent=null
  document.getElementById('home').hidden=true
  await Promise.all([scene.warm(stage.x,stage.z),models.props.loadScene(stage)])
  while(scene.busy||scene.uploads.length||scene.queue.length){
     scene.accept(48)
     if(performance.now()-t0>90000)throw Error('World took too long to settle')
     await wait(14)
  }
  if(!models.props.loaded.has('horizonte'))throw Error('Missing recorder')
  const done=async()=>{
    if(backend.device)await backend.device.queue.onSubmittedWorkDone()
    else backend.gl.finish()
  }
  const prep=performance.now()-t0
  // Fixed jaw envelope. The callbacks in the live test read the real voices.
  function draw(idx,t,on,step=1/60){
    const shot=names[idx],hour=hours[idx]
    const mouth=Math.min(.91,Math.abs(.34+.23*Math.sin(13*t)+.21*Math.sin(21*t)+.099*Math.sin(26*t)))
    sim.time=46.62+t
    sim.weather={hour,rain:0,cloud:.22,mist:0}
    const frame=new ShotList(sim,stage)
    frame.cut(scenes.pier.lines.find(l=>l.shot===shot))
    frame.playing=true
    const cam=frame.sample(t,mouth,innerWidth/innerHeight)
    cfg.fineHair=on
    // Restore the previous camera transform analytically. Neither A nor B can
    // inherit motion blur from the other or from a previous camera cut.
    renderer.frames=0
    if(t>0){
      const prev=new ShotList(sim,stage)
      prev.cut(frame.line)
      renderer.begin(prev.sample(Math.max(0,t-step),mouth,innerWidth/innerHeight),sim.weather,sim.time-step,step)
      renderer.frames=1
    }
    fx.reset()
    models.draw(sim,cam,step)
    return {shot,hour,t,mouth,eye:cam.eye,target:cam.target,focus:cam.focus,phase:frame.actors.map(p=>p.phase),
      res:[renderer.w,renderer.h],tri:renderer.batch.triangles,calls:backend.calls,MB:backend.ram/1e6,
      issues,err:backend.gl?.getError()||0}
  }
  window.frameAt=async(...args)=>{
    const info=draw(...args)
    await done()
    return info
  }
  window.segment=async(on,duration=20)=>{
    // No implicit cap, screenshot or fence between frames. Count rAF intervals
    // only and report queue drain separately at segment end.
    fx.reset()
    let last=await next(),start=last,previous=-1
    const frames=[]
    while((last-start)/1000<duration){
      const progress=(last-start)*.001/duration*4
      const idx=Math.min(3,Math.floor(progress)),t=5*(progress-idx)
      if(idx!==previous){renderer.frames=0;previous=idx}
      const cpu=performance.now()
      const frame=draw(idx,t,on,Math.min(.2,Math.max(1/120,(frames.at(-1)?.ms||16.667)/1000)))
      const submit=performance.now()-cpu
      const stamp=await next()
      frames.push({idx,t,ms:stamp-last,submit,tri:frame.tri})
      last=stamp
    }
    const finish=performance.now()
    await done()
    return {on,frames,elapsed:last-start,drain:performance.now()-finish,issues}
  }
  return {renderer:backend.name,device:backend.deviceName||hw.gpu,hardware:hw,prep,version:navigator.userAgent,
          textures:cfg.textures,preset,w:renderer.w,h:renderer.h,scene:scene.upgrades.size}
}
