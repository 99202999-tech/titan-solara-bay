// Dialogue-only facial rig. Its pivots lie on the canthi and the lip
// corners. The lids sweep over the cornea independently of eye motion.
import {TAU,clamp,lerp,ease,shade,mixColor} from '../core/math.js'
import {STRIDE} from '../core/mesh.js'
import {surface,sides,dot,tri,sweep,smooth} from './people-form.js'
import {features,skinSurface,details} from './people-features.js'
import {brushed,whiskers} from './people-strands.js'
import {haircut} from './people-hair.js'

const {sin,cos,sqrt,PI,abs,max,min}=Math
const strip=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i))
const index=d=>d===1?'R':'L'
const table=new Map()
const lookup=(style,s)=>{
  if(!table.has(style))table.set(style,features(style,s))
  return table.get(style)
}

// Blend the outer edge of an eyelid into the tangent plane of the
// underlying cheek. A separately built rim otherwise leaves a visible
// oval of unrelated lighting under each eye, especially in grazing light.
function socket(m,rows,face,top,color){
  const first=m.count,steps=rows.length-1
  surface(m,top?rows:rows.slice().reverse(),color)
  for(let i=0;i<rows.length;i++){
    const t=i/steps,w=ease(.25,.79,t)
    if(!w)continue
    for(let j=0;j<rows[i].length;j++){
      const [x,y]=rows[i][j]
      const k=(first+(top?i:steps-i)*rows[i].length+j)*STRIDE+12
      const u=(face.at(x+1.15,y)[2]-face.at(x-1.15,y)[2])/2.3
      const v=(face.at(x,y+1.15)[2]-face.at(x,y-1.15)[2])/2.3
      const a=1/Math.hypot(u,v,1)
      const dx=lerp(m.n[k]/127,u*a,w),dy=lerp(m.n[k+1]/127,v*a,w),dz=lerp(m.n[k+2]/127,-a,w)
      const n=127/Math.hypot(dx,dy,dz)
      m.n[k]=Math.round(n*dx)
      m.n[k+1]=Math.round(n*dy)
      m.n[k+2]=Math.round(n*dz)
      m.n[k+3]=Math.round(127*(1-.001*abs(x)*w))
    }
  }
}

