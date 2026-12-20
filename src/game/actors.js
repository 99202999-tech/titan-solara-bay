import {angle,damp,dampAngle,approach,lerp,clamp,TAU,PI,distance,heading,d2,localPoint,random} from '../core/math.js'
import {stride} from '../assets/people.js'
import {VEHICLES} from '../assets/vehicles.js'
import {paint} from '../world/plan.js'
import {spawnVehicle} from './vehicles.js'
import {MAX,cityWidth} from '../world/geo.js'
import {isTunnel} from '../world/terrain.js'
import {approachTo,stopLine,leaveCrossing,mustWait,Neighbours,slideDriver} from './traffic.js'
import {crossAt,shoulderEnd,crossingSpeed,pedestrianStep,passParked} from './traffic-walk.js'

export function newPlayer(style=0){
  return {x:0,y:0,z:0,vx:0,vy:0,vz:0,dir:0,speed:0,phase:0,action:'idle',style,
     stamina:1,sprintMeal:0,tired:false,jumpLock:0,jumpHeld:false,buffer:0,ground:0,air:0,swimming:false,rest:0,injury:0}
}

// Closest point on a vehicle's horizontal capsule. The end caps include truck
// bumpers, boat bows and helicopter tails, without trapping a player at a door.
function clearance(p,v){
 const spec=VEHICLES[v.key]
 const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
 const extent=(spec.length-spec.width)*.5
 const a=clamp((p.x-v.x)*dx+(p.z-v.z)*dz,-extent,extent)
 return Math.hypot(p.x-v.x-a*dx,p.z-v.z-a*dz)-spec.width*.5
}
function collideFoot(sim,p){
 for(let i=0;i<3;i++){
   const touch=sim.walls.circle(p.x,p.z,p.y+.13,.34,1.52)
   if(!touch)break
   p.x+=touch.nx*(touch.depth+.002)
   p.z+=touch.nz*(touch.depth+.002)
 }
}
function pushFromVehicles(sim,p){
 let pushed=false
 for(const v of sim.vehicles){
   if(Math.abs(p.x-v.x)>5||Math.abs(p.z-v.z)>5||p.y<v.y-.65||v.hidden)continue
   const spec=VEHICLES[v.key]
   if(p.y>v.y+spec.height-.2)continue
   const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
   const extent=(spec.length-spec.width)*.5
   const mix=clamp((p.x-v.x)*dx+(p.z-v.z)*dz,-extent,extent)
   const ax=p.x-v.x-dx*mix,az=p.z-v.z-dz*mix
   const d=Math.hypot(ax,az)
   if(d>=spec.width*.5+.29)continue
   const n=spec.width*.5+.3-d
   p.x+=(d>1e-6?ax/d:-dz)*n
   p.z+=(d>1e-6?az/d:dx)*n
   pushed=true
   if(Math.abs(v.speed)>6&&p.injury<=0){
     sim.impact=.63;p.injury=2;sim.emit('sfx','crash');p.vy=2.3
     v.stunned=1
   }
 }
 // A passing car should never push the player through a shop facade.
 if(pushed)collideFoot(sim,p)
}

export function walk(sim,p,input,dt){
 if(dt<=0)return
 p.jumpLock=Math.max(0,p.jumpLock-dt)
 p.buffer=input.jump&&!p.jumpHeld?.12:Math.max(0,p.buffer-dt)
 p.jumpHeld=!!input.jump
 if(p.tired&&p.stamina>.31)p.tired=false
 if(p.stamina<=.04)p.tired=true
 p.sprintMeal=Math.max(0,(p.sprintMeal||0)-dt)
 const freeSprint=sim.rules.unlimited||p.sprintMeal>0
 const running=input.sprint&&(!p.tired||freeSprint)
 const maxSpeed=p.swimming?(running?5.8*(sim.save.perks.marine?1.32:1):3.58):(running?7.46:input.down?1.49:3.26)
 const travel=clamp(Math.hypot(input.gas,input.turn))
 const speed=travel*maxSpeed
 const yaw=Number.isFinite(input.yaw)?input.yaw:p.dir
 const dir=travel?angle(yaw+Math.atan2(input.turn,input.gas)):p.dir
 p.dir=dampAngle(p.dir,sim.first?yaw:dir,p.swimming?6.7:12.4,dt)
 p.vx=damp(p.vx,Math.sin(dir)*speed,p.swimming?4:14,dt)
 p.vz=damp(p.vz,-Math.cos(dir)*speed,p.swimming?4:14,dt)
 const oldX=p.x,oldZ=p.z
 p.x=clamp(p.x+p.vx*dt,-MAX,MAX);p.z=clamp(p.z+p.vz*dt,-MAX,MAX)
 collideFoot(sim,p)
 pushFromVehicles(sim,p)
 // Use the swimmer's submerged body as the reference for elevated decks.
 // This keeps the 1.55 m pier overhead and allows climbing a low pontoon.
 const footY=p.swimming?p.y-.44:p.y
 const land=(x,z)=>Math.max(sim.terrain.ground(x,z,footY),sim.walls.roof(x,z,p.y+.36))
 let h=land(p.x,p.z)
 if(h>p.y+(p.swimming?1.06:.48)){
    const hx=land(p.x,oldZ),hz=land(oldX,p.z)
    if(hx<=p.y+.4){p.z=oldZ;h=hx}
    else if(hz<=p.y+.4){p.x=oldX;h=hz}
    else {p.x=oldX;p.z=oldZ;h=land(p.x,p.z)}
 }
 p.ground=h
 const wasSwimming=p.swimming
 p.swimming=h<(wasSwimming?-.56:-.75)&&p.y<.24
 if(p.swimming){
    if(!wasSwimming&&p.vy< -3)sim.emit('sfx','splash')
    p.y=.025+Math.sin(sim.time*2.7)*.038;p.vy=0;p.air=0;p.buffer=0
 }else{
    if(wasSwimming||!p.air&&p.vy<=0&&p.y-h<.28)p.y=h
    // A brief input buffer and coyote time make single jumps reliable at 30 Hz.
    if(p.buffer>0&&p.jumpLock<=0&&p.air<.075){
       p.vy=7.1;p.jumpLock=.48;p.buffer=0;p.air=.1
       sim.emit('sfx','jump')
    }
    p.vy-=17.5*dt*sim.rules.gravity
    if(p.vy>0){
      const ceil=sim.walls.trace([p.x,p.y+1.79,p.z],[p.x,p.y+1.79+p.vy*dt,p.z],.045)
      if(ceil.hit)p.vy=0
    }
    p.y+=p.vy*dt
    if(p.y<=h){
      if(p.vy< -9){sim.emit('sfx','land');sim.impact=clamp(-p.vy*.012)}
      p.y=h;p.vy=0;p.air=0
    }else p.air+=dt
 }
 p.injury=Math.max(0,p.injury-dt)
 // Count the distance actually travelled. Holding a key into a wall no longer
 // earns walking achievements, plays steps or empties the stamina bar.
 const moved=Math.hypot(p.x-oldX,p.z-oldZ)/dt
 p.speed=Math.min(moved,Math.hypot(p.vx,p.vz))
 if(p.speed<.03){p.vx=p.vz=p.speed=0}
 const sprinting=running&&travel&&p.speed>maxSpeed*.56&&!freeSprint
 p.stamina=clamp(p.stamina+dt*(sprinting?(sim.save.perks.boots?-.031:-.064):(sim.save.perks.boots?.22:.132)))
 const next=p.swimming?p.speed>.39?'swim':'tread':p.air>.048?p.vy< -1.5?'fall':'jump':p.speed<.3?'idle':p.speed>5.5?'run':'walk'
 const walking=next==='walk'||next==='run'
 p.action=next
 const oldPhase=p.phase
 p.phase=(p.phase+dt*(walking?TAU*p.speed/stride(next,p.speed):next==='swim'?4.8:1.9))%TAU
 if(Math.floor(oldPhase/PI)!==Math.floor(p.phase/PI)&&(walking||next==='swim'))sim.emit('sfx',p.swimming?'splash':'step')
 p.rest=p.speed>.2?0:p.rest+dt
}

