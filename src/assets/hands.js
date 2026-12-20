// The steering controls and these hands share the same local axes. All
// garment patterns are in millimetres, all transforms are in vehicle metres.
import {mat4} from 'gl-matrix'
import {apply, clamp, ease, transform, unit} from '../core/math.js'
import {VEHICLES,steeringRadius} from './vehicles.js'
import {black,chrome,circle,cloth,dye,ink,metres,surface,sweep,white} from './people-form.js'
import {MAIN} from '../render/batch.js'

const {sin,cos,abs}=Math
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const leather=0x283045, seam=0x996145, trim=0xe6be83, rubber=10
const sides=[-1,1]
const gripType=key=>key==='moto'||key==='heli'?key:'rim'
const handleRadius={rim:18,moto:27,heli:35}
const fingerPivot=(r,s)=>[s*(r+11),0,8]
const wrist=(r,s)=>[s*(r+21),-14,r+67]

// A rotation and pivot for the FP control only. The motorcycle clip-ons
// belong between the rider and the fairing. The cyclic tilts around its base
// at the floor rather than spinning the pilot's hand about the stick head.
export function steeringAngles(key,steer=0) {
  const [x,y,z]=VEHICLES[key].steering
  const turn=clamp(steer,-1,1)
  if(key==='moto')return [x,y+.172,z-.405,0,-turn*.4,0]
  if(key==='heli'){
    const a=-turn*.142
    return [x+.154-.669*sin(a),y+.128+.669*(cos(a)-1),z-.173,0,0,a]
  }
  return [x,y,z,0,0,-turn*2.12]
}

// Leather palm, thumb web and piping. The contact patch is concave next to
// the rim, then flares at the base of the thumb and narrows at the wrist.
export function glove(m,type,s) {
  const r=handleRadius[type]
  const profile=[
    [r+11,1,-7,31,9,ink,rubber,.76],
    [r+11,1,2,43,12,ink,rubber,.89],
    [r+12,1,13,44,16,leather,rubber,.92],
    [r+10,-2,r+8,43,21,leather,rubber],
    [r+8,-4,r+25,41,26,ink,rubber],
    [r+12,-9,r+43,36,26,ink,rubber],
    [r+18,-13,r+58,32,25,ink,rubber],
    [...wrist(r,1),30,25,leather,rubber]
  ]
  const mirror=path=>path.map(([x,...rest])=>[x*s,...rest])
  sweep(m,mirror(profile),ink,12,[0,1,0],rubber,3)
  // High thumb wrapping the inside of a steering rim. The wider cylindrical
  // controls have no curvature, so the web follows the shaft instead.
  const reach=type==='rim'?25:r
  const thumb=[
    [r+7,-7,r+30,17,14,ink,rubber,.84],
    [r-7,1,r+25,19,17,ink,rubber],
    [r*.19,12,r+19,19,17,leather,rubber],
    [-reach*.19,22,r+14,17,15,leather,rubber],
    [-reach*.33,26,r+13,17.2,15.2,seam,cloth],
    [-reach*.43,28,r+12,16,14.6,black,rubber],
    [-reach*.56,31,r+11,14,13,0xffeee6,dye,.78],
    [-reach*.86,40,r+9,13.4,12.6,white,dye],
    [-reach*1.12,47,r+4,12.4,11.2,white,dye],
    [-reach*1.25,51,r-4,9.9,9.6,white,dye],
    [-reach*1.3,52,r-10,5.8,5.6,0xffede0,dye]
  ]
  const path=mirror(thumb)
  sweep(m,path,ink,12,[1,0,0],rubber,3)
  // The nail is a small convex patch on the actual distal phalanx.
  const nail=[7,8,9].map(i=>{
    const center=path[i].slice(0,3)
    const axis=unit(center.map((_,k)=>path[i+1][k]-path[i-1][k]))
    const across=unit(cross([-.55*s,.73,.54],axis))
    const n=cross(axis,across),spread=i===8?.465:.319
    const radius=path[i][3]+.33
    return [-1,0,1].map(t=>center.map((p,k)=>
      p+radius*(n[k]*cos(t*spread)+across[k]*sin(t*spread))))
  })
  surface(m,nail,0xe3aa91,0)
  // Double-stitched welt between the index knuckle and the wrist.
  const welt=[
    [r+10,42,3,1.25],[r+10,44,12,1.25],[r+10,40.5,r+8,1.25],
    [r+7,36.8,r+25,1.25],[r+11,26.8,r+43,1.25],[r+17,19,r+57,1.25]
  ]
  sweep(m,mirror(welt),seam,5,[1,0,0],cloth)
}

