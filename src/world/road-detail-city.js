import {PI,TAU,hash,shade,lerp} from '../core/math.js'
import {cityWidth,serviceAreas} from './geo.js'
import {roadY} from './roads.js'

const asphalt=0x505568,ivory=0xeee9d9,ochre=0xffbe51
const up=[0,1,0]
const widthX=n=>cityWidth(n.x/120,'z')
const widthZ=n=>cityWidth(n.z/120,'x')
const stop=5.3

// A paint band is a piece of the road, flush even at the stop line and
// the tips of the arrows. No bias or coplanar decal over a second road.
function band(m,p,a,b,l,r,col=asphalt,mat=17){
 m.quad(p(a,l),p(a,r),p(b,r),p(b,l),col,mat,undefined,up)
}
function faded(m,p,a,b,l,r,c0,c1,c2,c3,mat=18){
 const i=m.count
 m.vert(...p(a,l),0,1,0,c0,mat);m.vert(...p(a,r),0,1,0,c1,mat)
 m.vert(...p(b,r),0,1,0,c2,mat);m.vert(...p(b,l),0,1,0,c3,mat)
 m.index(i,i+1,i+2).index(i,i+2,i+3)
}

// A small double-facing glass stud seated on the strip. Only the two
// inclined lenses respond strongly to headlights. Its base is open.
export function roadStud(m,p,t,x,half=.11,col=0xffac2f){
 const w=.073,h=.026
 const a=p(t-half,x-w),b=p(t-half,x+w),c=p(t+half,x+w),d=p(t+half,x-w)
 const aa=p(t-half*.33,x-w,h),bb=p(t-half*.33,x+w,h)
 const cc=p(t+half*.33,x+w,h),dd=p(t+half*.33,x-w,h)
 m.quad(a,b,bb,aa,col,5)
 m.quad(d,c,cc,dd,col,5)
 m.quad(aa,bb,cc,dd,0x948677,2)
 m.quad(a,aa,dd,d,0x39383a)
 m.quad(b,bb,cc,c,0x39383a)
}

// Incoming traffic travels towards smaller t. Positive lateral offsets
// point to the driver's right. The empty intervals complete the asphalt.
function arrow(m,p,l,r,axis,forward,turn,paint){
 const at=(d,x)=>p(d,axis+x)
 const strip=(a,b,x,y,u,v,col=asphalt,mat=17)=>{
   if(x===y){
     if(u!==v)m.tri(at(a,x),at(b,v),at(b,u),col,mat,undefined,up)
   }else if(u===v)m.tri(at(a,x),at(a,y),at(b,u),col,mat,undefined,up)
   else m.quad(at(a,x),at(a,y),at(b,v),at(b,u),col,mat,undefined,up)
 }
 // Rows can share a station to form a square shoulder without a sliver.
 const fill=(left,right,rows)=>{
   for(let j=1;j<rows.length;j++){
     const [a,x,y]=rows[j-1],[b,u,v]=rows[j]
     if(a===b)continue
     strip(a,b,left,x,left,u)
     strip(a,b,x,y,u,v,paint,18)
     strip(a,b,y,right,v,right)
   }
 }
 const L=l-axis,R=r-axis
 const tip=8.12,start=10.6,end=15.8
 if(forward){
   band(m,p,stop,tip,l,r)
   fill(L,R,[[tip,0,0],[start,-.796,.796]])
 }else band(m,p,stop,start,l,r)
 if(!turn)fill(L,R,[[start,-.175,.175],[end,-.175,.175]])
 else{
   // A through arrow may share its stem with a turn. At a T junction
   // the stem ends at the elbow, never suggesting a non-existent exit.
   const rows=[[10.98,.62,.62],[12.17,.62,1.31],[12.17,.175,1.31],
      [12.51,.175,1.51],[12.85,.175,1.31],[12.85,.62,1.31],[14.04,.62,.62]]
   const edge=turn*.175
   const other=turn<0?R:L
   const tail=forward?start:12.17
   if(!forward)strip(start,tail,other,edge,other,edge)
   strip(tail,end,other,-edge,other,-edge)
   strip(tail,end,-edge,edge,-edge,edge,paint,18)
   const outer=turn<0?L:R
   strip(start,10.98,edge,outer,edge,outer)
   fill(edge,outer,turn<0?rows.map(([t,x,y])=>[t,-x,-y]):rows)
   strip(14.04,end,edge,outer,edge,outer)
 }
 return end
}