function eyeball(m,eye,lid,s,p,e,face){
  const {d,axis,up,front,center}=e
  const {half:h,edge,eye:height}=p
  const point=(x,y,r,c)=>{
    const a=axis,b=up,v=front,o=center
    return [o[0]+x*a[0]+y*b[0]+r*v[0],o[1]+x*a[1]+y*b[1]+r*v[1],
      o[2]+x*a[2]+y*b[2]+r*v[2],c]
  }
  const cap=(x,y)=>sqrt(max(0,400-x*x-y*y))-edge
  const upper=u=>height*(1-u*u)**.82*(1-.144*u*d)
  const lower=u=>-.81*height*(1-u*u)**.87*(1+.131*u*d)
  const line=fn=>strip(25,(t,i)=>fn(t*2-1,i))
  const sclera=p.older>.6?0xe0cdc1:0xf5eae2
  const waterline=mixColor(s.skin,0xc9746c,.47)
  const liner=mixColor(p.f?0x271825:0x372328,s.hair,p.style===12?.24:p.style===9||p.style===14?.17:.19)
  const plate=strip(6,t=>line(u=>{
    const x=u*h,y=lerp(lower(u),upper(u),t)
    const color=mixColor(sclera,waterline,.42*abs(u)**3)
    return point(x,y,cap(x,y),shade(color,.997-.224*t*t))
  }))
  surface(m,plate,sclera)
  // Limbal ring, radial pigment and a high-contrast pupil. The cap is
  // concentric with the sclera so the lid can actually cover the iris.
  const radius=p.f?6.74:6.62
  const cx=-d*1.54,cy=.47
  const disc=[.15,.423,.451,.52,.57,.707,.839,.914,.973,1].map((r,j)=>
    Array.from({length:36},(_,i)=>{
      const t=TAU*i/36
      const x=cx+radius*r*cos(t),y=cy+radius*r*sin(t)
      const thread=.088*cos(17*t)+.126*sin(11*t+r)+.116*cos(29*t+.87*r)
      let c=shade(p.iris,1.107+thread-.291*sin(t))
      if(j===3||j===4)c=mixColor(c,0xb0783f,.33)
      if(j===2||j>=7)c=mixColor(c,0x211c28,j===7?.49:.92)
      if(j<2)c=0x0c0b15
      return point(x,y,cap(x,y)+.346+.173*(1-r*r),c)
    }))
  surface(eye,disc,p.iris,0,true,null,1)
  // Bright reflection of the key, then a smaller cool bounce lower down.
  // Keep the glints below the swept eyelid at the top of a blink.
  for(const [x,y,r,color] of [[-2.14,1.42,1.4,0xdbeeff],[2.38,-1.47,.74,0xa0b3c9]]){
    const q=point(cx+x,cy+y,cap(cx+x,cy+y)+.76)
    dot(eye,q,[r,r*.884,.32],color,4,9,3)
  }

  // The folds blend into the skull at their outer edges. The waterline
  // remains fixed while the upper margin travels across the eye.
  for(const sign of sides){
    const top=sign>0,base=top?upper:lower
    const bands=strip(9,(t,j)=>line(u=>{
      const x=u*h*(1+.36*t),edgeY=base(u)
      const y=edgeY+sign*t*(top?10.65:14.66)*(.51+.49*sqrt(max(0,1-u*u)))
      const margin=cap(u*h,edgeY)+(top?.52:.843)
      const projected=point(x,y,margin+.096*t)
      const skin=face.at(projected[0],projected[1],-.43)
      const join=top?ease(.05,.94,t):.34*t+.66*ease(.04,.89,t)
      const tint=face.colorAt(skin[0],skin[1])
      const crease=top?.14*sin(t*PI)*sin(t*PI):-.033*sin(t*PI)
      const c=j===0?waterline:j===1&&top?shade(tint,.75):shade(tint,1-crease)
      return [lerp(projected[0],skin[0],join),lerp(projected[1],skin[1],join),
        lerp(projected[2],skin[2],join),c]
    }))
    socket(m,bands,face,top,s.skin)
  }
  // Sleek upper lashes follow a shell centred on the inner and outer corners.
  const lidAt=(u,theta,pad=0,color)=>{
    const x=h*u,y=upper(u),z=cap(x,y)+1.2+pad
    const c=cos(theta),b=sin(theta)
    return point(x,y*c+z*b,z*c-y*b,color)
  }
  const shell=strip(11,t=>line(u=>{
    const color=mixColor(s.skin,liner,.294*(1-t)**2+.046*abs(u))
    return lidAt(u,t*1.77,0,color)
  }))
  surface(lid,shell,s.skin)
  surface(lid,[-.051,.049,p.f?.128:.103].map(t=>line(u=>lidAt(u,t,.175))),liner)
  for(let i=0;i<19;i++){
    const u=d*(-.77+1.663*i/18)
    const root=lidAt(u,0,.24),next=lidAt(u+.019,0,.245)
    const length=(p.f?2.68:1.41)*(.67+.34*u*d+.19*sin(i*7))
    tri(lid,root,next,[root[0]+d*length*(u*d+.3),root[1]+length*.78,root[2]-.77*length],liner)
  }
  // A soft crease over the mobile lid and a fine lower lash line.
  const fold=[0,1].map(t=>line(u=>{
    const a=1-u*u,x=h*u,y=upper(u)+3.42*a+.77*t*a
    return point(x,y,cap(u*h,upper(u))+.66-.37*a,shade(s.skin,.664+.123*t))
  }))
  surface(m,fold,shade(s.skin,.76))
  const lowerLine=[0,1].map(t=>line(u=>{
    const x=h*u,y=lower(u)-.82*t
    const light=shade(s.skin,1.18)
    const color=mixColor(light,liner,.165+.49*ease(-.09,.77,u*d))
    return point(x,y,cap(x,lower(u))+.952,color)
  }))
  surface(m,lowerLine,waterline)
  const inner=point(-d*(h-.77),-.53,.58)
  dot(m,inner,[1.34,.88,.84],waterline,0,6,3)
}

