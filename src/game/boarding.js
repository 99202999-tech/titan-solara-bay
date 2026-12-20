// An explicit, reversible hand-off between walking and driving. Coordinates in
// the door models are local (+X to the right, -Z forward), in metres.
import {angle,clamp,d2,distance,ease,heading,lerp,localPoint,transform,apply,TAU} from '../core/math.js'
import {dismount} from '../assets/people-boarding.js'
import {VEHICLES,doorSpec} from '../assets/vehicles.js'
import {spawnVehicle,stock,stop} from './vehicles.js'

function free(sim,car,p,y,r=.41){
 if(sim.walls.circle(p.x,p.z,y+.08,r,1.78))return false
 for(const t of sim.vehicles){
   if(t===car||t.hidden||d2(t,p)>36)continue
   const info=VEHICLES[t.key]
   if(y>t.y+info.height+.05||t.y>y+1.85)continue
   const dx=p.x-t.x,dz=p.z-t.z,c=Math.cos(t.dir),s=Math.sin(t.dir)
   if(Math.abs(dx*c+dz*s)<info.width*.5+r&&Math.abs(dz*c-dx*s)<info.length*.5+r)return false
 }
 return true
}

function landing(sim,v,leaving){
 const p=sim.player,info=VEHICLES[v.key]
 const sideOfPlayer=(p.x-v.x)*Math.cos(v.dir)+(p.z-v.z)*Math.sin(v.dir)
 const preferred=leaving||sideOfPlayer<0?-1:1
 for(const offset of [0,.62,-.52,1.28,-1.34]){
   for(const side of [preferred,-preferred]){
     const door=doorSpec(v.key,side)
     const [right,,back]=door?.stand??[side*(info.width*.5+.91),0,info.kind==='heli'?-.72:0]
     const spot=localPoint(v,right,-back+offset)
     const h=sim.terrain.ground(spot.x,spot.z,v.y)
     const ground=Math.max(h,sim.walls.roof(spot.x,spot.z,v.y+(v.kind==='boat'?1.72:.69)))
     if(ground>v.y+1.8||v.kind!=='boat'&&ground<v.y-1.42||!free(sim,v,spot,ground))continue
     const y=Math.max(ground,0)
     // Do not jump a fence to get out, or open a door inside a wall.
     const edge=localPoint(v,side*(info.width*.42),-back*.63)
     if(sim.walls.trace([edge.x,v.y+.94,edge.z],[spot.x,y+.94,spot.z],.14).hit)continue
     if(door){
       const reach=localPoint(v,side*(info.width*.5+.81),-door.pivot[2]-.43)
       if(!free(sim,v,reach,Math.max(v.y,ground)+door.sill*.3,.26))continue
     }
     return {x:spot.x,z:spot.z,y,ground,side,door}
   }
 }
 return null
}

function doorPath(sim,car,spot){
 const p=sim.player,spec=VEHICLES[car.key]
 const nodes=[{x:p.x,y:p.y,z:p.z,at:0}]
 const s=Math.sin(car.dir),c=Math.cos(car.dir)
 const x=(p.x-car.x)*c+(p.z-car.z)*s,z=(p.z-car.z)*c-(p.x-car.x)*s
 if(spot.side*x<spec.width*.5+.26&&Math.abs(z)>.65){
    // Approach around the bumper instead of walking through the bonnet.
    const extra=Math.sign(z)*(spec.length*.5+.44)
    if(spot.side*x<0)nodes.push(localPoint(car,-spot.side*(spec.width*.5+.52),-extra))
    nodes.push(localPoint(car,spot.side*(spec.width*.5+.52),-extra))
 }
 nodes.push({...spot})
 let length=0
 for(let i=1;i<nodes.length;i++){
    const prev=nodes[i-1],a=nodes[i]
    if(a.y==null)a.y=Math.max(0,sim.terrain.ground(a.x,a.z,car.y))
    if(!free(sim,car,a,a.y,.28)||sim.walls.trace([prev.x,prev.y+.86,prev.z],[a.x,a.y+.86,a.z],.21).hit)return null
    length+=distance(prev,a);a.at=length
 }
 return {nodes,length}
}

