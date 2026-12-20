// The same floor marks drive cutscenes, free roam and the physics proxies.
// All coordinates are in metres. Assets may stream in and out independently.
import {clamp,localPoint} from '../core/math.js'
export const separation=1.67
const sites=new WeakMap()
export function evidenceAt(stage){
 return localPoint(stage,stage.id==='print'?-.57:-.446,separation*.5,stage.rot)
}
export function company(stage,choices){
 if(stage.id!=='live')return []
 const group=[]
 if(choices.chair==='invite')group.push({role:'ines',...localPoint(stage,-1.21,.17,stage.rot),dir:stage.rot+1.24})
 if(choices.isa==='witness')group.push({role:'skye',...localPoint(stage,-1.29,1.52,stage.rot),dir:stage.rot+1.98})
 return group
}
export function siteFor(sim,stage){
 if(!stage?.who)return null
 const choices=sim.save?.choices||{}
 let site=sites.get(stage)
 if(!site||site.chair!==choices.chair||site.isa!==choices.isa){
   site={stage,chair:choices.chair,isa:choices.isa,visitors:company(stage,choices),
     desk:evidenceAt(stage),c:Math.cos(stage.rot),s:Math.sin(stage.rot)}
   sites.set(stage,site)
 }
 return site
}
// A short-lived send-off instead of removing the entire scene on cut.
// This need not be serialized. A saved task is always the authority on load.
export function meeting(sim){
 const mark=sim.jobs?.stage
 return mark?.who?mark:sim.goodbye?.stage
}
export function leaveMeeting(sim,mark){
 if(mark?.who)sim.goodbye={stage:mark,at:sim.time}
}
export function tickMeeting(sim){
 const g=sim.goodbye
 if(!g)return
 const p=sim.focus
 if((p.x-g.stage.x)**2+(p.z-g.stage.z)**2>72*72||sim.jobs.stage?.who)sim.goodbye=null
}
function detect(site,x,z,radius,desk){
 const {stage,s,c}=site
 const p=desk?site.desk:stage
 const dx=x-p.x,dz=z-p.z
 let nx=dx,nz=dz,r=radius
 if(desk&&stage.id!=='print'){
   // Rounded rectangle enclosing the feet of the table.
   const a=dx*s-dz*c,b=dx*c+dz*s
   const u=a-clamp(a,-.502,.502),v=b-clamp(b,-.254,.254)
   if(u===0&&v===0){
     return .502-Math.abs(a)<.254-Math.abs(b)?
       {nx:s*(a<0?-1:1),nz:-c*(a<0?-1:1),depth:r+.502-Math.abs(a)}:
       {nx:c*(b<0?-1:1),nz:s*(b<0?-1:1),depth:r+.254-Math.abs(b)}
   }
   nx=u*s+v*c;nz=-u*c+v*s
   r+=.057
 }else r+=desk?.476:.29
 const len=Math.hypot(nx,nz)
 if(len>=r)return null
 return {nx:len>1e-5?nx/len:c,nz:len>1e-5?nz/len:s,depth:r-len}
}
export function touchMeeting(sim,x,z,y,radius){
 const mark=meeting(sim)
 if(!mark||Math.abs(x-mark.x)>radius+2||Math.abs(z-mark.z)>radius+2)return null
 const ground=sim.floorAt(mark.x,mark.z)
 if(y>ground+1.63||y<ground-1.6)return null
 const site=siteFor(sim,mark)
 let best=detect(site,x,z,radius,false)
 if(y<ground+1.47){
   const test=detect(site,x,z,radius,true)
   if(test&&(!best||test.depth>best.depth))best=test
 }
 for(const v of site.visitors){
   const dx=x-v.x,dz=z-v.z,d=Math.hypot(dx,dz),depth=radius+.29-d
   if(depth>0&&(!best||depth>best.depth))best={nx:d>0?dx/d:site.c,nz:d>0?dz/d:site.s,depth}
 }
 if(best)best.hit={kind:'equipment',bottom:ground,top:ground+1.68}
 return best
}
export function avoidEncounter(sim){
 const p=sim.player
 if(p.swimming)return
 for(let i=0;i<4;i++){
   const h=touchMeeting(sim,p.x,p.z,p.y,.28)
   if(!h)return
   const x=p.x+h.nx*(h.depth+.002),z=p.z+h.nz*(h.depth+.002)
   if(sim.walls.circle(x,z,p.y,.275,1.53))return
   p.x=x;p.z=z
   const approach=Math.min(0,h.nx*p.vx+h.nz*p.vz)
   p.vx-=h.nx*approach;p.vz-=h.nz*approach
   p.speed=Math.min(p.speed,Math.hypot(p.vx,p.vz))
 }
}

