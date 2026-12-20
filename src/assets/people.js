// TITAN • Solara Bay | Character atelier
// Rig coordinates in metres, +Y up, -Z forward. Pose matrices transform each
// bone directly from part space into character space. No inverse bind required.
import {jacket,hips,upperArm,lowerArm,hand,upperLeg,lowerLeg,trainingShoe} from './people-costume.js'
import {dismount} from './people-boarding.js'
import {closeUp,expression} from './people-expression.js'
import {portrait,hasGlasses} from './people-face.js'
import {cream,ink,white,loft,surface,sweep,quad,tri,circle,sides} from './people-form.js'
import {transform, apply, ease, clamp, lerp} from '../core/math.js'

const {sin, cos, PI, sqrt, abs, max, min, floor} = Math
const TAU=2*PI
const shoulder=.521, hip=.094, thigh=.432, shin=.429, arm=.301, forearm=.259
const courier=(label,accent,skin,hair,cut,female,denim,trim,flash,lens)=>({
  label,tint:0xffffff,accent,skin,hair,cut,female,denim,trim,flash,lens,role:'courier',hero:true
})
const passer=(role,label,accent,skin,hair,cut,female,denim,trim,flash,lens=0)=>({
  role,label,tint:0xffffff,accent,skin,hair,cut,female,denim,trim,flash,lens,hero:false
})

// Send style.accent as the secondary instance colour (material 12).
export const STYLES=[
  courier('Kai',   0xf8462d,0xc9825e,0x231e33,'sweep',false,0x213049,cream,   0x22cfbf,0x1e5467),
  courier('Nova',  0x0cacac,0x9a5945,0x231b2b,'tail',true, 0x242639,0xffefd7,0xff773f,0x552c4b),
  courier('Rio',   0x563a9e,0x713d31,0x141726,'fade',false,0x131e33,0xf6bd45,0xf25a50,0x8a443e),
  courier('Ayla',  0xf7ebd2,0xe3a17b,0x893930,'bob',true, 0x2d3e61,0xe93951,0xef8833,0x332f5e),
  passer('patrol','Patrol officer',0x2c4979,0xa5654a,0x261d25,'cap',false,0x182b48,0xffcc66,0x8aace0,0x232844),
  passer('tourist','Beachgoer',0xff9767,0xe0a47c,0x583339,'cap',false,0x355975,0x237172,0xffdbc1),
  passer('runner','Jogger',0x40b8a4,0x7d4638,0x191728,'tail',true,0x21223d,0xeee7d4,0xe84b60,0x3f274c),
  passer('office','Commuter',0x477091,0xd78e61,0x252031,'sweep',false,0x2c374d,cream,0xe26345),
  passer('worker','Dockworker',0xe97623,0x804d3f,0x2a1c24,'helmet',false,0x2b3850,0xffcd6e,0xe6eac0),
  passer('tourist','Surfer',0x4787cf,0xbd7159,0xd68b51,'bob',true,0xeee4cb,0xeabe78,0xff8865,0x2e344b),
  passer('runner','Athlete',0xf3da54,0x9b6246,0x26202e,'fade',false,0x272d43,0x3f4355,0xde4a4b),
  passer('office','Traveler',0x9c3e62,0x904c40,0x181625,'bob',true,0x303047,0xfae8c6,0xe3bb8c),
  passer('casual','Walker',0xecd297,0xb27558,0xdbc2ac,'sweep',false,0x44404b,0x863b45,0x8ca895,0x353048),
  passer('casual','Student',0xc54972,0xcc8f74,0x4c2634,'tail',true,0x44597e,cream,0xf87959),
  passer('office','Radio pioneer',0x316c77,0xbe785e,0xbb9774,'bob',true,0x293d54,0xffe6c6,0xdc804b),
]

const slot=id=>Number.isInteger(+id)&&id>=0&&id<STYLES.length?+id:0
const width=s=>s.female ? .169 : .188
const label=d=>d===1?'R':'L'