// The lid is part of the street. Four dark concentric castings surround a
// diamond tread. The apex of every raised lozenge stays below tyre level.
function cover(m,p,u,x){
 const count=16
 let last
 const ring=(rad,h,col,mat)=>{
   const start=m.count
   for(let j=0;j<count;j++){
     const t=j*TAU/count,c=Math.cos(t),s=Math.sin(t)
     const r=rad||.52/Math.max(Math.abs(c),Math.abs(s))
     m.vert(...p(u+c*r,x+s*r,h),0,1,0,col,mat)
   }
   return start
 }
 const join=(a,b)=>{
   for(let j=0;j<count;j++){
     const k=(j+1)%count
     m.index(a+j,a+k,b+j).index(b+j,a+k,b+k)
   }
 }
 join(ring(0,0,asphalt,17),ring(.435,0,0x3c4047,17))
 last=ring(.435,0,0x22262a,0)
 for(const [rad,h,c] of [[.402,-.006,0x141618],[.387,0,0x766f64],[.36,-.001,0x494945],
    [.346,-.009,0x1b1e20],[.322,-.002,0x5d5b54]]){
   const next=ring(rad,h,c,0)
   join(last,next)
   last=next
 }
 const at=(a,b,h,c)=>m.vert(...p(u+.074*(4-a-b),x+.074*(a-b),h),0,1,0,c)
 const base=m.count
 for(let a=0;a<5;a++)for(let b=0;b<5;b++){
   at(a,b,-.008,a===2&&b===2?0x3e3b35:0x303134)
 }
 const rim=[0,5,10,15,20,21,22,23,24,19,14,9,4,3,2,1]
 for(let j=0;j<count;j++){
   const k=(j+1)%count
   m.index(last+j,last+k,base+rim[j]).index(base+rim[j],last+k,base+rim[k])
 }
 for(let a=0;a<4;a++)for(let b=0;b<4;b++){
   const k=base+a*5+b
   const c=at(a+.5,b+.5,-.001,(a+b)%2?0x767266:0x666762)
   m.index(k,k+1,c).index(k+1,k+6,c).index(k+6,k+5,c).index(k+5,k,c)
 }
}

// Utility trenches have uneven, tar-sealed edges. The irregular shoulders
// are embedded in the lane, with no second layer under the repair.
function repair(m,p,u,l,r,id,sig,inlet=false){
 const rand=i=>hash(id,sig,i+174)
 const depth=inlet?.69+rand(1)*.28:1.04+rand(1)*2.52
 const paint=shade(asphalt,.76+.14*rand(4)),tar=shade(asphalt,.62)
 let last
 for(let j=0;j<=5;j++){
   const off=j===0||j===5?0:rand(8+j)*.11-.055
   const x=lerp(l,r,j/5)+off
   const a=u-.16*rand(13+j)+(x-l)*.055+(inlet&&j===0?.08:0)
   const b=a+depth*(.762+.238*rand(23+j))*(inlet?.62+j*.076:1)
   const k=m.count
   for(const [y,col] of [[u-.22,asphalt],[a-.025,asphalt],[a,tar],[a+.08,paint],
      [b-.08,paint],[b,tar],[b+.025,asphalt],[u+depth+1,asphalt]]){
     m.vert(...p(y,x),0,1,0,col,17)
   }
   if(last!==undefined)for(let i=0;i<7;i++){
     m.index(last+i,k+i,k+i+1).index(last+i,k+i+1,last+i+1)
   }
   last=k
 }
 return u+depth+1
}

// Keep the tyre polish tied to the same lane centres as lanePoint(). At
// junctions the tracks disperse so they do not form boxes around the paint.
function trafficLane(m,e,p,s,l,r,axis,forward,turn,full,outer,length){
 const node=s>0?e.a:e.b,high=e.half>=8.5
 const rand=i=>hash(e.id,s,i)
 const cue=full&&node.signal&&(turn||forward)
 const first=cue?arrow(m,p,l,r,axis,forward,turn,shade(ivory,.88+rand(18)*.12)):stop
 const finish=length-stop
 if(!full){band(m,p,first,finish,l,r);return}
 const a=first+4.84,b=finish-5.73
 const treads=(u,v)=>{
   const fresh=shade(asphalt,1.036),dark=shade(asphalt,.85+.064*rand(80))
   const row=[[l,asphalt],[axis-1.23,asphalt],[axis-.82,dark],
     [axis,fresh],[axis+.82,dark],[axis+1.23,asphalt],[r,asphalt]]
   let prev
   for(const at of [u,...(u<a&&v>a?[a]:[]),...(v>b&&u<b?[b]:[]),v]){
     const k=m.count
     for(const [x,col] of row)m.vert(...p(at,x),0,1,0,at===u||at===v?asphalt:col,17)
     if(prev!==undefined)for(let j=0;j<row.length-1;j++){
       m.index(prev+j,k+j,k+j+1).index(prev+j,k+j+1,prev+j+1)
     }
     prev=k
   }
 }
 if(outer===high&&rand(2)<.29){
    const t=lerp(a+5,b-8,rand(14))
    // A few older storm inlets have a resurfaced service trench.
    const inlet=17.1+rand(5)*11
    let from=first
    if(outer&&rand(5)>.84&&t>inlet+6){
      treads(first,inlet-.67)
      from=repair(m,p,inlet-.45,l,r,e.id,s,true)
    }
    treads(from,t-.52)
    band(m,p,t-.52,t+.52,l,axis-.52)
    cover(m,p,t,axis)
    band(m,p,t-.52,t+.52,axis+.52,r)
    treads(t+.52,finish)
 }else if((outer?rand(13):rand(7))<.285){
    const t=lerp(a+7,b-9,outer?rand(10):rand(11))
    treads(first,t-.22)
    const end=repair(m,p,t,l,r,e.id,s)
    treads(end,finish)
 }else treads(first,finish)
}

