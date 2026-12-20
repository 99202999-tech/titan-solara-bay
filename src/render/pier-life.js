import {halSpot,halDirection,poseHeight,readyToPose} from '../game/pier.js'
import {ease} from '../core/math.js'
import {MAIN} from './batch.js'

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
export function drawRetirement(m,sim,cam){
 const state=sim.save?.pier
 if(!state)return
 if(sim.ride?.dedication)farewell(m,sim.ride)
 if(state.stamps!==63||state.complete)return
 const {x,z}=halSpot
 const [a,,c]=cam.eye
 const dist=Math.hypot(x-a,z-c)
 if(dist>100)return
 const posing=readyToPose(sim)
 const dir=halDirection(sim),ground=poseHeight(sim)
 const action=posing?'toes':state.photo?'wave':dist<16?'look':'idle'
 const actor={x,z,y:ground,ground,dir,style:5,accent:0x2559a9,action,phase:sim.time*1.14,speed:0}
 m.person(actor,dist<15)
}

