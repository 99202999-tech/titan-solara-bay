import {cityStreet,routeStuds,throughLane} from './road-detail-city.js'
import {lerp,clamp,PI,TAU} from '../core/math.js'
import {roadY} from './roads.js'
import {roadOffset} from './terrain.js'
import {bridgeSpan,tunnelSpan} from './road-detail-span.js'
export {bridgeTower,tunnelGate} from './road-detail-span.js'

const asphalt=0x505568,white=0xf5ebd6,yellow=0xffbc46

// A fork whose outgoing roads all lie in the same half-plane needs a
// fillet behind the junction. The radial edges meet the road ends exactly.
function intersection(m,n){
 const directions=n.links.map(l=>Math.atan2(l.sign*l.e.tz,l.sign*l.e.tx)).sort((a,b)=>a-b)
 const y=n.y+roadY,center=[n.x,y,n.z]
 for(let j=0;j<directions.length;j++){
   const start=directions[j]+PI/2
   const gap=(directions[j+1]??directions[0]+TAU)-PI/2-start
   if(gap<=.002)continue
   const count=Math.ceil(gap/.3)
   const pt=i=>[n.x+Math.cos(start+gap*i/count)*n.half,y,n.z+Math.sin(start+gap*i/count)*n.half]
   for(let i=0;i<count;i++)m.tri(center,pt(i+1),pt(i),asphalt,17)
 }
}