// Eleven segments for the middle distance. Hands, pelvis and head are
// baked into their neighbours. Both feet still articulate on the ground.
const soleProxy=[[0,-1],[.98,-.53],[.76,1],[-.76,1],[-.98,-.53]]
function medium(add,s){
  const body=add('body'),w=width(s)*1000,f=s.female
  const bare=s.role==='tourist'||s.role==='runner'
  const shortSleeves=bare||s.role==='patrol'||s.role==='casual'
  const h=s.hero,band=h?s.cut!=='bob':s.role==='runner'||s.role==='casual'
  const hat=s.cut==='cap'||s.cut==='helmet'
  const hair=hat?s.role==='patrol'?ink:s.trim:s.hair
  loft(body,8,[
    [-62,136,82,9,s.denim,11],
    [76,181,119,4,s.denim,11],[145,w-12,112],
    [250,w-21,106],[421,w+20,139,f?-10:-5],
    [472,w+19,129],[532,w+18,108,0,band?s.trim:white,band?11:12],
    [589,94,77]
  ],white,12)
  loft(body,5,[[566,61,65],[669,57,58,-16]],s.skin,0,0)
  const rows=[[],[],[],[],[]]
  const bob=s.cut==='bob'
  for(const [x,z] of circle(8)){
    const front=z<-.39,back=z>.39
    rows[0].push([x*53,623,z*52-51])
    rows[1].push([x*84,front?713:674,z*98-28])
    rows[2].push([x*91,front?766:back?684:717,z*107-22])
    rows[3].push([x*93,817,z*108-14])
    rows[4].push([x*52,854,z*63-13])
  }
  surface(body,rows,s.skin,0,true,[[],[],[],[hair],[hair]],2)
  if(hat)quad(body,[-75,759,-91],[75,759,-91],[72,763,-186],[-72,763,-186],hair)
  if(hasGlasses(s))quad(body,[-74,709,-136],[74,709,-136],[72,750,-139],[-72,750,-139],s.lens||ink,3)
  else for(const d of sides)tri(body,[18*d,727,-134],[53*d,732,-119],[28*d,737,-132],ink)
  if(s.cut==='tail')sweep(body,[[0,805,54,39],[0,797,170,54],[0,594,216,13]],s.hair,4)
  if(bob)loft(body,6,[[630,101,69,34],[766,111,83,29],[821,79,73,3]],hair,0,0)
  if(h){
    for(const d of sides)tri(body,[16*d,300,136],[111*d,386,125],[8*d,398,136],s.trim)
  }
  for(const d of sides){
    const l=label(d)
    const bareUpper=s.role==='runner'
    loft(add('arm'+l),5,[
      [-332,49,53],[-165,69,72,0,shortSleeves?s.skin:white,shortSleeves?0:12],
      [-38,81,79,0,h?s.trim:bareUpper?s.skin:white,h?11:bareUpper?0:12],
      [44,64,69,0,bareUpper?s.skin:white,bareUpper?0:12,-25*d]
    ],white,12)
    loft(add('fore'+l),5,[
      [-401,29,39],[-259,38,44,0,h?ink:s.skin,0],
      [-82,56,62],[26,56,59]
    ],shortSleeves?s.skin:white,shortSleeves?0:12)
    loft(add('thigh'+l),5,[
      [-477,64,65],[s.role==='runner'?-162:-293,86,96,0,bare?s.skin:s.denim,bare?0:11],
      [44,106,119,7]
    ],s.denim)
    loft(add('shin'+l),5,[
      [-437,54,57],[-153,68,79,14],[29,64,67]
    ],bare?s.skin:s.denim,bare?0:11,2)
    loft(add('foot'+l),soleProxy,[
      [-81,61,133,-61],[-21,64,131,-58],[34,54,71]
    ],s.role==='patrol'||s.role==='office'||s.role==='worker'?ink:cream,11,1)
  }
}

// A single silhouette at the far LOD. Feet carry a small static step.
// Keep colour changes at the hems so clothing still reads at street scale.
function distant(m,s){
  const w=width(s)*1000,bare=s.role==='runner'||s.role==='tourist'
  const hair=s.cut==='helmet'?s.trim:s.hair
  loft(m,5,[[855,168,112],[1020,177,116,0,s.denim,11],[1399,w+24,132],[1514,w*.61,91]],white,12)
  loft(m,5,[[1503,53,74,-24],[1651,96,115,-26],[1776,81,93,0,hair]],s.skin,0,2)
  for(const d of sides){
    const x=w*d
    loft(m,4,[
      [783,44,49,-117*d,s.skin,0,1.26*x],[1151,59,65,-33*d,bare?s.skin:white,bare?0:12,1.24*x],
      [1486,83,82,0,white,12,x]
    ],white,12,1)
    loft(m,4,[
      [4,64,88,133*d-62,s.denim,11,116*d],
      [462,71,79,70*d,bare?s.skin:s.denim,bare?0:11,104*d],
      [942,101,112,0,s.denim,11,94*d]
    ],s.denim,11,1)
  }
}


// LOD 0/1/2 are used on the street. LOD -1 is reserved for dialogue
// close-ups and the portrait studio. It is generated only when requested.
export function person(m,style=0,lod=0){
  if(lod===-1)style=slot(style)
  const s=STYLES[style]||STYLES[0],parts=[]
  function add(id){
    const mesh=m.child()
    parts.push({id,mesh})
    return mesh
  }
  if(lod>=2)distant(add('body'),s)
  else if(lod===1)medium(add,s)
  else{
    hips(add('pelvis'),s)
    jacket(add('body'),s,lod===-1?style:-1)
    if(lod===-1)closeUp(add,s,style)
    else portrait(add('head'),hasGlasses(s)?null:add('gaze'),add('jaw'),s,s.cut==='tail'?add('tail'):null)
    for(const d of sides){
      const l=label(d)
      upperArm(add('arm'+l),s,d,lod===-1)
      lowerArm(add('fore'+l),s,d)
      hand(add('hand'+l),s,d)
      upperLeg(add('thigh'+l),s,d)
      lowerLeg(add('shin'+l),s,d)
      trainingShoe(add('foot'+l),s)
    }
  }
  return parts
}

// --- Animation -------------------------------------------------------------
// phase is in radians. A cycle starts at right heel strike.
// The planted foot rolls around its heel and toe as it travels backwards.
// Advance phase by TAU * distance / stride(action, speed).
export function stride(action='walk',speed=1.5) {
  return action==='run'||action==='panic'
    ? clamp(1.25+.32*abs(speed),1.85,3.8)
    : clamp(.84+.29*abs(speed),.78,1.58)
}

function place(out,key,p,x=0,y=0,z=0){
  return out[key]=transform(p[0],p[1],p[2],x,y,z,1,1,1,out[key])
}

