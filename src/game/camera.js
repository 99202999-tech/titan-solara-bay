import {angle,TAU,PI,DEG,clamp,damp,dampAngle,apply,transform,lerp,ease,heading} from '../core/math.js'
import {VEHICLES} from '../assets/vehicles.js'
import {tunnelY,isTunnel} from '../world/terrain.js'

import {wheelCamera} from './lucero.js'
import {boardingPose} from './boarding.js'

// Camera sweep against oriented vehicle bodies. Wheels and propeller tips
// should not snap a following camera into first person.
export function trafficSweep(sim,origin,end,ignore=sim.vehicle){
 let fraction=1
 const ax=origin[0],az=origin[2],dx=end[0]-ax,dy=end[1]-origin[1],dz=end[2]-az
 const maxX=Math.abs(dx)+6,maxZ=Math.abs(dz)+6
 for(const car of sim.vehicles){
   if(car===ignore||car.hidden||Math.abs(ax-car.x)>maxX||Math.abs(az-car.z)>maxZ)continue
   const spec=VEHICLES[car.key],x=ax-car.x,z=az-car.z
   const s=Math.sin(car.dir),c=Math.cos(car.dir)
   let exit=fraction,enter=0
   function slab(coord,dir,half){
     if(Math.abs(dir)<.00001)return Math.abs(coord)<half
     const a=(-half-coord)/dir,b=(half-coord)/dir
     enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b))
     return exit>enter
   }
   if(slab(x*c+z*s,dx*c+dz*s,spec.width*.5+.145)&&
      slab(z*c-x*s,dz*c-dx*s,spec.length*.48+.145)&&
      slab(origin[1]-car.y-spec.height*.5,dy,spec.height*.5+.18))fraction=enter
 }
 return fraction
}

function clearEye(sim,target,eye,ignore,padding=.21){
 const wall=sim.walls.trace(target,eye,padding)
 let f=Math.min(wall.time,trafficSweep(sim,target,eye,ignore))
 if(f<1)f=clamp(f-.05,.05,1)
 const p=target.map((v,i)=>lerp(v,eye[i],f))
 p[1]=Math.max(p[1],.28,sim.terrain.ground(p[0],p[2],target[1])+.35)
 return p
}

function boardingShot(sim,t,base){
 // Use the short arc around the car. Avoid interpolating across the roof
 // when the user has just panned the camera to the other side.
 const car=t.car,model=VEHICLES[car.key]
 const q=t.outside,k=t.leaving?t.progress:1-t.progress
 const focus=boardingPose(t,sim.player)
 const foot=[focus.x,focus.ground+(focus.swimming?.73:1.35),focus.z]
 const center=[car.x,car.y+clamp(model.height*.65,1.18,1.95),car.z]
 const framing=ease(0,.92,k)
 const target=center.map((a,i)=>lerp(a,foot[i],framing))
 const move=ease(.02,.38,q)*(1-ease(.7,.99,q))
 const dist=lerp(model.length*.73+(car.kind==='truck'?5.8:car.kind==='boat'?4.9:car.kind==='heli'?9.5:3.58),4.08,framing)
 const radius=lerp(dist,Math.max(3.43,model.width*1.88),move)
 const yaw=car.dir-t.side*.97*move
 const slope=.19+move*.067
 const eye=[target[0]-Math.sin(yaw)*radius,target[1]+radius*slope,target[2]+Math.cos(yaw)*radius]
 const cam={eye,target,near:.085,fov:sim.cfg.fov-7*move,first:false,ground:car.ground}
 if(!t.origin)t.origin=base
 const from=t.origin,weight=ease(0,.38,t.elapsed)
 if(from&&!from.first&&weight<1){
   const initial=Math.atan2(from.target[0]-from.eye[0],from.eye[2]-from.target[2])
   const y=initial+angle(yaw-initial)*weight
   const radius0=Math.hypot(from.eye[0]-from.target[0],from.eye[2]-from.target[2])
   for(let i=0;i<3;i++)target[i]=lerp(from.target[i],target[i],weight)
   eye[0]=target[0]-Math.sin(y)*lerp(radius0,radius,weight)
   eye[2]=target[2]+Math.cos(y)*lerp(radius0,radius,weight)
   eye[1]=lerp(from.eye[1],eye[1],weight)
 }
 cam.eye=clearEye(sim,target,eye,car)
 // A wall behind the camera can push it back through the door. If so,
 // move to the open side of the car instead of clipping the occupant.
 if(Math.hypot(cam.eye[0]-target[0],cam.eye[2]-target[2])<2.1){
   const u=car.dir-t.side*1.34
   const side=clearEye(sim,target,[target[0]-Math.sin(u)*3.2,target[1]+1.25,target[2]+Math.cos(u)*3.2],car)
   if(Math.hypot(side[0]-target[0],side[2]-target[2])>2.1)cam.eye=side
 }
 return cam
}