// Rectangular storm inlet. All bars and both shoulders belong to the
// street itself and drain below grade. The bars never sit above the tyres.
function gutter(m,p,h,t0,t1,center){
 const l=h-.425,r=h-.023,c=0x66696a
 const start=center-.522,end=center+.522
 const channel=(a,b)=>{
   const i=m.count
   for(const t of [a,b])for(const [x,height,col] of [[l,0,0x82817d],[l+.054,-.009,0x67696b],
     [r,-.009,0x42464d],[h,0,0x32353a]]){
     m.vert(...p(t,x,t===t0||t===t1?0:height),0,1,0,col,17)
   }
   for(let j=i;j<i+3;j++)m.index(j,j+1,j+4).index(j+1,j+5,j+4)
 }
 channel(t0,start);channel(end,t1)
 const edge=(x,y)=>m.quad(p(start,x),p(start,y,-.009),p(end,y,-.009),p(end,x),c,2,undefined,up)
 edge(l,l+.054);edge(h,r)
 let last
 for(let j=0;j<=7;j++){
   const t=lerp(start,end,j/7),first=m.count
   for(const [u,col,rise] of [[t,0x787777,-.009],
    [t+.022,0x171b22,-.027],[t+.095,0x1e2025,-.027],[t+.111,0x636463,-.009]]){
     if(j===7&&u!==t)break
     const inset=rise<-.02?.014:0
     for(const x of [l+.054+inset,r-inset])m.vert(...p(u,x,rise),0,1,0,col,0)
     if(last!==undefined)m.index(last,last+1,last+2).index(last+1,last+3,last+2)
     last=m.count-2
   }
   // The ends of each recessed slot have their own bevel, otherwise
   // the channel would be open when viewed directly along its side.
   if(j<7)for(const k of [first,first+1])m.index(k,k+2,k+4).index(k,k+4,k+6)
 }
}

// The crosswalk sits between the true kerb returns and the car AI's 5.3 m
// hold point. Wear across each bar follows the lateral wheel positions.
function crossing(m,p,e,node,h,outer,lanes,full){
 if(!node.junction){band(m,p,0,stop,-h,h);return}
 const mall=node.signal&&h>8.5
 const count=Math.floor((2*h-.35)/(mall?1.27:1.04))
 const pitch=(2*h-.64)/count,w=pitch*(mall?.515:.495)
 const rail=mall?.11:0
 const tint=(v,j)=>{
   const wear=Math.min(...lanes.map(axis=>Math.abs(Math.abs(Math.abs(v)-axis)-.82)))
   return shade(ivory,.872+.117*hash(node.id,e.id,j)-.145*Math.max(0,1-wear/.48))
 }
 band(m,p,0,1.1,-h,h)
 if(rail){
   band(m,p,1.1,1.1+rail,-h,h,0xd1cbbd,18)
   band(m,p,4.1-rail,4.1,-h,h,0xd1cbbd,18)
 }
 let from=-h
 for(let j=0;j<count;j++){
   const x=(j-(count-1)*.5)*pitch,l=x-w*.5,r=x+w*.5
   band(m,p,1.1+rail,4.1-rail,from,l)
   const c=tint(l,j)
   if(full)faded(m,p,1.1+rail,4.1-rail,l,r,c,tint(r,j),tint(r,j+29),tint(l,j+29))
   else band(m,p,1.1+rail,4.1-rail,l,r,c,18)
   from=r
 }
 band(m,p,1.1+rail,4.1-rail,from,h)
 band(m,p,4.1,4.77,-h,h)
 band(m,p,4.77,5.18,-h,.25)
 band(m,p,4.77,5.18,.25,outer,ivory,18)
 band(m,p,4.77,5.18,outer,h)
 band(m,p,5.18,stop,-h,h)
}

