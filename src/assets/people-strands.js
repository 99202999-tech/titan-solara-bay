// Optional close-up hair for the two actors in the pier dialogue. The camera
// sees actual solids, with fine ribbons rooted in them. A fragment always
// belongs to one opaque surface, including in the shadow pass. Units are mm.
import {TAU,clamp,lerp,shade,mixColor,unit,random,ease} from '../core/math.js'

const {sin,cos,sqrt,PI,abs,min,max}=Math
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const sum=(a,n,k)=>[a[0]+k*n[0],a[1]+k*n[1],a[2]+k*n[2]]
const between=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
const gradient=(base,t)=>t<0?shade(base,1+t):mixColor(base,0xffeee0,t)
const rootNormal=p=>unit([p[0],(p[1]-105)*.89,p[2]*.74])
const vertex=(m,p,n,c,oc=1)=>m.vert(p[0]*.001,p[1]*.001,p[2]*.001,...n,c,0,0,0,oc)
const panel=(m,a,b,c,d)=>{m.index(a,b,c);m.index(a,c,d)}
const series=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))

// Across each strand, reuse the curved normal of its guide. A flat triangle's
// geometric normal would turn from black to white on a moving silhouette.
function filament(m,path,colour,radius,ao=.91){
  let j,last
  const n=path.length-1
  for(let i=0;i<=n;i++){
    const [p,normal]=path[i],t=i/n
    const tangent=delta(path[min(i+1,n)][0],path[max(0,i-1)][0])
    let axis=unit(cross(normal,tangent))
    if(last&&axis[0]*last[0]+axis[1]*last[1]+axis[2]*last[2]<0)axis=axis.map(v=>-v)
    last=axis
    const w=radius*(.07+.93*sqrt(1-t*t))*(.7+.3*sin(PI*t))
    const col=shade(colour,.863+.123*sin(PI*t)+.073*t)
    const k=vertex(m,sum(p,axis,-w),normal,col,ao)
    vertex(m,sum(p,axis,w),normal,col,ao)
    if(i)panel(m,j,k,k+1,j+1)
    j=k
  }
}

// A Catmull-Rom sweep, including width and depth as continuous channels.
function interpolated(points,a){
   const u=clamp(a)*(points.length-1),i=min(points.length-2,Math.floor(u)),t=u-i
   const b=points[i],c=points[i+1],p=points[i-1]||b,d=points[i+2]||c
   return b.map((v,k)=>v+.5*t*(c[k]-p[k]+t*(2*p[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-p[k]))))
}

// Build an underlying volume first. Independently transported bundles carry
// the colour from one ring to the next without seams at bends.
function tuft(m,points,tone,rand,groups,light=.067,guide=[1,0,0]){
  const steps=(points.length-1)*3
  const curve=series(steps,t=>interpolated(points,t))
  let previous=guide
  const rings=curve.map((q,i)=>{
    const axis=unit(delta(curve[min(i+1,steps)],curve[max(i-1,0)]))
    let v=cross(axis,previous)
    if(Math.hypot(...v)<.001)v=cross(axis,[0,1,0])
    v=unit(v)
    const u=previous=unit(cross(v,axis))
    const radial=rootNormal(q)
    return (a,lift=0)=>{
      const x=cos(a),y=sin(a)
      const normal=unit(between(unit(sum(u.map(v=>v*x),v,y)),radial,.41))
      const position=sum(sum(q,u,x*max(.23,q[3])),v,y*max(.23,q[4]))
      return [sum(position,normal,lift),normal]
    }
  })
  const verts=m.count,segments=16
  const variation=series(segments,t=>rand(-.16,light*.65))
  for(let i=0;i<=steps;i++){
    const f=i/steps
    for(let j=0;j<segments;j++){
      const a=TAU*(j/segments+.033*sin(2.2*f))
      const [p,n]=rings[i](a)
      const col=gradient(tone,variation[j]-.17*(1-sin(f*PI)))
      const u=vertex(m,p,n,col,.76+.24*ease(0,.27,f))
      if(i){
        const v=j===segments-1?verts+i*segments:u+1
        panel(m,u-segments,u,v,v-segments)
      }
    }
  }
  for(let k=0;k<groups;k++){
    const a=TAU*(k+rand(-.37,.37))/groups,offset=rand(-.11,.12)
    const lift=k%9===0?rand(1.6,3.8):rand(.38,1.36)
    const path=rings.map((ring,i)=>{
      const f=i/steps,arch=sin(PI*f)
      return ring(a+.14*arch+f*offset+.02*sin(a*22+f*6),lift*arch-.23+.19*arch*sin(11*a+f*4))
    })
    filament(m,path,gradient(tone,rand(-.29,light)),rand(.25,.64))
  }
}

const hairline=[[0,147],[.32,149],[.61,143],[.79,128],[.96,110],[1.118,86],[1.187,62],[1.28,85],
 [1.46,102],[1.66,98],[1.84,73],[2.12,32],[2.55,17],[PI,12]]
function startAt(angle){
  let i=1
  const t=abs(angle)
  while(t>hairline[i][0]&&i<hairline.length-1)i++
  const [a,y]=hairline[i-1],[b,z]=hairline[i]
  return lerp(y,z,ease(a,b,t))+.99*sin(angle*26.53)+.61*sin(angle*55)
}