function laneFor(e,outer){
 return e.half<8.5?e.half*.44:(e.half>10?outer?7.1:2.41:outer?6.19:2.05)
}
export function lanePoint(e,sign,t,outer=false){
 const l=laneFor(e,outer)*sign
 return {x:lerp(e.a.x,e.b.x,t)-e.tz*l,z:lerp(e.a.z,e.b.z,t)+e.tx*l,y:lerp(e.a.y,e.b.y,t)+.12,dir:e.dir+(sign<0?PI:0)}
}
function roadAhead(sim,p,min,max,behind=false,rng=sim.rng){
 for(let k=0;k<14;k++){
  const a=behind?p.dir+PI+rng(-1.13,1.13):k<4?p.dir+rng(-1.21,1.21):rng(-PI,PI)
  const pt=localPoint(p,0,rng(min,max),a)
  const r=sim.roads.nearest(pt.x,pt.z,79)
  if(!r||r.e.type==='circuit'||r.e.type==='gravel')continue
  if(distance(p,r)<min*.75)continue
  return r
 }
 return null
}
// A short-lived proximity list keeps each driver's and walker's steering loop
// local. The lookup distance includes room for movement between sensor ticks.
function nearby(items,actor,radius,out){
 out.length=0
 for(const o of items){
   if(o===actor||o.hidden||Math.abs(o.x-actor.x)>radius||Math.abs(o.z-actor.z)>radius)continue
   if(Math.abs(o.y-actor.y)<4&&d2(o,actor)<radius*radius)out.push(o)
 }
}
// Keep the outer westbound lane free during the guided drive. The initial
// population is constructed immediately before Jobs starts the first mission.
const firstTrip=sim=>sim.jobs.task?.id==='story-0'&&sim.jobs.live.step===0||
  !sim.sandbox&&!sim.save.intro&&sim.save.story===0
const throughStreet=(node,from)=>node.links.some(l=>l.e!==from&&l.e.type!=='circuit')
const boulevard=e=>e.grid&&e.a.z===720&&e.b.z===720
const trafficModels=['saloon','cab','hatch','hatch','dune','van','moto','saloon','comet','hatch','cab','freight']
const coastStyles=[5,6,9,10,13]
const gestures=['look','wave','idle','rest']

