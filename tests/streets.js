import {boardWheel,advanceWheel,wheelCamera,omega} from '../src/game/lucero.js'
import {Renderer} from '../src/render/renderer.js'
import {probe,preferences,applyPreset} from '../src/core/config.js'
import {Stream} from '../src/world/stream.js'
import {Models} from '../src/render/models.js'
import {localPoint} from '../src/core/math.js'
import {start} from '../src/world/geo.js'
window.initStreet=async(gpu,preset,aa)=>{
 const startAt=performance.now()
 const hw=probe(),cfg=preferences(hw)
 applyPreset(cfg,preset)
 if(aa)cfg.aa=aa
 cfg.dynamic=false;cfg.scale=100;cfg.backend=gpu?'WebGPU':'WebGL 2'
 const issues=[]
 const r=await Renderer.create(document.getElementById('scene'),cfg,hw,msg=>{issues.push(msg);console.error(msg)})
 const rendererTime=performance.now()
 await r.backend.trees.ready; if(r.backend.trees.error)throw Error(r.backend.trees.error)
 await r.photos.ready; if(r.photos.problems.length)throw Error(r.photos.problems.join(", "))
 await r.surfaces.ready; if(r.surfaces.error)throw Error(r.surfaces.error)
 const s=new Stream(r)
 await s.boot()
 const models=new Models(r,s)
 models.props.request('avenida')
 if(cfg.detail>=1){models.props.request('comet-dash');models.props.request('radio')}
 if(cfg.detail>1.08)models.props.request('vista')
 const [coastal,mountain]=await Promise.all([models.palmLoad,models.forestLoad,...models.props.pending.values()])
 if(!coastal||!mountain)throw Error('Missing palm or highland asset')
 if(cfg.detail>=1&&!models.props.loaded.has("comet-v1"))throw Error("C12 high detail model unavailable")
 const v={...start,y:5.09,key:'comet',paint:0xff3120}
 const sim={time:127,weather:{hour:17.52,rain:0,cloud:.1},vehicle:v,player:{style:0,dir:start.dir},vehicles:[v],people:[]}
 for(const p of s.plan.parking){
   sim.vehicles.push({...p,y:p.key==='jet'?0:s.terrain.ground(p.x,p.z,10)})
 }
 for(let i=0;i<18;i++)sim.people.push({x:206+i*4.77,z:i%2?705.6:735,y:i%2?5.21:5.12,action:'walk',dir:i%3?Math.PI*.5:-Math.PI*.5,phase:i,style:5+i%9,speed:1.55})
 const initial=performance.now(),defaultProbe=cfg.probe
 document.getElementById('home').hidden=true
 window.show=async({x=start.x,z=start.z,angle=-90,h=17.52,alt=0,rain=0,fov=64,key='comet',fp=false,patrol=0,probe,studio=false,back=6.9,lucero,pier,ride=false,angleAt=0}={})=>{
   cfg.probe=probe??defaultProbe
   sim.vehicles=sim.vehicles.filter(car=>!car.staged)
   sim.weather={hour:h,rain,cloud:.04+rain*.7,mist:0}
   const y=alt||s.terrain.ground(x,z,s.roads.nearest(x,z,16)?.y??10)
   const d=angle*Math.PI/180
   Object.assign(v,{x,y,z,dir:d,key,light:h>18||h<6})
   if(patrol)sim.vehicles.push({staged:true,x:x-Math.sin(d)*patrol,y,z:z+Math.cos(d)*patrol,dir:d,key:'patrol',paint:0x234576})
   let cam={first:fp,fov,eye:[x-Math.sin(d)*back,y+2.69,z+Math.cos(d)*back],target:[x+Math.sin(d)*4,y+1,z-Math.cos(d)*4]}

   if(studio){
     const eye=localPoint(v,-5.821,-6.869)
     const target=localPoint(v,0,-.152)
     cam={first:false,fov:18.85,eye:[eye.x,y+1.936,eye.z],target:[target.x,y+.493,target.z]}
   }
   if(fp)cam={first:true,fov:66,near:.045,eye:[x+.055,y+1.009,z+.395],target:[x-8,y+.41,z+.395]}
   sim.ride=null
   sim.time=127
   if(lucero||ride){
      if(cfg.detail>=1){
        models.props.request('lucero')
        await models.props.pending.get('lucero')
        if(!models.props.loaded.has('lucero'))throw Error('Missing wheel')
      }
      if(ride){
        const q=sim.ride=boardWheel(0)
        sim.time=angleAt/omega
        advanceWheel(q,sim.time)
        q.exterior=ride==='outside'
        cam=wheelCamera(q,d,-.116,1)
      }else cam={eye:lucero,target:[-360,29,899],fov,near:.06}
      x=-360;z=899
   }
   if(pier){
      if(cfg.detail>=.92){
         const assets=['lucero','pier','market']
         for(const id of assets)models.props.request(id)
         await Promise.all([...models.props.pending.values()])
         for(const id of assets)if(!models.props.loaded.has(id))throw Error('Missing '+id)
      }
      cam={eye:pier.slice(0,3),target:pier.slice(3),fov,near:.06}
      x=pier[0];z=pier[2]
   }
   await s.warm(x,z,{timeout:60000,settle:true})
   r.frames=0
   const before=performance.now()
   models.draw(sim,cam,0)
   if(r.backend.device)await r.backend.device.queue.onSubmittedWorkDone()
   return {sides:r.probe.faces.length,chunks:s.active,decor:models.used,culled:s.occluded,backend:r.backend.name,warning:r.warning,issues,glError:r.backend.gl?.getError(),calls:r.backend.calls,tri:r.batch.triangles,buffers:r.backend.ram/1e6,submit:performance.now()-before}
 }
 window.world={r,s,models,sim}
 return {base:s.base.size,baseMB:s.bytes/1e6,rendererMS:rendererTime-startAt,creationMS:initial-rendererTime}
}