// Align -Y to a segment with an independently controllable anatomical yaw.
function link(out,key,a,b,yaw) {
  const m=out[key]||(out[key]=new Float32Array(16))
  const x=cos(yaw),z=-sin(yaw)
  const dx=a[0]-b[0],dy=a[1]-b[1],dz=a[2]-b[2]
  const n=1/(sqrt(dx*dx+dy*dy+dz*dz)||1)
  const ux=dx*n,uy=dy*n,uz=dz*n
  const vx=-z*uy,vy=z*ux-x*uz,vz=x*uy
  const r=1/(sqrt(vx*vx+vy*vy+vz*vz)||1)
  m[0]=(uy*vz-uz*vy)*r;m[1]=(uz*vx-ux*vz)*r;m[2]=(ux*vy-uy*vx)*r;m[3]=0
  m[4]=ux;m[5]=uy;m[6]=uz;m[7]=0
  m[8]=vx*r;m[9]=vy*r;m[10]=vz*r;m[11]=0
  m[12]=a[0];m[13]=a[1];m[14]=a[2];m[15]=1
}

// Two rigid links constrained to a bend plane. The pole steers knees away
// from the bike tank and elbows away from the torso.
function solve(out,key1,key2,a,b,pole,len1,len2,yaw){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  const dist=sqrt(dx*dx+dy*dy+dz*dz)||.001
  const ux=dx/dist,uy=dy/dist,uz=dz/dist
  const along=clamp(.5*(dist+(len1*len1-len2*len2)/dist),-len1,len1)
  const side=sqrt(max(0,len1*len1-along*along))
  const projection=pole[0]*ux+pole[1]*uy+pole[2]*uz
  const px=pole[0]-projection*ux,py=pole[1]-projection*uy,pz=pole[2]-projection*uz
  const v=side/(sqrt(px*px+py*py+pz*pz)||1)
  const joint=[a[0]+ux*along+px*v,a[1]+uy*along+py*v,a[2]+uz*along+pz*v]
  link(out,key1,a,joint,yaw)
  link(out,key2,joint,b,yaw)
}

// Heel roll on landing, metatarsal roll through toe-off and an accelerated
// recovery arc. Angular offsets are folded into the ankle's world height.
function step(leg,t,running,length){
  const d=leg.d
  const contact=running ? min(.38,.914/length) : min(.59,.868/length)
  const reach=length*contact
  const back=running ? .632 : .60
  const landing=running ? .085 : .232, takeoff=running ? -1.03 : -.714
  let z,lift=0,angle
  if(t<contact){
    const u=t/contact
    z=(u+back-1)*reach
    angle=landing*(1-ease(0,.29,u))+takeoff*ease(.62,1,u)
  }else{
    const u=(t-contact)/(1-contact)
    z=(back-ease(0,1,u))*reach+sin(TAU*u)*(running ? .048 : .024)
    const arc=sin(PI*u)
    lift=arc*arc*(running ? .343*(1.55-1.18*u) : .049)
    angle=takeoff+(landing-takeoff)*ease(.245,.895,u)
  }
  // Keep the contact point stationary during heel strike and toe-off.
  const pivot=angle<0 ? -.194 : .072
  z+=pivot*(1-cos(angle))+.081*sin(angle)
  const y=.081*cos(angle)+pivot*sin(angle)+lift
  target(leg,(.097+.012*lift)*d,y,z,angle)
}

// Roll about the long axis of the body after tilting into the water. In a
// crawl the shoulders alternate in height while the head stays on course.
function rollSpine(m,angle){
  const c=cos(angle),s=sin(angle)
  for(let i=0;i<3;i++){
    const x=m[i],z=m[8+i]
    m[i]=x*c-z*s
    m[8+i]=x*s+z*c
  }
  return m
}

function swimmer(out,s,phase,lod) {
  const wave=sin(phase),breath=ease(.17,.976,-wave)
  const p=[0,-.153+.014*sin(phase*2),0]
  const body=rollSpine(place(out,'body',p,-1.333,.033*wave),.432*wave)
  const pelvis=rollSpine(place(lod?helper:out,'pelvis',p,-1.412,.021*wave),.147*wave)
  if(!lod)place(out,'head',apply(body,[0,.64,-.006+.038*breath]),
    -.48+.223*breath,-.86*breath+.031*wave,-.134*wave)
  for(const d of sides){
    const l=label(d)
    const kick=cos(phase*2)*d,curl=sin(phase*2)*d
    const h=apply(pelvis,[d*hip,0,0])
    const upper=-1.436+.155*kick
    const q=place(out,'thigh'+l,h,upper,-.025*d)
    const r=place(out,'shin'+l,apply(q,[0,-thigh,0]),upper-.211-.156*curl,-.025*d)
    place(out,'foot'+l,apply(r,[0,-shin,0]),-2.861+.155*curl)
    // Keep the recovering hand low and close, leading with a bent elbow.
    const pull=max(0,wave*d),recover=max(0,-wave*d),along=cos(phase)*d
    const base=apply(body,[width(s)*d,shoulder,0])
    const wrist=constrain(base,[base[0]+d*(.058+.044*pull+.171*recover),
      base[1]-.42*pull+.021*recover,base[2]-.506*along-.042+.056*recover],arm+forearm-.002)
    solve(out,'arm'+l,'fore'+l,base,wrist,[d*.685,.94,-.273],arm,forearm,-d*.437)
    if(!lod)place(out,'hand'+l,wrist,1.477*along-.22*pull-.281*recover,d*.087,d*.117)
  }
}

