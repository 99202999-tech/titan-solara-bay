import {angle,heading,distance,clamp,lerp,projectSegment} from '../src/core/math.js'
import {GARAGE} from '../src/game/vehicles.js'
import {restingInput} from '../src/game/game.js'

// A test driver that only produces the same inputs as the keyboard/gamepad.
// Start a race, call autoDriver(sim) once, then sim.update(readInput(), dt).
// The course, the clock, the traffic and the vehicle are read-only here.
function course(job){
 const points=[]
 let d=0
 for(let lap=0;lap<job.laps;lap++)for(const p of job.path){
   const prev=points.at(-1)
   if(prev&&distance(prev,p)<.01)continue
   if(prev)d+=distance(prev,p)
   points.push({...p,d})
 }
 for(let i=1;i<points.length-1;i++){
   const a=points[i-1],b=points[i],c=points[i+1]
   const theta=Math.abs(angle(heading(b,c)-heading(a,b)))
   // Estimate the turn radius from the sampled curve. Leave room to turn
   // inside a junction where two straight road segments meet at an angle.
   b.radius=theta>.44?Math.max(6,11/Math.tan(theta*.5)):.5*(distance(b,c)+distance(a,b))/Math.max(.0001,theta)
 }
 return points
}
function fly(v,ring){
 const error=angle(heading(v,ring)-v.dir)
 const distanceLeft=distance(v,ring)
 const dy=ring.y-v.y
 const lift=Math.abs(dy-v.vy*.24)>1?Math.sign(dy-v.vy*.24):0
 // Reserve enough time to change altitude as the ring draws near.
 const speed=Math.min(60,distanceLeft*.7,15+Math.max(0,distanceLeft-44)*15/Math.max(1,Math.abs(dy)))
 return {...restingInput,turn:clamp(error*1.72,-1,1),gas:clamp(speed/65)*clamp(1.34-Math.abs(error)*1.6),lift,jump:Math.abs(error)>.84}
}
function avoidBoats(sim,v,a,b,target){
 const length=distance(a,b)
 const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
 const hit=sim.walls.trace([v.x,.8,v.z],[v.x+dx*86,.8,v.z+dz*86],3).hit
 let nearest=Infinity,offset=0
 function consider(o,radius){
   const along=(o.x-v.x)*dx+(o.z-v.z)*dz
   if(along< -3||along>86||along>nearest)return
   const side=(o.z-a.z)*dx-(o.x-a.x)*dz
   if(Math.abs(side)>radius)return
   offset=(side>0?-1:1)*(radius+6-Math.abs(side))
   nearest=along
 }
 if(hit)consider(hit,Math.hypot(hit.w,hit.d)+2)
 for(const o of sim.vehicles)if(o!==v&&o.kind==='boat'&&!o.hidden)consider(o,6)
 target.x-=offset*dz;target.z+=offset*dx
}
export function autoDriver(sim){
 const job=sim.jobs.task
 if(!job?.race)throw Error('Start a race before creating the test driver')
 const path=course(job),config=GARAGE[job.key]
 let index=0
 return function readInput(){
   const v=sim.vehicle
   if(!v||sim.jobs.task!==job||sim.jobs.ready)return restingInput
   if(v.kind==='heli')return fly(v,sim.jobs.stage)
   const boat=v.kind==='boat',truck=v.kind==='truck',bike=v.kind==='moto'
   let best=Infinity,win=index,dist=0
   for(let q=Math.max(0,index-1);q<Math.min(path.length-1,index+5);q++){
     const a=path[q],b=path[q+1]
     const p=projectSegment(v.x,v.z,a,b)
     if(p.dist2<best){win=q;best=p.dist2;dist=lerp(a.d,b.d,p.t)}
   }
   index=win
   const speed=Math.max(0,v.speed)
   const grip=config.grip*(1-.22*sim.weather.rain)
   const lateral=(truck?15.6:bike?20:18.3)*grip
   const lock=Math.tan(.62*config.turn/(1+.046*speed))*speed/config.base
   const turnRate=boat?.83:Math.min(lock,bike?1.72:truck?1.24:1.48,lateral/Math.max(1,speed))
   let goal=boat?39:truck?36:57
   const brake=config.brake*(boat?.68:.61)*grip
   for(let k=index+1;k<path.length-1&&path[k].d<dist+285;k++){
     const p=path[k]
     const delta=Math.max(0,p.d-dist-8)
     const curve=boat?Math.max(16,Math.sqrt(Math.min(4500,14*p.radius))):Math.sqrt(lateral*.625*p.radius)
     goal=Math.min(goal,Math.sqrt(curve*curve+2*brake*delta))
   }
   // Pure pursuit aims far enough down the road to avoid oscillation.
   const look=(boat?17:7)+speed*(boat?.72:.64)
   let seg=index
   while(seg<path.length-2&&dist+look>path[seg+1].d)seg++
   const a=path[seg],b=path[seg+1]
   const alpha=clamp((dist+look-a.d)/(b.d-a.d))
   const target={x:lerp(a.x,b.x,alpha),z:lerp(a.z,b.z,alpha)}
   if(boat)avoidBoats(sim,v,a,b,target)
   const error=angle(heading(v,target)-v.dir)
   if(Math.abs(error)>.9)goal=Math.min(goal,boat?9:6)
   const curvature=2*Math.sin(error)/Math.max(2,distance(v,target))
   let turn=clamp(curvature*speed/Math.max(.15,turnRate),-1,1)
   if(Math.abs(error)>1.4)turn=Math.sign(error)
   const gas=clamp(.24+(goal-speed)*.61,-1,1)
   return {...restingInput,gas,turn}
 }
}
