import {angle,TAU,PI,DEG,clamp,damp,dampAngle,apply,transform,lerp,ease,heading} from '../core/math.js'
import {VEHICLES} from '../assets/vehicles.js'
import {tunnelY,isTunnel} from '../world/terrain.js'

export class Camera {
 constructor(cfg){
   this.cfg=cfg;this.yaw=0;this.pitch=-.18;this.zoom=1;this.manual=0
   this.focusY=null;this.first=false;this.photo=false;this.orbit=null;this.intro=0
   this.last=0;this.shake=0;this.elevation=0
 }
 reset(sim){
   this.yaw=sim.focus.dir;this.pitch=this.defaultPitch(sim)
   this.focusY=null;this.manual=0;this.elevation=0
   this.zoom=1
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
   }
 }
 exitPhoto(sim){
   this.photo=false;sim.first=this.hadFirst;this.reset(sim)
 }
 wheelRide(sim){
   const phi=sim.ride.phase
   const y=30.2+23*Math.sin(phi),z=899-23*Math.cos(phi)
   const theta=this.yaw
   const eye=[-357.8,y,z]
   return {eye,target:[eye[0]+Math.sin(theta),y+Math.tan(this.pitch),z-Math.cos(theta)],first:true,near:.08,fov:66,ground:2}
 }
 calculate(sim,dt,input={}){
   const cfg=this.cfg,p=sim.focus,v=sim.vehicle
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
        p.swimming?.73:1.38
   const desired=p.y+(this.photo?this.photoHeight:focus)
   if(this.focusY==null||Math.abs(this.focusY-desired)>2.6)this.focusY=desired
   this.focusY=damp(this.focusY,desired,v?10:17,dt)
   const distance=(v?size*.73+(v.kind==='heli'?9.5:v.kind==='boat'?4.9:v.kind==='truck'?5.8:3.58):4.36)*this.zoom
   const back=distance*Math.cos(pitch)+intro*.83
   const pivot=[p.x,this.focusY,p.z]
   let ex=p.x-dx*back+sx,ez=p.z-dz*back,ey=this.focusY-Math.sin(pitch)*distance+sy
   const ground=sim.terrain.ground(ex,ez,p.y)
   const floor=v?.kind==='boat'?0:ground
   if(!isTunnel(ex,ez)||floor<p.y+4)ey=Math.max(.31,Math.min(p.y+5,floor+.37),ey)
   if(isTunnel(ex,ez)&&p.y<tunnelY(ez)+6.5)ey=Math.min(ey,tunnelY(ez)+7.28)
   const aim= v? v.kind==='heli'?4.5:3.84:1.55
   target=[p.x+aim*dx,this.focusY+Math.tan(pitch)*aim*.16,p.z+aim*dz]
   if(this.photo)target=pivot.slice()
   eye=[ex,ey,ez]
   const trace=sim.walls.trace(pivot,eye,.23)
   let frac=trace.time
   for(let i=1;i<=12;i++){
     const a=i/12
     if(a>frac)break
     const x=lerp(p.x,ex,a),z=lerp(p.z,ez,a)
     const h=sim.terrain.ground(x,z,p.y)
     if(h>lerp(pivot[1],ey,a)-.12&&h>p.y+.26){frac=(i-1)/12;break}
   }
   if(frac<1){
     const t=clamp(frac-.03,.025,1)
     eye=[lerp(pivot[0],ex,t),lerp(pivot[1],ey,t),lerp(pivot[2],ez,t)]
     if(t<.38&&v){
       const camera=apply(transform(p.x,p.y,p.z,p.pitch,-p.dir,p.roll),spec.driver)
       return {eye:camera,target:[camera[0]+dx,camera[1]+Math.tan(pitch*.57),camera[2]+dz],first:true,fov,near:.05,ground:p.ground}
     }
     if(t<.18&&!v)return {eye:[p.x,p.y+1.62,p.z],target:[p.x+dx,p.y+1.62+Math.tan(pitch),p.z+dz],first:true,fov,near:.055,ground:p.ground}
   }
   return {eye,target,first:false,fov,near:.135,ground:p.ground}
 }
}
