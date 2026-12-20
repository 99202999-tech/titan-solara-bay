import {touchMeeting} from './meeting.js'
import {VEHICLES} from '../assets/vehicles.js'
import {clamp,angle,approach,damp,TAU} from '../core/math.js'
import {MAX} from '../world/geo.js'
import {isTunnel} from '../world/terrain.js'

// Tuned per model. The forward model is a bicycle steering approximation,
// lateral tyre relaxation and torque-limited traction, with separate roll,
// pitch, grade, aerodynamic resistance, air time, bursts of boost and damage.
function tune(price,kmh,accel,brake,base,grip,turn,mass,color){
 return {price,kmh,accel,brake,base,grip,turn,mass,color}
}
export const GARAGE={
 comet:tune(0,248,9.3,15.2,2.62,1.04,1.02,1290,0xff3926),
 hatch:tune(2100,182,7.5,13,2.34,1.03,1.17,990,0x33c4ba),
 cab:tune(2900,195,7.8,13.2,2.84,.93,1,1520,0xffbd30),
 saloon:tune(3600,221,8.4,14.4,2.79,1,1,1470,0x4284ba),
 moto:tune(4200,269,11.8,15.2,1.44,.95,1.16,229,0x0fbfc4),
 dune:tune(5300,189,7,12.9,2.78,1.04,.92,2310,0xe78336),
 van:tune(4800,168,5.7,11,2.84,.98,.92,2590,0xdbcec1),
 freight:tune(7200,141,4.6,9.1,4.35,.86,.75,7410,0x276086),
 jet:tune(6400,152,8.2,8.5,3.8,.72,.92,1020,0x2197c7),
 patrol:tune(15000,262,10.8,15.7,2.96,1.06,1.02,1650,0xf3f1e8),
 volt:tune(22400,312,12.5,16.3,2.73,1.12,1.12,1410,0xf2e5ad),
 heli:tune(35000,237,10.4,9,3.8,.76,1,2140,0xf56438)
}
export const CATEGORIES={car:'Car',moto:'Motorcycle',truck:'Truck',boat:'Boat',heli:'Helicopter'}
export const COLORS=[
 ['Coral',0xff3926],['Flame',0xf6762e],['Sun',0xffc43d],['Sand',0xf2dfac],['Ice',0xf1f5fb],['Silver',0xa2adb7],
 ['Midnight',0x1d2541],['Ink',0x12161e],['Mint',0x32e5c4],['Jade',0x0b7f66],['Lagoon',0x1b86d2],['Cobalt',0x3046b8],
 ['Orchid',0x8e47b1],['Fuchsia',0xf4419a],['Rose',0xff9aae],['Burgundy',0x982844],['Lime',0xb7e13d],['Copper',0x9a5738]
]
export const UPGRADES={
 engine:{label:'Engine',price:810,text:'More power and a higher top speed.'},
 grip:{label:'Grip',price:540,text:'Better handling and braking.'},
 armor:{label:'Armor',price:700,text:'Take less damage in crashes.'},
 boost:{label:'Nitro',price:925,text:'Longer boosts and faster recharge.'}
}
export const stock=key=>({paint:GARAGE[key].color,accent:0xffe6c1,engine:0,grip:0,armor:0,boost:0,kit:0,damage:0})
export function spawnVehicle(key,p,owner='public',spec=null){
 const model=VEHICLES[key],options=spec||stock(key)
 return {key,kind:model.kind,owner,x:p.x,z:p.z,y:p.y??0,ground:p.y??0,dir:p.dir||0,pitch:0,roll:0,grade:0,
  vx:0,vy:0,vz:0,speed:0,side:0,steer:0,spin:0,rpm:.13,gear:1,shift:0,brake:false,light:false,
  odometer:0,boosting:false,nitro:1,boostLock:0,rotor:0,rotorSpeed:0,fall:0,air:0,airDistance:0,slip:0,
  impactLock:0,bounce:0,bounceSpeed:0,sinking:0,autoStop:false,suspension:null,wheelAngle:null,
  paint:p.paint??options.paint,accent:options.accent,kit:options.kit,
  damage:options.damage||0,mods:options,steeringVelocity:0,turn:0,hidden:false,blocked:0,headlights:0}
}
export function stop(v){
 v.speed=v.vx=v.vz=v.vy=v.side=v.spin=v.steer=v.air=v.fall=v.bounce=v.bounceSpeed=v.airDistance=v.sinking=v.slip=0
 v.brake=v.boosting=v.autoStop=false;v.impactLock=v.shift=v.roll=0;v.gear=1;v.rpm=.13
 v.wheelAngle=0;v.suspension?.fill(0)
 if(Math.abs(v.pitch)<.08||v.kind==='heli')v.pitch=0
}
export function place(v,p){
 v.x=p.x;v.z=p.z;v.y=v.ground=p.y??0;v.dir=p.dir||0;v.pitch=0;v.roll=v.grade=0
 stop(v)
}
export function topSpeed(v){
 return GARAGE[v.key].kmh/3.6*(1+.048*(v.mods?.engine||0))*(1-.38*clamp(v.damage-.3))
}
export function vehicleMatrixAngles(v){return [v.pitch,-v.dir,v.roll]}
function damage(sim,v,speed){
 const factor=(1-.17*(v.mods?.armor||0))*sim.rules.damage
 const lost=clamp((speed-2)*.0093,.003,.36)*factor
 v.damage=clamp(v.damage+lost)
 if(v.owner==='player'&&sim.save.garage[v.key])sim.save.garage[v.key].damage=v.damage
 return lost
}
function applyHit(sim,v,speed,what){
 if(v.impactLock>0||speed<2.1)return
 v.impactLock=.37
 const lost=damage(sim,v,speed)
 sim.hit(v,speed,what,lost)
}
function confine(v){
 if(Math.abs(v.x)>MAX){v.x=clamp(v.x,-MAX,MAX);v.vx*=-.2}
 if(Math.abs(v.z)>MAX){v.z=clamp(v.z,-MAX,MAX);v.vz*=-.2}
}
function collideWalls(sim,v){
 const spec=VEHICLES[v.key],air=v.kind==='heli'
 const radius=spec.width*(air?.65:.48)
 const extent=(spec.length*.5-radius)*(air?.69:1)
 const count=spec.length>5?5:3
 const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
 const height=spec.height*(air?.83:.9)
 let max=0,kind
 for(let i=0;i<count;i++){
  const index=i%2===0?i*.5:count-1-(i-1)*.5
  const arm=extent*(1-2*index/(count-1))
  const x=v.x+dx*arm,z=v.z+dz*arm
  const hit=sim.walls.circle(x,z,v.y,radius,height,Math.abs(v.speed)<6)||touchMeeting(sim,x,z,v.y,radius)
  if(!hit)continue
  if(air&&hit.hit.top<v.y+.45&&v.vy<=0){
    if(v.vy< -9)applyHit(sim,v,-v.vy,'landing')
    v.y=v.ground=hit.hit.top;v.vy=0;continue
  }
  v.x+=hit.nx*(hit.depth+.004);v.z+=hit.nz*(hit.depth+.004)
  const speed=-(v.vx*hit.nx+v.vz*hit.nz)
  if(speed>0){
    const j=speed*1.21
    v.vx=(v.vx+hit.nx*j)*.89;v.vz=(v.vz+hit.nz*j)*.89
    v.spin+=clamp((dx*hit.nz-dz*hit.nx)*arm*j*.028,-.58,.58)
    if(speed>max){max=speed;kind=hit.hit.kind}
  }
 }
 if(max>0)applyHit(sim,v,max,kind)
 confine(v)
}
// Closest points on the two longitudinal capsule axes. Testing just the
// bumpers can miss an entire motorcycle alongside a long truck.
function collideCars(sim,v){
 const one=VEHICLES[v.key],fx=Math.sin(v.dir),fz=-Math.cos(v.dir)
 const mass=GARAGE[v.key].mass,r=one.width*.48,a=one.length*.48-r
 for(const o of sim.vehicles){
  if(v===o||o.hidden||o.owner==='rival'&&sim.inRace||Math.abs(o.x-v.x)>10||Math.abs(o.z-v.z)>10)continue
  const two=VEHICLES[o.key]
  if(v.y>o.y+two.height||o.y>v.y+one.height)continue
  const dx=Math.sin(o.dir),dz=-Math.cos(o.dir)
  const b=(two.length-two.width)*.48,radius=r+two.width*.48
  const x=v.x-o.x,z=v.z-o.z,c=fx*dx+fz*dz
  const along=x*fx+z*fz,other=x*dx+z*dz
  let s=clamp(1-c*c>1e-6?(other*c-along)/(1-c*c):-along*.5,-a,a)
  const t=clamp(other+s*c,-b,b)
  s=clamp(t*c-along,-a,a)
  const ux=x+s*fx-t*dx,uz=z+s*fz-t*dz
  const len=Math.sqrt(ux*ux+uz*uz)
  if(len>=radius)continue
  const nx=len>1e-5?ux/len:-fz,nz=len>1e-5?uz/len:fx
  const otherMass=GARAGE[o.key].mass,share=otherMass/(mass+otherMass)
  const closing=(o.vx-v.vx)*nx+(o.vz-v.vz)*nz
  const depth=radius-len+.001
  v.x+=nx*depth*share;v.z+=nz*depth*share
  o.x-=nx*depth*(1-share);o.z-=nz*depth*(1-share)
  if(closing<=0)continue
  const j=closing*1.18
  v.vx+=nx*j*share;v.vz+=nz*j*share
  o.vx-=nx*j*(1-share);o.vz-=nz*j*(1-share)
  v.spin+=clamp((fx*nz-fz*nx)*s/a*j*share*.067,-.92,.92)
  if(closing>1)o.stunned=Math.max(o.stunned||0,clamp(closing*.073,.3,2.75))
  if(closing>2.1)damage(sim,o,closing*clamp((1-share)*1.48,.28,1.34))
  applyHit(sim,v,closing*clamp(share*1.74,.35,1.36),o.owner)
 }
}
// Ratio of road speed to stock redline in each gear. A lower downshift
// threshold keeps the automatic gearbox from hunting while cornering.
const gears5=[0,.225,.407,.604,.804,1]
const gears6=[0,.202,.355,.51,.667,.827,1]
function transmission(v,fwd,throttle,dt){
 const ratio=Math.abs(fwd)/topSpeed(v)
 const gears=v.kind==='truck'?gears5:gears6
 let gear=Math.max(1,v.gear)
 while(gear<gears.length-1&&ratio>=gears[gear])gear++
 while(gear>1&&ratio<gears[gear-1]*.865)gear--
 if(fwd<-.25)gear=-1
 v.shift=Math.max(0,v.shift-dt)
 if(v.gear>0&&gear>v.gear)v.shift=v.kind==='truck'?.17:v.kind==='moto'?.065:.105
 v.gear=gear
 const rotation=gear<0?-fwd/15:ratio/gears[gear]
 const target=clamp(.115+.85*rotation+throttle*.05,.115,1)
 v.rpm=damp(v.rpm,target,13,dt)
}
function boost(sim,v,request,dt){
 const level=v.mods.boost||0
 if(sim.rules.unlimited){v.nitro=1;v.boostLock=0}
 v.boostLock=Math.max(0,v.boostLock-dt)
 v.boosting=!!request&&v.boostLock<=0&&v.nitro>0&&v.damage<1
 if(sim.rules.unlimited)return v.boosting
 if(v.boosting){
   v.nitro=clamp(v.nitro-dt/((v.kind==='car'||v.kind==='moto'||v.kind==='truck'?3:4)+level*1.25))
   if(v.nitro<1e-7){v.nitro=0;v.boostLock=2.7}
 }else v.nitro=clamp(v.nitro+dt*(.066+level*.023))
 return v.boosting
}
// Plan one smooth deceleration to a point a few metres inside the target.
// Use the same tyre/surface estimate as the brakes, including upgrades.
function assist(sim,v,input,speed,brake,resistance){
 const active=v.autoStop
 v.autoStop=false
 if(!sim.cfg.trafficAssist||input.sprint||input.jump||input.gas<=0||speed<-.2||sim.save.waypoint)return input
 const goal=sim.jobs.stage
 if(goal?.type!=='stop')return input
 const x=goal.x-v.x,z=goal.z-v.z
 const ahead=x*Math.sin(v.dir)-z*Math.cos(v.dir)
 const side=Math.abs(x*Math.cos(v.dir)+z*Math.sin(v.dir))
 if(ahead< -goal.radius*.5||side>goal.radius*.89)return input
 const remaining=ahead-goal.radius*.4
 if(remaining<=.35||speed<3.65&&ahead<goal.radius*.5)return {...input,jump:true,gas:0}
 const decel=speed*speed/(2*remaining)
 if(decel<brake+Math.min(resistance,resistance*.12)&&(!active||speed<1.6))return input
 v.autoStop=true
 return {...input,gas:-clamp((decel-resistance)/brake,.07,1)}
}
function driveLand(sim,v,input,dt){
 const config=GARAGE[v.key],mods=v.mods,moto=v.kind==='moto',truck=v.kind==='truck'
 const tx=Math.sin(v.dir),tz=-Math.cos(v.dir)
 const road=sim.roads.nearest(v.x,v.z,16,v.road||{})
 v.road=road
 const paved=!!(road&&road.dist<road.e.half+.5&&road.e.type!=='gravel')
 const area=(v.x>980&&v.z>(v.x>1950?-555:-300)&&v.x<2440&&v.z<654)||(v.x>=-960&&v.x<=960&&v.z>=-840&&v.z<=736)
 const sand=!paved&&!area&&sim.terrain.at(v.x,v.z)<3
 const off=paved||area?0:v.key==='dune'?.12:sand?.62:.4
 const grip=config.grip*(1+.074*mods.grip)*(1-.22*sim.weather.rain-.45*off)
 let fwd=v.vx*tx+v.vz*tz,side=-v.vx*tz+v.vz*tx
 const speed=Math.abs(fwd),brake=config.brake*.76*grip
 const maxSpeed=topSpeed(v),speedRatio=speed/maxSpeed
 const drag=Math.max(.56,config.accel*.54*Math.min(config.grip,1.1)-.54-.015*config.kmh/3.6)
 const resistance=.29+1.07*off+.015*speed+speedRatio*speedRatio*(drag+off*4)
 const gravityDrag=Math.sin(v.grade)*9.81
 input=assist(sim,v,input,fwd,brake,resistance+gravityDrag)
 const gas=input.gas
 const braking=Math.sign(gas)*fwd<-.12
 const ground=v.air===0&&!v.sinking
 const drift=ground&&input.jump&&speed>3
 v.brake=braking||input.jump
 const torque=config.accel*(1+.13*mods.engine)*(1-.35*v.damage)*(1-.65*off)
 const steerSpeed=moto?8:truck?5.4:6.5
 v.steer=damp(v.steer,input.turn,steerSpeed*(input.turn?1:1.55),dt)
 v.spin=damp(v.spin,0,3.7,dt)
 const powered=gas>0&&!braking&&!v.sinking
 const nitro=boost(sim,v,ground&&powered&&input.sprint,dt)

 // Bicycle geometry at low speed. At road speed cap the full-lock yaw
 // rate by lateral tyre grip, so a small key tap can change lanes at 200.
 const lock=Math.tan(.62*config.turn/(1+.046*speed))*speed/config.base
 const load=(moto?20:truck?15.6:18.3)*grip
 const turn=Math.min(lock,moto?1.72:truck?1.24:1.48,load/Math.max(1,speed))
 const steering=clamp(v.steer*sim.cfg.steering,-1.15,1.15)
 v.wheelAngle=steering*(speed<.1?.49:Math.min(.49,Math.atan(turn*config.base/speed)))
 let yaw=ground?turn*steering*Math.sign(fwd):0
 if(drift){
   // Handbrake releases the rear axle. Reduce further rotation as the
   // sliding rear swings out, while leaving countersteer fully effective.
   const slide=side*yaw*fwd<0?clamp((Math.abs(side)/speed-.35)*1.8):0
   yaw*=1.53-.96*slide
 }
 const da=dt*(yaw+v.spin)
 v.dir=angle(v.dir+da)
 if(ground){
   if(braking||input.jump&&!gas){
     const force=braking?Math.abs(gas):.75
     fwd=approach(fwd,0,dt*brake*force)
   }else{
     let accel=(gas<0?.63:1)*gas*torque*(1-.46*clamp(speedRatio))
     accel*=clamp(grip,.12,1.1)*(v.damage>=1?.21:v.shift>0?.69:1)
     if(nitro)accel+=12+.5*mods.boost
     fwd+=accel*dt
   }
   fwd=approach(fwd,0,(resistance+(input.jump?1.65:0))*dt)
   if(Math.abs(fwd)>.48)fwd-=gravityDrag*dt
   const cap=maxSpeed*(1-.57*off)*(nitro?1.16:1)*(v.damage>=1?.22:1)
   fwd=clamp(fwd,Math.min(-13,fwd+16*dt),Math.max(cap,fwd-16*dt))
   if(Math.abs(fwd)<.034&&!gas)fwd=0
 }
 // Rotate chassis-relative momentum into the new frame. Tyres can only
 // dissipate a bounded amount of sideways velocity while in contact.
 const c=Math.cos(da),s=Math.sin(da)
 const u=fwd*c+side*s
 side=side*c-fwd*s
 if(ground){
   const relax=(drift?2.45:12.9)*grip
   side=approach(side,0,Math.min(Math.abs(side)*(1-Math.exp(-dt*relax)),dt*(drift?8.1*grip:load*1.22)))
 }
 v.side=side
 const fx=Math.sin(v.dir),fz=-Math.cos(v.dir)
 v.vx=fx*u-fz*side;v.vz=fz*u+fx*side
 const oldX=v.x,oldZ=v.z
 v.x+=v.vx*dt;v.z+=v.vz*dt
 const y=Math.max(sim.terrain.ground(v.x,v.z,v.y),sim.walls.roof(v.x,v.z,v.y+.2))
 const spread=config.base*.5
 const front=sim.terrain.ground(v.x+fx*spread,v.z+fz*spread,v.y)
 const rear=sim.terrain.ground(v.x-fx*spread,v.z-fz*spread,v.y)
 const leading=u>=0?front:rear,trailing=u>=0?rear:front
 // At a ramp lip the surface drops away ahead of the front wheel.
 // Continue along the supported end's slope until the chassis lifts off.
 let slope=(front-rear)/(spread*2)
 if(front<y-.6*spread)slope=(y-rear)/spread
 else if(rear<y-.6*spread)slope=(front-y)/spread
 const grade=clamp(Math.atan(slope),-.55,.55)
 const tooSteep=y>v.y+.57||ground&&leading>y+.65&&leading-trailing>spread*1.62
 if(tooSteep){
   v.x=oldX;v.z=oldZ;v.vx*=-.18;v.vz*=-.18
   applyHit(sim,v,speed*.73,'hill')
 }
 v.ground=tooSteep?sim.terrain.ground(v.x,v.z,v.y):y
 if(v.ground<-.42&&v.y<.06){
   v.sinking+=dt
   v.vx*=Math.exp(-dt*3);v.vz*=Math.exp(-dt*3);v.y=Math.max(-.6,v.y-dt*.72)
   if(v.sinking>1.3){sim.sunken(v);return}
 }else{
   v.sinking=0
   const gravity=sim.rules.gravity*17.6
   const next=v.y+v.vy*dt-gravity*dt*dt*.5
   const vy=v.vy-gravity*dt
   if(next>v.ground+(v.air?0:.055)&&(speed>2||v.air||v.ground<v.y-.52)){
     if(!v.air)v.airDistance=0
     v.vy=vy;v.y=next;v.air+=dt
     v.pitch=damp(v.pitch,clamp(Math.atan2(v.vy*Math.sign(u),Math.max(speed,1)),-.5,.51),2.75,dt)
   }else{
     const change=(v.ground-v.y)/dt
     const vertical=clamp(change,-6,Math.max(1.2,speed*.42))
     if(v.air>.16){
       v.bounceSpeed=clamp(vy*.18,-2.4,.8)
       sim.land(v,v.air)
       const impact=Math.max(0,u*Math.sin(grade)-vy*Math.cos(grade))
       if(impact>(v.key==='dune'?14.5:moto?13.8:12))applyHit(sim,v,impact*.74,'landing')
     }else v.bounceSpeed+=clamp((v.vy-vertical)*.075,-.88,.88)
     v.air=v.airDistance=0
     v.vy=vertical
     v.y=v.ground
     const dive=braking?-.036*Math.sign(u):powered?.011:0
     v.grade=tooSteep?0:grade
     v.pitch=damp(v.pitch,v.grade+dive,14,dt)
   }
 }
 v.bounceSpeed+=(-v.bounce*125-v.bounceSpeed*14)*dt
 v.bounce=clamp(v.bounce+v.bounceSpeed*dt,-.1,.12)
 let roll=moto?-.58*Math.atan(yaw*u/9.81):yaw*u*(truck?.004:.003)
 if(!moto&&off&&!v.air){
   const w=VEHICLES[v.key].width*.4
   const left=sim.terrain.ground(v.x+fz*w,v.z-fx*w,v.y)
   const right=sim.terrain.ground(v.x-fz*w,v.z+fx*w,v.y)
   roll+=clamp(Math.atan2(right-left,2*w),-.34,.34)
 }
 v.roll=damp(v.roll,clamp(roll,-.62,.62),7,dt)
 v.slip=ground?clamp((Math.abs(side)-1.2)*(drift?.205:.14)):0
 transmission(v,u,Math.abs(gas),dt)
}
// Follow the local road under each tyre. Invert the chassis' vertical
// transform so body roll, brake dive and landing compression move the body
// relative to the axles. Solve only once per frame on the driven vehicle.
function suspension(sim,v,dt){
 const wheels=VEHICLES[v.key].wheels
 const offsets=v.suspension??(v.suspension=new Float32Array(wheels.length))
 const travel=v.key==='dune'?.15:v.kind==='truck'?.125:v.kind==='moto'?.095:.08
 const c=Math.cos(v.dir),s=Math.sin(v.dir)
 const pitch=Math.cos(v.pitch),roll=Math.sin(v.roll)*pitch
 const up=Math.cos(v.roll)*pitch,fore=Math.sin(v.pitch)
 const response=1-Math.exp(-dt*(v.air?10:50))
 for(let i=0;i<wheels.length;i++){
   const [x,,z]=wheels[i]
   let target=-.52*travel
   if(!v.air){
     const level=sim.terrain.ground(v.x+c*x-s*z,v.z+s*x+c*z,v.y)
     target=clamp((level-v.y-v.bounce-roll*x+fore*z)/up,-travel,travel)
   }
   offsets[i]+=(target-offsets[i])*response
 }
}
function driveWater(sim,v,input,dt){
 const t=sim.time,mods=v.mods,speed=Math.abs(v.speed)
 v.steer=damp(v.steer,input.turn,4.5,dt)
 v.brake=input.jump||input.gas*v.speed<0
 const nitro=boost(sim,v,input.sprint&&input.gas>0&&!v.brake,dt)
 const handling=1+mods.grip*.08
 const yaw=(.34+clamp(speed/13)*.75)*handling/(1+speed*.01)
 v.spin=damp(v.spin,0,3.8,dt)
 v.dir=angle(v.dir+dt*(v.spin+v.steer*yaw*(v.speed<-.8?-1:1)))
 const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
 const cap=topSpeed(v)*(nitro?1.18:1)*(v.damage>=1?.32:1)
 let forward=v.vx*dx+v.vz*dz,lateral=-v.vx*dz+v.vz*dx
 if(!input.jump)forward+=dt*input.gas*((9.6+mods.engine*1.13)*(1-.37*v.damage)+(nitro?7.2:0))
 forward=approach(forward,0,dt*((input.jump?13*handling:1.2)+.152*Math.abs(forward)))
 forward=clamp(forward,-9,Math.max(cap,forward-9*dt))
 lateral*=Math.exp(-dt*3.25*handling)
 v.vx=forward*dx-lateral*dz;v.vz=forward*dz+lateral*dx
 const x=v.x+v.vx*dt,z=v.z+v.vz*dt
 // Probe the end of the hull pointing into the motion. Reflect only the
 // velocity into the bank, preserving a glancing pass along the coastline.
 const bow=Math.sign(forward)*VEHICLES[v.key].length*.39
 const px=x+dx*bow,pz=z+dz*bow
 const shore=sim.terrain.at(px,pz)>-.17,shallow=sim.terrain.at(x,z)>-.17
 if(shore||shallow){
   const [nx,,nz]=sim.terrain.normal(shore?px:x,shore?pz:z,1)
   const len=Math.hypot(nx,nz)
   const ux=len>.001?nx/len:-dx*Math.sign(forward),uz=len>.001?nz/len:-dz*Math.sign(forward)
   const into=-(v.vx*ux+v.vz*uz)
   if(into>0){
     applyHit(sim,v,into*.54,'shore')
     v.vx+=ux*into*1.22;v.vz+=uz*into*1.22
   }
 }
 v.x+=v.vx*dt;v.z+=v.vz*dt
 const swell=1+.8*sim.weather.rain
 v.y=.05+swell*(.055*Math.sin(t*2.7)+.032*Math.sin(t*5.45))
 v.ground=0
 v.pitch=damp(v.pitch,.016*swell*Math.sin(t*3.6)+.049*clamp(forward/14),6,dt)
 v.roll=damp(v.roll,-v.steer*.23*clamp(speed/14)+.025*swell*Math.cos(t*2.8),6,dt)
 v.rpm=clamp(.17+Math.abs(forward)/52,.18,1)
 v.gear=forward<-.4?-1:1
}
function landingSurface(sim,v,x,z){
 return Math.max(0,sim.terrain.ground(x,z,v.y),sim.walls.roof(x,z,v.y+.63,1))
}
function driveAir(sim,v,input,dt){
 const mods=v.mods
 v.rotorSpeed=approach(v.rotorSpeed,1,dt*1.34)
 v.rotor=(v.rotor+v.rotorSpeed*dt*28)%TAU
 const power=v.rotorSpeed,handling=1+.075*mods.grip
 v.steer=damp(v.steer,input.turn,4*handling,dt)
 v.spin=damp(v.spin,0,3,dt)
 v.dir=angle(v.dir+dt*(v.steer*1.32*power+v.spin))
 const tx=Math.sin(v.dir),tz=-Math.cos(v.dir)
 const throttle=input.jump?0:input.gas
 const climb=input.lift
 const hover=power*(v.y>v.ground+.19||climb>0?1:0)
 const nitro=boost(sim,v,input.sprint&&throttle>0&&hover>.5,dt)
 const target=throttle*topSpeed(v)*(nitro?1.13:1)*hover*(throttle<0?.46:1)
 const response=(input.jump?3.5:throttle?1.14:1.57)*handling
 const dvx=damp(v.vx,target*tx,response,dt)-v.vx
 const dvz=damp(v.vz,target*tz,response,dt)-v.vz
 const budget=dt*(input.jump?55:throttle?(nitro?41:26)+3*mods.engine:34)*handling
 const fraction=Math.min(1,budget/Math.max(.0001,Math.hypot(dvx,dvz)))
 v.vx+=dvx*fraction;v.vz+=dvz*fraction
 const x=v.x+v.vx*dt,z=v.z+v.vz*dt
 const surface=landingSurface(sim,v,x,z)
 if(surface>v.y+.85){
    applyHit(sim,v,Math.hypot(v.vx,v.vz)*.8,'hill')
    v.vx*=-.2;v.vz*=-.2
    v.ground=landingSurface(sim,v,v.x,v.z)
 }else{v.ground=surface;v.x=x;v.z=z}
 const altitude=v.y-v.ground
 // Slow into a vertical landing when hovering. Diving forward with the
 // collective fully down can still damage the skids on touchdown.
 const flare=climb<0&&Math.hypot(v.vx,v.vz)<8
 const vertical=flare?-Math.min(21,3+Math.max(0,altitude)*.83):climb*21
 v.vy=damp(v.vy,v.damage>=1?-6:vertical*power,3.4,dt)
 // Sweep the rotor hub against overhangs before resolving the sides. A
 // bridge has a separate underside and road surface above the water.
 if(v.vy>0){
   const top=v.y+VEHICLES[v.key].height
   const hit=sim.walls.trace([v.x,top-.15,v.z],[v.x,top+v.vy*dt,v.z],.06,true).hit
   if(hit&&hit.bottom>=top-.21){
     applyHit(sim,v,v.vy*.74,'ceiling')
     v.y+=hit.bottom-top-.06
     v.vy=0
   }
 }
 v.y=clamp(v.y+v.vy*dt,v.ground,675)
 if(v.y<=v.ground+.01){
   if(v.vy< -10)applyHit(sim,v,-v.vy,'landing')
   v.vy=Math.max(0,v.vy)
   v.vx*=Math.exp(-dt*4);v.vz*=Math.exp(-dt*4)
 }else if(v.y>=675)v.vy=Math.min(0,v.vy)
 v.pitch=damp(v.pitch,-throttle*.23*hover,4,dt)
 v.roll=damp(v.roll,-v.steer*.29*hover,4,dt)
 v.rpm=power;v.brake=input.jump
}
export function drive(sim,v,input,dt){
 if(dt<=0)return
 v.light=v.headlights===1||v.headlights===0&&(sim.weather.hour>17.9||sim.weather.hour<6.2||sim.weather.rain>.3||isTunnel(v.x,v.z))
 const motion=v.kind==='boat'?driveWater:v.kind==='heli'?driveAir:driveLand
 // Limit travel between contacts to roughly one collider radius. Most
 // city driving at 60 Hz takes a single step, even on a narrow street.
 const travel=dt*Math.hypot(v.vx,v.vz)
 const count=clamp(Math.ceil(Math.max(dt*60,travel/(.46*VEHICLES[v.key].width))),1,24)
 const step=dt/count
 for(let i=0;i<count;i++){
   v.impactLock=Math.max(0,v.impactLock-step)
   motion(sim,v,input,step)
   collideWalls(sim,v);collideCars(sim,v)
   v.speed=v.vx*Math.sin(v.dir)-v.vz*Math.cos(v.dir)
   v.odometer=(v.odometer+v.speed*step)%500000
 }
 if(motion===driveLand)suspension(sim,v,dt)
 if(!Number.isFinite(v.speed+v.x+v.z+v.y))sim.recover(true)
}
export function settle(sim,v,dt){
 if(v.kind==='heli'&&v.rotorSpeed>.001){
   v.rotorSpeed=approach(v.rotorSpeed,0,.25*dt)
   v.rotor=(v.rotor+dt*v.rotorSpeed*28)%TAU
 }
 if(v.kind==='boat'){v.y=.035+.035*Math.sin(sim.time*2.7+v.z);v.roll=.028*Math.cos(sim.time*1.76+v.x)}
 if(Math.abs(v.vx)+Math.abs(v.vz)>.04){
   const n=clamp(Math.ceil(dt*Math.hypot(v.vx,v.vz)/(.46*VEHICLES[v.key].width)),1,24)
   const step=dt/n
   for(let i=0;i<n;i++){
     v.x+=v.vx*step;v.z+=v.vz*step
     v.vx=approach(v.vx,0,step*8);v.vz=approach(v.vz,0,step*8)
     if(v.kind!=='boat')v.y=v.ground=v.kind==='heli'?landingSurface(sim,v,v.x,v.z):sim.terrain.ground(v.x,v.z,v.y)
     collideWalls(sim,v)
     v.speed=v.vx*Math.sin(v.dir)-v.vz*Math.cos(v.dir)
     v.odometer+=v.speed*step
   }
 }else{
   v.speed=0
   if(v.kind!=='boat'&&v.y>v.ground)v.y=approach(v.y,v.ground,dt*4.5)
 }
}
