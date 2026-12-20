// Pedestrian meshes for the two street distances. Preserve the silhouette,
// contrasting panels, skin and shoe colour as the camera crosses a threshold.
// Like the portrait patterns, coordinates are in millimetres.
import {mixColor,shade,lerp,clamp} from '../core/math.js'
import {cream,ink,white,loft,surface,sweep,quad,tri,sides} from './people-form.js'
import {hasGlasses} from './people-face.js'

const {abs}=Math
const broad=[[0,-1],[.74,-.8],[1,0],[.74,.81],[0,1],[-.74,.81],[-1,0],[-.74,-.8]]
const sole=[[0,-1],[1,-.63],[.78,1],[-.78,1],[-1,-.63]]
const shoe=s=>s.role==='office'?0x37282d:s.role==='patrol'||s.role==='worker'?0x171d2b:cream
const sleeve=s=>s.role==='tourist'||s.role==='runner'||s.role==='patrol'||s.role==='casual'
const shorts=s=>s.role==='tourist'||s.role==='runner'
const hat=s=>s.cut==='helmet'||s.cut==='cap'
const crown=s=>hat(s)?s.role==='patrol'?ink:s.trim:s.hair
const label=d=>d===1?'R':'L'

function silhouette(m,s){
  const bob=s.cut==='bob',cap=hat(s),hair=crown(s),sweepCut=s.cut==='sweep'
  const broadJaw=s.cut==='fade'||s.role==='worker'
  const w=s.female?.94:broadJaw?1.046:1
  const beard=s.role==='worker'||s.role==='casual'&&!s.female
  const stubble=beard||s.role==='patrol'||s.hero&&!s.female
  const chin=stubble?mixColor(s.skin,s.hair,beard?.89:.36):shade(s.skin,.877)
  const rows=[[],[],[],[],[]]
  for(const [x,z] of broad){
    const front=z<0,back=z>0
    const part=sweepCut&&front?x*12:0
    const r=cap?104:bob?106:93
    const y=sweepCut?225:s.cut==='fade'?195:212
    rows[0].push([x*50*w,front?-19:-7,z*55-39,chin])
    rows[1].push([x*75*w,front?33:15,z*86-16,beard?mixColor(s.skin,s.hair,.59):s.skin])
    rows[2].push([x*81*w,front?(x?118:133)+part:back?29:67,z*98-(front||back?6:34)])
    rows[3].push([x*r*w,front?171+part*.41:152,z*(r+15)-5])
    rows[4].push([x*57*w,y-abs(x)*9,z*74+6])
  }
  surface(m,rows,s.skin,0,true,[[],[],[],[hair],[hair]],3)
  if(cap)quad(m,[-78,114,-68],[78,114,-68],[69,116,-167],[-69,116,-167],hair)
  if(s.cut==='tail')sweep(m,[[0,161,71,39],[0,155,158,51],[0,-39,216,15]],hair,4)
  if(bob){
    const back=[[],[]]
    for(const [x,z] of broad.slice(1)){
      back[0].push([x*w*103,z>0?-23:-8,z*99+7])
      back[1].push([x*w*110,z<0?157:148,z*113+2])
    }
    surface(m,back,hair)
  }
  for(const d of sides){
    const x=d*w
    if(hasGlasses(s)){
      quad(m,[5*x,100,-118],[68*x,102,-89],[59*x,66,-89],[14*x,63,-112],s.lens||ink,3)
      quad(m,[68*x,102,-89],[85*x,95,2],[85*x,87,1],[68*x,92,-89],ink)
    }else{
      tri(m,[14*x,82,-104],[51*x,89,-90],[31*x,76,-100],ink)
      tri(m,[13*x,102,-103],[55*x,106,-88],[24*x,110,-103],mixColor(s.hair,ink,.31))
    }
    tri(m,[0,88,-104],[d*15,46,-98],[0,53,-122],s.skin)
  }
  if(hasGlasses(s))quad(m,[-7,96,-119],[7,96,-119],[7,89,-119],[-7,89,-119],ink)
  tri(m,[-23,20,-104],[22,20,-104],[3,12,-105],mixColor(s.skin,0x651e26,.67))
}

