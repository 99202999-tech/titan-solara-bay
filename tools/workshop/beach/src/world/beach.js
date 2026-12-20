// South Pier and Playa Sol. Coordinates in metres, headings clockwise
// from north. Only the small footprints of rigid objects are solid.
import {PI,hash} from '../core/math.js'

const terraces=[
 {x:-376.1,z:808.42,side:-1,label:'West terrace',color:0xbf5544},
 {x:-343.9,z:830.68,side:1,label:'East terrace',color:0x147e7f}
].map((p,group)=>({...p,group,y:3.15,key:'parasol',kind:'terrace',s:1,
   rot:-p.side*PI/2,radius:2.19,tableX:p.x+p.side*.526}))

// Seat origin is under the spine. 'y' is the hip height of the existing
// sit pose, seatY is the sling, ground is the physical pier. The visitor
// stands and dismounts away from the table and the other visitor's knees.
export const beachSeats=terraces.flatMap(({x,z,side,group,label})=>[-1,1].map((a,i)=>{
 const sz=z+a*.986,ex=x+.87*side,ez=sz+.606*a
 return {id:group*2+i,group,label,x,z:sz,y:3.652,ground:3.15,seatY:3.566,
   dir:Math.atan2(side*Math.cos(.335),a*Math.sin(.335)),
   entry:{x:ex,y:3.15,z:ez,dir:Math.atan2(x-ex,ez-sz)}}
}))

// Small clusters, with a clear lane for the cross-beach run. Nothing is
// placed on the camera axes through Ines, Hal and the Lucero wheel.
const groves=[
 [-862.1,778.2,.23],[-737.4,777.1,-.28],[-625,784.4,.33,'folded'],[-508.6,776.3,-.24],
 [-464.8,783.7,.32],[-422.6,787.9,-.31,'lounge'],
 [-414.74,797.61,.14],[-410.8,800.87,.46,'lounge'],[-407.7,808.21,-.217],
 [-403.03,809.9,-.28,'folded'],[-399.83,799.81,-.13],[-395.09,800.49,.114,'picnic'],
 [-390.45,797.42,-.224],[-385.66,803.63,.213],[-388.84,807.91,-.17,'lounge'],
 [-396.48,813.18,-.21],[-385.3,774.12,.34,'folded'],[-389.02,770.81,-.115,'picnic'],
 [-333.11,771.2,.08],[-325.96,774.81,.474,'lounge'],
 [-332.13,798.41,-.224],[-333.92,803.43,-.284,'picnic'],
 [-315.67,803.86,.228],[-310.49,798.4,.13,'folded'],[-303.98,801.43,-.32],
 [-302.8,775.34,-.143],[-294.34,774.81,.18,'picnic'],
 [-232.82,778.14,.152],[-223.44,785.27,.383,'lounge'],
 [-169.2,775.2,-.18],[-18.7,784.2,-.33,'folded'],[36.9,789,.11,'picnic'],
 [195.2,790.6,-.21],[233.6,808.8,.34,'lounge'],[445.7,784.2,.18,'folded'],
 [563.9,781.6,-.45],[653.2,796.5,.25],[814.8,796.8,-.138,'lounge']
]
const dunes=[
 [-831.1,753.3],[-733.6,750.8],[-689.7,752.9],[-557.9,755.2],[-478.6,755.8],
 [-448.5,751.9],[-397.7,753.4],[-394.6,754.1],[-384.1,750.7],[-373.8,756.2],
 [-311.6,753.3],[-287.9,751.3],[-177.1,752.4],[-114.3,751.2],[-86.5,753.6],
 [-25.7,752.4],[44.2,751.8],[111.3,751.8],[152.1,754.9],[219.9,751.3],
 [286.4,753.9],[345.6,752.9],[483.5,754.4],[601.1,751.2],[674.6,750.7],[845.5,755.1]
]
const shades=[0xc34431,0x087b84,0x225882,0xd18d35,0xc24a67,0x357c6c,0x395d9f]
const pigment=(x,z)=>shades[Math.floor(hash(x,z,107)*shades.length)]
function anchor([x,z,rot,kind='shade']){
 return {x,z,rot,key:'parasol',s:1,kind,color:pigment(x,z),
          radius:kind==='shade'||kind==='folded'?3.35:kind==='mat'?1.31:1.75}
}
export const beachSpots=[
 ...terraces,...groves.map(anchor),
 ...dunes.map(([x,z])=>anchor([x,z,hash(x,z,331)*PI,'mat']))
]

function terrace(plan,p){
  const o=plan.prop(p.key,p.x,p.y,p.z,p.rot,p.s,p.color,false)
  o.beach=p
  o.rad=3.29
  if(!plan.walls)return
  for(const k of beachSeats)if(k.group===p.group)
    plan.walls.add(k.x+.036*Math.sin(k.dir),k.z-.036*Math.cos(k.dir),
       .664,.612,3.126,4.217,-k.dir,'soft')
  plan.walls.add(p.tableX,p.z,.749,.749,3.129,3.936,0,'soft')
}