export class Population {
 constructor(sim){
   this.sim=sim;this.freeCars=[];this.freePeople=[];this.lastSpawn=-1
   this.driverID=0;this.walkerID=0
   this.traffic=new Neighbours(10);this.pedestrians=new Neighbours(1.6)
   // Changing pedestrian quality should not reroll traffic or the weather.
   this.motor=random(.361+.023*sim.save.day)
   this.foot=random(.875+.014*sim.save.day)
 }
 releaseCar(v){
   this.sim.removeVehicle(v)
   v.hidden=true
   if(this.freeCars.length<160)this.freeCars.push(v)
 }
 refresh(force=false){
   const sim=this.sim,center=sim.focus
   const {cfg,rules}=sim
   if(!force&&this.lastSpawn>sim.time)return
   this.lastSpawn=sim.time+.49
   if(force)this.traffic.until=this.pedestrians.until=-1
   const urban=Math.abs(center.x)<1010&&center.z>-912&&center.z<889
   const port=center.x>1000&&center.x<2320&&center.z>-439&&center.z<605
   const island=center.x< -1760&&center.z> -217&&center.z<1050
   const near=urban?null:sim.roads.nearest(center.x,center.z,160)
   // Rural shoulders and mountain passes have fewer parallel roads than the
   // grid. Avoid packing an entire city's traffic on one two-lane segment.
   const arterial=near&&(near.e.type==='highway'||near.e.type==='avenue'||near.e.bridge)
   const capacity=urban?1:!near?0:near.e.type==='circuit'?.075:arterial?.57:port||island?.36:.17
   const maxCars=Math.round(cfg.traffic*rules.traffic*capacity)
   const keep=Math.max(269,Math.min(445,218+maxCars*2.85))
   let count=0
   for(let i=sim.vehicles.length-1;i>=0;i--){
      const v=sim.vehicles[i]
      if(v.owner!=='traffic'||v===sim.vehicle)continue
      const far=d2(v,center)
      if(v.hidden||count>=maxCars||far>keep*keep||v.blocked>16&&far>72*72){
          this.releaseCar(v)
      }else count++
   }
   for(let k=0;k<(force?maxCars*4:8)&&count<maxCars;k++){
     if(this.spawnCar(center,force,count,maxCars))count++
   }
   const walkers=sim.people
   const density=urban?1:port?.51:island?.62:.17
   const maxPeople=Math.round(cfg.people*rules.people*density)
   const retain=clamp(107+maxPeople*1.16,128,199)
   let active=0,close=0
   for(let i=walkers.length-1;i>=0;i--){
     const actor=walkers[i]
     if(actor.fixed){actor.hidden=rules.people===0;continue}
     const far=d2(actor,center)
     if(active>=maxPeople||far>retain*retain||actor.stuck>4&&far>47*47){
       walkers.splice(i,1);actor.hidden=true;this.freePeople.push(actor)
     }else{
       active++
       if(far<46*46)close++
     }
   }
   const closeGoal=Math.max(2,Math.min(14,Math.ceil(maxPeople*.27)))
   for(let k=0;k<(force?maxPeople*4:12)&&active<maxPeople;k++){
     const local=close<closeGoal&&k<closeGoal*4
     const walker=this.spawnWalker(center,force,local,urban)
     if(!walker)continue
     walkers.push(walker);active++
     if(d2(walker,center)<46*46)close++
   }
 }
 spawnCar(center,force,count,maxCars){
   const sim=this.sim,rng=this.motor
   const min=force?23:68,max=force&&count<Math.min(7,maxCars*.26)?102:174+Math.min(90,maxCars*1.15)
   const r=roadAhead(sim,center,min,max,false,rng)
   if(!r)return false
   const {e}=r,guide=firstTrip(sim)
   if(!throughStreet(e.a,e)||!throughStreet(e.b,e))return false
   if(guide&&e.grid&&e.tz!==0&&r.z>660)return false
   const sign=rng()<.5?1:-1
   const outer=e.half>=8.5&&!(guide&&boulevard(e)&&sign<0)&&rng()>.57
   const margin=e.grid?.164:.09
   const t=clamp(r.t,margin,1-margin),p=lanePoint(e,sign,t,outer)
   if((e.a.junction&&t*e.len<e.a.half+4)||(e.b.junction&&(1-t)*e.len<e.b.half+4))return false
   if(d2(p,center)<min*min*.59||sim.vehicles.some(v=>!v.hidden&&d2(v,p)<9*9)||
      sim.walls.circle(p.x,p.z,p.y,1.6,2,false))return false
   const key=rng.pick(trafficModels)
   const route=approachTo(e,sign),front=VEHICLES[key].length*.5
   const gate=route?stopLine(route,e.len*(sign>0?1-t:t),front):Infinity
   if(gate<3||sim.people.some(o=>!o.hidden&&d2(o,p)<(front+1.5)**2&&Math.abs(o.y-p.y)<2))return false
   const fresh=spawnVehicle(key,p,'traffic')
   const actor=this.freeCars.pop()
   const v=actor?Object.assign(actor,fresh):fresh
   const speed=Math.min(Math.min(rng(5,12),e.speed*.72)*sim.rules.flow,Math.sqrt(16*gate))
   Object.assign(v,{e,sign,outer,t,stunned:0,uid:++this.driverID,pace:rng(.68,1.1),
      paint:key==='cab'?0xffbb29:rng.pick(paint),speed,driver:key==='moto'?{style:rng.int(5,13),phase:0}:null,
      plan:null,curve:null,returnWhenFar:false,sense:0,cars:[],walkers:[],bypass:0,offset:0,shift:0,decision:0,passage:null,passageTurn:0,waitSince:null,intent:null})
   v.vx=speed*Math.sin(v.dir);v.vz=-speed*Math.cos(v.dir)
   sim.vehicles.push(v)
   return true
 }
 spawnWalker(center,force,local,urban){
   const sim=this.sim,rng=this.foot
   const spread=local?44:115
   let x=center.x+rng(-spread,spread),z=center.z+rng(-spread,spread)
   // A small forward bias lets new streets fill before the camera reaches them.
   if(!local&&Math.abs(center.speed)>6){
     x+=Math.sin(center.dir)*34;z-=Math.cos(center.dir)*34
   }
   const sign=rng()<.5?1:-1,side=rng()<.5?-1:1
   let axis,low,high,lane,style,dir,beach=false,path=null
   if(urban&&x>=-956&&x<=956&&z>=-835&&z<830){
     beach=z>750||z>733&&rng()<.28
     const east=beach||z>690||rng()<.5
     axis=east?'x':'z'
     const along=east?x:z,trans=east?z:x
     const num=clamp(Math.round(trans/120),east?-7:-8,east?6:8)
     const block=clamp(Math.floor(along/120),east?-8:-7,east?7:5)
     low=block*120+16;high=low+88
     const coord=clamp(along,low,high)
     lane=beach?clamp(z,743,809):num*120+side*(cityWidth(num,axis)+rng(1.24,3.8))
     x=east?coord:lane;z=east?lane:coord
     dir=east?sign*PI/2:sign>0?PI:0
     style=beach?rng.pick(coastStyles):rng.int(5,13)
   }else{
     // Shoulder paths follow sampled road bends in Brisa, the port and hills.
     const r=sim.roads.nearest(x,z,64)
     if(!r||r.e.grid||r.e.bridge||r.e.tunnel||r.e.type==='circuit'||r.e.type==='highway')return
     path=r.e
     lane=(path.half+rng(1.36,3.2))*side
     x=r.x-lane*path.tz;z=r.z+lane*path.tx
     const street=sim.roads.nearest(x,z,16)
     if(street&&street.dist<street.e.half+.55)return
     dir=path.dir+(sign<0?PI:0)
     style=x>997&&z> -399?(rng()<.62?8:rng.pick([7,10,11,12])):rng.pick(coastStyles)
   }
   const y=sim.terrain.ground(x,z,path?path.a.y:10)
   const spot={x,z},min=force?7:local?26:52
   if(y<.07||d2(spot,center)<min*min||d2(spot,center)>(local?54:157)**2||
      sim.walls.circle(x,z,y,.47,1.7)||sim.people.some(p=>!p.hidden&&d2(p,spot)<2.13**2)||
      sim.vehicles.some(v=>!v.hidden&&d2(v,spot)<25&&clearance(spot,v)<1))return
   const obj=this.freePeople.pop()||{}
   const pace=style===6||style===10?rng(2.78,3.65):rng(1.04,1.69)
   return Object.assign(obj,{x,y,z,axis,low,high,lane,style,sign,dir,path,phase:rng(0,TAU),
     speed:pace,pace,action:pace>2.65?'run':'walk',next:rng(2,16),panic:0,rest:0,hitLock:0,
     fixed:false,beach,scale:rng(.92,1.07),uid:++this.walkerID,hidden:false,
     escape:undefined,crossing:0,crosswalk:null,around:null,detour:0,stuck:0,holdX:x,holdZ:z,elapsed:0,sense:0,cars:[],nearby:[],notice:0})
 }
 routePlan(e,sign,outer){
   const {sim,motor:rng}=this
   const node=sign>0?e.b:e.a
   let choices=node.links.filter(o=>o.e!==e&&o.e.type!=='circuit'&&throughStreet(o.to,o.e))
   if(e.half>=8.5&&choices.length>1){
      // Use the arrows on the lane. An outer-lane driver should never cut
      // left across the path of a through vehicle in the inside lane.
      const lane=choices.filter(o=>(o.e.tz*e.tx-o.e.tx*e.tz)*o.sign*sign*(outer?1:-1)>-.36)
      if(lane.length)choices=lane
   }
   const straight=choices.find(o=>o.sign*sign*(o.e.tx*e.tx+o.e.tz*e.tz)>.87)
   const keep=straight&&(firstTrip(sim)&&boulevard(e)||rng()<.66)
   const next=keep?straight:choices.length?rng.pick(choices):{e,sign:-sign}
   const diff=angle(next.e.dir+(next.sign<0?PI:0)-e.dir-(sign<0?PI:0))
   const turn=Math.abs(diff)>.37?Math.sign(diff):0
   const depth=turn?Math.min(node.half+1.2,e.len*.86):0
   const exitDepth=turn?Math.min(node.half+1.2,next.e.len*.86):0
   return {e:next.e,sign:next.sign,turn,depth,exitDepth,diff,node}
 }
 planTurn(v){
   const node=v.sign>0?v.e.b:v.e.a
   const plan=v.intent?.node===node?v.intent:this.routePlan(v.e,v.sign,v.outer)
   v.turn=plan.turn
   return v.plan=plan
 }
 choose(v,over=0){
   const dest=v.plan||this.planTurn(v)
   if(v.intent===dest)v.intent=null
   v.e=dest.e;v.sign=dest.sign;v.plan=null
   v.t=v.sign===1?over/v.e.len:1-over/v.e.len
   if(dest.turn&&v.e.half>=8.5)v.outer=dest.turn>0
   if(v.e.half<8.5||firstTrip(this.sim)&&boulevard(v.e)&&v.sign<0)v.outer=false
 }
 // Join the incoming and outgoing *lanes*, not the street centrelines.
 // Cubic handles match the two headings and the derivative controls speed.
 beginCurve(v){
   const p=v.plan,{depth,exitDepth=depth,turn}=p
   const dx=v.e.tx*v.sign,dz=v.e.tz*v.sign
   const x=v.x+dz*v.offset,z=v.z-dx*v.offset
   const inLane=laneFor(v.e,v.outer)
   this.choose(v,exitDepth)
   const exit=lanePoint(v.e,v.sign,v.t,v.outer)
   const u=v.e.tx*v.sign,w=v.e.tz*v.sign
   const reverse=Math.abs(p.diff)>2.7
   const h=reverse?depth*1.25:Math.max(1.7,depth-turn*laneFor(v.e,v.outer))*.565
   const j=reverse?h:Math.max(1.7,exitDepth-turn*inLane)*.565
   v.curve={t:0,node:p.node,x,z,ax:x+dx*h,az:z+dz*h,bx:exit.x-u*j,bz:exit.z-w*j,
     ex:exit.x,ez:exit.z,sy:v.y,ey:exit.y}
 }
 turnPosition(v,move){
   const c=v.curve,u=c.t,s=1-u
   const tangentX=s*s*(c.ax-c.x)+2*s*u*(c.bx-c.ax)+u*u*(c.ex-c.bx)
   const tangentZ=s*s*(c.az-c.z)+2*s*u*(c.bz-c.az)+u*u*(c.ez-c.bz)
   const t=c.t=clamp(u+move/Math.max(1,3*Math.hypot(tangentX,tangentZ)))
   const q=1-t,a=q*q*q,b=3*q*q*t,k=3*q*t*t,d=t*t*t
   const x=a*c.x+b*c.ax+k*c.bx+d*c.ex,z=a*c.z+b*c.az+k*c.bz+d*c.ez
   if(t>=1){v.curve=null;v.turn=0;v.bypass=0}
   return {x,z,y:lerp(c.sy,c.ey,t),dir:Math.atan2(tangentX,-tangentZ)}
 }
 tryPass(v,dx,dz,o,lateral,reach){
   if(v.decision>0||v.bypass>0||v.e.bridge||v.e.tunnel||firstTrip(this.sim)&&boulevard(v.e))return
   if(v.plan?.turn&&!v.curve&&d2(o,v.plan.node)<(v.plan.node.half+2.5)**2)return
   v.decision=.72
   const two=v.e.half>=8.5
   const lane=laneFor(v.e,v.outer)
   const room=v.e.half-lane-VEHICLES[v.key].width*.5-.19
   const right=reach+lateral+.32
   // A partially parked vehicle can be passed on its own side of the road.
   // Change lane only if both the front and rear gaps are clear.
   const change=two&&!v.turn&&!v.curve&&!v.offset
   const shift=change?laneFor(v.e,!v.outer)-lane:
     right+v.offset<=room?right:-(reach-lateral+.24)
   if(Math.abs(shift+v.offset)>lane+1.36)return
   for(const other of v.cars){
     if(other.hidden||other===o)continue
     const x=other.x-v.x,z=other.z-v.z
     const f=x*dx+z*dz,r=z*dx-x*dz
     // A queued follower directly behind is not in the destination lane.
     if(f<-.4&&!change&&Math.abs(r)<1.9)continue
     if(f> -11&&f<(two||shift>0?16:37)&&Math.abs(r-shift)<2.32)return
   }
   if(change){v.outer=!v.outer;v.offset=-shift;v.bypass=0}
   else{
     const ahead=(o.x-v.x)*dx+(o.z-v.z)*dz
     v.shift=v.offset+shift
     // Keep the lateral clearance until both bumpers have passed.
     v.bypass=ahead+(VEHICLES[v.key].length+VEHICLES[o.key].length)*.5+1.1
   }
   v.decision=1.6
 }
 sensors(v,dt){
   const sim=this.sim
   if((v.sense-=dt)>0)return
   v.sense=.13+(v.uid%5)*.016
   this.traffic.find(sim.vehicles,sim.time,v,Math.max(76,v.speed*2+14),v.cars,9.5)
   this.pedestrians.find(sim.people,sim.time,v,41,v.walkers)
 }
 followingSpeed(v,speed){
   const sim=this.sim,dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
   const {length,width}=VEHICLES[v.key]
   const range=Math.max(53,v.speed*v.speed/20+8)
   v.clearPath=Infinity
   for(const o of v.cars){
     if(o===v||o.hidden||Math.abs(o.y-v.y)>2.65)continue
     const x=o.x-v.x,z=o.z-v.z,f=x*dx+z*dz
     if(f<=0||f>range)continue
     // A stationary queue behind its stop line is outside the turning arc.
     if(v.passage&&o.owner==='traffic'&&!o.passage&&!o.curve&&o.speed<2){
       const approach=approachTo(o.e,o.sign)
       if(approach?.node===v.passage.node&&approach.entry!==v.passage.entry&&
          d2(o,approach.node)>(approach.half+4.5)**2)continue
     }
     const lateral=z*dx-x*dz
     const spec=VEHICLES[o.key]
     const ahead=o.vx*dx+o.vz*dz,across=o.vz*dx-o.vx*dz
     const parallel=Math.abs(Math.cos(o.dir-v.dir))
     const crossing=Math.sqrt(Math.max(0,1-parallel*parallel))
     const reach=(width+spec.width+(spec.length-spec.width)*crossing)*.5+.21
     if(Math.abs(lateral)>reach){
       if(parallel>.72||Math.abs(across)<1||lateral*across>=0)continue
       const eta=f/Math.max(4,v.speed)
       if(eta>1.8||Math.abs(lateral+across*eta)>reach)continue
     }
     // A car already clearing an intersection has priority over the next row.
     if(parallel<.5&&lateral*across>0&&Math.abs(lateral)>.65&&f>9)continue
     const parked=Math.abs(o.speed)<.5&&o.owner!=='traffic'&&o.owner!=='law'
     const gap=f-(length+spec.width+(spec.length-spec.width)*parallel)*.5-(parked?.81:1.45)
     if(f<12&&Math.abs(lateral)<reach-.1){
       v.clearPath=Math.min(v.clearPath,Math.max(0,gap+(parked?.65:1.29)))
     }
     const lead=Math.max(0,ahead)
     speed=Math.min(speed,Math.sqrt(Math.max(0,lead*lead+17*gap)),Math.max(0,lead+gap-.54*v.speed))
     if(f<14&&parked)this.tryPass(v,dx,dz,o,lateral,reach)
     if(o.owner==='traffic'&&v.offset&&v.bypass&&parallel>.8&&Math.abs(angle(v.dir-o.dir))>2.5){
       v.bypass=0;v.decision=1.5
     }
   }
   const yieldTo=p=>{
     if(p.hidden||Math.abs(p.y-v.y)>2.2)return
     const x=p.x-v.x,z=p.z-v.z,f=x*dx+z*dz
     if(f<0||f>38)return
     const lateral=z*dx-x*dz,t=Math.max(0,f-length*.5)/Math.max(v.speed,3)
     if(Math.abs(lateral)>width*.5+.66){
       if(t>2.45||!p.crossing&&p!==sim.player&&!(p.panic>0))return
       const across=p===sim.player?p.vz*dx-p.vx*dz:p.speed*(-Math.cos(p.dir)*dx-Math.sin(p.dir)*dz)
       if(!across||Math.abs(lateral+across*t)>width*.5+1.12)return
     }else v.clearPath=Math.min(v.clearPath,Math.max(0,f-length*.5-.48))
     const gap=f-length*.5-1.6
     speed=Math.min(speed,Math.sqrt(Math.max(0,18*gap)),Math.max(0,gap*1.3))
   }
   if(!sim.vehicle)yieldTo(sim.player)
   if(sim.transfer)yieldTo(sim.transfer.spot)
   for(const p of v.walkers)yieldTo(p)
   return speed
 }
 driveAI(v,dt){
   const sim=this.sim
   if(v.hidden||dt<=0)return
   if(v.stunned>0){
     v.stunned-=dt
     v.vx=damp(v.vx,0,4.6,dt);v.vz=damp(v.vz,0,4.6,dt)
     slideDriver(sim,v,dt)
     v.speed=0;v.brake=true;v.blocked+=dt
     if(v.stunned<=0){
       const r=sim.roads.nearest(v.x,v.z,35)
       if(r){v.e=r.e;v.t=r.t;v.sign=Math.cos(v.dir-r.dir)>=0?1:-1}
       v.curve=v.plan=null;v.turn=v.offset=v.bypass=0;v.passage=v.waitSince=v.intent=null;v.sense=0
     }
     return
   }
   this.sensors(v,dt)
   const {e,sign}=v,node=sign===1?e.b:e.a
   const remain=(sign===1?1-v.t:v.t)*e.len
   const intro=firstTrip(sim)
   let speed=Math.min(e.speed*v.pace,v.kind==='truck'?14:29)*sim.rules.flow*(1-.18*sim.weather.rain)
   v.decision-=dt
   let limit=Infinity
   if(!v.curve){
     if(intro&&boulevard(e)&&sign<0)v.outer=false
     if(!v.plan&&remain<Math.max(29,.72*speed+.055*speed*speed))this.planTurn(v)
     leaveCrossing(v)
     const route=approachTo(e,sign)
     if(route){
       const gate=stopLine(route,remain,VEHICLES[v.key].length*.5)
       const protect=intro&&route.node.z===720&&e.grid&&e.tz!==0
       if(route.entry!==e&&!v.intent&&gate<28)v.intent=this.routePlan(route.entry,route.sign,v.outer)
       const approachSpeed=(v.intent?.turn??v.turn)?11.4:15.6
       speed=Math.min(speed,Math.sqrt(approachSpeed**2+14*Math.max(0,gate)))
       if(mustWait(sim,v,route,gate,protect)){
         limit=Math.max(0,gate)
         speed=Math.min(speed,Math.max(0,(gate-.27)*1.72),Math.sqrt(16*Math.max(0,gate-.28)))
       }
     }
     if(v.plan?.turn){
       const target=v.turn>0?6.6:8.1
       speed=Math.min(speed,Math.sqrt(target*target+12*Math.max(0,remain-v.plan.depth-1)))
     }else if(node.junction&&remain<17)speed=Math.min(speed,14.4)
   }else speed=Math.min(speed,v.turn>0?6.6:8.1)
   speed=this.followingSpeed(v,speed)
   if(sim.wanted.level&&sim.wanted.distance<52&&d2(v,sim.focus)<42*42)speed*=.54
   if(speed<.32)speed=0
   v.brake=speed<v.speed-.054||speed<.4
   v.light=sim.weather.hour>17.9||sim.weather.hour<6.2||sim.weather.rain>.3||isTunnel(v.x,v.z)
   v.blocked=speed<.4?v.blocked+dt:0
   v.speed=approach(v.speed,speed,(v.brake?12.4:4.9)*dt)
   v.speed=Math.min(v.speed,limit/dt,v.clearPath/dt)
   const move=dt*v.speed
   v.odometer+=move
   if(!v.curve&&v.plan?.turn&&remain<=v.plan.depth&&limit===Infinity)this.beginCurve(v)
   v.bypass=Math.max(0,v.bypass-move)
   v.offset=approach(v.offset,v.bypass>0?v.shift:0,dt*2.7)
   let target
   if(v.curve){
     target=this.turnPosition(v,move)
     target.x+=Math.cos(target.dir)*v.offset;target.z+=Math.sin(target.dir)*v.offset
   }
   else{
     v.t+=move*sign/e.len
     if(v.t<0||v.t>1)this.choose(v,Math.max(0,move-remain))
     target=lanePoint(v.e,v.sign,v.t,v.outer)
     target.x-=v.e.tz*v.sign*v.offset;target.z+=v.e.tx*v.sign*v.offset
     const limit=dt*3.1
     const x=v.x+Math.sin(target.dir)*move,z=v.z-Math.cos(target.dir)*move
     // Bound correction after a shunt so a recovering driver cannot teleport.
     target.x=x+clamp(target.x-x,-limit,limit)
     target.z=z+clamp(target.z-z,-limit,limit)
   }
   const error=angle(target.dir-v.dir)
   v.steer=damp(v.steer,clamp(error*3.3,-1,1),10,dt)
   v.roll=damp(v.roll,v.steer*(v.kind==='moto'?-.39:.043),7,dt)
   v.dir=dampAngle(v.dir,target.dir,12,dt)
   v.vx=(target.x-v.x)/dt;v.vz=(target.z-v.z)/dt
   v.x=target.x;v.z=target.z;v.y=v.ground=target.y
   v.pitch=damp(v.pitch,Math.atan2((v.e.b.y-v.e.a.y)*v.sign,v.e.len),6,dt)
 }
 reverse(p){
   p.sign*=-1;p.rest=this.foot(.38,1.15);p.action='look'
   p.detour=0;p.crossing=0;p.crosswalk=null
 }
 corner(p){
   const sim=this.sim,rng=this.foot,east=p.axis==='x'
   const end=p.sign>0?p.high+16:p.low-16
   const other=Math.round(p.lane/120),side=Math.sign(p.lane-120*other)
   const bound=east?(p.sign>0?960:-960):(p.sign>0?720:-840)
   if(!p.beach&&end!==bound){
     const x=east?end:other*120,z=east?other*120:end
     const junction=sim.roads.nodeMap.get(x*20+','+z*20)
     // Cross only during a walk interval. Cars on side roads see an occupied
     // crossing in their braking calculation, including turning traffic.
     if(junction&&!(firstTrip(sim)&&z===720)&&rng()<(junction.signal?.46:.24)){
       p.low+=p.sign*120;p.high+=p.sign*120
       const branch=junction.links.some(l=>(east?l.e.tz:l.e.tx)*l.sign*side>.8)
       if(branch){
          // Aim at the middle of the painted bars, with space to pass.
          p.lane=other*120+side*(cityWidth(other,p.axis)+2.57)+p.sign*.37
          crossAt(p,junction,east?p.sign:0,east?0:p.sign,cityWidth(end/120,east?'z':'x'))
       }
       return
     }
   }
   if(!p.beach&&rng()<.74){
     // Stay on the same corner and continue down the adjacent pavement.
     const block=other+(side<0?-1:0)
     if(block>=(east?-7:-8)&&block<=(east?5:7)){
       p.axis=east?'z':'x'
       p.lane=end-p.sign*(cityWidth(end/120,p.axis)+rng(1.33,3.83))
       p.sign=side;p.low=block*120+16;p.high=p.low+88;p.crossing=0
       return
     }
   }
   this.reverse(p)
 }
 cityHeading(p){
   let east=p.axis==='x'
   const coordinate=east?p.x:p.z
   if(coordinate>=p.high&&p.sign>0||coordinate<=p.low&&p.sign<0){
     this.corner(p);east=p.axis==='x'
   }
   const across=clamp((p.lane-(east?p.z:p.x))*.88,-.99,.99)
   return Math.atan2(east?p.sign:across,east?-across:-p.sign)
 }
 shoulderHeading(p){
   let e=p.path
   const x=p.x-e.a.x,z=p.z-e.a.z
   const t=x*e.tx+z*e.tz
   if(!p.crosswalk&&shoulderEnd(p,t)){
     this.reverse(p)
     return p.dir
   }
   if(p.sign>0?t>e.len-.54:t<.54){
     const node=p.sign>0?e.b:e.a
     const onward=node.links.find(o=>o.e!==e&&o.e.name===e.name&&!o.e.bridge&&!o.e.tunnel&&
       o.sign*p.sign*(o.e.tx*e.tx+o.e.tz*e.tz)>.7)
     if(!onward)this.reverse(p)
     else{
       p.lane=p.lane*onward.sign*p.sign
       p.sign=onward.sign;e=p.path=onward.e
     }
   }
   const lane=(p.z-e.a.z)*e.tx-(p.x-e.a.x)*e.tz
   const across=clamp((p.lane-lane)*.78,-1.2,1.2)
   return Math.atan2(e.tx*p.sign-e.tz*across,-e.tz*p.sign-e.tx*across)
 }
 react(p,obj,dist,dx,dz,dt){
   const sim=this.sim
   const driving=sim.vehicle&&Math.abs(obj.speed)>4
   const alarm=sim.horn>0||sim.wanted.level>=2
   p.hitLock-=dt;p.notice-=dt
   if(dist>15||Math.abs(obj.y-p.y)>3.4)return
   if(driving||alarm){
     let threat=alarm&&dist<8.5
     if(driving){
       const axisX=Math.sin(obj.dir),axisZ=-Math.cos(obj.dir)
       const along=axisX*dx+axisZ*dz,side=axisX*dz-axisZ*dx
       const width=VEHICLES[obj.key].width*.5
       // A passing commuter in the next lane should not empty a pavement.
       const crossing=along*Math.sign(obj.speed)>-.9&&Math.abs(side)<width+1.9&&
         dist<Math.min(15,4+Math.abs(obj.speed)*.72)
       if(crossing){
          threat=true
          const direction=Math.sign(side)||(p.uid%2?1:-1)
          p.escape=obj.dir+direction*PI*.5
       }
       if(p.hitLock<=0&&Math.abs(obj.speed)>5&&clearance(p,obj)<.42){
          p.hitLock=4;sim.wanted.add(1.1,'Reckless driving')
          sim.emit('sfx','horn');threat=true
       }
     }
     if(threat){
       if(!driving||!Number.isFinite(p.escape))p.escape=Math.atan2(dx,-dz)
       p.panic=1.58;p.rest=0;p.notice=4
     }
   }else if(!sim.vehicle&&dist<3.45&&p.notice<=0&&!p.crosswalk&&p.panic<=0&&p.pace<2.6){
     p.notice=11
     if(this.foot()<.38){p.rest=2.27;p.action=this.foot()<.68?'wave':'look'}
   }
 }
 steerWalker(p,dir,goal,dt){
   const sim=this.sim
   dir=passParked(sim,p,dir)
   const dx=Math.sin(dir),dz=-Math.cos(dir)
   let turn=0
   for(const o of p.nearby){
     if(o.hidden)continue
     const x=o.x-p.x,z=o.z-p.z,forward=x*dx+z*dz,side=z*dx-x*dz
     if(forward<-.18||forward>1.92||Math.abs(side)>1.05)continue
     // Keep right when meeting another walker head on.
     const offset=Math.abs(side)<.16?1:-Math.sign(side)
     turn+=offset*(1.15-Math.abs(side))*(1-forward*.36)
   }
   if(!sim.vehicle&&p.panic<=0){
     const o=sim.player,x=o.x-p.x,z=o.z-p.z,f=x*dx+z*dz,r=z*dx-x*dz
     if(f>0&&f<2.52&&Math.abs(r)<1.17&&Math.abs(o.y-p.y)<2)turn+=(r<.06?1:-1)*(1.2-Math.abs(r))
   }
   for(const v of p.cars){
     if(v.hidden||v===p.around||Math.abs(v.y-p.y)>2)continue
     const x=v.x-p.x,z=v.z-p.z,f=x*dx+z*dz,r=z*dx-x*dz
     if(f<-.1||f>5.6||Math.abs(r)>4.4)continue
     const gap=clearance(p,v)
     if(gap<1.6){
       turn+=(r<.04?1:-1)*(1.66-gap)
       if(gap<.46&&Math.abs(v.speed)>2)goal=0
     }else if(p.crossing&&Math.abs(v.speed)>3&&gap<4.2&&x*v.vx+z*v.vz<0)goal=0
   }
   // Look far enough ahead to walk around a lamp instead of vibrating on it.
   p.detour=approach(p.detour,0,dt*1.52)
   const wall=sim.walls.circle(p.x+dx*.92,p.z+dz*.92,p.y,.39,1.66)
   if(wall){
     const n=wall.nz*dx-wall.nx*dz
     if(Math.abs(p.detour)<.1)p.detour=(Math.abs(n)>.18?Math.sign(n):p.uid%2?1:-1)*.92
     else p.detour=Math.sign(p.detour)*.92
   }
   p.dir=dampAngle(p.dir,dir+clamp(turn+p.detour,-1.36,1.36),p.panic>0?12:7.8,dt)
   p.speed=damp(p.speed,goal,9,dt)
 }
 walkAI(p,dt){
   const sim=this.sim,obj=sim.focus
   if(p.hidden)return
   if(p.fixed){
      p.phase=(p.phase+dt*(p.action==='dance'?5.66:p.action==='wave'?2.63:1.73))%TAU
      p.homeDir??=p.dir
      const looking=d2(p,obj)<49&&Math.abs(p.y-obj.y)<2.3&&
        !sim.walls.trace([p.x,p.y+1.52,p.z],[obj.x,obj.y+1.2,obj.z]).hit
      p.dir=dampAngle(p.dir,looking?heading(p,obj):p.homeDir,looking?3.7:1.9,dt)
      return
   }
   const dx=p.x-obj.x,dz=p.z-obj.z,dist=Math.hypot(dx,dz)
   if(dist>92){
     if((sim.frame+p.uid)%4!==0)return
     dt=Math.min(.14,dt*4)
   }
   if((p.sense-=dt)<=0){
     p.sense=.19+(p.uid%4)*.03
     this.pedestrians.find(sim.people,sim.time,p,4.6,p.nearby)
     this.traffic.find(sim.vehicles,sim.time,p,16,p.cars)
   }
   this.react(p,obj,dist,dx,dz,dt)
   let goal=p.pace*(1+.124*sim.weather.rain),dir=p.dir
   p.next-=dt
   if(p.panic>0){
     p.panic-=dt;goal=5.1;dir=p.escape;p.action='panic';p.rest=0
     if(p.panic<=0)p.escape=undefined
   }else if(p.rest>0){
     p.rest-=dt;goal=0
     if(dist<8)dir=heading(p,obj)
   }else{
     dir=p.path?this.shoulderHeading(p):this.cityHeading(p)
     if(p.next<=0&&!p.crosswalk&&!p.rest){
       p.rest=this.foot(1.8,p.pace>2.65?2.75:5.5)
       p.action=p.style===8&&this.foot()<.19?'salute':this.foot.pick(gestures)
       p.next=this.foot(12,33)
     }
     if(p.rest>0)goal=0
     else{
       if(p.crosswalk)goal=crossingSpeed(sim,p,goal,dt)
       if(goal===0){
         p.action='look'
         dir=p.crosswalk.dir+.55*Math.sin(p.crosswalk.wait*2.7)
       }else p.action=goal>2.65?'run':'walk'
     }
   }
   if(goal>0)this.steerWalker(p,dir,goal,dt)
   else{
     p.dir=dampAngle(p.dir,dir,6,dt)
     p.speed=damp(p.speed,0,11,dt)
     if(p.speed<.04)p.speed=0
   }
   let {x,z}=pedestrianStep(sim,p,p.x+Math.sin(p.dir)*p.speed*dt,p.z-Math.cos(p.dir)*p.speed*dt)
   // A bus shelter or bench may have overlapping colliders at a corner.
   // Resolve both, or retain the last safe position and change course.
   for(let i=0;i<4;i++){
     const hit=sim.walls.circle(x,z,p.y,.31,1.7)
     if(!hit)break
     if(i===3){x=p.x;z=p.z;break}
     const step=pedestrianStep(sim,p,x+hit.nx*(hit.depth+.002),z+hit.nz*(hit.depth+.002))
     x=step.x;z=step.z
     if(p.panic>0)p.escape=Math.atan2(hit.nx,-hit.nz)
   }
   // The centre's pavement decks sit above the flat street grid. Only
   // open road, slopes and beach need a fresh ground search every step.
   const deck=p.axis&&!p.beach&&Math.abs(x)<940&&z>-820&&z<704?sim.terrain.deck(x,z,p.y):-Infinity
   const y=deck>0?deck:sim.terrain.ground(x,z,p.y)
   const valid=y>-.05&&Math.abs(y-p.y)<.8
   const travelled=valid?Math.hypot(x-p.x,z-p.z):0
   if(valid){p.x=x;p.y=y;p.z=z}
   if(goal>0){
     p.elapsed+=dt
     if(p.elapsed>1.17){
       if(Math.hypot(p.x-p.holdX,p.z-p.holdZ)<.41){
         p.stuck+=p.elapsed;this.reverse(p)
       }else p.stuck=0
       p.holdX=p.x;p.holdZ=p.z;p.elapsed=0
     }
   }else{p.holdX=p.x;p.holdZ=p.z;p.elapsed=0}
   const motion=p.action==='walk'||p.action==='run'||p.action==='panic'
   if(motion&&p.speed<.16)p.action='idle'
   const rate=motion&&p.speed>.16?TAU*travelled/stride(p.action,p.speed):dt*(p.action==='wave'?2.98:1.6)
   p.phase=(p.phase+rate)%TAU
 }
 update(dt){
   if(dt<=0)return
   this.refresh()
   const car=this.sim.vehicle
   if(car?.owner==='borrowed'&&car.cars){
     // Taking over a stopped car detaches AI steering and cached neighbours.
     car.cars=car.walkers=car.plan=car.curve=null
     car.turn=0;car.passage=null
   }
   for(const v of this.sim.vehicles)if(v.owner==='traffic')this.driveAI(v,dt)
   for(const p of this.sim.people)this.walkAI(p,dt)
 }
}