function motion(t){
 const elapsed=t.elapsed-t.approach
 t.progress=clamp(elapsed/t.duration)
 t.outside=t.leaving?t.progress:1-t.progress
 const q=t.outside
 t.open=ease(.01,.29,q)*(1-ease(.75,.985,q))
 t.lift=clamp((q-.135)/.69)
 t.walking=elapsed<0
 t.playhead=(t.elapsed)/(t.approach+t.duration)
}

// Returns the temporary world-space avatar. It is the same articulated model as
// on foot. Only the root follows a spline. Hands, knees and torso are rig poses.
export function boardingPose(t,player){
 const {car:v,spot,side,door}=t
 const actor={...player,x:spot.x,y:spot.y,z:spot.z,ground:spot.ground,dir:v.dir,swimming:false}
 if(t.walking){
   const {nodes,length}=t.path
   const f=t.elapsed/t.approach
   const traveled=length*f
   let i=1
   while(i+1<nodes.length&&nodes[i].at<traveled)i++
   const a=nodes[i-1],b=nodes[i]
   const u=clamp((traveled-a.at)/(b.at-a.at||1))
   actor.x=lerp(a.x,b.x,u);actor.z=lerp(a.z,b.z,u)
   actor.y=actor.ground=lerp(a.y,b.y,u)
   const dir=heading(a,b)
   actor.dir=dir+angle(v.dir-dir)*ease(.67,1,f)
   actor.action='walk';actor.speed=length/t.approach
   actor.phase=(traveled/1.82*TAU)%TAU
   return actor
 }
 const model=VEHICLES[v.key],motor=model.kind==='moto'
 // The motorcycle has no door to delay a step. Use the full transition
 // for the turn over the saddle and both supporting steps.
 const lift=motor?(t.outside??t.lift):t.lift
 if(lift>=1){
   actor.action=spot.ground<-.75?'tread':'idle'
   actor.swimming=spot.ground<-.75;actor.phase=t.elapsed*1.6;actor.speed=0
   return actor
 }
 const seat=door?.seat??model.seat??[model.driver[0],model.driver[1]-.7,model.driver[2]]
 const root=transform(v.x,v.y,v.z,v.pitch,-v.dir,v.roll)
 // A blocked driver door uses the opposite side. Move across while inside.
 const [x,y,z]=apply(root,[door?lerp(-Math.abs(seat[0]),seat[0],ease(0,.29,t.outside)):seat[0],seat[1],seat[2]])
 const ride=motor?dismount(lift):null
 const out=ride?ride.slide:ease(.06,.91,lift)
 const high=ride?out:ease(.43,.98,lift)
 const hump=Math.sin(lift*Math.PI)
 const back=ride?ride.back:hump*.08
 actor.x=lerp(x,spot.x,out)-Math.sin(v.dir)*back
 actor.y=lerp(y,spot.y+.93,high)+(ride?ride.lift:hump*(door?.sill>.7?.08:.027))
 actor.z=lerp(z,spot.z,out)+Math.cos(v.dir)*back
 actor.action=motor?(t.leaving?'exitMoto':'enterMoto'):(t.leaving?'exitCar':'enterCar')
 actor.speed=side;actor.phase=t.leaving?lift:1-lift
 actor.ground=spot.y;actor.noShade=(motor?lift<.41:out<.46)||spot.ground<-.75
 return actor
}

export function detailsOf(v){
 return {paint:v.paint,accent:v.accent,kit:v.kit,damage:v.damage,pitch:v.pitch,
   owner:v.owner,nitro:v.nitro,headlights:v.headlights}
}
export function parkState(sim){
 const v=sim.lastRide
 if(sim.vehicle||!v||v.hidden||!sim.vehicles.includes(v))return null
 return {x:v.x,y:v.y,z:v.z,dir:v.dir,key:v.key,...detailsOf(v)}
}