function brow(m,s,p,d,face){
  const {f,style,older}=p
  const base=style===12?shade(s.hair,.44):style===9||style===14?0x6f4535:f?shade(s.hair,.73):s.hair
  const weight=p.style===2||p.style===8?1.27:p.style===7?1.09:1
  const arch=t=>99.2+(f?4.04:1.47)-1.51*older+sin(PI*t)*(f?7.34:6.23)+
    (d===1?1.3:0)+t*(style===4?2.3:style===12?-3.2:-1.15)
  const width=t=>weight*(f?5.85:7.13)*(.67+.33*sin(PI*t))*max(.08,1-.916*t*t)
  const row=strip(5,v=>strip(18,t=>{
    const x=d*(12.42+46.35*t),y=arch(t)+(v-.5)*width(t)
    return [...face.at(x,y,1.47+.82*sin(PI*v)),shade(base,.82+.32*v)]
  }))
  if(d<0)row.reverse()
  const notch=style===10&&d===1
  if(notch){
    surface(m,row.map(line=>line.slice(0,13)),base)
    surface(m,row.map(line=>line.slice(14)),base)
  }else surface(m,row,base)
  for(let i=0;i<27;i++){
    const t=i/27
    if(notch&&i>=18&&i<=21)continue
    const x=d*(11.7+45.6*t+.39*sin(i*7)),y=arch(t)-width(t)*(.31+.19*sin(i*9))
    const z=y+width(t)*(.85+.17*cos(9*i))
    tri(m,face.at(x,y,1.99),face.at(x+d*(1.55+3.45*t),z,1.81),face.at(x+.91*d,y,1.98),
      shade(base,1.1+.23*sin(i*17)))
  }
}

function mouth(m,jaw,lip,s,p,face){
  const {mouth:w,mouthY:y0,smile,corner}=p
  const tinted=p.style===11||p.style===3
  const upper=mixColor(shade(s.skin,.876),0x782637,tinted?.549:p.f?.35:.172)
  const lower=mixColor(shade(s.skin,1.055),0xd65562,tinted?.586:p.f?.408:.182)
  const dimple=(p.style===10||p.style===1)?.37:p.style===9?-.29:.14
  const seam=u=>y0+smile*(u*u+dimple*u)+.62*sin(abs(u)*PI)
  const arch=u=>(p.f?4.65:4.15)*p.lip+1.23*sin(abs(u)*TAU)
  const line=fn=>strip(31,t=>{
    const u=2*t-1
    return fn(u,w*u,seam(u),1-u*u)
  })
  // The cavity stays behind the relaxed lower lip. Only a wider opening
  // reveals the tongue and the shaded upper incisors.
  const inside=[[-10.15,0x74353b],[-7.16,0x9d4548],[-5.66,0x6a2935],[-3.4,0x3c1822],[1.75,0x492127]]
  surface(m,inside.map(([h,c])=>line((u,x,y,z)=>{
    const a=face.at(x,y+h*z**.794,.23+1.42*z)
    return [x,a[1],a[2],shade(c,.62+.35*z)]
  })),0x40171e)
  const teeth=[-18,-13,-7.2,0,7.2,13,18]
  for(let i=1;i<teeth.length;i++){
    const band=[0,.18,1].map(v=>strip(5,t=>{
      const x=lerp(teeth[i-1]+.024,teeth[i]-.024,t),u=x/w,z=1-u*u
      const y=seam(u)+z*lerp(-3.61+.28*cos(TAU*t),-.77,v)
      const depth=face.at(x,y,1.03+1.85*z+.18*sin(PI*t))[2]
      const tint=.62+.316*z+.05*sin(PI*t)-.11*v
      return [x,y,depth,shade(0xf0dfc7,tint)]
    }))
    surface(m,band,0xddc4a4)
  }
  for(const sign of sides){
    const top=sign===1,part=top?lip:jaw
    const color=top?upper:lower
    const rows=[0,.105,.32,.54,.79,1,1.17,1.52,1.91,2.4].map(t=>line((u,x,y,z)=>{
      if(!z)return [...face.at(x,y,.51),shade(s.skin,.794)]
      const delta=top?arch(u):6.41*p.lip
      const h=y+sign*(t*delta+(top?.045:.3))*z**.73
      const q=face.at(x,h,-.33)
      const projection=corner+z*(8.22+(top?1.43:2.08)*sin(min(1,t)*PI))
      const mix=ease(.53,top?1.93:2.37,t)
      const flesh=face.colorAt(x,h)
      const gloss=top?0:.28*max(0,sin(PI*t))**7*max(0,1.11-2.27*abs(u-.19))
      const c=t<=1?shade(color,.74+(top?.245:.34)*sin(t*PI)+.121*t+gloss):
        mixColor(color,flesh,ease(.9,1.37,t))
      return [x,h,lerp(-projection,q[2],mix),c]
    }))
    if(!top)rows.reverse()
    surface(part,rows,color)
  }
}