// Each crossroads has exactly one owner. Arms end at its four boundaries
// and markings never run through a zebra crossing or across another street.
export function cityStreet(m,e,lod){
 const {a,b,tx,tz,half:h,len}=e
 const vertex=m.count,index=m.length
 const full=lod===0,side=tx?widthX:widthZ
 const start=side(a),end=len-side(b),length=end-start
 const p=(u,v,lift=0)=>[a.x+tx*u-tz*v,a.y+roadY+lift,a.z+tz*u+tx*v]
 for(const n of [a,b])if(n.links[0].e===e)junction(m,n,full)
 const wide=h>8.5,high=h>10
 const outside=h-(high?1.86:.54),lanes=wide?(high?[2.41,7.1]:[2.05,6.19]):[h*.44]
 const middle=wide?.22:.077,lo=start+stop,hi=end-stop
 if(lod===2){
   if(!wide){band(m,p,start,end,-h,h);return}
   band(m,p,start,end,-h,-middle)
   band(m,p,start,end,-middle,middle,0xb99968,18)
   band(m,p,start,end,middle,h)
   return
 }
 const amount=Math.max(2,Math.round((hi-lo-22)/9.45)),spacing=(hi-lo-22)/amount
 if(wide){
   band(m,p,lo,hi,-.09,.09)
   for(const s of [-1,1])band(m,p,lo,hi,s*.09,s*middle,ochre,18)
   if(full)for(let i=0;i<=amount;i++)roadStud(m,p,lo+11+spacing*i,0)
 }else{
   const dashed=hash(tx?a.z:a.x,tx?59:89)>.45
   if(dashed){
     const n=Math.round((hi-lo)/8.61)
     for(let k=0;k<2*n;k++){
       band(m,p,lerp(lo,hi,k/(n*2)),lerp(lo,hi,(k+1)/(n*2)),-middle,middle,k%2?asphalt:ochre,k%2?17:18)
     }
   }else band(m,p,lo,hi,-middle,middle,ochre,18)
 }
 for(const s of [-1,1]){
   const at=s>0?start:end,node=s>0?a:b
   const q=(t,v,y)=>p(at+s*t,-s*v,y)
   const path=(x,z)=>node.links.some(l=>(l.e.tx*x+l.e.tz*z)*l.sign>.68)
   const straight=path(-s*tx,-s*tz)
   crossing(m,q,e,node,h,outside,lanes,full)
   const divide=outside*.487,endLine=length-stop,edge=outside-.14
   for(let k=0;k<lanes.length;k++){
     const turn=k?1:-1
     const signal=wide&&path(s*tz*turn,-s*tx*turn)?turn:0
     trafficLane(m,e,q,s,k?divide+.076:middle,wide&&!k?divide-.076:edge,lanes[k],straight,signal,full,!!k,length)
   }
   if(wide){
     const divider=(a,b,c=ivory,id=18)=>band(m,q,a,b,divide-.076,divide+.076,c,id)
     divider(stop,stop+11)
     let from=stop+11
     const begin=from
     for(let i=0;i<amount;i++){
        const a=begin+i*spacing
        divider(from,a+spacing*.285,asphalt,17)
        divider(a+spacing*.285,a+spacing*.715,shade(ivory,.917+.08*hash(e.id,s,i)))
        from=a+spacing*.715
     }
     divider(from,endLine-11,asphalt,17)
     divider(endLine-11,endLine)
   }
   const exit=tx&&s>0&&serviceAreas.some(o=>o.i===a.x/120&&o.j===a.z/120-1)
   if(exit){
     const t=60-at
     band(m,q,stop,t-5.4,edge,outside,ivory,18)
     band(m,q,t-5.4,t+5.4,edge,outside)
     band(m,q,t+5.4,endLine,edge,outside,ivory,18)
   }else band(m,q,stop,endLine,edge,outside,ivory,18)
   faded(m,q,stop,endLine,outside,full?h-.425:h,asphalt,0x343941,0x343941,asphalt,17)
   if(full)gutter(m,q,h,stop,endLine,17.1+hash(e.id,s,5)*11)
 }
 if(full)stitch(m,vertex,index,a.y+roadY)
}
// Short swept arcs sit between the two approach lanes. They use the
// kerb radius and the actual outer lane offsets, which differ on each
// arm of a T junction. Each quadrant owns a disjoint piece of the slab.
function junction(m,n,full){
 const {x,z}=n,y=n.y+roadY,u=widthX(n),v=widthZ(n)
 const draw=full&&n.signal&&(u>8.5&&v>8.5||n.links.length===3||hash(n.id,173)>.47)
 if(!draw){
   m.quad([x-u,y,z+v],[x+u,y,z+v],[x+u,y,z-v],[x-u,y,z-v],asphalt,17)
   return
 }
 const offset=h=>h-(h>10?7.1:h>8.5?6.19:h*.44)
 const rx=offset(u),rz=offset(v)
 const point=(a,b,c=asphalt)=>m.vert(a,y,b,0,1,0,c,17)
 const middle=point(x,z)
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const cx=x+sx*u,cz=z+sz*v
   const corner=point(cx,cz),a=point(x,cz),b=point(cx,z)
   const linked=(dx,dz)=>n.links.some(l=>(l.e.tx*dx+l.e.tz*dz)*l.sign>.84)
   if(!linked(sx,0)||!linked(0,sz)){
     m.index(middle,a,corner).index(middle,corner,b)
     continue
   }
   const wear=.105+.139*hash(n.id,sx,sz)
   const steps=5
   let prev
   for(let j=0;j<=steps;j++){
     const rad=PI*.5*j/steps,fade=wear*Math.sin(rad*2)
     const start=m.count,track=shade(asphalt,1-fade)
     for(const [d,c] of [[-1.42,asphalt],[-.81,track],[0,shade(asphalt,1-fade*.24)],[.81,track],[1.42,asphalt]]){
       point(cx-sx*(rx+d)*Math.cos(rad),cz-sz*(rz+d)*Math.sin(rad),c)
     }
     if(j===0)m.index(middle,a,start+4)
     else{
       m.index(corner,prev,start).index(middle,prev+4,start+4)
       for(let k=0;k<4;k++)m.index(prev+k,prev+k+1,start+k).index(start+k,prev+k+1,start+k+1)
     }
     prev=start
   }
   m.index(middle,prev+4,b)
 }
}