function roots(m,face,tone,silver,rand){
 const level=silver?0:8
 function point(theta,t,lift=0){
    const y0=startAt(theta)+level
    const row=face.shape(y0)
    const y=lerp(y0,142+11*cos(theta),t)
    const x=row[1]*sin(theta)
    const z=abs(theta)<=PI/2?face.at(x,y0)[2]:-(row[10]+row[9])*cos(theta)-row[9]
    const s=sin(theta),c=cos(theta)
    const cross=clamp(t/.49),u=clamp((t-.49)/.51)
    const back=1-c
    const radius=sin(cross*1.57)
    const dir=theta+(silver?.096:.121)*sin(2.61*t)*s+.038*sin(3.11*t)
    const fullness=(.86*sin(13.07*theta+t*1.6)+.52*cos(21.3*theta-t*2.7))*sin(PI*t)
    const sx=(88+1.6*back+fullness)*sin(dir)
    const sz=-(107+fullness)*cos(dir)+1.4*back
    const bx=lerp(x*1.007,sx,radius),bz=lerp(z,sz,radius)
    const by=lerp(y0,145+level-14*back,cross)
    const yaw=1.558*u,decay=cos(yaw)
    const q=[bx*decay,by+(65+10.2*back)*sin(yaw),bz*decay+4*u]
    const n=unit([s*decay,(.06+sin(yaw))-.28*(1-cross),-c*decay])
    return [sum(q,n,lift+lerp(-1.5,1.03,ease(0,.14,t))),n]
 }
 const width=128,height=19,base=m.count
 for(let i=0;i<=height;i++){
   const t=i/height
   for(let j=0;j<width;j++){
     const a=j*TAU/width-PI
     const [q,n]=point(a,t)
     const colour=shade(tone,.724+.214*ease(0,.31,t)+.056*sin(37*a+2.7*t)+.057*cos(12*a+t*3.1))
     const k=vertex(m,q,n,colour,.786+.198*ease(.02,.31,t))
     if(i){
       const end=j===width-1?base+i*width:k+1
       panel(m,k-width,k,end,end-width)
     }
   }
 }
 const count=436
 for(let j=0;j<count;j++){
   const a=TAU*((j+rand(.08,.92))/count-.5)
   const shift=rand(-.019,.019),length=rand(.48,.93),tip=rand(.05,.4)
   const loose=j%10===0,offset=loose?rand(2,4):rand(.52,1.52)
   const path=series(10,t=>{
     const h=length*(1-t)+.014
     const strand=point(a+shift*(1-t)+.036*sin(t*PI)*sin(a*4),h,offset*sin(t*PI)**.63-.29*t)
     if(t>.72)strand[0][1]-=ease(.72,1,t)*tip*(loose?23:9)
     return strand
   })
   const dye=gradient(tone,rand(-.268,silver?.235:.119))
   filament(m,path,dye,rand(.29,.64))
 }
}

// The fringe is asymmetrical. Rafa has short brushed-back silver locks.
// Alex has a side part, two loose bangs and longer temples.
export function brushed(m,s,face,style){
  const silver=style===12,rand=random(1.783+style*7.197)
  const base=silver?0xcbbaa9:0x241e24
  roots(m,face,base,silver,rand)
  const count=silver?12:10
  for(let j=0;j<count;j++){
    const u=2*j/(count-1)-1,sq=u*u,v=1-sq
    const x=u*70,y=149-26*sq+sin(7*u)*2.1,h=198+15*v+rand(-4.3,4.2)+(silver?0:10)
    const breadth=rand(11,14.4),fore=-104+49*sq
    const reach=rand(92,113),drift=(silver?13:-27)*v
    const strand=[
      [x,y-6,fore+8,3,2],
      [x+3*v,y+8.8,fore-2.7,breadth*.79,7+2*v],
      [x+drift*.51,lerp(y,h,.64),fore-2.7*v,breadth,12+2.4*v],
      [x*1.09+drift,h-3,fore*.51,breadth+1.7,12],
      [x*1.058+drift*.82,h-2,6+u*7,breadth+2.4,11],
      [x+drift*.42,h-26,65-31*sq,breadth,12],
      [x*.88+drift*.21,133-24*sq,reach-45*sq,7,5],
      [x*.75,97-17*sq,86-35*sq,1,.5]
    ]
    tuft(m,strand,gradient(base,rand(-.167,silver?.063:.027)),rand,18,silver?.21:.12)
  }
  for(const d of [-1,1]){
    for(let j=0;j<3;j++){
      const n=j*9
      tuft(m,[[55*d,145-n*.21,-55,4,3],[74*d,159-n,-57+n,10.3,9],[84*d,150-n,1+n,16,11],
        [76*d,120-n,58+n*.57,10.3,8.34],[62*d,80-n,72,.72,.56]],
        gradient(base,rand(-.145,.052)),rand,13,silver?.22:.11,[0,1,0])
    }
  }
  if(!silver){
    for(const [i,curve] of [
       [[42,173,-70,6,6],[24,190,-99,15,12],[-4,168,-114,12,8],[-17,140,-111,6,5],[-8,122,-108,.32,.27]],
       [[11,178,-71,7,8],[-22,178,-98,13,9],[-56,157,-101,14,9],[-73,132,-75,8,7],[-78,100,-52,.5,.5]],
       [[58,169,-69,5,4],[33,172,-104,9,8],[9,151,-117,5,4],[11,128,-112,.23,.18]],
       [[-8,187,-78,9,6],[-44,181,-97,11,7],[-81,139,-68,9,6],[-76,105,-58,.42,.3]]
    ].entries())tuft(m,curve,shade(base,.99+i*.055),rand,22,.128,[0,1,0])
  }
}

