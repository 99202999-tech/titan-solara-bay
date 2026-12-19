import {Renderer} from '../src/render/renderer.js'
import {probe,preferences,applyPreset} from '../src/core/config.js'
import {vehicle,VEHICLES,wheel} from '../src/assets/vehicles.js'
import {plant} from '../src/assets/flora.js'
import {landmark} from '../src/assets/landmarks.js'
import {labelUV} from '../src/assets/labels.js'
import {ALL,MAIN} from '../src/render/batch.js'
import {transform} from '../src/core/math.js'
window.sceneTest=async(gpu,preset)=>{
 document.getElementById('home').hidden=true
 const hw=probe(),cfg=preferences(hw)
 applyPreset(cfg,preset)
 cfg.dynamic=false;cfg.scale=100;cfg.backend=gpu?'WebGPU':'WebGL 2'
 const issues=[]
 const r=await Renderer.create(document.getElementById('scene'),cfg,hw,msg=>{issues.push(msg);console.error(msg)})
 const hero=r.model(m=>{vehicle(m,'comet',0)})
 const tires=VEHICLES.comet.wheels.map((spec,i)=>r.model(m=>wheel(m,'comet',i)))
 const road=r.model(m=>{
   m.box(0,0,20,90,1,55,0x485166,17)
   for(let x=-42;x<44;x+=6)m.box(x,.512,-3,3,.016,.14,0xffbc47,18)
   m.box(0,.61,-6.8,90,.22,1.35,0xd4bb9d,26)
   for(let i=0;i<24;i++){
     let x=28*Math.sin(i*28),h=10+(i*11%21)
     m.box(x,h*.5-2,-63-i*8,6+i%3,h,6,0xc0ad9c,0)
     m.quad([x-3,0,-59.98-i*8],[x+3,0,-59.98-i*8],[x+3,h-2,-59.98-i*8],[x-3,h-2,-59.98-i*8],0xb8a499,19,[[0,0],[4,0],[4,h*.3],[0,h*.3]])
   }
   m.box(6,1.85,-6.7,3.8,1,.25,0x535164,2)
   m.quad([4.1,1.35,-6.55],[7.9,1.35,-6.55],[7.9,2.35,-6.55],[4.1,2.35,-6.55],0xffffff,21,labelUV(1))
 })
 const sea=r.model(m=>m.quad([-700,0,50],[700,0,50],[700,0,-700],[-700,0,-700],0x18aada,25,[[1,0],[1,0],[15,0],[15,0]]))
 const trees=[0,1,2].map(i=>r.model(m=>plant(m,'palm',0,i)))
 const bench=r.model(m=>landmark(m,'bench'))
 const render=(hour,wet)=>{
   const b=r.begin({eye:[5.5,2.44,6.8],target:[0,1.52,-.65],fov:48},{hour,rain:wet,cloud:wet?.76:.075},40,.016)
   b.world(road);b.world(sea,MAIN)
   b.place(hero,0,.51,0,0,1,ALL,0xff3624)
   for(const [i,[x,y,z]] of VEHICLES.comet.wheels.entries())b.place(tires[i],x,y+.51,z)
   for(let j=0;j<7;j++)b.place(trees[j%3],(j-3.5)*7,.47,-6.65,j,0.66)
   b.place(bench,1,.72,-6.4,Math.PI)
   r.end()
 }
 render(17.5,0)
 window.nextFrame=async(hour,wet=0)=>{
   render(hour,wet)
   if(r.backend.device)await r.backend.device.queue.onSubmittedWorkDone()
   return {issues,glError:r.backend.gl?.getError(),calls:r.backend.calls,tri:btoa(String(r.batch.triangles))}
 }
 if(r.backend.device)await r.backend.device.queue.onSubmittedWorkDone()
 return {backend:r.backend.name,warning:r.warning,issues,glError:r.backend.gl?.getError(),calls:r.backend.calls,tri:r.batch.triangles,compressed:!!r.backend.bc}
}
