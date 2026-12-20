import {cityStreet} from './road-detail-city.js'
import {lerp,clamp,PI} from '../core/math.js'
import {roadY} from './roads.js'
import {sign} from './architecture.js'

const asphalt=0x505568,white=0xf5ebd6,yellow=0xffbc46,concrete=0xbbbdbe
function streetPoint(e,t,side,rise){
 const {a,b,tx,tz}=e
 let nx=-tz,nz=tx
 if(!e.grid){
   const pa=a.tx===undefined?1:Math.sign(a.tx*tx+a.tz*tz)||1
   const pb=b.tx===undefined?1:Math.sign(b.tx*tx+b.tz*tz)||1
   nx=-lerp(a.tz===undefined?tz:a.tz*pa,b.tz===undefined?tz:b.tz*pb,t)
   nz=lerp(a.tx===undefined?tx:a.tx*pa,b.tx===undefined?tx:b.tx*pb,t)
 }
 return [lerp(a.x,b.x,t)+nx*side,lerp(a.y,b.y,t)+roadY+rise,lerp(a.z,b.z,t)+nz*side]
}
export function buildRoad(m,e,lod){
 if(e.grid)return cityStreet(m,e,lod)
 const {a,b,len,half:h,grid,tunnel,bridge,type}=e
 const full=lod===0,near=lod!==2
 const trimA=e.trimA||0,trimB=1-(e.trimB||0)
 const p=(t,s,y=0)=>streetPoint(e,t,s,y)
 const strip=(lo,hi,x0,x1,y,col,mat=18)=>{
    if(hi>lo)m.quad(p(lo,x0,y),p(lo,x1,y),p(hi,x1,y),p(hi,x0,y),col,mat)
 }
 const span=(s0,s1,y,col,mat=17)=>strip(0,1,s0,s1,y,col,mat)
 const wall=(s0,s1,y0,y1,col,mat=0)=>{
   m.quad(p(0,s0,y0),p(1,s0,y0),p(1,s1,y1),p(0,s1,y1),col,mat)
 }
 const rim=0
 // A small depth offset absorbs terrain triangle interpolation on steep grades.
 const y=0
 const surface=type==='gravel'?0xb38b62:asphalt
 span(-h,h,y+rim,surface,type==='gravel'?23:17)
 if(!grid&&!bridge&&!tunnel){
    for(const s of [-1,1]){
     strip(trimA,trimB,h*s,(h+1.49)*s,y+rim-.022,0x928979,26)
     const ox=(h+1.47)*s
     if(trimB>trimA)m.quad(p(trimA,ox,y+rim),p(trimB,ox,y+rim),p(trimB,ox,-.8),p(trimA,ox,-.8),0x867f75,26)
    }
 }
 if(bridge){
   span(-h-1.06,h+1.06,-1.69,0x555968,0)
   for(const s of [-1,1]){
     const ex=(h+.86)*s
     span(h*s,ex,.07,0xc0b5ac,26)
     if(a.junction||b.junction){
       wall(ex,ex,-1.7,0,0xb6aca3)
       continue
     }
     wall(ex,ex,-1.7,1.12,0xb6aca3)
     wall(ex-.26*s,ex-.26*s,.03,.91,0x8e8990)
     span(ex-.26*s,ex+.04*s,1.11,0xdfd5c6)
     if(type==='bridge'){
      const cable=xx=>18+74*Math.min(1,((xx+1440)/240)**2)
      const elev=pos=>pos.x<-1680?Math.max(3,92-(Math.abs(pos.x+1680)*.35)):pos.x>-1200?Math.max(3,92-Math.abs(pos.x+1200)*.35):cable(pos.x)
      const hi=elev(a),next=elev(b)
      m.tube(p(0,ex,hi),p(1,ex,next),.42,near?7:4,0xe15f43,0,.42,false)
      m.tube(p(0,ex,1.1),p(0,ex,hi),near?.126:.24,4,0xc35643,0,.14,false)
      if(near&&e.id%2===0){
        const low=p(0,ex,1)
        m.box(low[0],low[1]+3.7,low[2],.18,7.44,.18,0x6a6272,2)
        m.box(low[0],low[1]+7.39,low[2]-s*1.1,.42,.14,2.4,0xffd49d,5)
      }
     }
   }
   if(e.id%5===0){
     const x=lerp(a.x,b.x,.5),z=lerp(a.z,b.z,.5)
     m.box(x,(a.y-15)*.5,z,3.8,a.y+15,3.8,0x62697c,26)
     m.box(x,a.y-2.37,z,3.2,1.9,h*1.94,0x74757a,26,0,-e.dir-PI*.5)
   }
 }
 if(tunnel){
   span(-8.1,8.1,7.8,0x444357,26)
   for(const s of [-1,1]){
     wall(8.04*s,8.04*s,-.2,7.88,0x797478,26)
     wall(7.84*s,7.84*s,1.42,1.72,0xf39041,5)
     wall(7.86*s,7.86*s,.48,.73,0x202838)
     wall(7.95*s,6.35*s,6,7.78,0x646677,26)
     span(6.7*s,8.05*s,.22,concrete,26)
     wall(6.72*s,6.72*s,-.12,.22,0x828086)
     wall(5.4*s,5.75*s,7.65,7.65,0xffdaa1,4)
     if(near){
      const v=p(.12,7.87*s,0)
      m.box(v[0],v[1]+3.05,v[2],.19,6.19,.4,0x56545a,2)
      m.box(v[0]-s*.3,v[1]+2.14,v[2],.19,.72,.44,0x35ebe2,4)
     }
   }
 }
 if(!near||type==='gravel')return
 const lo=grid?(a.half+1.12)/len:trimA,hi=grid?1-(b.half+1.12)/len:trimB
 const lift=y+rim+.026
 for(const s of [-1,1]){
   const outside=h-(h>10?1.86:.48)
   if(type!=='circuit')strip(lo,hi,s*.08,s*.22,lift,yellow)
   strip(lo,hi,s*outside,s*(outside-.15),lift,white)
   if(type==='circuit'){
    span(s*(h-.93),s*h,lift,white,18)
    if(full)for(let k=0;k<4;k+=2)strip(k/4,(k+1)/4,s*(h-.92),s*h,lift+.018,0xf44645)
   }
   if(h>=8.7&&type!=='circuit'){
     const x=outside*.487*s
     const cycle=grid?9:10.4
     for(let k=grid?lo*len:(cycle-e.offset%cycle)%cycle;k<hi*len;k+=cycle)strip(Math.max(lo,k/len),Math.min((k+4.3)/len,hi),x-.08,x+.08,lift,white)
   }
   if(full&&grid){
     const nearA=s>0,sign=nearA?1:-1
     const base=nearA?lo:hi
     const k=sign/len
     const n=nearA?a:b
     if(n.links.length>=3){
       const count=Math.floor(h*1.17)
       for(let j=0;j<count;j++){
         const x=-h+.81+1.67*j
         strip(Math.min(base,base+3*k),Math.max(base,base+3*k),x,x+.72,lift+.009,0xe0ded3)
       }
       const q=base+4.2*k
       strip(Math.min(q,q+.39*k),Math.max(q,q+.39*k),Math.min(-.3*s,-outside*s),Math.max(-.3*s,-outside*s),lift+.009,white)
       if(n.signal){
         const x=-s*(outside*.5)
         const a0=q+7*k
         const a1=a0+3*k
         strip(Math.min(a0,a1),Math.max(a0,a1),x-.18,x+.18,lift+.01,white)
         m.tri(p(a0,x-.89,lift+.015),p(a0,x+.89,lift+.015),p(a0-1.8*k,x,lift+.015),white,18)
       }
     }
     strip(lo,hi,s*(h-.21),s*h,lift-.015,0x3e4659,26)
     for(const a0 of [.22,.78]){
       strip(a0,a0+.009,s*(h-.36),s*(h+.2),lift+.006,0x24293c,2)
     }
   }
 }
}
export function bridgeTower(m,x,y,z,lod){
 const main=0xbf483c,lit=0xfc8554
 for(const s of [-1,1]){
  const p=z+14*s
  m.box(x,(y-16)*.5,p,8,y+18,6.7,0x6f747f,26)
  m.box(x,y+47,p,5.42,94,4.14,main)
  m.box(x,y+92.6,p,5.9,3.44,4.85,lit)
  m.box(x,y+94.6,p,1,.68,1,0xff3321,4)
  m.box(x,y+8,p,6.5,2,5.2,lit)
  if(lod<2)for(const d of [-1,1])m.box(x+d*2.7,y+44,p,.17,88,.78,lit,5)
 }
 for(const h of [25,50,75,90]){
   m.box(x,y+h,z,4.67,3,28,main)
   m.box(x,y+h+1.42,z,4.8,.4,28,lit)
   if(h>25&&lod<2)for(const s of [-1,1])m.tube([x,y+h-22,z+s*13],[x,y+h-1,z-s*13],.94,4,main)
 }
 if(lod<2)for(const s of [-1,1])sign(m,x+2.42*s,y+25,z,12,2.8,45,s,'x')
}
export function tunnelGate(m,z,y,s){
 const v=0xaaa79c
 for(const i of [-1,1]){
   m.box(i*13.9,y+8.28,z,11.8,17,5.6,v,26)
   m.box(i*8.15,y+4.02,z+s*2.91,.73,8.1,.48,0xffba39,5)
   m.box(i*9.36,y+4.52,z+s*2.78,1.22,8.95,1.48,0x4c5667)
 }
 m.box(0,y+12.44,z,39.6,9.23,5.6,v,26)
 m.box(0,y+8.86,z+s*2.86,18,.5,.5,0x42536d)
 sign(m,0,y+11.82,z+s*2.92,16,3.3,44,s)
}
