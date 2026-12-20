
// Small wardrobe details and occupational props for conversation distance.
// Every accessory is fixed to the same chest bone as the fitted garment.
import {shade,lerp} from '../core/math.js'
import {sides,ink,cream,chrome,black,cloth,tri,quad,sweep,dot,loft} from './people-form.js'

const {PI,sin,cos}=Math
const wire=(m,at,points,color,width,pad=8,material=10)=>{
  const path=[]
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i], [u,v]=points[i-1]||points[i]
    const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/14))
    for(let k=1;k<=n;k++)path.push([...at(lerp(u,x,k/n),lerp(v,y,k/n),-1,pad),width])
  }
  sweep(m,path,color,6,[0,0,1],material,3)
}
function pendant(m,at,y,relative){
  const gold=0xf2c677
  for(const d of sides){
    const points=[[54*d,595],[57*d,576],[49*d,548],[37*d,520],[22*d,(518+y)*.5],[0,y+8]]
    wire(m,at,points,gold,1.58,13,2)
  }
  const p=at(0,y,-1,15)
  dot(m,p,[11.7,14.6,4.2],gold,2,12,5)
  dot(m,[0,y,p[2]-3.4],[8.6,11.44,4.1],relative?0x35afa8:0xa96539,0,11,5)
  dot(m,[-1.42,y+2,p[2]-7.1],[2.12,3,1.43],relative?0x9be5d2:0xe9a351,2,7)
}

function headset(m,s,at){
  // Padded stereo monitoring headphones, with the cups rotated outwards.
  const silver=0x9d9ba4,rubber=0x24243a
  const headband=[[-96,506,-75,12,5],[-111,561,-48,12,5],[-104,590,22,12,5],
    [-67,602,67,13,6],[0,609,84,15,7],[66,602,67,13,6],[104,590,22,12,5],
    [111,561,-48,12,5],[96,506,-75,12,5]]
  sweep(m,headband,rubber,8,[0,1,0],10,3)
  for(const d of sides){
    const center=[84*d,528,-86]
    const path=[[0,37,black],[10,42,rubber],[21,43,rubber],[25,42,silver],
      [31,41,black],[39,37,ink],[46,27,silver],[49,25,ink]]
    sweep(m,path.map(([z,r,c])=>[center[0]+z*d*.42,center[1]-z*.09,
      center[2]-z,r,r,c,c===silver?2:10]),black,18,[0,1,0],10,3)
    const cap=[center[0]+21.2*d,center[1]-4.6,-136]
    dot(m,cap,[20,20,7],s.flash,11,14,5)
    dot(m,[cap[0],cap[1],cap[2]-4],[14,14,5],ink,10,12,4)
    for(let i=0;i<5;i++){
      const x=cap[0]+(i-2)*4.6,y=cap[1],z=cap[2]-9.5,r=[4,8,6,9,4][i]
      sweep(m,[[x,y-r,z,.98],[x,y+r,z,.98]],s.trim,4,[0,0,1],2,3)
    }
    sweep(m,[[96*d,570,-57,5],[124*d,564,-79,5],[134*d,546,-90,5],
      [133*d,525,-95,5]],silver,6,[0,1,0],2,3)
    dot(m,[133*d,525,-95],[9,9,8],rubber,10,8,4)
  }
  const lead=[[92,494,-121,2.4],[98,482,-132,2.4],[108,465,-139,2.4],[110,447,-141,2.4]]
  for(let i=0;i<14;i++){
    const q=at(93+15*cos(.267*i),430-14*i,-1,7)
    lead.push([...q,2.2])
  }
  lead.push([72,210,-72,2])
  sweep(m,lead,black,5,[1,0,0],10)
  pendant(m,at,481,true)
}