// Compact sculling strokes keep the head above the water at rest.
function tread(out,s,phase,lod) {
  const p=[0,-.603+.023*sin(phase*2),.013*cos(phase)]
  const body=place(out,'body',p,-.113,.104*cos(phase),.069*sin(phase))
  if(!lod) {
    place(out,'pelvis',p,-.07,.073*cos(phase))
    place(out,'head',apply(body,[0,.636,-.02]),.023,.18*cos(phase))
  }
  for(const d of sides){
    const l=label(d)
    const q=place(out,'thigh'+l,[d*hip,p[1],p[2]],.42+.37*d*cos(phase),-.21*d,.31*d)
    const r=place(out,'shin'+l,apply(q,[0,-thigh,0]),-.386-.41*d*sin(phase),-.17*d,-.08*d)
    place(out,'foot'+l,apply(r,[0,-shin,0]),-.91-.51*d*sin(phase),-.22*d)
    const base=apply(body,[width(s)*d,shoulder,0])
    const upper=place(out,'arm'+l,base,.12,.17*d*cos(phase),d*(1.21+.215*cos(phase)))
    const lower=place(out,'fore'+l,apply(upper,[0,-arm,0]),1.53,.39*d*sin(phase),-.48*d)
    if(!lod)place(out,'hand'+l,apply(lower,[0,-forearm,0]),1.23,.33*d*sin(phase),-.418*d)
  }
}

// Pronate the glove over the handlebar. Local +X is the back of the right
// hand, and points upward while the thumb is inside the grip.
function grip(out,key,p,d){
  const v=sin(-.226),u=cos(-.226)
  const m=out[key]||(out[key]=new Float32Array(16))
  m[0]=0;m[1]=d*u;m[2]=d*v;m[3]=0
  m[4]=0;m[5]=-v;m[6]=u;m[7]=0
  m[8]=d;m[9]=0;m[10]=0;m[11]=0
  m[12]=p[0];m[13]=p[1];m[14]=p[2];m[15]=1
}

function seated(out,s,lod,moto,phase){
  const p=[0,0,0]
  const body=place(out,'body',p,(moto?-.46:.053)+.006*sin(phase),.009*sin(2*phase))
  if(!lod){
    place(out,'pelvis',p,moto ? -.145 : .053)
    place(out,'head',apply(body,[0,.636,-.024]),moto ? -.087 : -.043,.038*sin(phase))
  }
  for(const d of sides){
    const l=label(d)
    const ankle=moto ? [d*.25,-.415,.038] : [d*.156,-.403,-.388]
    const wrist=moto ? [d*.325,.177,-.49] : [d*.135,.1,-.273]
    solve(out,'thigh'+l,'shin'+l,[d*hip,0,0],ankle,[d*(moto ? .283 : .071),.1,-1],thigh,shin,-d*.094)
    solve(out,'arm'+l,'fore'+l,apply(body,[width(s)*d,shoulder,0]),wrist,[d*.45,-.5,1],arm,forearm,-d*.12)
    place(out,'foot'+l,ankle,moto ? -.152 : 0,-d*.073)
    if(!lod)grip(out,'hand'+l,wrist,d)
  }
}

// Keep a reaching target inside the two-link workspace. The joint solver
// operates on a bend plane so the palm and ankle stay attached at all scales.
function constrain(a,b,length){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const len=x*x+y*y+z*z
  if(len>length*length){
    const scale=length/sqrt(len)
    b[0]=a[0]+x*scale;b[1]=a[1]+y*scale;b[2]=a[2]+z*scale
  }
  return b
}


