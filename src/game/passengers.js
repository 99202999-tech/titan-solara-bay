// Riders follow the job, never the other way round. The saved route and
// checkpoint are authoritative. A door or a pedestrian cannot stall a fare.
import {mat4} from 'gl-matrix'
import {angle,clamp,d2,damp,dampAngle,distance,ease,hash,heading,lerp,localPoint,TAU,transform} from '../core/math.js'
import {doorSpec,VEHICLES} from '../assets/vehicles.js'
import {stride} from '../assets/people.js'
import {Obstacles} from '../world/collision.js'
import {cityWidth} from '../world/geo.js'
import {crew} from './story.js'

const fares=[5,7,9,10,11,12,13]
const at=(sim,x,z)=>({x,z,y:sim.floorAt(x,z)})
const supported=id=>id==='work-0'||id==='story-4'||id==='story-9'

// The trip marker is for the driver. On a city block the pedestrian belongs
// on the tactile strip at a zebra, just clear of its signal and rounded curb.
function curb(sim,mark){
  const i=Math.round(mark.x/120),j=Math.round(mark.z/120)
  // Two customs stops are T-junctions with a continuous southern verge.
  if(i>8)return at(sim,mark.x+2.6,491)
  let best,score=Infinity
  for(const a of [-1,1])for(const b of [-1,1]){
    if(Math.abs(i+a*.5)>8||j+b*.5>6||j+b*.5< -7)continue
    const x=120*i+a*(cityWidth(i,'z')+1.84),z=120*j+b*(cityWidth(j,'x')+3.46)
    const p=at(sim,x,z),d=d2(p,mark)
    if(d>=score||sim.walls.circle(x,z,p.y,.41,1.76))continue
    best=p;score=d
  }
  return best
}

function passenger(sim,q){
  const {job}=q,isa=job.id==='story-9',electrician=job.id==='story-4'
  const stop=job.steps.findLastIndex(s=>s.type==='stop'),a=job.steps[0],b=job.steps[stop]
  const style=isa?crew.skye.style:electrician?7:fares[Math.floor(hash(a.x,b.z,a.z+b.x)*fares.length)]
  // Hotel Mirage stands on the north-east corner of the intersection.
  const from=isa?at(sim,10.5,a.z):electrician?at(sim,-832.4,467.54):curb(sim,a)
  const beacon=job.steps.at(-1)
  const to=isa?at(sim,beacon.x,beacon.z):curb(sim,b)
  const actor={...from,style,accent:electrician?0x32b7a2:undefined,dir:heading(from,a),phase:0}
  return {trip:q,electrician,serial:sim.save.stats.taxis,stop,from,to,actor,door:doorSpec(job.key,1),
    root:transform(),pose:transform(),mount:transform(),lean:0,turn:0,age:0}
}

// Construct a tiny visibility graph only at pickup and set-down. Try the
// direct route, then corners of the bumpers, parked vehicles and signal posts.
function footpath(sim,car,door,curb){
  const p=localPoint(car,door.stand[0],-door.stand[2])
  const spot=at(sim,p.x,p.z)
  if(Math.abs(spot.y-car.y)>.65)return
  const obstacles=new Obstacles(),nodes=[curb,spot]
  function block(v,w,d){
    obstacles.add(v.x,v.z,w,d,v.y,v.y+2,-v.dir)
    for(const a of [-1,1])for(const b of [-1,1]){
      const q=localPoint(v,(w*.5+.51)*a,(d*.5+.51)*b)
      nodes.push(at(sim,q.x,q.z))
    }
  }
  const span=distance(car,curb)+4
  for(const v of sim.vehicles){
    if(v.hidden||Math.abs(v.y-car.y)>2||d2(v,car)>span*span||v!==car&&Math.abs(v.speed)>1)continue
    const {width,length}=VEHICLES[v.key]
    block(v,width,length)
  }
  for(const pole of sim.plan.signals)if(d2(pole,curb)<5)block({...pole,y:curb.y},.23,.23)
  const hinge=localPoint(car,door.pivot[0],-door.pivot[2])
  if(sim.walls.trace([hinge.x,car.y+.83,hinge.z],[p.x,spot.y+.83,p.z],.26,true).hit)return
  const pts=nodes.map(n=>[n.x,n.y+.8,n.z])
  const clear=(i,j)=>!obstacles.trace(pts[i],pts[j],.31).hit&&!sim.walls.trace(pts[i],pts[j],.29,true).hit
  if(clear(0,1))return [curb,spot]
  const lengths=nodes.map(()=>Infinity),prev=[],used=new Set()
  lengths[0]=0
  for(let n=0;n<16;n++){
    let i=-1
    for(let k=0;k<nodes.length;k++)if(!used.has(k)&&lengths[k]<(lengths[i]??Infinity))i=k
    if(i===-1)return
    if(i===1){
      const path=[spot]
      while(i){i=prev[i];path.unshift(nodes[i])}
      return path
    }
    used.add(i)
    for(let k=1;k<nodes.length;k++)if(!used.has(k)){
      const d=lengths[i]+distance(nodes[i],nodes[k])
      if(d<lengths[k]&&clear(i,k)){lengths[k]=d;prev[k]=i}
    }
  }
}