// Pillars, wood frames and coolers can be walked around. Soft shapes are
// ignored by moving vehicles. Towels, sandals and reading material stay flat.
const solid={
  shade:[.104,.104,2.77],folded:[.141,.141,2.663],
  chaise:[.71,1.836,1.047],sling:[.673,.987,.98],cooler:[.548,.381,.406]
}
function arrange(plan,p){
 const parts=p.parts=[]
 const {x,z,rot,s,kind}=p
 const c=Math.cos(rot),q=Math.sin(rot)
 const extra=hash(x,z,929),side=extra<.5?-1:1
 function add(type,u,v,turn=0,size=1,accent=p.color){
   const px=x+s*(u*c+v*q),pz=z+s*(-u*q+v*c)
   const py=plan.terrain.at(px,pz),scale=s*size,angle=rot+turn
   const footprint=solid[type]
   if(footprint&&plan.walls){
     const [w,d,h]=footprint
     plan.walls.add(px,pz,w*scale,d*scale,py-.183,py+h*scale,angle,'soft')
   }
   parts.push({type,x:px,y:py,z:pz,rot:angle,s:scale,accent})
 }
 if(kind==='mat'){
   add('mat',0,0)
   if(extra<.54)add('novel',0,0)
 }else if(kind==='picnic'||kind==='lounge'){
   if(kind==='picnic'){
      add('mat',-.371,0)
      add('novel',-.371,0)
   }else add('chaise',-.281,.09,.062)
   add('bag',.538,-.369,-.353)
   add('cooler',.611,.384,.176)
 }else{
   add(kind,0,0)
   add('chaise',-.89*side,-.043,.061*side)
   const c2=extra<.19||extra>.851?0xe0a44c:p.color
   add(extra<.41?'chaise':'sling',.883*side,.093,-.159*side,1,c2)
   if(extra<.75)add('cooler',.014,.922,.101*side)
   if(extra>.238)add('bag',-.041,-.727,-.427*side)
 }
}

function inside(x,z,a,b,r){return (x-a)**2+(z-b)**2<r*r}
function protectedView(x,z){
 // Sensitive tripod, arrival and cutscene positions. The slope and
 // the sand ramp leave a continuous clear approach on both sides.
 if(inside(x,z,-244,760,12)||inside(x,z,-267,794,9)||
    inside(x,z,-318,787,10)||inside(x,z,-405.75,778.25,12)||
    inside(x,z,-339,813,8)||inside(x,z,-326,822,6))return true
 if(x>-387&&x< -267&&Math.abs(z-788)<5.4)return true
 if(z>794&&z<824&&Math.abs(x+267+.886*(z-794))<3.65)return true
 if(z>787&&z<824&&Math.abs(x+318+.375*(z-787))<3.49)return true
 return false
}

export function placeBeach(plan){
 const incoming=plan.decor.filter(o=>o.key==='parasol')
 const towers=plan.decor.filter(o=>o.key==='lifeguard')
 for(const [index,o] of towers.entries())o.beach={kind:'guard',index}
 const occupied=[]
 function install(o,p){
   const {x,z,kind}=p
   if(protectedView(x,z))return false
   const radius=kind==='mat'?1.144:kind==='lounge'||kind==='picnic'?1.439:1.757
   if(towers.some(t=>inside(x,z,t.x,t.z,4.832+radius)))return false
   if(occupied.some(t=>inside(x,z,t.x,t.z,t.r+radius+.133)))return false
   occupied.push({x,z,r:radius})
   const y=plan.terrain.at(x,z)
   const target=o||plan.prop('parasol',x,y,z,p.rot,p.s,p.color,false)
   target.beach=p
   target.rad=kind==='mat'?1.47:kind==='lounge'||kind==='picnic'?2.23:3.72
   if(!plan.worker)arrange(plan,p)
   return true
 }
 for(const spot of beachSpots){
   if(spot.kind==='terrace')terrace(plan,spot)
   else install(null,{...spot})
 }
 // The old parasols had random orientations and no body. A few occupied
 // the same patch of sand as another parasol or a rescue station. Retain
 // the original random stream for the rest of the block and remove just
 // those overlaps after the rest of the coastline has been generated.
 for(const o of incoming){
   const {x,z}=o,style=hash(x,z,191)
   const kind=style<.098?'lounge':style<.202?'folded':style<.282?'picnic':'shade'
   const rot=Math.sin(o.rot)*.502+.097*(style-.5)
   const p={x,z,rot,s:Math.min(1.047,Math.max(.973,o.s)),kind,color:pigment(x,z)}
   if(!install(o,p)){
      const list=plan.tile(x,z).decor
      list.splice(list.indexOf(o),1)
      plan.decor.splice(plan.decor.indexOf(o),1)
   }
 }
}