// Dismount in two planted steps. The outside boot settles first and the
// opposite knee and boot then describe separate arcs over the rear saddle.
// Work in motorcycle space for the ground and bars, subtract the hip path
// for the joint solver. The same poses run in reverse when mounting.
function leaveMotorcycle(out,s,lod,t,side,hipHeight){
  if(t===0)return seated(out,s,lod,true,0)
  const {slide,back,lift}=dismount(t)
  const rootX=side*1.305*slide,rootZ=.22*(1-slide)+back
  const rise=clamp(hipHeight??(.87+.06*slide+lift),.56,1.26)
  const up=ease(.49,1,t)
  const over=ease(.16,.5,t)*(1-ease(.5,.8,t))
  const shift=ease(.075,.421,t)*(1-ease(.566,.938,t))
  const rest=s.cut==='bob'||s.role==='runner'?-1:1
  const root=[0,0,0]
  const body=place(out,'body',root,lerp(-.46,-.026,up)-.188*over,
    side*.44*shift-.048*rest*up,-side*.156*shift+.01*rest*up)
  const pelvis=place(lod?helper:out,'pelvis',root,-.145*(1-up),
    side*.53*over+.044*rest*up,-side*.294*over-.017*rest*up)
  if(!lod)place(out,'head',apply(body,[0,.636+.008*up,-.024+.004*up]),
    lerp(-.087,-.043,up)-.127*shift,-.364*side*over+.136*up,-side*.067*shift)
  for(const d of sides){
    const l=label(d),outer=d===side
    const start=apply(pelvis,[d*hip,0,0])
    const release=ease(outer?.017:.132,outer?.264:.483,t)
    const drop=outer?release:ease(.518,.713,t)
    const walk=ease(outer?.69:.844,outer?.897:1,t)
    const arc=sin(PI*ease(outer?.713:.875,outer?.875:1,t))
    const sweep=outer?0:sin(PI*ease(.129,.713,t))
    const across=outer?0:ease(.34,.708,t)
    const swing=outer?0:ease(.476,.618,t)*(1-ease(.68,.87,t))
    const pitch=-.152*(1-release)-.431*sweep-.288*arc
    const toe=-d*(.073+.018*up)-side*.209*sweep
    const flat=.081*cos(pitch)-.194*sin(pitch)
    const x=outer?side*lerp(.25,.393,release):side*lerp(-lerp(.25,.36,release),.702,across)
    const y=outer?rise-.415:lerp(rise-.415,1.138,release)
    // Extend the trailing leg behind the rack while crossing. A shorter
    // path would force the knee up into the ribcage halfway through.
    const z=outer?.258-.082*release:
      .258+.664*ease(.137,.455,t)+.14*ease(.41,.563,t)-.89*ease(.586,.721,t)
    // The leading foot passes in front of the planted boot.
    const stride=outer?sin(PI*walk):0
    const ankle=constrain(start,[
      lerp(x,side*1.305+d*(s.female?.124:.139),walk)-rootX,
      lerp(y,flat,drop)+.113*arc-rise,
      lerp(z,d*.073*rest,walk)-rootZ-.266*stride
    ],thigh+shin-.001)
    const pole=[d*(.283+.767*sweep-1.583*swing-.159*up+.34*stride),.1*(1-up)+.218*sweep+.487*swing,-1]
    solve(out,'thigh'+l,'shin'+l,start,ankle,pole,thigh,shin,-d*(.094+.573*sweep-.022*up))
    place(out,'foot'+l,ankle,pitch,toe)

    const base=apply(body,[width(s)*d,shoulder,0])
    const letGo=ease(outer?.42:.154,outer?.808:.549,t)
    const balance=sin(PI*letGo)
    const wrist=constrain(base,[
      lerp(d*.325-rootX,base[0]+.061*d,letGo)+.093*d*balance,
      lerp(lerp(.177,1.047-rise,shift),base[1]-.541,letGo)+.081*balance,
      lerp(-.27-rootZ,base[2]-.028,letGo)
    ],arm+forearm-.002)
    solve(out,'arm'+l,'fore'+l,base,wrist,[d*(.45+.53*balance),-.5,1],arm,forearm,-d*.12)
    if(!lod)place(out,'hand'+l,wrist,.189*letGo,d*lerp(PI/2,.116,letGo),d*lerp(PI/2-.226,.02,letGo))
  }
}



function car(out,s,lod,t,side,phase,hipHeight){
  // The door-side leg crosses the sill first. Entering reverses the motion.
  // The caller moves the hips in world space between seat and pavement.
  const rise=clamp(hipHeight??.93,.21,2.2)
  const lowSeat=ease(.455,.327,hipHeight??.27)
  const truck=ease(1.04,1.66,rise)
  const up=ease(.45,.995,t),twist=sin(PI*t),duck=ease(.021,.257,t)*ease(.91,.51,t)
  const lean=.185*(1-up)-.526*duck-.027*up
  const yaw=-side*.53*twist-.048*up
  const root=[0,0,0]
  const body=place(out,'body',root,lean,yaw,-side*.264*duck+.01*up)
  const pelvis=place(lod?helper:out,'pelvis',root,.077*(1-up),-side*.411*twist+.044*up,-.01*up)
  if(!lod)place(out,'head',apply(body,[0,.644-.014*(1-up)-.023*duck,-.02-.026*duck]),
    -.103-.21*duck+.061*up,-.826*twist*side+.025*sin(phase)+.15*up,-.047*side*duck)
  for(const d of sides){
    const l=label(d),outer=d===side
    const step=ease(outer?.14:.41,outer?.825-.18*truck:.982,t)
    const over=sin(PI*step),turn=over*(outer?1:.86)
    const start=apply(pelvis,[d*hip,0,0])
    const pitch=.584*(1-step)-.145*over
    const contact=.081*cos(pitch)+(pitch<0?-.194:.072)*sin(pitch)
    const sill=outer?ease(.07,.302,t)*ease(.575,.34,t):ease(.345,.5,t)*ease(.789,.543,t)
    const ground=contact-rise+(outer?.254:.211)*sill
    // Low sports cars have a shallow footwell. Lift the heel before the
    // knee turns, then allow it to drop only once it has cleared the sill.
    const seatedFoot=lerp(-.176,-.011,lowSeat)
    const releaseToe=ease(outer?.282:.50,outer?.529:.721,t)
    const cabinFloor=contact-.119-1.42*releaseToe
    const ankle=constrain(start,[
      d*lerp(.144,.137,step)+side*over*(outer?.425:.243),
      max(ground,lerp(-1,cabinFloor,lowSeat),lerp(seatedFoot,-.849,step)+over*(outer?.107:.241)),
      lerp(-.592-.056*lowSeat,.073*d,step)+.085*over
    ],thigh+shin-.001)
    const toe=-side*turn*.93-.091*d
    solve(out,'thigh'+l,'shin'+l,start,ankle,[d*.156+side*turn*.79,1-step*.91,-.283-.717*step],thigh,shin,toe)
    place(out,'foot'+l,ankle,pitch,toe)
    // Keep each hand on the steering rim until it has a new job. Outside
    // arm extends to the handle, inside arm bears weight against the seat.
    const base=apply(body,[width(s)*d,shoulder,0])
    const release=ease(outer?.017:.211,outer?.236:.551,t)
    const relax=ease(outer?.625:.454,.991,t)
    const brace=release*(1-relax)
    const target=outer?[side*(.578-.086*truck),.249+.443*truck,-.227]:[-side*.278,.132,.034]
    const wrist=constrain(base,[
      lerp(lerp(d*.169,target[0],release),base[0]+.061*d,relax),
      lerp(lerp(.303,target[1],release),base[1]-.541,relax),
      lerp(lerp(-.398,target[2],release),base[2]-.028,relax)
    ],arm+forearm-.002)
    const elbow=outer?[d*(.43+.4*brace),-1+relax,.325+.58*relax]:[d*.235,-.38,1]
    solve(out,'arm'+l,'fore'+l,base,wrist,elbow,arm,forearm,-.127*d)
    if(!lod)place(out,'hand'+l,wrist,lerp(1.655,.194,relax)-.94*brace,
      d*(.024+.081*relax),d*(outer?1.12*brace:-.66*brace))
  }
}

