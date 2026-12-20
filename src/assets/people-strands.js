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
      const normal=unit(between(unit(sum(u.map(v=>v*x),v,y)),radial,.726))
      const position=sum(sum(q,u,x*max(.23,q[3])),v,y*max(.23,q[4]))
      return [sum(position,normal,lift),normal]
    }
  })
  const verts=m.count,segments=16
  const variation=series(segments,t=>rand(-.077,light*.43))
  for(let i=0;i<=steps;i++){
    const f=i/steps
    for(let j=0;j<segments;j++){
      const a=TAU*(j/segments+.033*sin(2.2*f))
      const [p,n]=rings[i](a)
      const col=gradient(tone,variation[j]-.078*(1-sin(f*PI)))
      const u=vertex(m,p,n,col,.76+.24*ease(0,.27,f))
      if(i){
        const v=j===segments-1?verts+i*segments:u+1
        panel(m,u-segments,u,v,v-segments)
      }
    }
  }
  for(let k=0;k<groups;k++){
    const a=TAU*(k+rand(-.37,.37))/groups,offset=rand(-.28,.27)
    const lift=k%7===0?rand(1.47,2.52):rand(.4,1.35)
    const path=rings.map((ring,i)=>{
      const f=i/steps,arch=sin(PI*f)
      return ring(a+.14*arch+f*offset+.02*sin(a*22+f*6),lift*arch-.23+.19*arch*sin(11*a+f*4))
    })
    filament(m,path,gradient(tone,rand(-.122,light)),rand(.4,.69))
  }
}

const hairline=[[0,147],[.32,149],[.61,143],[.79,128],[.96,110],[1.107,87],[1.182,73],[1.281,81],
 [1.46,102],[1.66,98],[1.84,73],[2.12,32],[2.55,17],[PI,12]]
function startAt(angle){
  let i=1
  const t=abs(angle)
  while(t>hairline[i][0]&&i<hairline.length-1)i++
  const [a,y]=hairline[i-1],[b,z]=hairline[i]
  return lerp(y,z,ease(a,b,t))+.99*sin(angle*26.53)+.61*sin(angle*55)
}