function startMove(sim,r,v,leaving){
  const path=footpath(sim,v,r.door,leaving?r.to:r.aside||r.from)
  if(!path)return
  const spot=path.at(-1)
  if(leaving)path.reverse()
  const at=[0]
  for(let i=1;i<path.length;i++)at[i]=at[i-1]+distance(path[i-1],path[i])
  const len=at.at(-1),run=len>4.7||sim.weather.rain>.48
  const speed=run?(leaving?2.75:3.52):1.81
  return {path,at,spot,v,leaving,len,speed,action:run?'run':'walk',walk:len/speed,latch:1.16,
    origin:{x:v.x,z:v.z},elapsed:0}
}

// Recheck moving traffic and the parked player independently of the route.
// A car can arrive after the rider has stepped off the curb.
function occupied(sim,x,z,y,predict=0){
  for(const v of sim.vehicles){
    if(v.hidden||Math.abs(x-v.x)>15||Math.abs(z-v.z)>15||Math.abs(v.y-y)>2)continue
    const dx=x-v.x-predict*v.vx,dz=z-v.z-predict*v.vz,c=Math.cos(v.dir),s=Math.sin(v.dir)
    const shape=VEHICLES[v.key]
    if(Math.abs(dx*c+dz*s)<shape.width*.5+.29&&Math.abs(dz*c-dx*s)<shape.length*.5+.29)return true
  }
  return false
}

function walk(sim,r,m,t,dt){
  const {actor:a}=r,{path,at,action,speed,v,leaving}=m
  let i=1
  const travelled=t*speed
  while(i+1<path.length&&travelled>at[i])i++
  const prev=path[i-1],next=path[i],len=at[i]-at[i-1]||1,f=clamp((travelled-at[i-1])/len)
  const x=lerp(prev.x,next.x,f),z=lerp(prev.z,next.z,f)
  const dir=heading(prev,next)
  const face=leaving?heading(next,v):v.dir
  const ground=sim.floorAt(x,z)
  // Stop before entering the lane, far enough back to clear a wing mirror.
  const ahead=clamp(f+.45*speed/len)
  if(occupied(sim,x,z,ground)||occupied(sim,lerp(prev.x,next.x,ahead),lerp(prev.z,next.z,ahead),ground,.45)){
    m.wait=(m.wait||0)+dt
    if(m.wait>2.6||occupied(sim,a.x,a.z,a.ground))return false
    m.elapsed-=dt
    a.action='look';a.phase=sim.time*1.5;a.speed=0
    return true
  }
  m.wait=0
  const y=damp(a.ground,ground,24,dt)
  Object.assign(a,{x,y,z,ground:y,speed,action,noShade:false,phase:travelled/stride(action,speed)*TAU,
    dir:dampAngle(a.dir,dir+angle(face-dir)*ease(.41,0,m.walk-t),15,dt)})
  return true
}

function doorPose(r,m,t){
  const {actor:a,door}=r,{v,spot,leaving}=m
  const q=leaving?t:1-t,lift=clamp((q-.135)/.69)
  const out=ease(.06,.91,lift),high=ease(.43,.98,lift),up=Math.sin(lift*Math.PI)
  const s=r.mount
  a.x=lerp(s[12],spot.x,out)-Math.sin(v.dir)*up*.08
  a.z=lerp(s[14],spot.z,out)+Math.cos(v.dir)*up*.08
  a.y=lerp(s[13],spot.y+.93,high)+up*.027
  a.ground=spot.y;a.dir=v.dir;a.speed=1;a.noShade=out<.46
  a.action=leaving?'exitCar':'enterCar';a.phase=leaving?lift:1-lift
  r.panel={door,side:1,open:ease(.01,.29,q)*(1-ease(.75,.985,q))}
}

