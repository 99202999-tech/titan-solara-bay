import {halSpot,tripodMark,halDirection,poseHeight,readyToPose} from '../game/pier.js'
import {ease,transform,PI} from '../core/math.js'
import {MAIN,CAST} from './batch.js'

const amber=0xffc460
// The farewell lights are real bulbs on the wheel. Their reveal is driven by
// the same ride clock as the voice recording, even when the game is paused.
function farewell(m,ride){
 const age=m.time-ride.start
 const glow=ease(8,12,age)*(1-ease(40,52,age))
 if(!glow)return
 const bulb=m.get('farewell-bulb',g=>g.ellipsoid([0,0,0],[.174,.174,.174],6,3,amber,4))
 const a=m.time*.117
 for(let i=0;i<80;i++){
   const angle=i*Math.PI/40+a,y=30.15+23*Math.sin(angle),z=899-23*Math.cos(angle)
   const phase=age*.62+angle
   if(m.r.cfg.reduced||i<glow*81)for(const d of [-1,1]){
     const x=-360+1.55*d
     m.r.batch.place(bulb,x,y,z,0,glow,MAIN)
     if(i%2===0)m.glow(x,y,z,3.8,amber,glow*(.46+.24*Math.cos(phase)))
   }
 }
}
// The Alba body is mounted on Hal's own tripod. Its actual nodal point
// supplies the starting photo camera. Hide only that prop inside the lens.
function printCamera(m,sim,cam,dist){
 const {x,z,yaw,pitch}=tripodMark
 if(dist>66||cam.souvenir)return
 const kit=m.props.request('hal')
 if(!kit)return
 const y=sim.floorAt(x,z),rot=PI-yaw
 const batch=m.r.batch
 batch.place(kit.stand,x,y,z,rot,1,MAIN|CAST)
 const ax=x+.58,az=z+.17
 batch.place(kit.leather,ax,sim.floorAt(ax,az),az,.3-yaw,1,MAIN|CAST)
 m.flat(x,y+.028,z,1.08,1.13,40,0x211423,.42,yaw)
 m.flat(ax,sim.floorAt(ax,az)+.024,az,.52,.368,40,0x211423,.69,yaw-.3)
 if(dist>31)return
 const parts=m.props.request('camera')
 if(!parts)return
 const root=transform(x,y+.99,z,-pitch,rot,0)
 m.local(parts.camera,root,0,0,0,0,0,0,1,MAIN|CAST)
 m.local(parts.flash,root,0,.0425,0,0,0,0,1,MAIN|CAST)
 m.local(parts.lens,root,.002,-.006,.019,0,0,0,1,MAIN|CAST)
}
export function drawRetirement(m,sim,cam){
 const state=sim.save?.pier
 if(!state)return
 if(sim.ride?.dedication)farewell(m,sim.ride)
 if(state.stamps!==63||state.complete)return
 const {x,z}=halSpot
 const [a,,c]=cam.eye
 const dist=Math.hypot(x-a,z-c)
 if(dist>100)return
 printCamera(m,sim,cam,dist)
 const posing=readyToPose(sim)
 const dir=halDirection(sim),ground=poseHeight(sim)
 const action=posing?'toes':state.photo?'wave':dist<16?'look':'idle'
 const actor={x,z,y:ground,ground,dir,principal:true,style:5,accent:0x2559a9,action,phase:sim.time*1.14,speed:0}
 if(sim.pierVoice?.index===6){
    actor.speaking=sim.pierVoice.speaking;actor.mouth=sim.pierVoice.mouth
 }
 m.person(actor,dist<15)
}