// Four staggered knuckles and hooked fingertips. The material break just
// below the first joint exposes skin on all five fingers. Use the same
// character skin colour for the entire glove through the instance dye.
export function fingers(m,type,s) {
  const r=handleRadius[type],pivot=fingerPivot(r,s)
  for(let i=0;i<4;i++){
    const y=[32.5,10.5,-11,-31][i]
    const w=[10.9,11.2,10.65,9.35][i]
    const bend=type==='rim'?-(y*y)/349:0
    const end=[2.92,3.02,2.77,2.43][i]-(type==='heli'?.38:type==='moto'?.21:0)
    const wrap=(t,rad,rx,ry,c=ink,k=rubber,ao=1)=>{
      const x=bend+(r+rad)*cos(t)
      return [s*x-pivot[0],y*(1-.027*t),-(r+rad)*sin(t)-pivot[2],rx,ry,c,k,ao]
    }
    const finger=[
      wrap(-.45,10,w*.84,9),wrap(-.15,11,w,12.3,leather),
      wrap(.18,11,w*1.03,12.1,leather),wrap(.44,10,w,10.8,leather),
      wrap(.505,10,w,11,seam,cloth),wrap(.587,10,w*.95,10.3,black),
      wrap(.68,10,w*.88,9.8,0xffede8,dye,.82),
      wrap(1.05,10,w*.89,9.9,white,dye),wrap(1.53,9,w*.87,9.6,white,dye),
      wrap(1.98,9,w*.85,9.7,white,dye),wrap(end-.267,8.5,w*.81,9.2,white,dye),
      wrap(end-.118,8.4,w*.71,8.1,white,dye),wrap(end,8.4,w*.38,4.8,0xffede0,dye)
    ]
    sweep(m,finger,ink,8,[0,1,0],rubber,3)
  }
}

// A ribbed racing cuff into the courier's windbreaker. Local +Z points from
// the wrist back to the elbow, so the sleeve can follow an independent pose.
export function sleeve(m,side,colour=trim) {
  const modes=[
    [0,0,-21,27,26,black,rubber,.78],
    [0,0,-11,32,33,ink,cloth,.88],
    [0,0,-6,36,36,ink,cloth],
    [0,0,4,36,37,black,cloth],
    [0,0,12,37,38,colour,cloth],
    [0,0,27,39,39,ink,cloth],
    [0,0,41,40,41,ink,cloth],
    [0,0,49,46,46,0xe6e1e1,dye,.81],
    [0,0,63,54,55,white,dye],
    [0,0,84,53,52,white,dye,.93],
    [0,0,97,56,57,white,dye],
    [0,0,115,53,55,white,dye,.83],
    [0,0,161,58,59,white,dye],
    [0,0,229,60,62,white,dye],
    [0,0,288,55,56,white,dye],
    [0,0,320,41,44,white,dye]
  ]
  // Offset each sleeve fold around the wrist. The small variations in
  // radius and lighting prevent the windbreaker reading as a rigid tube.
  const rings=modes.map(([,,z,rx,ry,,,ao=1])=>circle(14).map(([u,b])=>{
    const v=-b
    const fold=clamp((z-42)/22)
    const wrinkle=fold*(2.2*sin(4*u+v+z*.044)+1.85*cos(7*v-2*u+z*.019))
    const drift=fold*11*sin(z*.036)*(u*side+.38*v)
    return [u*(rx+wrinkle),v*(ry+wrinkle),z+drift,undefined,ao]
  }))
  surface(m,rings,ink,cloth,true,modes.map(row=>row.slice(5,7)),3)
  const stripe=side<0?[13,12]:[1,2]
  const piping=rings.slice(7).map(row=>{
    const [a,b]=stripe.map(i=>row[i])
    return [0,.148].map(t=>[1.014*(a[0]+t*(b[0]-a[0])),1.014*(a[1]+t*(b[1]-a[1])),a[2]+t*(b[2]-a[2])])
  })
  surface(m,piping,colour,cloth)
  if(side>0)return
  // Left wristwatch matches the exterior outfit.
  sweep(m,[[0,0,12,40,41],[0,0,36,41,42]],black,12,[1,0,0],rubber)
  const p=t=>metres([t*.415,t*.909,24])
  m.tube(p(38),p(46),.018,16,chrome,2)
  m.tube(p(46),p(47),.015,16,ink,10)
  const a=p(47.7)
  m.tube(a,[a[0]+.009,a[1]-.004,a[2]+.002],.0013,4,white,11)
  m.tube(a,[a[0]-.003,a[1]+.0014,a[2]-.011],.0011,4,colour,11)
}