import {readyToPose,frameHal} from './pier.js'
export class Camera {
 constructor(cfg){
   this.cfg=cfg;this.yaw=0;this.pitch=-.18;this.zoom=1;this.manual=0
   this.focusY=null;this.first=false;this.photo=false;this.orbit=null;this.intro=0
   this.last=0;this.shake=0;this.elevation=0
 }
 reset(sim){
   this.yaw=sim.focus.dir;this.pitch=this.defaultPitch(sim)
   this.tripod=null;this.focusY=null;this.manual=0;this.elevation=0
   this.zoom=1
   this.arm=1;this.intro=0;this.lastView=null;this.blend=0
 }
 finishTransfer(sim){
   const last=this.lastView
   this.reset(sim)
   if(!sim.first&&!sim.cfg.reduced&&last&&!last.first){this.lastView=last;this.fromBoard=last;this.blend=.33}
 }
 defaultPitch(sim){
   return sim.first?(sim.kind==='boat'?-.015:-.065):sim.inAir?-.245:sim.vehicle?-.192:-.175
 }
 toggle(sim){
   sim.first=!sim.first;this.reset(sim)
   return sim.first
 }
 look(dx,dy){
   if(this.orbit)return
   const scale=this.cfg.sensitivity*(this.photo?.0019:.00265)
   this.yaw=angle(this.yaw+dx*scale)
   this.pitch=clamp(this.pitch+(this.cfg.invert?1:-1)*dy*scale,-1.23,.98)
   this.manual=this.photo?1e6:2.2
   this.intro=0
 }
 wheel(delta){
   this.zoom=clamp(this.zoom*Math.exp(delta*.001),this.photo?.27:.65,this.photo?3.6:1.75)
 }
 enterPhoto(sim,objective=false){
   this.photo=true;this.hadFirst=sim.first;sim.first=false
   this.reset(sim)
   this.photoHeight=1.48;this.photoFov=55;this.manual=1e6
   if(objective&&sim.jobs.stage?.type==='photo'){
     const [x,y,z]=sim.jobs.stage.subject,o=sim.focus
     this.yaw=heading(o,{x,z})
     this.pitch=Math.atan2(y-(o.y+this.photoHeight),Math.hypot(x-o.x,z-o.z))
     this.zoom=.87
   }else if(readyToPose(sim))frameHal(sim,this)
 }
 exitPhoto(sim){
   this.photo=false;sim.first=this.hadFirst;this.reset(sim)
 }
 wheelRide(sim){
   return wheelCamera(sim.ride,this.yaw,this.pitch,this.zoom)
 }
 calculate(sim,dt,input={}){
   const shot=sim.transfer?boardingShot(sim,sim.transfer,this.lastView):this.follow(sim,dt,input)
   if(this.blend>0&&!sim.transfer&&!shot.first){
      this.blend-=dt
      const t=ease(.33,0,this.blend)
      for(const field of ['eye','target'])for(let i=0;i<3;i++)shot[field][i]=lerp(this.fromBoard[field][i],shot[field][i],t)
      shot.eye=clearEye(sim,shot.target,shot.eye,sim.vehicle)
   }
   this.lastView=shot
   return shot
 }
 follow(sim,dt,input={}){
   const cfg=this.cfg,p=this.photo&&this.tripod||sim.focus,v=sim.vehicle
   if(sim.ride)return this.wheelRide(sim)
   const first=sim.first&&!this.photo
   this.manual-=dt
   const speed=Math.abs(p.speed||0)
   if(this.intro>0&&(Math.abs(input.gas||0)>.1||input.jump||input.use))this.intro=0
   const intro=this.intro>0?ease(0,2.85,this.intro):0
   this.intro=Math.max(0,this.intro-dt)
   if(!this.photo&&v&&this.manual<=0&&cfg.autoCam){
      this.yaw=dampAngle(this.yaw,p.dir,first?35:6.4+speed*.054,dt)
      this.pitch=damp(this.pitch,this.defaultPitch(sim),5,dt)
   }
   if(!this.photo&&v&&first&&this.manual<=0)this.yaw=p.dir
   if(!this.photo&&!v&&this.manual<=0&&cfg.autoCam&&!first){
      this.pitch=damp(this.pitch,this.defaultPitch(sim),2.6,dt)
   }
   const yaw=this.yaw+(input.lookBack?PI:0)+intro*.82
   const pitch=this.pitch+(first&&v?v.pitch*.54:0)+intro*.179
   const dx=Math.sin(yaw),dz=-Math.cos(yaw)
   const shake=cfg.reduced?0:cfg.shake*.01*(sim.impact*.14+(v?.boosting?.029:0))
   const bob=cfg.reduced||v||!first?0:.036*Math.sin(p.phase*2)*clamp(p.speed/4)
   const sx=Math.sin(sim.time*43)*shake,sy=Math.sin(sim.time*77)*shake
   const spec=v&&VEHICLES[v.key]
   const fov=this.photo?this.photoFov:cfg.fov+(first?1.5:0)+(cfg.reduced?0:clamp((speed-16)/55)*8+(v?.boosting?3.5:0))
   let eye,target
   if(first){
     if(v){
       const world=transform(p.x,p.y+(p.bounce||0),p.z,p.pitch,-p.dir,p.roll)
       eye=apply(world,spec.driver)
     }else eye=[p.x,p.y+(p.swimming?.45:1.63)+bob,p.z]
     eye[0]+=sx;eye[1]+=sy
     target=[eye[0]+dx,eye[1]+Math.tan(pitch),eye[2]+dz]
     return {eye,target,first:true,fov,near:.044,ground:p.ground,up:v?[Math.cos(p.dir)*p.roll*.48,1,Math.sin(p.dir)*p.roll*.48]:undefined}
   }
   const size=spec?.length||1
   const focus= v? v.kind==='heli'?1.95:v.kind==='truck'?1.82:v.kind==='boat'?1.18:v.kind==='moto'?1.38:1.18:
        p.swimming?.73:1.35
   const desired=p.y+(this.photo?this.photoHeight:focus)
   if(this.focusY==null||Math.abs(this.focusY-desired)>2.6)this.focusY=desired
   this.focusY=damp(this.focusY,desired,v?10:17,dt)
   const distance=(v?size*.73+(v.kind==='heli'?9.5:v.kind==='boat'?4.9:v.kind==='truck'?5.8:3.58):this.photo?4.36:p.swimming?4.44:4.08)*this.zoom
   const back=distance*Math.cos(pitch)+intro*.83
   const pivot=[p.x,this.focusY,p.z]
   let ex=p.x-dx*back+sx,ez=p.z-dz*back,ey=this.focusY-Math.sin(pitch)*distance+sy
   const shoulder=!v&&!this.photo&&!p.swimming&&!cfg.reduced?.32:0
   ex-=dz*shoulder;ez+=dx*shoulder
   const ground=sim.terrain.ground(ex,ez,p.y)
   const floor=v?.kind==='boat'?0:ground
   if(!isTunnel(ex,ez)||floor<p.y+4)ey=Math.max(.31,Math.min(p.y+5,floor+.37),ey)
   if(isTunnel(ex,ez)&&p.y<tunnelY(ez)+6.5)ey=Math.min(ey,tunnelY(ez)+7.28)
   const aim= v? v.kind==='heli'?4.5:3.84:1.55
   target=[p.x+aim*dx-dz*shoulder,this.focusY+Math.tan(pitch)*aim*.16,p.z+aim*dz+dx*shoulder]
   if(this.photo)target=pivot.slice()
   eye=[ex,ey,ez]
   const trace=sim.walls.trace(pivot,eye,.23)
   let frac=Math.min(trace.time,trafficSweep(sim,pivot,eye))
   for(let i=1;i<=12;i++){
     const a=i/12
     if(a>frac)break
     const x=lerp(p.x,ex,a),z=lerp(p.z,ez,a)
     const h=sim.terrain.ground(x,z,p.y)
     if(h>lerp(pivot[1],ey,a)-.12&&h>p.y+.26){frac=(i-1)/12;break}
   }
   // Contract immediately at contact, extend gently after passing a corner.
   this.arm=Math.min(frac,damp(this.arm??1,frac,10,dt))
   if(this.arm>.998&&frac===1)this.arm=1
   frac=this.arm
   if(frac<1){
     const t=clamp(frac-.03,.025,1)
     eye=[lerp(pivot[0],ex,t),lerp(pivot[1],ey,t),lerp(pivot[2],ez,t)]
     if(t<.38&&v){
       const camera=apply(transform(p.x,p.y,p.z,p.pitch,-p.dir,p.roll),spec.driver)
       return {eye:camera,target:[camera[0]+dx,camera[1]+Math.tan(pitch*.57),camera[2]+dz],first:true,fov,near:.05,ground:p.ground}
     }
     if(t<.18&&!v)return {eye:[p.x,p.y+1.62,p.z],target:[p.x+dx,p.y+1.62+Math.tan(pitch),p.z+dz],first:true,fov,near:.055,ground:p.ground}
   }
   return {eye,target,first:false,fov,near:.135,ground:p.ground,souvenir:this.photo&&readyToPose(sim)}
 }
}