// A long triangle edge against many dash ends may leave single bright
// pixels after screen-space rounding. Split only long, level edges in
// nearby chunks. Pigment and material stay local to each side of the seam.
function stitch(m,vertex,index,height){
 const y=Math.fround(height)
 const rows=new Map(),columns=new Map()
 const add=(map,key,i)=>{
   const list=map.get(key)
   if(list)list.push(i)
   else map.set(key,[i])
 }
 for(let i=vertex;i<m.count;i++){
   const k=i*7
   if(m.f[k+1]!==y)continue
   add(rows,m.f[k+2],i)
   add(columns,m.f[k],i)
 }
 const split=(a,b)=>{
   const u=a*7,v=b*7,f=m.f
   if(f[u+1]!==y||f[v+1]!==y)return -1
   const axis=f[u]===f[v]?2:f[u+2]===f[v+2]?0:-1
   if(axis<0||Math.abs(f[u+axis]-f[v+axis])<1.6)return -1
   const x=f[u+axis],z=f[v+axis]
   const list=axis?columns.get(f[u]):rows.get(f[u+2])
   const lo=Math.min(x,z)+.0001,hi=Math.max(x,z)-.0001
   let mid=(lo+hi)*.5,best=hi-lo,w=-1
   for(const i of list){
     const q=f[i*7+axis]
     if(q<lo||q>hi)continue
     const d=Math.abs(q-mid)
     if(d<best){best=d;w=i}
   }
   if(w<0)return -1
   const l=a*28,r=b*28,d=w*28,t=(f[w*7+axis]-x)/(z-x)
   const {b:bytes}=m
   const c=k=>Math.round(lerp(bytes[l+k],bytes[r+k],t))
   const red=c(16),green=c(17),blue=c(18),mat=bytes[l+19]
   if(bytes[d+16]===red&&bytes[d+17]===green&&bytes[d+18]===blue&&bytes[d+19]===mat&&bytes[d+13]===127)return w
   return m.vert(f[w*7],y,f[w*7+2],0,1,0,(red<<16)|(green<<8)|blue,mat)
 }
 for(let i=index;i<m.length;i+=3){
   const ids=m.indices
   let a=ids[i],b=ids[i+1],c=ids[i+2]
   for(let j=0;j<3;j++){
     const v=split(a,b)
     if(v>=0){
       ids[i]=a;ids[i+1]=v;ids[i+2]=c
       m.index(v,b,c)
       i-=3
       break
     }
     const swap=a;a=b;b=c;c=swap
   }
 }
}

// The central safety line continues through the tunnel and over each
// bridge joint. World distance preserves spacing across streamed chunks.
export function routeStuds(m,e,p,lo,hi){
 const stride=e.tunnel?9.5:e.bridge?16:14.5
 const a=lo*e.len+.19,b=hi*e.len-.19
 for(let d=stride*.5-e.offset%stride;d<b;d+=stride){
   if(d<a)continue
   const t=d/e.len
   roadStud(m,p,t,0,.104/e.len)
   if(e.bridge||e.tunnel||e.half>10){
     const x=e.half-(e.half>10?1.67:.302)
     for(const side of [-1,1])roadStud(m,p,t,x*side,.093/e.len,0xe9e9d8)
   }
 }
}

// On a straight span the lateral cross-section is planar. Interpolated
// wheel wear costs only twelve triangles. Keep sharp crests on the exact
// existing mitered surface instead of trying to project detail onto it.
export function throughLane(m,e,p,lo,hi,s,l,r,axis){
 const k=m.count,grade=(e.a.y-e.b.y)/e.len
 const normal=1/Math.sqrt(1+grade*grade),dx=e.tx*grade*normal,dz=e.tz*grade*normal
 const ribs=[[l,asphalt],[axis-1.23,asphalt],[axis-.82,0x45495b],
   [axis,0x53586b],[axis+.82,0x45495b],[axis+1.23,asphalt],[r,asphalt]]
 for(const [x,col] of ribs)for(const t of [lo,hi])m.vert(...p(t,x*s),dx,normal,dz,col,17)
 for(let j=k;j<m.count-2;j+=2)m.index(j,j+1,j+3).index(j,j+3,j+2)
}

const radius=2.66,gap=.175
const curbStone=0xdfd7c6
const curb=.308,deck=.21,lip=.121