function camera(m,s,at,panel){
  const shell=0x252436,leather=0x38394a,alloy=0xc6c0b9
  // A leather strap over the lapels and two metal D-rings.
  for(const d of sides){
    const web=[[395,63*d,78*d],[430,77*d,95*d],[480,96*d,114*d],
      [546,103*d,123*d],[575,88*d,107*d]]
    panel(m,at,web,black,10,3,-1,14.6)
    for(const k of [.15,.85]){
      const points=web.map(([y,x0,x1])=>[lerp(x0,x1,k),y])
      wire(m,at,points,0x927c6a,1.14,16.3)
    }
    const p=at(71*d,397,-1,15)
    sweep(m,[[...p,2.4],[71*d,404,-178,2.4],[69*d,403,-188,2.4],
      [64*d,393,-191,2.4],[60*d,389,-182,2.4]],alloy,7,[1,0,0],2)
  }
  const base=[[0,-1],[.81,-1],[.94,-.84],[1,-.53],[1,.58],[.87,.93],
    [.76,1],[-.76,1],[-.87,.93],[-1,.58],[-1,-.53],[-.94,-.84],[-.81,-1]]
  loft(m,base,[[325,66,21,-181],[330,71,26,-181,alloy,2],
    [384,72,26,-181,leather,10],[403,71,26,-181,alloy,2],[407,68,23,-181]],shell,10)
  loft(m,base,[[400,27,19,-180],[417,16,18,-179],[420,15,16,-178]],alloy,2)
  for(const d of sides){
    const rad=d<0?14:11
    loft(m,12,[[405,rad,rad,-180,shell,10,d*49],[409,rad+1,rad+1,-180,shell,10,d*49],
      [415,rad,rad,-180,alloy,2,d*49]],shell,10)
    dot(m,[d*49,415,-180],[7,4.3,7],d<0?s.flash:shell,10,8,4)
    for(const y of [339,377])dot(m,[d*59,y,-208],[2.4,2.4,1.73],alloy,2,7)
  }
  const zoom=[[204,32,shell],[213,33,alloy],[219,31,shell],[245,30,leather],
    [251,31,shell],[254,29,alloy],[257,24,shell],[258,19,shell]]
  const path=zoom.map(([z,r,c])=>[0,365,-z,r,r,c,c===alloy?2:10])
  sweep(m,path,shell,20,[1,0,0],10,3)
  for(let j=0;j<20;j++){
    const a=PI*j/10,x=30.4*sin(a),y=365+30.4*cos(a)
    sweep(m,[[x,y,-220,1.42],[x,y,-243,1.42]],shell,5,[1,0,0],10)
  }
  dot(m,[0,365,-257],[19,19,6],0x27545b,3,16,6)
  dot(m,[-5,371,-263],[3,2.6,.79],cream,0,7)
  quad(m,[-58,393,-209],[-35,393,-209],[-35,401,-209],[-58,401,-209],shell)
  quad(m,[41,390,-209],[56,390,-209],[56,399,-209],[41,399,-209],s.flash)
}

function wings(m,s,at,panel){
  const gold=0xecc17c
  for(const d of sides){
    panel(m,at,[[526,126*d,168*d],[553,124*d,162*d],[571,104*d,139*d]],
      ink,cloth,4,-1,9)
    for(let i=0;i<3;i++){
      const y=532+i*7
      panel(m,at,[[y,128*d,164*d],[y+3.7,127*d,164*d]],gold,cloth,4,-1,11)
    }
    for(let i=0;i<3;i++){
      const l=-88+6*d,r=-88+(41-7*i)*d,y=481-5*i
      const p=(x,h)=>at(x,h,-1,11)
      quad(m,p(l,y),p(r,y+7),p(r-3*d,y+3),p(l,y-3.1),gold,2)
    }
  }
  dot(m,at(-88,476,-1,13),[8.3,9.3,5],gold,2,10,5)
  dot(m,at(-88,476,-1,17),[5.2,5.2,3],s.flash,11,8)
  dot(m,at(0,429,-1,11),[23,3.8,2],gold,2,10)
}

function radio(m,s,at,panel){
  panel(m,at,[[427,-133,-76],[489,-133,-76]],black,10,4,-1,13)
  panel(m,at,[[464,-128,-81],[480,-128,-81]],chrome,2,4,-1,15)
  panel(m,at,[[466,-124,-84],[476,-124,-84]],0x557868,10,4,-1,17)
  for(let i=0;i<5;i++){
    const y=435+5*i
    wire(m,at,[[-126,y],[-106,y],[-84,y]],0x585965,1.19,16)
  }
  wire(m,at,[[-92,488],[-92,512],[-90,531],[-91,552]],black,3.5,15)
  dot(m,at(-116,491,-1,12),[5.1,7.3,6.1],s.trim,10,7,3)
  dot(m,at(-105,491,-1,12),[3.5,5.7,5.13],0x904637,10,7,3)
}