// A handful of contrasting pieces carries the outfit further than adding
// another ring around the chest. Sample the same shoulder and waist curves.
function uniform(m,s,w){
  const h=s.hero,band=h&&s.cut!=='bob',track=s.role==='runner'||s.role==='casual'&&s.female
  const sections=[
    [-56,144,96,11,s.denim,11,0,.81],[59,176,112,4,s.denim,11],
    [234,w-23,107,0],[track?381:419,w+9,133,s.female?-12:-5],
    [track?416:478,w+12,track?137:123,track?-9:0,track?s.trim:white,track?11:12],
    [531,w+13,107,0,band?s.trim:white,band?11:12],[593,95,72,2]
  ]
  if(!band&&!track)sections.splice(4,1)
  loft(m,broad,sections,white,12)
  loft(m,5,[[564,61,64],[687,58,66,-12]],s.skin,0,0)
  function point(x,y,d=-1,pad=4){
    let i=1
    while(y>sections[i][0]&&i<sections.length-1)i++
    const a=sections[i-1],b=sections[i],t=clamp((y-a[0])/(b[0]-a[0]))
    const depth=lerp(a[2],b[2],t)*(1-.268*abs(x)/lerp(a[1],b[1],t))
    return [x,y,lerp(a[3],b[3],t)+d*(depth+pad)]
  }
  function patch(rows,color,d=-1,pad=5){
    surface(m,rows.map(([y,x,z])=>[point(x,y,d,pad),point(z,y,d,pad)]),color)
  }
  if(h||s.role==='worker'){
    for(let i=2;i<sections.length;i++){
      const lo=sections[i-1][0],hi=sections[i][0]
      quad(m,point(-7,lo),point(7,lo),point(7,hi),point(-7,hi),ink)
    }
  }
  if(h){
    for(const d of sides){
      tri(m,point(0,388,1),point(55*d,388,1),point(0,441,1),s.trim)
      tri(m,point(19*d,320,1),point(114*d,384,1),point(18*d,366,1),s.trim)
      if(!band)patch([[438,37*d,71*d],[531,43*d,78*d],[549,44*d,79*d]],s.trim)
    }
    tri(m,point(-18,376,1),point(18,376,1),point(0,295,1),s.flash)
    if(band)quad(m,point(-95,420),point(-54,420),point(-50,441),point(-104,441),s.trim)
  }else if(s.role==='worker'){
    for(const d of sides)for(const x of sides){
      patch([[234,79*x,116*x],[419,85*x,123*x],[531,90*x,128*x],[551,89*x,123*x]],s.trim,d)
    }
  }else if(s.role==='patrol'){
    quad(m,point(-112,464),point(-77,464),point(-77,421),point(-112,421),s.trim)
    for(const d of sides)quad(m,point(d*54,424),point(d*133,424),point(d*133,409),point(d*54,409),s.flash)
  }else if(!track){
    const formal=s.role==='office'
    for(const d of sides){
      const x=d*(formal?81:71)
      patch([[formal?336:393,0,0],[419,0,x*(formal?.39:.18)],[531,0,x],[564,0,x*.92]],formal?s.trim:cream)
      if(!formal)patch([[452,x,x],[531,x*.47,x*1.25],[555,x*.58,x*1.11]],s.trim,-1,9)
    }
    if(formal)patch([[s.female?422:353,0,0],[438,-16,16],[531,-22,22]],s.flash,-1,15)
    if(s.role==='tourist')for(const d of sides)for(let i=0;i<6;i++){
      const x=(i%2?1:-1)*(i%3?65:94),y=145+i*46
      tri(m,point(x-12,y,d),point(x+14,y+3,d),point(x-2,y+24,d),i%2?s.trim:s.flash)
    }
  }
}

// Twelve pieces. The gaze stays level even on a motorbike, and both
// articulated feet continue to follow the exact contact points.
export function medium(add,s,width){
  uniform(add('body'),s,width*1000)
  silhouette(add('head'),s)
  const bare=shorts(s),short=sleeve(s),run=s.role==='runner',h=s.hero
  const c=bare?s.skin:s.denim,k=bare?0:11
  for(const d of sides){
    const l=label(d)
    loft(add('arm'+l),5,[
      [-332,42,49],[-151,68,71,0,short?s.skin:white,short?0:12],
      [-61,78,79,0,h?s.trim:run?s.skin:white,h?11:run?0:12],
      [39,63,69,0,run?s.skin:white,run?0:12,-21*d]
    ],white,12,2)
    loft(add('fore'+l),4,[
      [-399,23,31,-13,h?ink:s.skin,0],[-331,38,53,-6,h?ink:s.skin,0],
      [-252,34,41,0,h?ink:s.skin,0],[-96,58,64],[28,50,53]
    ],short?s.skin:white,short?0:12,1)
    loft(add('thigh'+l),5,[
      [-477,39,45,0,c,k],[-431,65,71,-2,c,k],[run?-159:-304,run?88:75,run?101:86,0,c,k],
      [-75,97,106,5],[21,64,69,4]
    ],s.denim,11,1)
    loft(add('shin'+l),5,[
      [-431,50,54],[-116,65,77,16],[15,52,55,-1]
    ],c,k,2)
    loft(add('foot'+l),sole,[
      [-81,60,133,-61,undefined,11,0,.78],[-21,62,132,-58],[44,56,70]
    ],shoe(s),11,1)
  }
}