// A coloured cast return has a vertical reveal and a rounded top arris.
// Lowered pedestrian crossings and service entrances have their own ramp.
// The tread, gutter and carriageway all meet at their true edge heights.
function kerb(m,p,alongX,s,span,middle,entrance,color,seed){
 const cuts=[-span,-span+1.73,-span+2.42,-span+8.94]
 const low=u=>Math.abs(u)>=span-1.731||entrance&&Math.abs(u-middle)<=5.41?lip:deck
 const joints=(a,b)=>{
   const n=Math.max(2,Math.round((b-a)/5.94))
   for(let j=1;j<n;j++)cuts.push(lerp(a,b,j/n))
 }
 if(entrance){
   joints(-span+8.94,middle-6.2)
   cuts.push(middle-6.2,middle-5.4,middle+5.4,middle+6.2)
   joints(middle+6.2,span-8.94)
 }else joints(-span+8.94,span-8.94)
 cuts.push(span-8.94,span-2.42,span-1.73,span)
 const face=alongX?[0,0,s]:[s,0,0]
 const round=alongX?[0,.86,s*.51]:[s*.51,.86,0]
 const back=alongX?[0,.965,s*.26]:[s*.26,.965,0]
 const edge=(u,h,c)=>{
   m.vert(...p(u,0,roadY),...face,c,26,0,0,.53)
   m.vert(...p(u,0,h-.024),...face,c,26,0,0,.94)
   m.vert(...p(u,.028,h),...round,c,26)
   m.vert(...p(u,curb),...(h<deck?back:up),c,26)
 }
 for(let j=1;j<cuts.length;j++){
   const a=cuts[j-1],b=cuts[j],lo=low(a),hi=low(b)
   const finish=(j===3||j===cuts.length-3)
   const v=hash(seed,j,s)
   const c=shade(finish?color:curbStone,.891+.132*v)
   const k=m.count
   edge(a,lo,c);edge(b,hi,c)
   for(let i=k;i<k+3;i++)m.index(i,i+1,i+5).index(i,i+5,i+4)
 }
}

// Tactile ribbing is cut into the same pedestrian surface. The two
// differently lit halves read like small ridges without raised decals.
function paving(m,p,l,beach,pavement,entrance,middle,s,seed){
 const trim=beach?0xb67758:0x888780,fill=beach?0xe1c6a4:0xbcb7ac
 const panel=(a,b,l,r,col,mat=26)=>band(m,p,a,b,l,r,col,mat)
 const tread=span=>{
   const a=span*(l-1.73),b=span*l
   panel(a,b,1.08,radius,pavement)
   const t=0xe1a13d
   for(let j=0;j<7;j++){
     const x=lerp(a,b,j/7),y=lerp(a,b,(j+1)/7)
     const u=lerp(x,y,.19)
     faded(m,p,x,u,curb,1.08,0xa26b2b,0xa26b2b,0xf5c15a,0xf5c15a)
     panel(u,y,curb,1.08,t,18)
   }
 }
 tread(-1);tread(1)
 const to=l-1.73
 const lay=(a,b)=>{
   panel(a,b,curb,.64,pavement)
   panel(a,b,.64,.76,trim)
   panel(a,b,.76,1.2,fill)
 }
 if(entrance){lay(-to,middle-5.4);lay(middle+5.4,to)}
 else lay(-to,to)
 // Recessed utility hatches stand clear of the pedestrian ramps and
 // entrances. The drain line on the street stays outside these panels.
 for(const sign of [-1,1]){
   const at=sign*l*(.42+.2*hash(seed,s,sign)),u=at-.426,v=at+.426
   const x=sign<0?-to:entrance?middle+5.4:0
   const z=sign>0?to:entrance?middle-5.4:0
   panel(x,u,1.2,radius,pavement)
   panel(v,z,1.2,radius,pavement)
   panel(u,v,1.2,1.48,pavement)
   panel(u,v,2.14,radius,pavement)
   panel(u,v,1.48,1.548,0x676863,0)
   panel(u,v,2.072,2.14,0x5c5b56,0)
   panel(u,u+.066,1.548,2.072,0x686966,0)
   panel(v-.066,v,1.548,2.072,0x636461,0)
   panel(u+.066,at-.015,1.548,2.072,0x88867d,26)
   panel(at-.015,at+.015,1.548,2.072,0x454947,0)
   panel(at+.015,v-.066,1.548,2.072,0x969187,26)
 }
}

// The strip through the footway joins the real garage lot, carrying both
// parking guide lines across the entrance. Cut its footprint from the slab.
function driveway(m,p,middle,depth){
 const top=.237
 for(const s of [-1,1]){
   const path=(u,v,h)=>p(middle+s*u,v,h)
   const ramp=(a,b,col,mat=17,outer=top)=>{
     m.quad(path(a,curb,deck),path(b,curb,deck),path(b,depth,outer),path(a,depth,top),col,mat,undefined,up)
   }
   ramp(0,5.185,0x777878)
   ramp(5.185,5.315,0xeec47d,18)
   ramp(5.315,5.4,0x817c73,17,deck)
 }
}