function converse(out,lod,d,l,base,body,phase,action,speed){
  const reach=action==='reach'
  if(reach&&d!==(speed<0?-1:1))return false
  const speak=action==='talk'
  const beat=sin(phase*2+.57*d)
  const gesture=speak?ease(-.79,.93,d*sin(phase-.24)):0
  const extend=reach?ease(0,1,phase):0
  const wrist=constrain(base,apply(body,[
    d*(.24-.064*gesture-.084*extend+.019*beat*gesture),
    -.009+gesture*(.301+.051*beat)+.371*extend,
    -.081-gesture*(.288+.044*cos(phase*2))-.491*extend
  ]),arm+forearm-.003)
  solve(out,'arm'+l,'fore'+l,base,wrist,[d*(.62+.61*gesture),-.7,.921],arm,forearm,-.151*d)
  if(!lod)place(out,'hand'+l,wrist,.153+1.86*gesture+1.295*extend,
    d*(.245+.071*gesture),-d*(.116+.735*gesture+.134*extend))
  return true
}


// Gestures requiring contact are constrained to a moving target on the
// torso or head, instead of assuming the character is facing forwards.
function gesture(out,lod,d,l,base,body,head,action,phase){
  let p,pole,rx=0,ry=0,rz=0
  if(action==='salute'&&d===1){
    p=apply(head,[.167,.032,-.096])
    pole=[1,-.24,-.46];rx=.05;ry=.064;rz=-2.277
  }else if(action==='look'&&d===-1){
    p=apply(head,[-.09,.127,-.128])
    pole=[-1,-.11,-.48];ry=.592*sin(phase);rz=1.69
  }else if(action==='clap'){
    const separation=.034+.159*ease(-.82,1,cos(phase*2))
    p=apply(body,[d*separation,.327+.022*sin(phase*2),-.361])
    pole=[d*.572,-1,.3];rx=2.729;ry=.067*d
  }else if(action==='rest'){
    p=apply(body,[d*.209,.182,-.056])
    pole=[d*.72,0,.68];rx=.306;rz=-.177*d
  }else return false
  solve(out,'arm'+l,'fore'+l,base,p,pole,arm,forearm,-d*.19)
  if(!lod)place(out,'hand'+l,p,rx,ry,rz)
  return true
}