function beard(m,s,p,face){
  if(p.style!==12&&p.style!==8)return
  const silver=p.style===12
  const dark=shade(s.hair,silver?.73:.97)
  for(const d of sides){
    // Soft whisker tufts break the beard's edge at the chin and sideburns.
    for(let i=0;i<192;i++){
      const u=1.6+71.2*sqrt((i*.754877666+d*.17+1)%1)
      const low=-16+max(0,u-27)*1.11
      const y=lerp(low,4.3+max(0,u-14)*.79+max(0,u-46)*.43,(i*.56984029+.31*d+1)%1)
      const x=u*d,w=1.21+.29*cos(i*28)
      const a=face.at(x,y,.81)
      const b=face.at(x-d*(1.73+.71*sin(i*7)),y-5.8,.78)
      tri(m,a,b,face.at(x+d*w,y-.53,.81),shade(s.hair,.886+.075*cos(i*72.13)))
    }
    const curl=strip(9,t=>{
      const x=d*(.37+30.2*t),y=36.16-10.43*t*t
      return [...face.at(x,y,3.44),1.69+5.25*sin(PI*(.098+.93*t)),4.27]
    })
    sweep(m,curl,dark,8,[0,1,0],0,3)
    for(let i=0;i<31;i++){
      const t=i/31,x=d*(1.13+27*t),y=37.08-7.69*t*t
      const a=face.at(x,y,6.48)
      const b=face.at(x+d*5,y-6.8+1.52*sin(i*7),6.49)
      tri(m,a,b,[a[0]+.79*d,a[1]+.12,a[2]],shade(s.hair,.68+.31*sin(i*41)))
    }
  }
}

// Open metal frames leave the animated eyelids and gaze visible at all
// angles. A second bridge and tiny enamel temples recall eighties eyewear.
function eyewear(m,s,p){
  const round=p.style===12
  if(!round&&p.style!==0&&p.style!==4&&p.style!==5)return
  const titanium=round?0xc9976b:p.style===0?0xebc37a:0xaebed2
  const frame=round?0x59423c:p.style===5?0x432133:p.style===0?0x18394b:0x1e2336
  const rim=round?1.13:p.style===0?1.49:1.88
  const points=round?[[-27,8],[-22,16],[-13,19],[10,19],[24,16],[29,7],
    [28,-3],[25,-12],[21,-16],[11,-19],[-7,-19],[-17,-16],[-23,-11]]:
    [[-30,10],[-27,17],[-16,21],[4,21],[22,20],[31,17],[33,10],[30,-7],
     [26,-16],[18,-22],[5,-23],[-9,-21],[-22,-15],[-28,-7]]
  const contour=smooth(points,true,2)
  const offset=round?36.6:39.7,y0=round?82:89.37
  for(const d of sides){
    const lens=(x,y,lift=0)=>[d*(offset+x),y0+y,-113.5+.283*x+.061*y+.0036*x*x-lift]
    const path=contour.map(([x,y])=>[...lens(x,y),rim])
    sweep(m,[...path,path[0],path[1]],frame,6,[0,0,1],10)
    const glint=contour.slice(0,12).map(([x,y])=>[...lens(x,y,rim*.92),rim*.45])
    sweep(m,glint,titanium,5,[0,0,1],2)
    const hook=lens(round?27:32,round?10:12,1.3)
    const cuff=[[81*d,96,-82,2.4],[86*d,95,-57,2.35],[87*d,94,-37,2],[84*d,93,-10,2.17],
      [86*d,91,5,2.1],[87*d,84,12,1.8]]
    sweep(m,[[...hook,2.5],...cuff],frame,7,[0,1,0],10)
    dot(m,hook,[3.6,2.44,2.6],titanium,2,8,4)
    for(let i=0;i<2;i++)dot(m,[hook[0]+d*(i-1)*3,hook[1],hook[2]-2.46],[.82,.78,.79],0xffeddb,2,6)
    const pad=lens(round?-26:-29,-3,-1.7)
    sweep(m,[[...pad,.85],[8.46*d,y0-7,-109,.96]],titanium,5,[0,1,0],2)
    dot(m,[8.46*d,y0-7,-109],[1.84,4.76,3.8],0xac8264,0,7,3)
  }
  sweep(m,[[-11,y0+3,-119.7,1.38],[-6,y0+6,-120.7,1.41],[0,y0+7,-121.4,1.36],
    [6,y0+6,-120.7,1.41],[11,y0+3,-119.7,1.38]],titanium,6,[0,1,0],2)
  if(!round)sweep(m,[[-18,109.7,-117.7,1.47],[0,109.4,-119.4,1.36],[18,109.7,-117.7,1.47]],frame,7,[0,1,0],10)
}