export function cityBlock(m,o,lod){
 const {x,y,z,w,d,col,extra}=o
 const vertex=m.count,index=m.length
 const hx=w*.5,hz=d*.5,r=radius
 const full=lod===0,near=lod!==2,beach=z>=480
 const venue=full&&serviceAreas.find(q=>q.i===Math.floor(x/120)&&q.j===Math.floor(z/120))
 const pavement=shade(beach?0xd4c0aa:0xcac6bd,.95+.064*hash(x,z))
 const inner=extra.park?0x7d9961:extra.plaza?0xbdb9b3:col
 const plate=(dx,dz)=>[x+dx*(hx-r),y+deck,z+dz*(hz-r)]
 const center=(a,b,c,d)=>band(m,(u,v)=>[x+u,y+deck,z+v],a,b,c,d,inner,extra.park?22:26)
 const middle=venue?venue.x-x:0
 if(venue){
   const f=venue.z+25-z
   center(r-hx,hx-r,r-hz,f)
   center(r-hx,middle-5.4,f,hz-r)
   center(middle+5.4,hx-r,f,hz-r)
 }else center(r-hx,hx-r,r-hz,hz-r)
 for(const s of [-1,1])for(const alongX of [true,false]){
   const l=(alongX?hx:hz)-r
   const point=(u,q,v=deck)=>alongX?[x+u,y+v,z+(hz-q)*s]:[x+(hx-q)*s,y+v,z+u]
   if(!near){
     band(m,point,-l,l,0,r,pavement,26)
     m.quad(point(-l,0),point(l,0),point(l,-gap,roadY),point(-l,-gap,roadY),curbStone,26)
     continue
   }
   const edge=(u,v)=>point(u,v,roadY)
   band(m,edge,-l,l,-gap,0,0x525659)
   if(!full){
     band(m,point,-l,l,curb,r,pavement,26)
     band(m,point,-l,l,0,curb,curbStone,26)
     m.quad(point(-l,0,roadY),point(-l,0),point(l,0),point(l,0,roadY),0xc4b9a2,26)
     continue
   }
   const seed=(hash(x,z,alongX?8:24)*1e5)|0
   const color=beach?(alongX?0xd97950:0xe9b251):hash(seed,s)>.55?0xb75f46:0xd9aa55
   const entrance=venue&&alongX&&s===1
   kerb(m,point,alongX,s,l,middle,entrance,color,seed)
   paving(m,point,l,beach,pavement,entrance,middle,s,seed)
   if(entrance)driveway(m,point,middle,z+hz-(venue.z+25))
 }
 const steps=full?6:near?3:1
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const centre=plate(sx,sz)
   const corner=[x+sx*(hx+gap),y+roadY,z+sz*(hz+gap)]
   const pt=(a,rise,rad)=>[centre[0]+sx*Math.cos(a)*rad,y+rise,centre[2]+sz*Math.sin(a)*rad]
   const height=a=>full?lip+(deck-lip)*Math.max(0,1-Math.abs(a-PI*.25)*2.1):deck
   for(let k=0;k<steps;k++){
     const a=k*PI*.5/steps,b=(k+1)*PI*.5/steps
     const aa=pt(a,deck,r-curb),ab=pt(b,deck,r-curb)
     const ca=pt(a,height(a),r),cb=pt(b,height(b),r)
     const oa=pt(a,roadY,r+gap),ob=pt(b,roadY,r+gap)
     if(near){
       const la=pt(a,roadY,r),lb=pt(b,roadY,r)
       m.tri(centre,aa,ab,pavement,26,undefined,up)
       if(full){
         const ra=pt(a,height(a),r-.028),rb=pt(b,height(b),r-.028)
         const fa=pt(a,height(a)-.024,r),fb=pt(b,height(b)-.024,r)
         const c=k===2||k===3?0xe0b669:curbStone
         m.quad(aa,ab,rb,ra,c,26)
         m.quad(ra,rb,fb,fa,c,26)
         m.quad(fa,fb,lb,la,shade(c,.84),26)
       }else{
         m.quad(aa,ab,cb,ca,curbStone,26)
         m.quad(ca,cb,lb,la,0xc4b9a2,26)
       }
       m.quad(la,lb,ob,oa,0x525659,17,undefined,up)
     }else{
       m.tri(centre,ca,cb,pavement,26,undefined,up)
       m.quad(ca,cb,ob,oa,curbStone,26)
     }
     m.tri(oa,ob,corner,asphalt,17,undefined,up)
   }
 }
 if(full)stitch(m,vertex,index,y+deck)
}