// LOD 1 still needs temporary pelvis and head transforms for IK. Keep these
// calculation matrices separate from the caller's visible joint dictionary.
const helper={}
// These working coordinates never escape pose(). Reusing them avoids
// per-pedestrian arrays and object spreads at 60+ simulation steps per second.
const legs=sides.map(d=>({d,start:[0,0,0],q:[0,0,0],angle:0}))
function target(leg,x,y,z,angle){
  leg.q[0]=x;leg.q[1]=y;leg.q[2]=z;leg.angle=angle
}
function movement(style,lod,action,phase,speed,out,hipHeight){
  const s=STYLES[style]||STYLES[0]
  const swimming=action==='swim',treading=action==='tread'
  const mounting=action==='enterMoto',dismounting=action==='exitMoto'
  const motor=action==='moto',sitting=action==='sit'
  const drive=action==='sitCar',enter=action==='enterCar',exit=action==='exitCar'
  const tCar=enter?1-clamp(phase):exit?clamp(phase):0
  if(lod>=2){
    const gait=action==='walk'||action==='run'||action==='panic'
    const level=swimming?-.34:treading?-1.531:motor||sitting?-.92:drive||enter||exit||mounting||dismounting?-.93:0
    const sway=gait?.018*sin(phase):0
    out.body=transform(0,level+(gait?.014*abs(sin(phase)):0),swimming?.885:0,
      swimming?-1.34:0,sway*2,sway,1,1,1,out.body)
    return out
  }
  if(mounting||dismounting){
    leaveMotorcycle(out,s,lod,mounting?1-clamp(phase):clamp(phase),speed>0?1:-1,hipHeight)
    return out
  }
  if(drive||enter||exit){
    car(out,s,lod,tCar,speed>0?1:-1,drive?phase:0,hipHeight)
    return out
  }
  if(swimming){swimmer(out,s,phase,lod);return out}
  if(treading){tread(out,s,phase,lod);return out}
  if(motor||sitting){seated(out,s,lod,motor,phase);return out}

  const panic=action==='panic', running=action==='run'||panic
  const moving=running||action==='walk', fall=action==='fall', jump=action==='jump'||fall
  const wave=action==='wave', cheer=action==='cheer',dance=action==='dance'
  const look=action==='look',social=look||action==='clap'||action==='salute'||action==='rest'
  const talk=action==='talk',listen=action==='listen',reaching=action==='reach',studio=action==='portrait'
  const near=listen||talk,extend=reaching?ease(0,1,phase):0
  const side=speed<0?-1:1
  const cs=cos(phase), sn=sin(phase)
  const rhythm=phase/TAU
  const t=rhythm-floor(rhythm)
  speed=abs(speed)||(running ? 4.8 : 1.58)

  const restSide=s.cut==='bob'||s.role==='runner'?-1:1
  const sway=moving ? (running ? .016 : .024)*sn : jump ? 0 : dance ? .073*sn : restSide*(.013+.009*sn)+.023*extend*side
  const hipYaw=moving ? (running ? .128 : .112)*cs : jump ? .12 : dance ? .236*sn : .044*restSide
  const hipRoll=moving ? -.023*sn : jump ? .055 : dance ? -.085*sn : -.017*restSide
  const root=[sway,0,0]
  const pelvis=place(lod ? helper : out,'pelvis',root,0,hipYaw,hipRoll)
  let height=moving ? running ? .86-.056*sin(2*phase+.32) : .911-.019*cos(2*phase-.53)
    : jump ? .904 : dance ? .869-.033*cos(2*phase) : .928+.002*cs-.031*extend
  const length=moving?stride(action,speed):0
  for(const leg of legs){
    const {d,start,q}=leg
    const f=d===1?t:t<.5?t+.5:t-.5
    if(moving)step(leg,f,running,length)
    // On descent, bring both feet below the hips and spread the arms to balance.
    else if(fall){
      if(d===1)target(leg,.149,.173+.017*sn,-.134,-.285)
      else target(leg,-.136,.228+.024*cs,.127,-.482)
    }else if(jump){
      if(d===1)target(leg,.11,.36+.029*sn,-.272,-.55)
      else target(leg,-.124,.281+.031*cs,.385,-.93)
    }else if(dance){
      const kick=ease(.1,1,d*sn)
      target(leg,d*(.171+.081*kick),.081+.107*kick,-.103*kick,-.436*kick)
    }else target(leg,(s.female?.124:.139)*d,.081,d*.073*restSide,0)
    start[0]=pelvis[12]+pelvis[0]*d*hip
    start[1]=pelvis[1]*d*hip
    start[2]=pelvis[2]*d*hip
    const dx=start[0]-q[0],dz=start[2]-q[2],reach=thigh+shin-.001
    height=min(height,q[1]-start[1]+sqrt(max(0,reach*reach-dx*dx-dz*dz)))
  }
  root[1]=pelvis[13]=height
  const lean=moving ? running ? -.236 : -.058 : fall ? -.114+.058*sn : jump ? -.25 : dance ? -.092+.073*cos(2*phase) : -.026+.009*sn-.181*extend+(talk?.026*cs:0)
  const yaw=moving ? -(running ? .249 : .164)*cs : fall ? -.073+.046*cs : jump ? -.18 : dance ? -.267*sn : look ? .16*sn : -.048*restSide+.025*sn+side*.185*extend+(talk?.087*sn:0)
  const roll=moving ? .041*sn : jump ? -.074 : dance ? .104*cs : restSide*(.018-.008*cs)
  const body=place(out,'body',root,lean,yaw,roll)
  let headMatrix
  if(!lod||social){
    const nod=dance?.129*cos(phase*2):talk?.044*sin(phase*3)+.014*sn:
      listen?-.09*ease(.62,1,sin(phase*2)):.016*sn-.123*extend
    const focus=studio?-.196:near?.038*cs:reaching?.02*side:.136*cs+.032*sin(phase*2)
    headMatrix=place(lod ? helper : out,'head',apply(body,[0,.644,-.02]),-.038+lean*.19+nod,
      moving ? yaw*.247 : jump ? .027 : look ? .592*sn : focus,roll*.42+(listen?.069*sn:talk?.035*cs:0))
  }
  for(const {d,start,q,angle} of legs){
    start[1]+=height
    const l=label(d)
    solve(out,'thigh'+l,'shin'+l,start,q,[.124*d,0,-1],thigh,shin,-.072*d)
    place(out,'foot'+l,q,angle,-.091*d)

    // Contralateral arm swing. The wrist follows the two rigid links.
    let a=-.132+.031*sn*d-.037*d*restSide, b=.229+.029*cs*d+.061*d*restSide
    let az=(s.female?.184:.171)*d, bz=.018*d, ay=.037*d, by=.119*d
    if(moving){
      const swing=d*cos(phase-.118)
      a=running ? -.31-.82*swing : -.183-.385*swing
      b=running ? a+1.377-.184*swing : a+.412-.129*swing
      az=d*(running ? .215 : .142)
      bz=d*(running ? -.142 : -.048)
      ay=d*(.097-.068*swing)
      by=d*(running ? .331 : .216)
      if(panic){az=.62*d+.286*sn;b+=.55;by=0}
    }else if(fall){
      a=.266-.193*d+.091*sn
      b=a+.833+.14*cs
      az=d*(1.22+.144*sn)-.134*cs
      bz=d*(.773+.204*sn)
      by=.261*d
    }else if(jump){
      a=d===1 ? -.986 : .822
      b=a+.82
      az=.516*d
      bz=.363*d
    }else if(dance){
      a=.137+.5*d*cs
      az=d*(.744+.637*d*sn)
      b=1.763+.397*cos(phase*2)
      by=d*(.391+.234*cs)
      bz=.198*sn
    }
    if(cheer||wave&&d===1){
      a=.33;b=.018;az=d*2.03;bz=d*(PI+.475*sin(phase*3))
      ay=.05;by=.011
    }
    const shoulderPoint=apply(body,[width(s)*d,shoulder,0])
    if((near||reaching)&&converse(out,lod,d,l,shoulderPoint,body,phase,action,side))continue
    if(social&&gesture(out,lod,d,l,shoulderPoint,body,headMatrix,action,phase))continue
    const upper=place(out,'arm'+l,shoulderPoint,a,ay,az)
    const fore=place(out,'fore'+l,apply(upper,[0,-arm,0]),b,by,bz)
    if(!lod)place(out,'hand'+l,apply(fore,[0,-forearm,0]),b-.046,by,bz)
  }
  return out
}