export function closeUp(add,s,style,fineHair=false){
  const fine=fineHair&&(style===12||style===0||style===2)
  if(fine)s={...s,fineHair:true}
  const p=lookup(style,s)
  const m=add('head')
  const face=skinSurface(m,s,p)
  details(m,s,p,face)
  for(const e of p.eyes){
    const k=index(e.d)
    eyeball(m,add('iris'+k),add('lid'+k),s,p,e,face)
    brow(add('brow'+k),s,p,e.d,face)
  }
  mouth(m,add('jaw'),add('lip'),s,p,face)
  if(fine)whiskers(m,s,face,style)
  else beard(m,s,p,face)
  eyewear(m,s,p)
  if(fine&&s.cut==='sweep')brushed(m,s,face,style)
  else haircut(m,s,s.cut==='tail'?add('tail'):null,style)
}

// Compose a rotation about a local, off-origin hinge with the skull pose.
// All matrices remain rigid. Animated surfaces need no per-frame mesh upload.
function hinged(out,id,h,origin,axis,angle){
  const r=out[id]||(out[id]=new Float32Array(16))
  const x=axis[0],y=axis[1],z=axis[2],a=cos(angle),b=sin(angle),u=1-a
  const xx=a+x*x*u,xy=x*y*u,xz=x*z*u,yy=a+y*y*u,yz=y*z*u,zz=a+z*z*u
  for(let j=0;j<3;j++){
    const m=h[j],n=h[j+4],p=h[j+8]
    r[j]=m*xx+n*(xy+z*b)+p*(xz-y*b)
    r[j+4]=m*(xy-z*b)+n*yy+p*(yz+x*b)
    r[j+8]=m*(xz+y*b)+n*(yz-x*b)+p*zz
    r[j+12]=h[j+12]+.001*((m-r[j])*origin[0]+(n-r[j+4])*origin[1]+(p-r[j+8])*origin[2])
  }
  r[3]=r[7]=r[11]=0;r[15]=1
}
function translated(out,id,h,x,y,z){
  const r=out[id]||(out[id]=new Float32Array(16))
  r.set(h)
  for(let j=0;j<3;j++)r[j+12]+=.001*(h[j]*x+h[j+4]*y+h[j+8]*z)
}
const axisX=[1,0,0]
export function expression(out,s,style,action,phase,mouth,speaking){
  const p=lookup(style,s),h=out.head
  const studio=action==='portrait',speak=action==='talk',listen=action==='listen'
  const weight=Number.isFinite(speaking)?clamp(speaking):Number(speak)
  const focus=studio?.25:phase
  // The descending lid accelerates, rests briefly and returns more
  // slowly. Wrap the phase at the far side of the cycle, away from closure.
  const blinkAt=focus-.864-style*.361
  const t=Math.atan2(sin(blinkAt),cos(blinkAt))
  const blink=studio||action==='enterCar'||action==='exitCar'||action==='reach'?0:
    ease(-.143,-.019,t)*(1-ease(.02,.218,t))
  const glance=studio?2.86-.48*sin(style*2.4):.29*sin(focus)+.18*sin(3*focus+.21)+
    .49*ease(.756,.92,sin(2*focus-1.11))
  const up=studio?.17:.16*cos(2*focus)-.24*ease(.8,.96,sin(focus))
  for(const e of p.eyes){
    const d=e.d,k=index(d)
    const beat=speak||listen?lerp(.33*sin(2*focus),.74*sin(3*focus-.7*d)+.38*cos(6*focus),weight):0
    // Rotate around the centre of curvature. A translation would sink one
    // side of the iris beneath the sclera as the eyes turn toward the camera.
    const iris='iris'+k
    hinged(out,iris,h,e.orbit,e.up,-glance*.05)
    hinged(out,iris,out[iris],e.orbit,e.axis,up*.05)
    translated(out,'brow'+k,h,0,beat+.28*blink,-.16*beat)
    const narrow=(speak||listen)?.026+.022*sin(2*focus+.72*d)+.017*weight:0
    hinged(out,'lid'+k,h,e.center,e.axis,-lerp(narrow,p.lidAngle,blink))
  }
  const voice=!speak?0:Number.isFinite(mouth)?clamp(mouth):
    clamp(.395+.331*sin(9*phase)+.29*sin(13*phase+.3)+.227*cos(6*phase))
  // A rounded vowel pushes the centre forward and reduces the opening.
  // Jaw rotation and lip roll remain coupled to the measured voice.
  const round=voice*(.5+.5*sin(5*phase+.54*style))
  const open=voice*(1-.214*round)
  hinged(out,'jaw',h,p.lowerHinge,axisX,-.562*open)
  hinged(out,'lip',h,p.hinge,axisX,.156*open)
  const advance=voice*(.91+2.93*voice)+1.57*round
  for(let j=0;j<3;j++){
    out.jaw[j+12]-=.001*advance*h[j+8]
    out.lip[j+12]-=.001*(.22*voice+1.49*round)*h[j+8]
  }
}