// The bars rise towards the middle and sweep back towards their ends. The
// index finger points inwards on each bar. The cyclic has a forward rake.
const barFrames=sides.map(s=>{
  const y=unit([-s*.146,.021,-.058])
  const x=unit([y[1],-y[0],0])
  const z=[x[1]*y[2],-x[0]*y[2],x[0]*y[1]-x[1]*y[0]]
  return new Float32Array([...x,0,...y,0,...z,0,s*.3236,-.0006,-.0042,1])
})
const cyclic=transform(0,-.004,.019,-Math.atan2(.046,.163))
const phase={rim:.581,jet:.641}

// At normal steering angles both grips rotate with the rim. Near full lock
// the upper hand releases, repositions and closes, followed by the lower
// hand. The two release intervals never overlap. Reversing the steering
// unwinds the same continuous motion, even on a single short key press.
export function gripFrames(key,s,control,out={}) {
  const type=gripType(key),r=handleRadius[type]
  const hand=out.hand??=transform()
  const digits=out.digits??=transform()
  const arm=out.arm??=transform()
  let released=0
  if(type==='rim'){
    const [x,y,z,,,a]=control
    const signed=a*s,up=signed>0,turn=abs(a)
    const transfer=up?ease(.44,1.3,turn):ease(1.3,2.095,turn)
    released=4*transfer*(1-transfer)
    const angle=(phase[key]||phase.rim)+signed+(up?-1.797:1.757)*transfer
    // Let the fingertips clear the inside of the rim before lifting the
    // palm. On the way back the palm settles before the fingers curl.
    const lift=released**2.5
    const radius=steeringRadius(key)+lift*.023
    transform(x+s*radius*cos(angle),y+radius*sin(angle),z+lift*.017,0,0,s*angle,1,1,1,hand)
  }else{
    transform(...control,1,1,1,hand)
    mat4.multiply(hand,hand,type==='moto'?barFrames[s===1?1:0]:cyclic)
  }
  out.released=released
  const p=metres(fingerPivot(r,s))
  transform(...p,0,-s*.781*released,0,1,1,1,digits)
  mat4.multiply(digits,hand,digits)
  const [x,y,z]=apply(hand,metres(wrist(r,s)))
  const eye=VEHICLES[key].driver
  const dx=eye[0]+s*(type==='moto'?.337:.247)-x
  const dy=eye[1]-(type==='moto'?.394:.452)-y
  const dz=eye[2]-.16-z
  const length=Math.hypot(dx,dy,dz)
  transform(x,y,z,-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,1,1,length/.32,arm)
  return out
}

export function driveHands(models,root,key,control,style,accent) {
  const type=gripType(key)
  const poses=models.driverFrames??={}
  const emit=(id,make,frame,colour)=>{
    const mesh=models.get(id,make)
    mat4.multiply(models.temp,root,frame)
    models.r.batch.instance(mesh,models.temp,MAIN,white,colour)
  }
  for(const s of sides){
    if(type==='heli'&&s<0)continue
    const pose=gripFrames(key,s,control,poses)
    emit('fp:hand:'+type+s,m=>glove(m,type,s),pose.hand,style.skin)
    emit('fp:fingers:'+type+s,m=>fingers(m,type,s),pose.digits,style.skin)
    emit('fp:sleeve:'+style.trim+':'+s,m=>sleeve(m,s,style.trim),pose.arm,accent||style.accent)
  }
}