// A small second motion about the actual tie. Following the skull rather
// than the torso keeps the roots joined when the character looks around.
function hairMotion(out,head,action,phase){
  const tail=out.tail||(out.tail=new Float32Array(16))
  const run=action==='run'||action==='panic',walk=action==='walk',swim=action==='swim'
  const sit=action==='sitCar'?1:action==='exitCar'?1-clamp(phase):action==='enterCar'?clamp(phase):0
  if(action==='exitCar'||action==='enterCar')phase=TAU*(1-sit)
  if(action==='enterMoto'||action==='exitMoto')phase=TAU*(action==='enterMoto'?1-clamp(phase):clamp(phase))
  const trail=run?-.24:swim?-.17:walk?-.066:0
  const pitch=trail+(run?.16:walk?.09:swim?.12:.03)*sin(2*phase-.69)+sit*.108
  const roll=(run?.29:walk?.197:swim?.26:.065)*sin(phase-.54)-sit*.383
  const c=cos(roll),s=sin(roll),a=cos(pitch),b=sin(pitch)
  for(let i=0;i<3;i++){
    const x=head[i],y=head[i+4],z=head[i+8]
    const v=y*a+z*b
    tail[i]=x*c+v*s
    tail[i+4]=v*c-x*s
    tail[i+8]=z*a-y*b
    tail[i+12]=head[i+12]+.001*(x-tail[i])+.178*(y-tail[i+4])+.132*(z-tail[i+8])
  }
  tail[3]=tail[7]=tail[11]=0;tail[15]=1
}

/**
 * Supply a reusable dictionary as the sixth argument to avoid allocating
 * matrices each frame. Standing origin = ground; swim/tread = waterline;
 * sit/moto = centre of hips. The bike seat is [0, .87, .22] in vehicle space.
 * LOD -1 also animates eyelids, gaze, brows and lips in head space.
 * During talk the optional mouth value (0 closed, 1 open) follows a recorded
 * voice envelope. Omitting it uses the standard phase-driven articulation.
 * Social gestures: wave, cheer, clap, salute, look, dance, rest, talk, listen.
 * reach is a 0..1 extension. enterCar/exitCar use 0..1 progress, speed
 * selects left (-1) or right (+1), and sitCar is their seated endpoint.
 * enterMoto/exitMoto follow the same convention and start or end at moto.
 * All car poses use the hips as origin, standing hip height is 0.930 m.
 * Supply the current height of that origin above the road as hipHeight to
 * place the heels above the pavement and inside a low sports footwell.
 */
export function pose(style=0,lod=0,action='idle',phase=0,speed=0,out={},hipHeight,mouth){
  if(lod===-1)style=slot(style)
  movement(style,lod===-1?0:lod,action,phase,speed,out,hipHeight)
  if(lod===-1){
    const s=STYLES[style]||STYLES[0]
    expression(out,s,style,action,phase,mouth)
    if(s.cut==='tail')hairMotion(out,out.head,action,phase)
  }else if(lod===0){
    const s=STYLES[style]||STYLES[0]
    const jaw=out.jaw||(out.jaw=new Float32Array(16))
    const h=out.head
    jaw.set(h)
    if(s.cut==='tail')hairMotion(out,h,action,phase)
    if(action==='talk'){
      const amount=.004*(.5+.5*sin(phase*8))*(.86+.14*cos(phase*3))
      jaw[12]-=amount*h[4];jaw[13]-=amount*h[5];jaw[14]-=amount*h[6]
    }
    if(!hasGlasses(s)){
      const gaze=out.gaze||(out.gaze=new Float32Array(16))
      gaze.set(h)
      const blink=action==='idle'||action==='talk'||action==='listen'||action==='sitCar'?
        .0082*ease(.977,.996,cos(phase-1.42-.33*style)):0
      for(let i=0;i<3;i++)gaze[12+i]+=blink*(h[8+i]-.21*h[4+i])
    }
  }
  return out
}