function runner(m,s,at,panel,lifeguard){
  if(lifeguard){
    for(const d of sides){
      wire(m,at,[[64*d,593],[62*d,573],[56*d,547],[47*d,519],[35*d,476],[12*d,422],[2*d,407]],
        s.flash,3.21,13,11)
    }
    const p=at(0,396,-1,16)
    dot(m,p,[12,12,9],chrome,2,10,4)
    dot(m,[0,396,p[2]-5],[9,8,7],0x8b403f,10,9,4)
    wire(m,at,[[1,401],[5,411],[8,428]],chrome,4.2,15,2)
    const h=(x,y)=>at(x+83,y+486,-1,6)
    for(const d of sides){
      tri(m,h(0,17),h(d*18,-13),h(d*7,-13),s.trim)
      tri(m,h(d*5,1),h(d*18,-13),h(0,16),s.trim)
    }
    dot(m,h(0,17),[6.1,6,4],s.flash,11,7)
  }else{
    // Racing number sewn to the training singlet.
    panel(m,at,[[446,-100,-50],[519,-100,-50]],s.trim,cloth,4,-1,5)
    for(const [x0,x1,y0,y1] of [[-89,-79,484,507],[-71,-61,456,507],[-87,-61,498,507],
      [-89,-61,479,489],[-88,-61,456,465]]){
      panel(m,at,[[y0,-150-x1,-150-x0],[y1,-150-x1,-150-x0]],cream,cloth,2,-1,7)
    }
    for(const d of sides){
      panel(m,at,[[474,118*d,134*d],[521,119*d,134*d],[564,112*d,126*d]],
        s.flash,cloth,3,-1,4)
    }
  }
}


function jacketDetail(m,s,style,at,panel){
  const edge=s.female?87:93
  // A rib-knit collar, pad stitching and pressed metal snap fasteners.
  for(let i=0;i<27;i++){
    const a=PI*(i/26-.5),x=sin(a),z=-cos(a)
    const p=(y,r,t)=>[(edge+r)*x,y,t*z-1,.82]
    sweep(m,[p(591,4,85),p(599,5,85),p(605,6,85)],shade(ink,1.48),4,[0,1,0],11)
  }
  for(const d of sides){
    dot(m,[22*d,596,-84.4],[5.3,5.3,2.4],chrome,2,9,4)
    dot(m,[22*d,596,-86.6],[2.5,2.5,1.21],ink,10,7)
    const points=[[109*d,277],[127*d,335],[141*d,377],[144*d,416],
      [143*d,452],[143*d,481],[142*d,528],[135*d,555]]
    wire(m,at,points,s.trim,1.94,4,11)
    for(let i=0;i<25;i++){
      const y=347+7*i+2*d
      panel(m,at,[[y,1.2*d,4.7*d],[y+2.7,1.2*d,4.7*d]],chrome,2,1,-1,3.8)
    }
  }
  const pull=[[-4,523],[-8,514],[-7,504],[-3,501],[6,502],[8,506],[6,514],[0,525]]
  wire(m,at,pull,chrome,1.7,15,2)
  // Fleet insignia, including the courier's colour and number of stripes.
  const x=s.cut==='bob'?114:91,y=485
  const badge=at(x,y,-1,7)
  dot(m,badge,[19,19,6],ink,11,12,4,.21)
  dot(m,[x,y,badge[2]-4],[15,15,4],s.flash,11,11,4,.21)
  for(let i=0;i<=style;i++){
    const u=x-3*style+6*i,z=badge[2]-9.5
    quad(m,[u-4,478,z],[u-.6,478,z],[u+4,491,z],[u+.6,491,z],cream)
  }
}

export function accessories(m,s,style,at,panel,includeCollar=true){
  if(includeCollar&&!s.hero&&s.role!=='runner'){
    const c=s.role==='worker'?ink:s.trim
    const base=s.female?59:65
    loft(m,24,[[555,base+15,77,0],[578,base+19,79,-1],[586,base+20,77,-2],
      [597,base+15,71,-4],[601,base+11,66,-5,shade(c,.78)]],c,cloth,2)
  }
  if(s.hero)jacketDetail(m,s,style,at,panel)
  else if(style===6||style===10)runner(m,s,at,panel,style===6)
  else if(style===7)wings(m,s,at,panel)
  else if(style===8)radio(m,s,at,panel)
  else if(style===9)headset(m,s,at)
  else if(style===11)camera(m,s,at,panel)
  else if(style===12||style===14)pendant(m,at,style===14?464:492,style===14)
}