export function buildRoad(m,e,lod){
 if(e.grid)return cityStreet(m,e,lod)
 const {a,b,len,half:h,tunnel,bridge,type}=e
 const full=lod===0,near=lod!==2
 const lo=e.trimA||0,hi=1-(e.trimB||0)
 const [ax,az]=roadOffset(e,a),[bx,bz]=roadOffset(e,b)
 // At the steepest turns the miter can extend almost two metres past
 // a chord. Return to perpendiculars just inside each joint so the wheel
 // tracks in the middle follow the same grade as RoadNet.nearest().
 const reach=h*Math.max(Math.abs(ax*e.tx+az*e.tz),Math.abs(bx*e.tx+bz*e.tz))
 const error=reach*Math.abs((a.y-b.y)/len)
 const bend=error>.025?Math.min(.36,(reach+.4)/len):0
 const p=(t,s,y=0)=>{
   let dx=lerp(ax,bx,t),dz=lerp(az,bz,t)
   if(bend){
     const u=clamp(1-t/bend),v=clamp(1-(1-t)/bend)
     dx=-e.tz+u*(ax+e.tz)+v*(bx+e.tz)
     dz=e.tx+u*(az-e.tx)+v*(bz-e.tx)
   }
   return [lerp(a.x,b.x,t)+dx*s,lerp(a.y,b.y,t)+roadY+y,lerp(a.z,b.z,t)+dz*s]
 }
 const section=(u,v,x0,x1,y0,y1,col,mat)=>{
   if(v<=u)return
   if(bend){
     if(u<bend&&v>bend){
       m.quad(p(u,x0,y0),p(u,x1,y1),p(bend,x1,y1),p(bend,x0,y0),col,mat)
       u=bend
     }
     if(u<1-bend&&v>1-bend){
       m.quad(p(1-bend,x0,y0),p(1-bend,x1,y1),p(v,x1,y1),p(v,x0,y0),col,mat)
       v=1-bend
     }
   }
   m.quad(p(u,x0,y0),p(u,x1,y1),p(v,x1,y1),p(v,x0,y0),col,mat)
 }
 const strip=(u,v,x0,x1,y=0,col=asphalt,mat=17)=>section(u,v,x0,x1,y,y,col,mat)
 const span=(s0,s1,y,col,mat=17)=>strip(0,1,s0,s1,y,col,mat)
 for(const n of [a,b])if(n.junction&&!n.grid&&n.links[0].e===e)intersection(m,n)
 const approach=e.name==='Autovía Azul'
 const distance=z=>Math.min(Math.abs(z+2330),Math.abs(z+1570))
 // Paint belongs to the carriageway mesh. Parallel strips share both
 // endpoints and are stable even where road grade and curvature change at
 // the same time. Phase comes from route distance across chunk boundaries.
 const repeat=(u,v,period,paintLength,draw)=>{
   const cut=k=>k<=u*len+.00038?u:k>=v*len-.00038?v:k/len
   for(let k=-(e.offset%period);k<v*len;k+=period){
     const left=cut(k),mid=cut(k+paintLength)
     const end=cut(k+period)
     if(left<mid)draw(left,mid,true)
     if(Math.max(left,mid)<end)draw(Math.max(left,mid),end,false)
   }
 }
 if(type==='gravel'){
   if(lo>0||hi<1)span(-h,h,0,asphalt)
   else if(!near||bend)span(-h,h,0,0xb38b62,23)
   else for(const s of [-1,1]){
     const ribs=[[0,0xb78d64],[1.24,0xab8962],[1.66,0xbe9a73],[2.5,0xc3a17b],[2.98,0xb18a66],[h,0x99805d]]
     const idx=m.count
     for(const [w,col] of ribs)for(const t of [0,1])m.vert(...p(t,w*s),0,1,0,col,23)
     for(let i=idx;i<m.count-2;i+=2)m.index(i,i+1,i+3).index(i,i+3,i+2)
   }
 }else if(type==='circuit'&&near){
   const edge=h-.96
   span(-edge,edge,0,asphalt)
   for(const s of [-1,1]){
     repeat(0,1,6.6,3.3,(u,v,c)=>strip(u,v,s*edge,s*h,0,c?0xd94e42:white,18))
   }
   if(a.x>1700&&a.x<1712&&Math.abs(a.z+1725)<.2){
     const w=2*(edge-.12)/20
     for(let k=-10;k<10;k++)for(let j=0;j<2;j++){
       strip(j*w/len,(j+1)*w/len,k*w,(k+1)*w,.019,(j+k)%2?0xefede1:0x252731,18)
     }
   }
   if(full&&a.x<1730&&a.z<-1726&&a.z>-1900){
     for(const s of [-1,1]){
       const u=(s>0?.16:.58),x=s*4.49
       strip(u,u+.13/len,x-1.42,x+1.42,.022,white,18)
       for(const q of [-1,1])strip(u+.13/len,u+1.45/len,x+1.42*q,x+1.27*q,.022,white,18)
     }
   }
 }else if((!near&&error<.012)||hi<=lo){
   if(Math.abs(b.y-a.y)>.9){
     span(-h,0,0,asphalt);span(0,h,0,asphalt)
   }else span(-h,h,0,asphalt)
 }else{
   strip(0,lo,-h,h)
   strip(hi,1,-h,h)
   strip(lo,hi,-.08,.08)
   const arterial=full&&!bend&&(bridge||tunnel||h>8.5)&&(!approach||distance((a.z+b.z)*.5)>67)
   if(arterial)routeStuds(m,e,p,lo,hi)
   const lane=(s,l,r,axis)=>{
     if(arterial&&error<.002&&axis-l>1.24&&r-axis>1.24)throughLane(m,e,p,lo,hi,s,l,r,axis)
     else strip(lo,hi,s*l,s*r)
   }
   for(const s of [-1,1]){
     const outside=h-(h>10?1.86:.48)
     const width=z=>outside-(approach?2*(1-clamp(distance(z)/62)):0)
     const l=width(a.z),r=width(b.z)
     const edge=(u,off)=>p(u,s*(lerp(l,r,u)+off))
     strip(lo,hi,s*.08,s*.22,0,yellow,18)
     let inner=.22
     if(h>=8.7&&(!approach||distance((a.z+b.z)*.5)>67)){
       const x=outside*.487
       lane(s,inner,x-.08,h>10?2.41:2.05)
       repeat(lo,hi,10.4,4.3,(u,v,paint)=>strip(u,v,s*(x-.08),s*(x+.08),0,paint?white:asphalt,paint?18:17))
       inner=x+.08
     }
     if(l===r){
       lane(s,inner,l-.15,h>10?7.1:h>=8.7?6.19:h*.44)
       strip(lo,hi,s*(l-.15),s*l,0,white,18)
       strip(lo,hi,s*l,s*h)
     }else{
       m.quad(p(lo,s*inner),edge(lo,-.15),edge(hi,-.15),p(hi,s*inner),asphalt,17)
       m.quad(edge(lo,-.15),edge(lo,0),edge(hi,0),edge(hi,-.15),white,18)
       m.quad(edge(lo,0),p(lo,s*h),p(hi,s*h),edge(hi,0),asphalt,17)
     }
   }
 }
 if(!bridge&&!tunnel)for(const s of [-1,1]){
   const edge=h*s,outer=(h+1.49)*s
   if(hi>lo){
     const col=type==='gravel'?0x9c835d:type==='pass'?0x897e70:0x99978c
     if(!lo&&hi===1){
       section(lo,hi,edge,outer,0,-.048,col,type==='gravel'?23:26)
       section(lo,hi,outer,outer+s*.36,-.048,-2.86,0x897c70,24)
     }else{
       // Taper the shoulder down to the road edge where two routes meet.
       const rim=(q,f)=>[p(q,edge),p(q,edge+1.49*s*f,-.048),p(q,edge+1.85*s*f,-2.86)]
       const taper=(a,b)=>{
         m.quad(a[0],a[1],b[1],b[0],col,type==='gravel'?23:26)
         m.quad(a[1],a[2],b[2],b[1],0x897c70,24)
       }
       const u=lo?lo+Math.min((hi-lo)*.49,3.8/len):lo
       const v=hi<1?hi-Math.min((hi-lo)*.49,3.8/len):hi
       const aa=rim(u,1),bb=rim(v,1)
       if(lo)taper(rim(lo,.014),aa)
       taper(aa,bb)
       if(hi<1)taper(bb,rim(hi,.014))
     }
   }
   if(lo>0||hi<1){
     section(0,lo,edge,edge,-2.86,0,0x7d7774,26)
     section(Math.max(lo,hi),1,edge,edge,-2.86,0,0x7d7774,26)
   }
   if(near&&approach&&distance(a.z)<125){
     // The blue reflectors in the mountain rescue mission continue past
     // the tunnel mouth to the northern checkpoint.
     const q=p(.18,(h+.78)*s)
     m.tube([q[0],q[1]-.12,q[2]],[q[0],q[1]+1.07,q[2]],.087,6,0xcdd1d3,0,.065)
     m.box(q[0],q[1]+.86,q[2],.109,.26,.159,0x35aafa,4)
   }
 }

 if(bridge)bridgeSpan(m,e,p,lod)
 if(tunnel)tunnelSpan(m,e,p,lod)
}