// Keep the two sockets exactly aligned with the live lights in Models.
// A buried footing also seats the mast on the lower seafront cycle path.
export function signalPole(m,o,lod){
 if(lod===2)return
 const {x,y,z,rot,extra:{tx,tz}}=o
 const p=(a,h,b)=>[x-tz*a+tx*b,y+h,z+tx*a+tz*b]
 const steel=0x454954
 if(lod===1){
   m.box(x,y+2.42,z,.18,5.84,.18,steel,2)
   m.box(x,y+4.4,z,.76,2.07,.42,0x1b2230,0,0,rot)
   return
 }
 m.tube(p(0,-.5,0),p(0,.61,0),.211,8,0x72787e,2,.157,false)
 m.tube(p(0,.61,0),p(0,.7,0),.157,8,0xa6a6a2,2,.107,false)
 m.tube(p(0,.7,0),p(0,3.54,0),.107,8,steel,2,.087,false)
 // Maintenance enclosure and its recessed fastener at hand height.
 m.tube(p(0,1.126,0),p(0,1.196,0),.101,8,0x42474a,0,.165,false)
 m.tube(p(0,1.196,0),p(0,1.485,0),.165,8,0xd9983b,0,.165,false)
 m.tube(p(0,1.485,0),p(0,1.561,0),.165,8,0x525354,0,.101,false)
 for(const s of [-1,1])m.tube(p(0,1.34,s*.114),p(0,1.34,s*.174),.071,7,0x33363e)
 // Recessed charcoal backboard with rounded returns and a pale trim.
 const shape=(w,h,d)=>{
   const s=.097
   return [[w-s,-h],[w,s-h],[w,h-s],[w-s,h],[s-w,h],[-w,h-s],[-w,s-h],[s-w,-h]]
     .map(([a,b])=>p(a,b+4.41,d))
 }
 const back=shape(.331,.961,-.211),edge=shape(.41,1.039,.137)
 const rim=shape(.41,1.039,.164),front=shape(.373,1.002,.214)
 for(let j=0;j<8;j++){
   const k=(j+1)%8
   m.quad(back[j],back[k],edge[k],edge[j],0x383c43)
   m.quad(edge[j],edge[k],rim[k],rim[j],0x737574)
   m.quad(rim[j],rim[k],front[k],front[j],0xe2d6ae)
 }
 for(let j=1;j<7;j++){
   m.tri(back[0],back[j],back[j+1],0x222737)
   m.tri(front[0],front[j],front[j+1],0x1b2029)
 }
 for(const h of [3.85,4.42,4.98]){
   const point=(a,r,d)=>p(Math.cos(a)*r,h+Math.sin(a)*r,d)
   const center=p(0,h,.224)
   for(let j=0;j<12;j++){
     const a=TAU*j/12,b=TAU*(j+1)/12
     const u=point(a,.248,.232),v=point(b,.248,.232)
     m.tri(center,u,v,0x0d121c)
     m.quad(u,v,point(b,.277,.214),point(a,.277,.214),0x424649)
     if(j<6){
       const end=t=>point(t,.276,.322+.171*Math.sin(t))
       m.quad(u,v,end(b),end(a),0x1a1d21)
     }
   }
 }
}
// Flush iron tree grates anchor the trunks to their actual planting
// positions. These are inset surfaces with no collision or navigation cost.
export function streetPlantings(m,tile,block,lod){
 const full=lod===0,near=[]
 const soil=0x665342,rim=0x868179
 for(const o of tile.foliage){
   const {x,z,key}=o
   if(key==='bush'){near.push(o);continue}
   if(!full||!['oak','bloom','palm','fan','cypress'].includes(key))continue
   const gap=Math.min(block.w*.5-Math.abs(x-block.x),block.d*.5-Math.abs(z-block.z))
   if(gap<1||gap>4.1)continue
   const y=block.y+.226,r=.69+o.s*.19,steps=12
   const c=m.vert(x,y,z,0,1,0,soil,22)
   for(let j=0;j<steps;j++){
     const a=TAU*j/steps,u=Math.cos(a),v=Math.sin(a)
     m.vert(x+u*r*.77,y,z+v*r*.77,0,1,0,0x64503b,22)
     m.vert(x+u*r,y,z+v*r,0,1,0,j%2?0x5d5a50:0x9b9686,22)
     const k=c+1+j*2,f=c+1+((j+1)%steps)*2
     m.index(c,k,f).index(k,k+1,f).index(k+1,f+1,f)
   }
 }
 // The five shrubs at each venue follow a single oblong planting bed.
 if(near.length<3)return
 const x=near[0].x,y=block.y+.236
 const top=Math.max(...near.map(o=>o.z)),bottom=Math.min(...near.map(o=>o.z))
 const points=[],arcs=lod===2?2:6
 for(const s of [-1,1])for(let i=0;i<=arcs;i++){
   const a=PI*i/arcs
   points.push([Math.cos(a)*s,Math.sin(a)*s,s>0?top:bottom])
 }
 const at=(i,r,h=0)=>{
   const [u,v,z]=points[i%points.length]
   return [x+u*r,y+h,z+v*r]
 }
 const centre=[x,y,(top+bottom)*.5]
 for(let i=0;i<points.length;i++){
   m.tri(centre,at(i,1.66),at(i+1,1.66),0x72654a,22)
   m.quad(at(i,1.66),at(i+1,1.66),at(i+1,1.7,.08),at(i,1.7,.08),0x766c60,26)
   m.quad(at(i,1.7,.08),at(i+1,1.7,.08),at(i+1,1.88,.08),at(i,1.88,.08),0xd2c3ad,26)
   m.quad(at(i,1.88,.08),at(i+1,1.88,.08),at(i+1,1.88,-.03),at(i,1.88,-.03),rim,26)
 }
}
