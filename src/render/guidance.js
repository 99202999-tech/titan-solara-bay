import {angle,TAU,PI,clamp,distance,d2,lerp,heading,localPoint,transform} from '../core/math.js'
import {MAIN,BLEND} from './batch.js'

const GOLD=0xffc657,AQUA=0x4af3df
// Reusable world-space navigation geometry. The arrow spacing is measured in
// metres so that a turn at a junction is apparent from a moving vehicle.
function beacon(m){
 for(let i=0;i<56;i++){
   const k=i*TAU/56,n=(i+1)*TAU/56,x=Math.cos(k),z=Math.sin(k),x1=Math.cos(n),z1=Math.sin(n)
   m.quad([x,0,z],[x1,0,z1],[x1,1,z1],[x,1,z],0xffffff,49)
   m.quad([x,0,z],[x1,0,z1],[x1,.042,z1],[x,.042,z],0xffffff,48)
 }
}
function ring(m){
 for(let i=0;i<80;i++){
    const a=TAU*i/80,b=TAU*(i+1)/80
    const x=Math.cos(a),y=Math.sin(a),s=Math.cos(b),t=Math.sin(b)
    m.quad([x,y,0],[s,t,0],[s*.961,t*.961,0],[x*.961,y*.961,0],0xffffff,48)
    if(i%2===0)m.quad([x*.938,y*.938,0],[s*.938,t*.938,0],[s*.925,t*.925,0],[x*.925,y*.925,0],0xffffff,48)
 }
}
function arrows(m){
 for(let s of [-1,1]){
    m.quad([0,0,-.8],[s,0,.25],[s,0,.86],[0,0,-.19],0xffffff,48)
 }
}
function tape(m){
 m.box(0,0,0,1.08,.72,.126,0x211c33)
 m.box(0,.04,0,1.015,.56,.14,0xffaf42,4)
 m.box(0,.195,0,1.016,.134,.15,0xf54552,4)
 m.box(0,-.039,0,.76,.211,.157,0x211d30)
 for(let s of [-1,1]){
    m.tube([s*.263,-.05,-.09],[s*.263,-.05,.09],.093,11,0xfef5dd,4)
    m.tube([s*.263,-.05,-.1],[s*.263,-.05,.1],.049,10,0x211c33)
 }
 m.box(0,-.294,0,.756,.116,.16,0x5ef7e0,4)
}
function flag(m){
 m.tube([0,0,0],[0,4.2,0],.083,7,0xf9eed5)
 m.box(.373,2.4,0,.751,3.54,.063,0xffbe38,4)
 for(let i=0;i<2;i++)for(let j=0;j<5;j++)m.box(.194+i*.373,3.978-j*.373,0,.373,.373,.088,(i+j)%2?0x101a2d:0xfdfcee)
}
function buoy(m){
 m.tube([0,-.56,0],[0,.52,0],.88,12,0xff5b28,0,.71)
 m.tube([0,.52,0],[0,1.87,0],.51,12,0xffe6aa,0,.26)
 m.tube([0,.99,0],[0,1.42,0],.44,12,0xf8442c,4,.36)
 m.tube([0,1.87,0],[0,2.25,0],.21,10,0xffed87,4)
}
export class Guidance {
 constructor(){this.tmp=transform()}
 draw(m,sim){
   const b=m.r.batch,p=sim.focus,t=sim.time
   for(const c of sim.explore.tapes){
      if(Math.abs(p.x-c.x)>122||Math.abs(p.z-c.z)>122||sim.save.found.includes(c.id))continue
      const d=distance(p,c)
      if(!m.r.visible(c.x,c.y+1,c.z,1.8))continue
      const h=c.y+1.12+.135*Math.sin(t*2.35+c.index)
      if(d>22||!m.props?.cassette(transform(c.x,h,c.z,0,t*1.25,0,10.72),t))b.place(m.get('tape',tape),c.x,h,c.z,t*1.25,clamp(d/30,1,1.6),MAIN)
      m.glow(c.x,h,c.z,3.91,AQUA,.58)
      m.flat(c.x,c.y+.1,c.z,2.3,2.3,43,AQUA,.63)
   }
   const ghost=sim.jobs.ghost?.v
   if(ghost&&distance(p,ghost)>5){
     const key=ghost.key
     const g=m.get('record-'+key,mh=>{
       const width=['heli','jet'].includes(key)?2.54:key==='moto'?.6:1.88
       const h=key==='heli'?1.5:1.01
       mh.box(0,.56,0,width,h*.61,width*2.17,0xffffff,48)
       mh.box(0,h,0,width*.83,h*.6,width*1.2,0xffffff,48)
     })
     b.place(g,ghost.x,ghost.y,ghost.z,-ghost.dir,1,BLEND,0x72efff,0xffffff,.225)
     m.glow(ghost.x,ghost.y+1,ghost.z,4,0x5ad9fe,.46)
   }
   const o=sim.objective
   if(!o||!sim.cfg.guide||!sim.cfg.hud)return
   const d=distance(p,o),c=sim.save.waypoint?AQUA:GOLD
   const flying=sim.inAir||o.type==='ring',sailing=sim.inWater||o.type==='buoy'
   if(!flying&&!sailing&&sim.route.length>1&&d>15)this.route(m,sim,c)
   if(d>Math.min(m.r.cfg.draw,850))return
   let {x,y,z}=o
   if(o.type==='ring'){
      const rad=o.radius,step=sim.jobs.live.step
      const next=sim.jobs.task.steps[step+1]
      const dir=o.heading??heading(p,o)
      const model=m.get('gate-air',ring)
      b.instance(model,transform(x,y,z,0,-dir,0,rad,rad,rad,this.tmp),BLEND,c,0xffffff,0,0,.94)
      if(next?.type==='ring')b.instance(model,transform(next.x,next.y,next.z,0,-heading(o,next),0,next.radius,next.radius,next.radius,this.tmp),BLEND,0xffffff,0xffffff,0,0,.42)
      return
   }
   const r=Math.min(o.radius||9,o.type==='gate'?12.4:o.type==='buoy'?19:o.type==='land'?15:11)
   if(o.type==='buoy'){
     const dir=o.heading??heading(p,o)
     for(const s of [-1,1]){
       const f=localPoint(o,s*r,0,dir)
       b.place(m.get('buoy-gps',buoy),f.x,.12+Math.sin(t*1.27+s)*.128,f.z,t*.15,1,MAIN)
       m.glow(f.x,2.12,f.z,6,GOLD,.86)
     }
   }else if(o.type==='gate'){
     const dir=o.heading??sim.roads.nearest(x,z).dir
     for(const s of [-1,1]){
       const f=localPoint(o,s*Math.min(r,8.75),0,dir)
       b.place(m.get('gate-flag',flag),f.x,sim.floorAt(f.x,f.z),f.z,-dir+(s===-1?PI:0),1,MAIN)
     }
   }
   y=Math.max(.12,y)
   const alpha=(sim.jobs.live?.inside?.58:.88)*clamp(d/5,.35,1)
   const height=clamp(r*.34,1.6,6)
   b.instance(m.get('beacon',beacon),transform(x,y-.15,z,0,0,0,r,height,r,this.tmp),BLEND,c,0xffffff,0,0,alpha)
   m.flat(x,y+.105,z,r*2,r*2,43,c,.68)
   if(d>65)m.glow(x,y+3,z,14,c,.68,44,2.7)
 }
 route(m,sim,color){
   const {route,focus,vehicle}=sim
   const step=vehicle?11.8:5.7
   const model=m.get('gps-chevron',arrows)
   let meters=0,next=vehicle?7:4
   for(let i=1;i<route.length&&meters<155;i++){
     const a=route[i-1],b=route[i],dist=distance(a,b)
     if(!dist)continue
     const dir=heading(a,b)
     while(next<meters+dist&&next<155){
       const f=(next-meters)/dist
       const offset=i>1&&i<route.length-1&&vehicle?2.45:0
       const x=lerp(a.x,b.x,f)+Math.cos(dir)*offset,z=lerp(a.z,b.z,f)+Math.sin(dir)*offset
       const cover=clamp((155-next)/85)
       next+=step
       if(!m.r.visible(x,focus.y,z,19)||d2({x,z},focus)<(vehicle?49:5))continue
       const y=sim.floorAt(x,z)
       if(y<-.1)continue
       const pitch=Math.atan2(sim.floorAt(x+Math.sin(dir),z-Math.cos(dir))-y,1)
       const s=vehicle?1.12:.53
       const a0=(.52+.22*Math.sin(sim.time*4-next*.07))*cover
       m.r.batch.instance(model,transform(x,y+.122,z,pitch,-dir,0,s,1,s,this.tmp),BLEND,color,0xffffff,0,0,a0)
     }
     meters+=dist
   }
 }
}

