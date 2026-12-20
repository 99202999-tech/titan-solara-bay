// A fixed animation time for comparing the same 3D shot across settings.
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
window.dailies=async(preset,gpu,portraits=false,aa='')=>{
 const hw=probe(),cfg=preferences(hw,true)
 applyPreset(cfg,preset)
 if(aa)cfg.aa=aa
 cfg.portraits=portraits;cfg.dynamic=false;cfg.scale=100;cfg.backend=gpu?'WebGPU':'WebGL 2'
 const issues=[]
 const r=await Renderer.create(document.getElementById('scene'),cfg,hw,msg=>{issues.push(msg);console.error(msg)})
 await r.backend.trees.ready; if(r.backend.trees.error)throw Error(r.backend.trees.error)
 await r.photos.ready;if(r.photos.problems.length)throw Error(r.photos.problems.join(', '))
 await r.surfaces.ready;if(r.surfaces.error)throw Error(r.surfaces.error)
 const s=new Stream(r)
 await s.boot()
 const models=new Models(r,s)
 const fx=new Effects()
 document.getElementById('home').hidden=true
 const save=fresh()
 save.intro=true;save.choices={trust:'rafa',chair:'invite',isa:'witness',ending:'open'}
 const sim=new Simulation(s,cfg,save)
 sim.drawExtras=(models,c)=>fx.draw(models,sim,c,1/60)
 for(const n of ['arcade','rescue','camera','horizonte','radio','stage','studio'])models.props.request(n)
 await Promise.all([...models.props.pending.values()])
 if(models.props.loaded.size<7)throw Error('Missing props')
 let last=''
 window.rush=async(id,shot,h,style,mouth,at)=>{
    const stage=story.flatMap(j=>j.steps).find(st=>st.id===id)
    const scene=scenes[id]
    const line=Number.isFinite(+shot)?scene.lines[+shot]:scene.lines.find(l=>l.shot===shot)||{who:'alex',shot}
    sim.player.style=style;sim.player.accent=null
    sim.time=46.62
    const frame=new ShotList(sim,stage)
    if(portraits){
      await models.prepareCast(frame.actors,stage)
      if(cfg.detail>=1.28)for(const {style} of frame.actors)if([0,9,12].includes(style)&&!models.fitted.has(style))throw Error('Missing Blender costume '+style)
      if(models.portraits.problem)throw Error(models.portraits.problem)
    }
    frame.cut(line)
    frame.playing=true
    const cam=frame.sample(at,mouth,innerWidth/innerHeight)
    sim.weather={hour:h,rain:0,cloud:.22,mist:0}
    const loc=line.shot==='wheel'?'wheel':id
    if(last!==loc){
       fx.reset()
       await s.warm(cam.eye[0],cam.eye[2],{timeout:60000,settle:true})
       last=loc
    }
    r.frames=0
    models.draw(sim,cam,1/60)
    if(r.backend.device)await r.backend.device.queue.onSubmittedWorkDone()
    return {outfits:[...models.fitted],scans:r.photos.loaded,samples:r.backend.msaa?4:1,targetMiB:+(r.backend.targetBytes/1048576).toFixed(2),portraits:models.portraits.queue.length,fov:cam.fov,near:cam.near,eye:cam.eye.map(v=>+v.toFixed(2)),focus:+cam.focus.toFixed(2),issues,tri:r.batch.triangles,
         err:r.backend.gl?.getError(),calls:r.backend.calls,MB:+(r.backend.ram/1e6).toFixed(2)}
 }
 return r.backend.name
}
