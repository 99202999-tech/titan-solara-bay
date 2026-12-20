// Parameters for the dialogue close-up, aligned to the wardrobe slots.
// Geometry is evaluated in millimetres. No meshes or textures are retained
// here: only the compact measurements needed by both portrait and animation.
import {clamp,lerp,shade,unit,ease} from '../core/math.js'
import {surface,sides,dot,sweep,tri} from './people-form.js'

const {abs,sin,cos,sqrt,max,min,exp,PI}=Math
const TAU=2*PI
const line=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i))
// Do the many small skin-tone blends on packed sRGB values. Pigments
// below half a channel step have no effect after quantisation.
const bell=(n,w)=>n*n>11*w*w?0:exp(-(n*n)/(w*w))
function blend(a,b,t){
  if(t<.00195)return a
  if(t>.99805)return b
  return (Math.round(lerp(a>>16,b>>16,t))<<16)|
    (Math.round(lerp((a>>8)&255,(b>>8)&255,t))<<8)|Math.round(lerp(a&255,b&255,t))
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// Age, cranial width, jaw width, cheek projection, nose projection and
// breadth, eye spacing, canthal tilt, aperture, iris, lip width and fullness,
// expression at rest. Related characters share eye and nose measurements.
const measurements=[
  [26,.985,.99,1.1,1.07,.94,32.4,1.10,5.25,0x98633b,24.4,.95,2.1],
  [25,.955,.92,2.5,.88,1.09,33.2,1.84,5.90,0x845133,26.1,1.22,2.3],
  [29,1.029,1.11,1.8,.89,1.26,34.2,.83,5.16,0x845134,27.7,1.20,1.6],
  [24,.927,.871,1.13,.91,.92,32.7,1.17,6.03,0x418582,24.2,1.05,3.0],
  [37,1.011,1.12,1.6,1.09,1.07,32,.85,4.87,0x804d2b,25.9,.97,.2],
  [32,.99,.97,1.1,1.06,1.02,31.7,.67,5.13,0x638d76,24.9,.96,2.7],
  [32,.963,.98,1.6,.96,1.15,32.9,1.19,5.54,0x714734,25.5,1.18,1.3],
  [38,.987,1.053,1.25,1.19,.91,31.9,.77,5.06,0x5c7768,23.7,.89,1.5],
  [39,1.061,1.12,1.7,1.01,1.21,34.1,.64,4.98,0x7d492f,26.8,1.14,.5],
  [27,.961,.913,1.8,.94,.97,32.5,1.36,5.99,0x508386,25.6,1.07,3.1],
  [28,.997,.948,2.4,.97,1.11,32.7,1.34,4.99,0x986736,26.4,1.03,2.25],
  [45,.977,1.043,2.38,1.12,1.04,33.5,1.18,5.24,0x825638,26.1,1.10,1.3],
  [57,1.023,1.078,1.09,1.18,1.13,32.2,.34,4.67,0x73684e,25.7,.91,2.3],
  [22,.947,.917,1.52,.88,.92,31.7,1.32,6.04,0x795335,24.3,1.17,2.85],
  [55,.969,.974,1.52,.99,.99,32.5,1.31,5.52,0x578281,25.6,.96,2.16]
]

export function features(style,s){
  const [age,width,jaw,cheek,nose,breadth,spacing,tilt,open,iris,mouth,lip,smile]=measurements[style]||measurements[0]
  const older=clamp((age-30)/26),f=s.female
  const eye=open*(f?1.029:1.021)
  const half=(f?16.42:16.07)+(spacing-32)*.133
  const eyeY=84.7-.81*older
  const eyeDepth=89.06+.18*cheek
  const slope=.21
  const edge=sqrt(20*20-half*half)
  const lidAngle=Math.atan2(eye,sqrt(400-eye*eye)-edge+1.18)+
    Math.atan2(.82*eye,sqrt(400-.82*.82*eye*eye)-edge+1.18)+.076
  const eyes=sides.map(d=>{
    const axis=unit([1,d*tilt/half,d*slope])
    const up=unit([-axis[1],axis[0],0]),front=cross(up,axis)
    const center=[d*spacing,eyeY,-eyeDepth]
    const orbit=center.map((v,i)=>v-edge*front[i])
    return {d,axis,up,front,center,orbit}
  })
  const mouthY=21.6-1.7*older
  const corner=95.91-.37*(mouth-24)
  return {style,age,width,jaw,cheek,nose,breadth,spacing,tilt,eye,iris,mouth,lip,smile,
    older,f,half,eyes,eyeY,eyeDepth,edge,lidAngle,mouthY,corner,
    hinge:[0,mouthY+smile,-corner],lowerHinge:[0,mouthY+smile-3.61,3.7-corner]}
}

// Height, half width, depths from midline to temple and rear projection.
// Front stations use anatomical landmarks rather than uniform angles.
const skull=[
  [-25,13,72,71,68,64,59,54,49,43,-35],
  [-23,30,83,82,79,73,66,54,45,33,-12],
  [-18,44,91,90,87,82,72,59,40,22,12],
  [-10,53,96,95,91,85,75,60,37,17,29],
  [  1,62,97,96,93,86,75,58,35,13,38],
  [ 11,67,98,97,93,88,78,62,36,11,45],
  [ 22,71,101,100,92,87,79,61,37,10,53],
  [ 34,74,102,100,92,89,82,65,41,10,68],
  [ 46,77,101,98,93,89,83,67,44,11,76],
  [ 55,79,99,97,94,91,85,70,47,12,83],
  [ 65,80,98,96,93,91,86,71,48,13,89],
  [ 73,80,98,94,91,89,82,68,47,14,92],
  [ 85,79,98,92,89,85,75,63,45,14,94],
  [ 94,79,99,96,93,89,79,65,46,15,96],
  [103,80,101,99,97,92,81,66,46,14,98],
  [115,80,102,101,98,91,78,65,44,12,98],
  [132,79,101,100,95,87,74,61,41,10,97],
  [151,77,95,94,88,79,65,53,36,9,92],
  [169,70,84,82,76,68,56,44,30,7,82],
  [186,56,65,63,59,52,43,35,24,4,66],
  [198,25,34,32,28,24,19,15,11,2,38]
]
const stations=[0,.22,.46,.61,.77,.91,.975,1]
const heights=[-25,-24,-23,-21,-18,-14,-10,-6,-2,2,6,10,13,16,19,22,25,28,31,34,37,40,
  42,44,46,48,50,52,54,56,58,60,63,66,69,72,75,78,81,84,87,90,93,96,99,102,106,110,
  115,120,125,132,141,151,160,169,179,187,194,198]
const halfSection=[0,.026,.052,.079,.102,.127,.153,.179,.205,.234,.265,.298,.335,.373,.414,
  .454,.495,.537,.58,.624,.665,.711,.757,.802,.848,.89,.928,.96,.985,1]

function cubic(a,b,c,d,t,left,right){
  const m=left*(c-a),n=right*(d-b)
  return b+t*(m+t*(3*(c-b)-2*m-n+t*(m+n-2*(c-b))))
}
function section(y){
  let j=0
  while(j<skull.length-2&&skull[j+1][0]<y)j++
  const b=skull[j],c=skull[j+1],a=skull[j-1]||b,d=skull[j+2]||c
  const t=clamp((y-b[0])/(c[0]-b[0]))
  const span=c[0]-b[0],left=span/(c[0]-a[0]),right=span/(d[0]-b[0])
  return b.map((v,k)=>cubic(a[k],v,c[k],d[k],t,left,right))
}

function profile(row,u){
  let j=0
  while(j<6&&u>stations[j+1])j++
  // The nonuniform spacing of the control stations matters. Using equal
  // tangents here leaves ridges running down the sides of the cheeks.
  const span=stations[j+1]-stations[j]
  const t=clamp((u-stations[j])/span)
  const left=j?span/(stations[j+1]-stations[j-1]):0
  const right=j<6?span/(stations[j+2]-stations[j]):1
  return cubic(row[max(2,j+1)],row[j+2],row[j+3],row[min(9,j+4)],t,left,right)
}

// Keep all feature strokes on the same curved skin. The cache exists only
// for the short time spent constructing one head.
export function skinSurface(m,s,p){
  const cache=new Map()
  const shape=y=>{
    if(cache.has(y))return cache.get(y)
    const row=section(y)
    row[1]*=p.width*lerp(p.jaw,1,clamp((y+13)/84))
    cache.set(y,row)
    return row
  }
  const stubble=p.style===0||p.style===2||p.style===4||p.style===7
  const beard=p.style===12||p.style===8
  let foundation=!!s.fineHair
  const whiskers=(x,y)=>{
    const shoulder=9+max(0,x-13)*.77+max(0,x-46)*.51-y
    const falloff=beard?9.8:23
    if(!foundation)return clamp(shoulder/falloff)
    const growth=shoulder+1.23*sin(.251*x)+.67*cos(.39*y+.61*x)
    return ease(-6,falloff+5,growth)
  }
  const depth=(x,y,row=shape(y))=>{
    const u=abs(x),a=u/p.breadth
    let z=profile(row,u/row[1])
    // Glabella, dorsal bridge, blunt tip, alae, columella and philtrum.
    z+=p.nose*bell(a,8.56)*(10.2*bell(y-68,24)+2.4*bell(y-90,16))
    z+=p.nose*bell(a,9.63)*15.4*bell(y-52.76,8.62)
    z+=bell(a-10.9,5.43)*8.27*bell(y-49.5,5.93)
    z+=bell(a,3.65)*3.94*bell(y-45.26,3.95)
    z-=bell(a-9.15,3.42)*2.68*bell(y-45.45,2.24)
    z+=bell(a-3.66,2.1)*.86*bell(y-36.14,6.6)
    // Malar fat pads, brow ridges, recessed sockets, chin and smile folds.
    z+=p.cheek*bell(u-46,16)*bell(y-64,11)
    z+=1.38*bell(u-30,15)*bell(y-103,6)
    z-=.96*bell(u-p.spacing,13)*bell(y-p.eyeY,7.9)
    z+=3.72*bell(u-p.spacing,14.4)*bell(y-74,8.3)
    z+=1.3*bell(u-12,9)*bell(y+4,10)
    z-=4.18*bell(u,p.mouth*.92)*bell(y-p.mouthY+.73,8.6)
    z+=.91*bell(u,17)*bell(y-13,5.11)
    z-=(.048+p.older*.72)*bell(u-25+(y-31)*.67,3.19)*bell(y-31,16)
    z-=(.097+p.older*.51)*bell(u-34,12)*bell(y-72-.007*(u-31)**2,2.2)
    if(beard)z+=whiskers(u,y)*(2.06+.21*sin(u*.79+.17*y)+.11*cos(u*1.72-.11*y))
    return z
  }
  const at=(x,y,pad=0)=>[x,y,-depth(x,y)-pad]
  const hair=p.style===12?shade(s.hair,.97):shade(s.hair,1.19)
  const colorAt=(x,y)=>{
    const u=abs(x),a=u/p.breadth
    let c=blend(s.skin,0xe15d54,.133*bell(u-43,17)*bell(y-62,11))
    c=blend(c,0xd36556,.12*bell(a,13)*bell(y-52,6))
    c=blend(c,0x572a31,.148*bell(u-p.spacing,19)*bell(y-p.eyeY,10))
    c=blend(c,0x74312e,.195*bell(a-12,3.6)*bell(y-47,4))
    c=blend(c,0x52242b,.089*bell(u,15)*bell(y-11,4))
    c=blend(c,0x922926,.142*bell(u-p.mouth+2.3,4)*bell(y-p.mouthY-1,4.7))
    const fold=bell(u-25+(y-31)*.67,2.4)*bell(y-31,16)
    c=blend(c,0x633026,fold*(.021+.102*p.older))
    if(beard||stubble){
      const strength=whiskers(u,y)
      const grain=.031*sin(u*1.34+.48*y)+.018*cos(u*2.05-.13*y)
      const coverage=foundation?beard?.76:.222:beard?.885:p.style===7?.224:p.style===0?.354:.311
      c=blend(c,beard?hair:0x281a28,(coverage+grain)*strength)
    }
    const softness=.0085*sin(.94*x+.67*y)*sin(.43*y-.71*x)
    return shade(c,1+softness-.06*bell(u-48,34)*bell(y-32,31))
  }
  const rows=heights.map(y=>{
    // Evaluate the expensive radial fields once per pair of stations.
    // Freckles, marks, eyebrows and salon details remain asymmetric.
    const row=shape(y),w=row[1],mid=halfSection.length-1,points=new Array(mid*2+1)
    const ambient=1-.19*clamp((-y-2)/23),socket=.082*bell(y-87,8)
    for(let i=0;i<=mid;i++){
      const u=halfSection[i],x=u*w,z=depth(x,y,row),tone=colorAt(x,y)
      const ao=ambient-.081*u-socket*bell(x-p.spacing,13)
      points[mid+i]=[x,y,-z,tone,ao]
      if(i)points[mid-i]=[-x,y,-z,tone,ao]
    }
    for(let i=1;i<10;i++){
      const t=PI*i/10
      points.push([cos(t)*w,y,sin(t)*(row[10]+row[9])-row[9],shade(s.skin,.91),.81])
    }
    return points
  })
  surface(m,rows,s.skin,0,true,null,3)
  // Dialogue attachments use fixed sockets and stay identical for both grooms.
  foundation=false
  return {at,colorAt,shape}
}

function contour(m,at,pts,c,w=.61,pad=.61){
  const a=pts.map(([x,y])=>at(x,y,pad))
  const b=pts.map(([x,y],j)=>at(x,y+w*sin(PI*(j+.21)/(pts.length-.58)),pad))
  surface(m,[a,b],c)
}

function nose(m,s,p,at,d){
  const x=p.breadth*d
  // Taper an inset along the inner curve of each nostril.
  const opening=[-1,1].map(k=>line(12,t=>{
    const u=2*t-1,y=45.57+1.61*k*sqrt(1-u*u)-.67*u
    return at(x*(8.91+3.67*u),y,.92)
  }))
  surface(m,opening,blend(s.skin,0x28121c,.68))
  contour(m,at,[[14.8*x,46],[16.4*x,49.4],[15.9*x,52.4],[14.5*x,55]],shade(s.skin,.86),.84)
}

function ear(m,s,p,d){
  const x=79.6*p.width
  const flesh=blend(s.skin,0xd65f52,.183)
  const helix=[[1,64,-16],[3,76,-21],[6,88,-16],[10,94,-6],[13,94,5],
    [15,87,11],[15,74,11],[12,62,7],[8,51,2],[4,47,-7],[1,51,-13]]
  const rim=helix.map(([u,y,z],i)=>[(x+u)*d,y,z,3.3+1.11*sin(i*.76)])
  dot(m,[(x+3)*d,71,-5],[10.9,24,16],flesh,0,10,6,-.23*d)
  sweep(m,rim,flesh,7,[1,0,0],0,3)
  dot(m,[(x+11)*d,71,-6],[3.1,12.7,9],shade(flesh,.68),0,8,4,-.23*d)
  sweep(m,[[d*(x+10),57,-8,2.8],[d*(x+14),65,-2,2.1],[d*(x+16),73,1,2.46],
    [d*(x+15),81,-4,2.17],[d*(x+12),84,-12,1.26]],flesh,6,[1,0,0])
  dot(m,[d*(x+12),66,-16],[3.72,5.3,3.7],flesh,0,7,4)
  if(p.f||s.hero&&d===-1){
    const gold=p.style===1||p.style===2||p.style===11||p.style===14
    const metal=gold?0xf5c880:0xcad3dc
    dot(m,[(x+7)*d,49,-13],[4.15,4.22,3.5],metal,2,8,4)
    if([1,2,9,11,14].includes(p.style)){
      const radius=p.style===2?6.26:9.55
      sweep(m,line(17,t=>[(x+8+radius*cos(TAU*t))*d,49-radius+radius*sin(TAU*t),
        -12+4.4*cos(TAU*t),1.44]),metal,5,[0,0,1],2)
      if(p.style===9||p.style===14)dot(m,[(x+7)*d,26,-13],[4.51,6.77,3.5],0x40b8b2,0,7,4)
    }
  }
}

function pigments(m,s,p,at,d){
  const family=p.style===9||p.style===14
  const freckles=family||p.style===3||p.style===13
  if(freckles){
    const count=p.style===3?32:family?18:22
    const pigment=blend(s.skin,0x6a2a27,p.style===14?.41:.52)
    for(let i=0;i<count;i++){
      const x=d*(13+44*abs(sin(i*42.18+d*1.93))),y=66+6.9*sin(i*8.435+d)-.09*abs(x)
      const r=.29+.58*abs(sin(i*11.52))
      const q=at(x,y,.49)
      dot(m,q,[r,r*.83,.45],pigment,0,5,2)
    }
    if(family&&d<0)dot(m,at(-41.3,50.9,.57),[1.32,1.18,.92],shade(s.skin,.49),0,7,3)
  }
  if(p.older>.11){
    const ink=blend(s.skin,0x4e2a2a,.048+.19*p.older)
    const light=shade(s.skin,1.08)
    for(const [a,y] of [[19,75],[24,70.5]]){
      const path=line(11,t=>[d*(a+29*t),y+4.8*t-3.2*sin(PI*t)])
      contour(m,at,path,ink,.81,.62)
    }
    for(const j of [0,1,2]){
      const path=line(7,t=>[d*(50+12*t),84-j*1.36+(3.8-j*4.38)*t+sin(PI*t)])
      contour(m,at,path,ink,.84,.68)
    }
    if(p.older>.48){
      const path=line(10,t=>[d*(17+17*t+1.5*sin(PI*t)),46-28*t])
      contour(m,at,path,ink,.86,.53)
      contour(m,at,path.map(([x,y])=>[x+1.62*d,y]),light,.76,.43)
      for(const h of [120,127,133])contour(m,at,line(12,t=>[d*(2+46*t),h+.77*sin(7*t)+2*t]),ink,.91,.59)
    }
  }
  if(p.style===10&&d===1){
    const faint=blend(s.skin,0xffdac2,.34)
    contour(m,at,[[52,95],[53,99],[55,104],[56,108],[56,111]],faint,1.42,.84)
  }
}
export function details(m,s,p,face){
  for(const d of sides){
    nose(m,s,p,face.at,d)
    ear(m,s,p,d)
    pigments(m,s,p,face.at,d)
  }
}