function roots(m,face,tone,silver,rand){
 const level=silver?-1:3
 function point(theta,t,lift=0){
    const y0=startAt(theta)+level
    const row=face.shape(y0)
    const x=row[1]*sin(theta)
    const z=abs(theta)<=PI/2?face.at(x,y0)[2]:-(row[10]+row[9])*cos(theta)-row[9]
    const s=sin(theta),c=cos(theta)
    const band=clamp(t/.47),u=clamp((t-.47)/.53)
    const back=1-c
    const radius=sin(band*1.57)
    const dir=theta+(silver?.096:.121)*sin(2.61*t)*s+.038*sin(3.11*t)
    const fullness=(.86*sin(13.07*theta+t*1.6)+.52*cos(21.3*theta-t*2.7))*sin(PI*t)
    const sx=(88+1.6*back+fullness)*sin(dir)
    const sz=-(107+fullness)*cos(dir)+1.4*back
    const bx=lerp(x*1.007,sx,radius),bz=lerp(z,sz,radius)
    const by=lerp(y0,149+level-15*back,band)
    const yaw=1.567*u,decay=cos(yaw)
    const q=[bx*decay,by+(65+10.2*back)*sin(yaw),bz*decay+4*u]
    const n=unit([s*decay,(.06+sin(yaw))-.28*(1-band),-c*decay])
    return [sum(q,n,lift+lerp(-1.5,1.03,ease(0,.14,t))),n]
 }
 const width=132,height=16,base=m.count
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
 const count=343
 for(let j=0;j<count;j++){
   const a=TAU*((j+rand(.08,.92))/count-.5)
   const shift=rand(-.019,.019),length=rand(.48,.93),tip=rand(.05,.4)
   const loose=j%10===0,offset=loose?rand(1.21,2.3):rand(.52,1.41)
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
  const count=silver?11:10
  for(let j=0;j<count;j++){
    const u=2*j/(count-1)-1,sq=u*u,v=1-sq
    const x=u*69,y=149-29*sq+sin(7*u)*1.84,h=160+48*v+rand(-3.1,3.4)+(silver?-2:9)
    const wind=silver?-18-13*v:18+4*v
    const front=silver?sin(6*u-1.6)*6-9*v:sin(5.2*u)*4
    const breadth=rand(12.5,17.4),fore=-101+46*sq
    const reach=rand(95,105),drift=wind*v+9.3*sin(6.7*u-.61)*v
    const strand=[
      [x,y-8,fore+13,3,2],
      [x,y+8.7,fore+2.7,breadth*.72,7+2*v],
      [x+drift*.397,lerp(y,h,.59),fore+front,breadth*.97,12+2.4*v],
      [x*1.078+drift*.771,h-3,fore*.55+front*.7,breadth+1.7,12],
      [x*1.058+drift*.92,h-2,3+u*12,breadth+2.4,12.5],
      [x+drift*.42,h-26,65-31*sq,breadth,12],
      [x*.88+drift*.21,133-24*sq,reach-45*sq,7,5],
      [x*.75,97-17*sq,86-35*sq,1,.5]
    ]
    tuft(m,strand,gradient(base,rand(-.072,silver?.061:.027)),rand,18,silver?.187:.094)
  }
  for(const d of [-1,1]){
    // Connect the brushed top to the taper above the ear. The roots
    // are tucked beneath the hair mass at either end of the sweep.
    tuft(m,[[57*d,154,-49,5,4],[73*d,149,-67,11,7],[79*d,133,-53,11,9],
      [82*d,107,-43,10.1,7.88],[81*d,85,-38,7.55,4.14],[77*d,69,-37,1,.62]],
      shade(base,.862),rand,17,silver?.178:.08,[0,0,1])
    for(let j=0;j<3;j++){
      const n=j*9
      tuft(m,[[55*d,145-n*.21,-55,4,3],[74*d,159-n,-57+n,10.3,9],[84*d,150-n,1+n,16,11],
        [76*d,120-n,58+n*.57,10.3,8.34],[62*d,80-n,72,.72,.56]],
        gradient(base,rand(-.145,.052)),rand,13,silver?.22:.11,[0,1,0])
    }
  }
  if(silver){
    // Leave a shallow part over the left temple, then brush across the crown.
    tuft(m,[[57,135,-54,5,4],[33,169,-100,9,8],[-1,186,-118,15,7],
      [-42,189,-95,17,13],[-73,166,-52,11,7],[-82,142,1,1,.6]],shade(base,1.032),rand,24,.164,[0,1,0])
    tuft(m,[[22,162,-81,7,5],[-5,183,-104,11,8],[-42,175,-100,13,9],
      [-68,153,-78,9,6],[-79,117,-34,.59,.78]],shade(base,.94),rand,21,.173,[0,1,0])
  }else{
    for(const [i,curve] of [
       [[42,173,-70,6,6],[24,190,-99,15,12],[-4,168,-114,12,8],[-17,140,-111,6,5],[-8,122,-108,.32,.27]],
       [[11,178,-71,7,8],[-22,178,-98,13,9],[-56,157,-101,14,9],[-73,132,-75,8,7],[-78,100,-52,.5,.5]],
       [[58,169,-69,5,4],[33,172,-104,9,8],[9,151,-117,5,4],[11,128,-112,.23,.18]],
       [[-8,187,-78,9,6],[-44,181,-97,11,7],[-81,139,-68,9,6],[-76,105,-58,.42,.3]]
    ].entries())tuft(m,curve,shade(base,.99+i*.055),rand,22,.128,[0,1,0])
  }
}


// Blend the follicles into the beard by varying both their starting height
// and their length. Keep them on the continuous face profile even as the
// mandible narrows at its lower edge. The jaw and lips stay independent.
export function whiskers(m,s,face,style){
 const full=style===12
 const rand=random(.311+style*.792)
 for(const d of [-1,1]){
    const q=(x,y,pad=0)=>{
       const z=face.at(x*d,y,pad)
       const n=unit([x*d/79,min(0,(y-5)/38),-1.42+.91*ease(46,80,x)])
       return [z,n]
    }
    const tone=full?0xb5a094:mixColor(s.skin,s.hair,.251)
    const count=full?1272:446
    for(let i=0;i<count;i++){
       const y=i%3===0?rand(-16,59):rand(-22,19)
       const v=face.shape(y)[1]
       const start=y<6?.37:y<29?13+(y-6)/.77:43+(y-29)/1.28
       const limit=start+rand(-3.42,3.98)
       if(limit>v-1.03)continue
       const x=lerp(max(.23,limit),v-.66,sin(rand()*(PI*.5)))
       const length=full?rand(4.2,10.2):rand(1.47,3.2)
       const wander=rand(-.97,.97),drift=(rand(-.61,.39)-.11*ease(24,56,x))*length
       const lift=full?rand(.88,2.48):rand(.28,.64)
       const path=series(full?3:2,t=>{
         const h=y-length*t
         const xx=min(face.shape(max(-24.71,h))[1]-.33,x+drift*t+wander*sin(t*2.9))
         const [p,n]=q(xx,max(h,-24.76),lift*(.33+.67*sin(t*1.93)))
         p[1]=max(h,-24.76-(full?3.11:.63))
         return [sum(p,n,.47*t),n]
       })
       filament(m,path,gradient(tone,rand(full?-.113:-.074,full?.175:.087)),rand(.216,full?.593:.39),.959)
    }
    if(!full)continue
    // A soft bowed moustache, short in the philtrum, longer at the corners.
    const tip=t=>27.84-6.02*t*t+2.68*sin(PI*t)
    const top=t=>41.34-14.03*t*t-2.58*(1-ease(0,.27,t))
    const fall=(t,h,r)=>{
      const x=.14+27.08*t+(2.91+2.68*t)*h
      const y=lerp(top(t),tip(t),h)
      const [p,n]=q(x,y,r+4.87*sin(h*2.11)+1.2)
      return [p,unit([n[0],.57-1.39*h,-1])]
    }
    const k=22,rows=7
    for(let i=0;i<=rows;i++){
       for(let j=0;j<=k;j++){
          const [p,n]=fall(j/k,i/rows,.29)
          const b=vertex(m,p,n,shade(tone,.792+.119*sin(i*PI/rows)+.042*sin(j*6.86)),.9)
          if(i&&j)panel(m,b-k-2,b-1,b,b-k-1)
       }
    }
    for(let i=0;i<140;i++){
       const t=rand(.01,.998),curve=rand(-.026,.061)
       const end=rand(.86,1.28),rise=rand(.36,1.46)
       const path=series(4,h=>fall(t+curve*h,h*end,.86+rise*sin(PI*h)))
       filament(m,path,gradient(tone,rand(-.21,.246)),rand(.151,.42))
    }
 }
}

export function wantsStrands(cfg,actor,cam){
 if(!cfg.fineHair||!actor.cinema||cam.film?.stage.id!=='pier')return false
 if(actor.role!=='alex'&&actor.role!=='rafa'||![0,2,12].includes(actor.style))return false
 if(cfg.detail<1.28||!['High','Ultra','Extreme','Cinematic','Custom'].includes(cfg.preset))return false
 return !['wide','out','wheel','detail'].includes(cam.film.shot)
}