export class Pursuit {
 constructor(sim){
   this.sim=sim
   this.units=[]
   this.heat=0;this.level=0;this.timer=0;this.escape=0;this.distance=Infinity
   this.alert=0;this.capture=0;this.next=0;this.cooldown=0;this.crimeLock=0
   this.pressure=0;this.serial=0;this.report=null;this.nearby=false
   this.rng=random(.718+.037*sim.save.day)
 }
 get seen(){return this.alert>0}
 get duration(){return 8+this.level*3}
 sighted(p){
   // Share only the last confirmed coordinates. Units losing sight no longer
   // get an omniscient route to the player inside a building or down an alley.
   const report=this.report||(this.report={})
   report.x=p.x;report.y=p.y;report.z=p.z;report.dir=p.dir
   report.vx=p.vx;report.vz=p.vz;report.speed=p.speed
   report.time=this.sim.time
 }
 add(amount,reason='Pursuit',force=false){
   const sim=this.sim
   if(!sim.rules.police||!(amount>0))return
   if(!force&&(sim.jobs.task?.id==='story-0'||this.cooldown>0||this.crimeLock>0))return
   this.crimeLock=1.15
   const old=this.level
   this.heat=clamp(this.heat+amount,0,5)
   this.level=Math.ceil(this.heat-.00001)
   this.escape=0;this.alert=4.5;this.sighted(sim.focus)
   if(this.level>old){
     this.pressure=0;this.next=Math.min(this.next,.34)
     sim.notify(reason+' · Wanted '+this.level+'/5','red','shield')
     sim.emit('sfx','siren')
     sim.save.stats.maxHeat=Math.max(sim.save.stats.maxHeat,this.level)
   }
 }
 clear(quiet=true){
   const old=this.level,sim=this.sim
   this.heat=this.level=this.escape=this.capture=this.alert=this.timer=this.pressure=this.next=this.crimeLock=0
   this.cooldown=5;this.distance=Infinity;this.report=null;this.nearby=false
   for(const v of this.units){sim.removeVehicle(v);v.hidden=true}
   this.units.length=0
   if(!quiet&&old>0){
     sim.save.stats.escapes++
     sim.notify('You lost the cops','aqua','shield')
     sim.emit('sfx','discover')
     sim.jobs?.escaped(old)
   }
 }
 spawn(){
    if(!this.seen||!this.report)return false
    const sim=this.sim,p=this.report
    const first=this.units.length===0
    // Respond to a report from behind or from a connecting street. No new
    // units are placed around an unseen player during the escape countdown.
    for(let i=0;i<6;i++){
      const r=roadAhead(sim,p,first?44:62,first?77:111,first||this.units.length===1,this.rng)
      if(!r)return false
      const sign=Math.cos(heading(r,p)-r.dir)>0?1:-1
      const spawn=lanePoint(r.e,sign,r.t)
      if(d2(sim.focus,spawn)<35*35||sim.vehicles.some(v=>!v.hidden&&d2(v,spawn)<8*8))continue
      if(sim.walls.circle(spawn.x,spawn.z,spawn.y,1.3,1.7,false))continue
      const v=spawnVehicle('patrol',spawn,'law')
      const speed=12+this.level
      Object.assign(v,{nextRoute:0,route:[],cursor:0,phase:this.rng(0,TAU),speed,
        vx:Math.sin(spawn.dir)*speed,vz:-Math.cos(spawn.dir)*speed,
        life:0,lost:0,unit:++this.serial,clear:false,sweep:null,reverse:0,sense:0,cars:[]})
      this.units.push(v);sim.vehicles.push(v)
      return true
    }
    return false
 }
 visible(v,p,dist,vertical){
   const sim=this.sim
   const fog=sim.weather.mist*28+sim.weather.rain*11
   if(dist>104+this.level*2-fog||vertical>12+dist*.12)return false
   if(sim.walls.trace([v.x,v.y+1.57,v.z],[p.x,p.y+1.16,p.z],.09).hit)return false
   for(let i=1;i<5;i++){
     const x=lerp(v.x,p.x,i*.2),z=lerp(v.z,p.z,i*.2),y=lerp(v.y,p.y,i*.2)
     if(sim.terrain.ground(x,z,y)>y+1.45)return false
   }
   return true
 }
 destination(v,dist){
   const sim=this.sim,p=this.report
   if(v.clear&&dist<80){
     const x=v.x-p.x,z=v.z-p.z,fx=Math.sin(p.dir),fz=-Math.cos(p.dir)
     const front=x*fx+z*fz,lateral=z*fx-x*fz
     // An oncoming unit passes to one side before turning to pursue. Driving
     // straight into a speeding suspect produces unavoidable frontal impacts.
     if(front>0&&p.speed>11&&Math.cos(p.dir-v.dir)<-.36){
       const side=lateral>0?1:-1
       return {x:p.x-fx*13-fz*side*6.4,z:p.z-fz*13+fx*side*6.4}
     }
     const t=Math.min(dist*.009,.55)
     // Intercept the heading of a moving car, with a different side assigned to
     // each support unit. Close in behind a slowing target without ramming it.
     const side=v.unit%3===1?0:(v.unit%3===2?1:-1)*Math.min(3,dist*.093)
     return {x:p.x+p.vx*t+Math.cos(p.dir)*side,z:p.z+p.vz*t+Math.sin(p.dir)*side}
   }
   if(v.sweep&&v.sweep.time<p.time)v.sweep=null
   if(!this.seen&&d2(v,p)<17*17&&!v.sweep){
     const a=p.dir+(v.unit%2?PI*.5:-PI*.5)
     const q=localPoint(p,0,this.rng(41,88),a)
     const road=sim.roads.nearest(q.x,q.z,74)
     if(road){v.sweep={x:road.x,z:road.z,time:sim.time};v.nextRoute=0}
   }
   const target=v.sweep||p
   if(sim.time>=v.nextRoute){
      v.nextRoute=sim.time+this.rng(.84,1.46)
      v.route=sim.roads.route(v,target)
      v.cursor=0
   }
   while(v.cursor<v.route.length&&d2(v,v.route[v.cursor])<9*9)v.cursor++
   return v.route[v.cursor]||target
 }
 avoid(v,dest,dt){
   const sim=this.sim,hero=sim.focus
   const desired=heading(v,dest)
   let turn=angle(desired-v.dir)
   const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
   if((v.sense-=dt)<=0){nearby(sim.vehicles,v,38,v.cars);v.sense=.13}
   let speed=Infinity
   for(const o of v.cars){
     if(o.hidden||o===hero||Math.abs(o.y-v.y)>2.6)continue
     const x=o.x-v.x,z=o.z-v.z,f=x*dx+z*dz,r=z*dx-x*dz
     if(f<=0||f>24||Math.abs(r)>2.32)continue
     if(o.owner==='law'&&Math.abs(angle(v.dir-o.dir))<.9){
       speed=Math.min(speed,Math.max(0,o.speed+f-6.1))
     }else{
       turn+=clamp((r>0?-1:1)*(1-f/24)*.67,-.59,.59)
       if(f<7)speed=Math.min(speed,Math.max(1.7,(f-3)*1.57))
     }
   }
   v.steer=damp(v.steer,clamp(turn*1.75,-1,1),10,dt)
   v.roll=damp(v.roll,v.steer*.059,7,dt)
   v.dir=angle(v.dir+clamp(turn,-dt*2.35,dt*2.35))
   return Math.min(speed,Math.abs(turn)>.87?5.8:52/(1+3.1*Math.abs(turn)))
 }
 chase(v,dt){
   const sim=this.sim,hero=sim.focus
   const dist=distance(v,hero),vertical=Math.abs(v.y-hero.y)
   v.life+=dt;v.phase+=17*dt;v.light=true
   if(dist>355||vertical>47)v.lost+=dt
   else v.lost=0
   v.clear=false
   if(v.stunned>0){
     v.stunned-=dt
     v.vx=damp(v.vx,0,3,dt);v.vz=damp(v.vz,0,3,dt)
     v.x+=v.vx*dt;v.z+=v.vz*dt;v.speed=0
     return
   }
   v.clear=this.visible(v,hero,dist,vertical)
   if(v.clear){
     this.sighted(hero);this.alert=3.1
     if(dist<8.15&&vertical<2.1&&!sim.inWater&&Math.abs(hero.speed)<3.2)this.nearby=true
   }
   const dest=this.destination(v,dist)
   const max=22.5+4.23*this.level+Math.abs(this.report.speed)*.18
   let speed=Math.min(this.seen?max:15,this.avoid(v,dest,dt))
   // Brake on closing speed as well as range. A stationary player can be
   // arrested without being continually shunted out of the capture radius.
   if(v.clear){
     const stand=hero.key?Math.min(7.05,3.54+VEHICLES[hero.key].length*.5):4.37
     const gap=Math.max(0,dist-stand)
     const away=Math.max(0,((hero.x-v.x)*hero.vx+(hero.z-v.z)*hero.vz)/Math.max(dist,.01))
     speed=Math.min(speed,Math.sqrt(away*away+21*gap),away+gap*1.4)
   }else if(d2(v,dest)<4)speed=Math.min(speed,1.4)
   v.brake=speed<v.speed-.45||speed<.1
   v.speed=approach(v.speed,speed,(v.brake?18:8.4+this.level)*dt)
   let motion=v.speed
   if(v.reverse>0){
     v.reverse-=dt;v.dir=angle(v.dir+dt*(v.unit%2?3:-3));motion=-2.25
   }
   v.vx=Math.sin(v.dir)*motion;v.vz=-Math.cos(v.dir)*motion
   const nx=v.x+v.vx*dt,nz=v.z+v.vz*dt
   const h=sim.terrain.ground(nx,nz,v.y)
   const wall=sim.walls.circle(nx,nz,v.y,1.13,1.49,false)
   if(wall||h<-.17||Math.abs(h-v.y)>1.1){
     v.speed=0;v.vx=v.vz=0;v.blocked+=dt
     if(v.reverse<=0){v.reverse=.47;v.nextRoute=0}
     if(wall){v.x+=wall.nx*.06;v.z+=wall.nz*.06}
   }else{
     v.x=nx;v.z=nz;v.y=v.ground=h
     v.blocked=Math.max(0,v.blocked-dt*.24)
     v.odometer+=motion*dt
   }
 }
 update(dt){
   const sim=this.sim
   this.cooldown=Math.max(0,this.cooldown-dt);this.crimeLock=Math.max(0,this.crimeLock-dt)
   if(!this.level)return
   if(!sim.rules.police){this.clear();return}
   this.timer+=dt;this.alert=Math.max(0,this.alert-dt)
   this.next-=dt
   if(this.seen&&this.units.length<Math.min(6,this.level+1)&&this.next<=0){
     this.next=this.spawn()?1.43:.68
   }
   this.nearby=false;this.distance=Infinity
   let tracking=false
   for(let i=this.units.length-1;i>=0;i--){
      const v=this.units[i]
      if(v.blocked>5||v.lost>5||v.damage>=1){
        this.units.splice(i,1);sim.removeVehicle(v);v.hidden=true
        continue
      }
      this.chase(v,dt)
      if(v.clear)tracking=true
      this.distance=Math.min(this.distance,distance(v,sim.focus))
   }
   this.pressure=Math.max(0,this.pressure+dt*(tracking?1:-1.6))
   if(this.level<5&&this.pressure>=27&&tracking)this.add(1,'Police backup called')
   this.capture=clamp(this.capture+dt*(this.nearby?.37:-.7))
   if(this.capture>=1){
      const fine=Math.min(sim.save.money,85+this.level*70)
      sim.save.money-=fine;sim.save.stats.caught++
      this.clear()
      sim.jobs?.stop('Arrested by the police')
      sim.notify('Busted · Fine $'+fine,'red','shield')
      sim.emit('sfx','fail');sim.recover(true)
      return
   }
   if(this.alert<=0)this.escape+=dt
   else this.escape=Math.max(0,this.escape-dt*1.35)
   if(this.escape>=this.duration)this.clear(false)
 }
}