export function restoreParked(sim,raw){
 if(!raw||sim.vehicle)return
 const owner=raw.owner==='player'&&!sim.save.garage[raw.key]?'loan':raw.owner
 const spec=owner==='player'?sim.save.garage[raw.key]:{...stock(raw.key),...raw}
 const v=spawnVehicle(raw.key,raw,owner,spec)
 v.pitch=raw.pitch;v.nitro=raw.nitro;v.damage=raw.damage;v.headlights=raw.headlights??0
 sim.freeSpot(v,v.kind)
 if(owner==='public'){
    const original=sim.vehicles.find(a=>a.owner==='public'&&a.key===v.key&&a.hidden&&d2(a,v)<1)
    if(original)sim.removeVehicle(original)
 }
 sim.vehicles.push(v);sim.lastRide=v
}

// A second press cancels an automatic stop. Steering remains available so the
// driver can pull into a lay-by. Braking never puts the car into reverse.
export function requestVehicle(sim,animated=true){
 if(sim.transfer||sim.conversation||sim.climbing)return false
 if(sim.ride){sim.ride=null;sim.emit('camera');return true}
 if(sim.stopping){sim.stopping=null;sim.emit('job');return false}
 if(!sim.vehicle)sim.findNear()
 const v=sim.vehicle||sim.closest
 if(!v){sim.notify('Stand next to a vehicle.','paper','car');return false}
 const leaving=!!sim.vehicle
 if(leaving){
   if(v.kind==='heli'&&v.y-v.ground>.55){
     sim.notify('Land the helicopter first.','gold','spark');return false
   }
   if((v.air>.08||v.sinking)&&v.kind!=='boat'){
     sim.notify('Wait until you’re back on the ground.','gold','car');return false
   }
   if(Math.max(Math.hypot(v.vx,v.vz),Math.abs(v.speed))>.62){
     if(!animated){sim.notify('Slow down to get out.','gold','car');return false}
     sim.stopping=v;sim.emit('job');return true
   }
 }else{
   if(sim.inRace&&sim.jobs.task.key!==v.key){sim.notify('Use the race vehicle.','gold','flag');return false}
   if(v.owner==='traffic'&&Math.abs(v.speed)>3.6){sim.notify('Wait for the vehicle to stop.','paper','car');return false}
 }
 const spot=landing(sim,v,leaving)
 if(!spot){sim.notify('You need more space beside the door.','gold','car');return false}
 const {door,side}=spot
 let path=null
 if(!leaving&&animated&&door){
   path=doorPath(sim,v,spot)
   if(!path){sim.notify('Move next to the door.','gold','car');return false}
 }
 if(!leaving&&v.owner==='traffic'){
   v.owner='borrowed';v.driver=null;v.stunned=0
   sim.wanted.add(1.0,'Vehicle theft')
 }
 stop(v)
 if(leaving)v.light=false
 const approach=path&&path.length>.16?clamp(path.length/3.65,.12,2.1):0
 const duration=door?v.kind==='truck'?1.64:1.32:v.kind==='moto'?1.16:.84
 const transfer={car:v,spot,door,side,leaving,elapsed:0,duration,approach,path,latched:false}
 motion(transfer)
 sim.transfer=transfer
 if(!animated||sim.cfg.reduced){
   finishBoarding(sim)
 }else sim.emit('board',{leaving})
 return true
}

export function advanceBoarding(sim,dt){
 const t=sim.transfer
 t.elapsed+=dt
 motion(t)
 if(!t.latched&&t.progress>(t.leaving?.05:.07)){
    t.latched=true;sim.emit('sfx','latch')
 }
 if(t.progress>=1)finishBoarding(sim)
}

function finishBoarding(sim){
 const {car,leaving,spot}=sim.transfer
 if(leaving){
   const {x,y,z,ground}=spot
   Object.assign(sim.player,{x,y,z,ground,dir:car.dir,swimming:ground<-.75,vx:0,vy:0,vz:0,speed:0,
     air:0,jumpLock:.15,buffer:0,phase:0,action:ground<-.75?'tread':'idle'})
   sim.walkGuide=13;sim.vehicle=null
 }else{
   sim.vehicle=car;sim.closest=null
   sim.emit('entered',car)
 }
 sim.lastRide=car;sim.transfer=null;sim.gpsTimer=0
 sim.findNear()
 sim.emit('sfx',car.kind==='boat'?'splash':car.kind==='moto'?'step':'door')
 sim.emit('boarded',{leaving})
 sim.saveNow()
}