function seated(sim,r,v,dt){
  const {actor:a,door,root,pose,mount}=r
  // Follow the same pitch, roll and suspension as the body shell. A passenger
  // rests their hands in their lap, braces to brake and glances at the driver.
  const quiet=sim.cfg.reduced,phase=sim.time*1.52+a.style
  const jolt=Math.max(sim.impact,clamp((v.damage-(r.damage??v.damage))*7))
  r.damage=v.damage
  const lean=quiet?0:Math.min(.18,jolt*.22+(v.brake?.046:0))
  r.lean=damp(r.lean,lean,lean>r.lean?21:5,dt)
  const glance=ease(8,1,Math.abs(v.speed))*ease(.29,.91,Math.sin(phase*.49))
  r.turn=damp(r.turn,quiet?0:glance*.24,3,dt)
  transform(v.x,v.y+(v.bounce||0),v.z,v.pitch||0,-v.dir,v.roll||0,1,1,1,root)
  transform(...door.seat,.036-r.lean,r.turn,quiet?0:-clamp(v.roll||0,-.09,.09)*.56,1,1,1,pose)
  mat4.multiply(mount,root,pose)
  Object.assign(a,{x:mount[12],y:mount[13],z:mount[14],dir:v.dir,ground:v.y,noShade:true,
    action:'sit',speed:0,phase:quiet?0:phase})
}

function stand(sim,r,leaving,dt){
  const a=r.actor,mark=leaving?r.to:r.from
  let p=r.aside||mark
  if(d2(p,sim.focus)<36&&occupied(sim,p.x,p.z,p.y)){
    for(const dir of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
      const {x,z}=localPoint(mark,3.4,0,dir)
      const road=sim.roads.nearest(x,z,24),y=sim.floorAt(x,z)
      if(y<mark.y-.7||road.dist<road.e.half+.8||sim.walls.circle(x,z,y,.38,1.73)||occupied(sim,x,z,y))continue
      p=r.aside={x,y,z};break
    }
  }
  const d=distance(p,sim.focus),wave=!sim.cfg.reduced&&d<44
  r.near=wave?(r.near||0)+dt:0
  const greeting=wave&&(leaving?r.near<2.4:r.near%7.5<2.25)
  const dir=heading(p,d<40?sim.focus:r.trip.job.steps[leaving?r.stop:0])
  Object.assign(a,p,{ground:p.y,dir:dampAngle(a.dir,dir,6,dt),speed:0,noShade:false,
    phase:sim.time*(greeting?3.13:1.5),action:greeting?'wave':sim.weather.rain>.42?'rest':'look'})
}

export function tickPassengers(sim,dt){
  const q=sim.jobs.live
  let r=sim.passenger
  // A finished fare gets a short farewell even after the reward card closes.
  if(r&&r.trip!==q&&(q||sim.save.stats.taxis<=r.serial||r.age>16))r=null
  if((!r&&(!q||!supported(q.job.id)))||sim.jobs.stage?.who==='skye'){sim.passenger=null;return}
  if(!r)r=sim.passenger=passenger(sim,q)
  const {step,job}=r.trip
  const goal=!step?'pickup':step<=r.stop?'seat':'drop',leaving=goal==='drop'
  const v=sim.vehicle?.key===job.key?sim.vehicle:sim.lastRide?.key===job.key?sim.lastRide:r.car
  const present=v&&!v.hidden&&sim.vehicles.includes(v)
  const animate=present&&!sim.cfg.reduced&&!sim.transfer&&Math.abs(v.speed)<.72
  r.panel=null;r.car=present?v:null;r.driver=present&&sim.vehicle===v&&!sim.transfer
  r.hidden=goal==='seat'&&!present
  if(r.goal!==goal){
    // If F and the drop coincide, the driver's door always has priority.
    if(leaving&&present&&sim.transfer){seated(sim,r,v,dt);return}
    r.move=r.goal&&animate?startMove(sim,r,v,leaving):null
    r.goal=goal;r.age=0;r.near=0;r.aside=null
  }
  r.age+=dt
  const m=r.move
  if(m){
    m.elapsed+=dt
    const walkOut=m.leaving&&m.elapsed>=m.latch&&!sim.cfg.reduced
    if(m.elapsed<m.walk+m.latch&&(walkOut||animate&&v===m.v&&d2(v,m.origin)<.08)){
      const t=m.elapsed-(m.leaving?0:m.walk)
      if(t>=0&&!walkOut){seated(sim,r,v,dt);doorPose(r,m,t/m.latch);return}
      if(walk(sim,r,m,walkOut?t-m.latch:m.elapsed,dt))return
    }
    r.move=null
  }
  if(r.hidden)return
  if(goal==='seat')seated(sim,r,v,dt)
  else stand(sim,r,leaving,dt)
}