// At street scale elbows and knees affect the silhouette more than
// the number of faces around a limb. Keep those joints and fuse the
// shoes, gloves and skull to neighbouring parts.
const shell=[[0,-1],[.96,-.45],[.71,.86],[-.71,.86],[-.96,-.45]]
const shoulder=[[0,-1.01],[1.04,.68],[-1.04,.68]]
export function distant(add,s,width){
  const w=width*1000,m=add('body'),hair=crown(s)
  const bare=shorts(s),short=sleeve(s),run=s.role==='runner'
  const bob=s.cut==='bob'
  // The collar and the base of the neck share an outline. No inward
  // cap triangles or open seam at the top of the shirt.
  const neck=[584,78,79,-9]
  const waist=bare?[[-42,180,126,-2,white,12,0,.86]]:
    [[-72,169,102,9,s.denim,11,0,.81],[59,169,111,0,s.denim,11]]
  loft(m,shell,[...waist,[465,w+24,145,-6],neck],white,12,bare?1:0)
  loft(m,shell,[neck,[733,94,115,-20],[848,bob?104:88,94,-6,hair]],s.skin,0,2,
    (p,x,z)=>{
      if(p[1]===733){
        p[1]=z>0?(bob?621:669):x===0?768:740
        if(bob&&z>0)p[0]*=1.38
      }else if(p[1]===848){
        p[1]-=abs(x)*21
        if(x===0)p[2]=-66
      }
    })
  for(const d of sides){
    if(hasGlasses(s))tri(m,[d*57,746,-96],[d*4,741,-139],[d*36,704,-116],s.lens||ink,3)
    else tri(m,[d*13,725,-126],[d*50,728,-101],[d*29,717,-115],mixColor(ink,s.skin,.35))
  }
  if(hat(s))tri(m,[-86,754,-81],[86,754,-81],[0,756,-207],hair)
  if(s.cut==='tail'){
    tri(m,[-43,832,61],[43,821,81],[0,621,193],hair)
    tri(m,[0,828,51],[0,783,172],[0,617,197],hair)
  }
  if((s.hero&&s.cut!=='bob')||run||(s.role==='casual'&&s.female)){
    for(const d of sides){
      if(s.hero)tri(m,[0,527,-122],[0,481,-148],[138*d,509,-77],s.trim)
      else tri(m,[0,417,-151],[0,383,-147],[134*d,399,-93],s.trim)
    }
    const y=s.hero?521:417
    if(!run)quad(m,[-110,y,s.hero?95:124],[110,y,s.hero?95:124],
      [116,y-35,123],[-116,y-35,123],s.trim)
  }else if(s.role==='worker'||s.hero){
    for(const d of sides){
      const bottom=s.hero?417:278
      tri(m,[91*d,465,-119],[66*d,465,-133],[75*d,bottom,-117],s.trim)
      tri(m,[91*d,465,-119],[66*d,465,-133],[73*d,533,-95],s.trim)
    }
  }else if(s.role==='office'||s.role==='tourist'||s.role==='casual'){
    for(const d of sides){
      quad(m,[0,534,-124],[64*d,534,-96],[34*d,465,-146],[0,465,-157],cream)
      if(s.role==='casual')tri(m,[0,465,-157],[34*d,465,-146],[0,386,-151],cream)
    }
    if(s.role==='office')tri(m,[-19,532,-137],[19,532,-137],[0,387,-185],s.flash)
  }
  for(const d of sides){
    const l=label(d)
    loft(add('arm'+l),shoulder,[
      [-332,53,56],[32,69,72,0,run?s.skin:white,run?0:12]
    ],white,12,2,(p,x)=>{
      if(p[1]===32){
        p[1]-=d*x*16+12
        p[0]-=d*32
      }
    })
    loft(add('fore'+l),shoulder,[
      [-392,31,42,-7],[30,59,63]
    ],short?s.skin:white,short?0:12,0,p=>{if(p[1]===-392&&s.hero)p[4]=.58})
    const leg=add('thigh'+l)
    if(bare){
      loft(leg,shoulder,[[-466,61,65,2],[run?-159:-304,run?92:76,run?107:87,0,s.skin,0],
        [-5,86,79,8,s.denim,11,-12*d]],s.denim,11,0)
    }else loft(leg,4,[[-466,62,67,-1],[24,106,118,7]],s.denim,11,0)
    loft(add('shin'+l),4,[
      [-510,68,133,-61],[-417,57,71,-17,shoe(s),11],
      [29,bare?57:70,bare?62:77,-2,bare?s.skin:s.denim,bare?0:11]
    ],s.denim,11,1,(p,x,z)=>{
      if(p[1]===-510)p[1]+=z<-.5?35:z>.5?8:0
    })
  }
}

// The low-poly boot shares the shin transform. Match the planted sole
// to the same heel, midsole or toe contact used by the articulated shoe.
export function footContact(thigh,shin,height){
  const x=shin[1],y=shin[5],z=shin[9]
  const low=shin[13]+Math.min(-.475*y-.194*z,-.510*y-.061*z-.068*abs(x),-.502*y+.072*z)
  // Limit shortening to the overlap inside the trouser cuff.
  const offset=Math.max(-.057,height-low)
  thigh[13]+=offset
  shin[13]+=offset
}