// Move a dependent transform with the skull without changing the hinge
// motion already recorded by the blink and speech controls.
const baseHead=new Float32Array(16)
const dependents=['browL','browR','irisL','irisR','lidL','lidR','jaw','lip']
const pivot=[0,0,0],axisY=[0,1,0]
function follow(r,h){
  const b=baseHead
  for(let i=0;i<16;i+=4){
    const x=r[i]-(i===12?b[12]:0),y=r[i+1]-(i===12?b[13]:0),z=r[i+2]-(i===12?b[14]:0)
    const u=b[0]*x+b[1]*y+b[2]*z,v=b[4]*x+b[5]*y+b[6]*z,w=b[8]*x+b[9]*y+b[10]*z
    for(let j=0;j<3;j++)r[i+j]=h[j]*u+h[j+4]*v+h[j+8]*w+(i===12?h[j+12]:0)
  }
}

export function directGaze(out,s,style,target){
  const h=out?.head
  if(!h||!out.irisL||!target)return out
  const x=target[0]-h[12],y=target[1]-h[13],z=target[2]-h[14]
  if(!Number.isFinite(x+y+z)||x*x+y*y+z*z<.025)return out
  const p=lookup(style,s)
  const local=j=>x*h[j]+y*h[j+1]+z*h[j+2]
  const u=local(0),v=local(4)-.001*p.eyeY,w=local(8)+.001*p.eyeDepth
  const yaw=Math.atan2(u,-w),pitch=Math.atan2(v,Math.hypot(u,w))
  // Most small corrections can happen in the eyes. Let the neck take
  // over for larger turns toward a guest or an object on the table.
  const turn=clamp(.734*yaw*ease(.04,.31,abs(yaw)),-.84,.84)
  const nod=clamp(.64*pitch*ease(.044,.27,abs(pitch)),-.37,.3)
  if(turn||nod){
    baseHead.set(h)
    hinged(out,'head',h,pivot,axisY,-turn)
    hinged(out,'head',h,pivot,axisX,nod)
    for(const id of dependents)follow(out[id],h)
    if(s.cut==='tail'&&out.tail)follow(out.tail,h)
  }
  // Focus the two eyes separately. A nearby object calls for more
  // convergence than a face further away. Lids follow vertical gaze.
  const tx=local(0),ty=local(4),tz=local(8)
  for(const e of p.eyes){
    const dx=tx-e.center[0]*.001,dy=ty-e.center[1]*.001,dz=tz-e.center[2]*.001
    const az=clamp(Math.atan2(dx,-dz),-.207,.207)
    const el=clamp(Math.atan2(dy,Math.hypot(dx,dz)),-.164,.151)
    const k=index(e.d),eye='iris'+k,lid='lid'+k
    hinged(out,eye,out[eye],e.orbit,e.up,-az)
    hinged(out,eye,out[eye],e.orbit,e.axis,el)
    const l=out[lid],open=ease(.63,.98,l[8]*h[8]+l[9]*h[9]+l[10]*h[10])
    hinged(out,lid,l,e.center,e.axis,.53*el*open)
  }
  return out
}
