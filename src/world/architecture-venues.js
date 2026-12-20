// Walk-in interiors follow Plan.house exactly. The outside walls, open door,
// counter and furniture are aligned with their physical footprints. Equipment
// is mounted on those surfaces to keep circulation and camera paths open.
import {MAT} from '../core/mesh.js'
import {PI,TAU,mixColor,shade,random} from '../core/math.js'
import {Face,arch,awning,bronze,ivory,ink,neon,shell,TOP,BOTH,disc,flat} from './architecture-forms.js'
import {litFloor,interior} from './architecture-interior.js'

const sides=[-1,1]
const red=0xe0443d,aqua=0x40e4d8,amber=0xffb64a,black=0x171d2d,walnut=0x8e4a36
const screens=[0xe06f48,0x34656d,0x486686,0xe2ba6c,0xa7495c,0x624572]
const venues={
 garage:{wall:0xe9d9c2,body:0xcc5142,frame:0x203749,light:0xffae54,floor:0x899198},
 dealer:{wall:0xdae2dd,body:0x72a9b5,frame:0x214460,light:0x5dd8f5,floor:0xd9cbbf},
 radio:{wall:0xffd0b1,body:0xd8644c,frame:0x154255,light:aqua,floor:0x384459},
 arcade:{wall:0x93afc5,body:0x695288,frame:0x272343,light:0xff6ba5,floor:0x292639},
 shop:{wall:0xf4debc,body:0x318674,frame:0x344c53,light:0xffbc63,floor:0xbeac96},
 bank:{wall:0xf1dfbd,body:0xa8885e,frame:0x2d4551,light:0xffc475,floor:0xada7a2},
 cafe:{wall:0xffe6bf,body:0xb64842,frame:0x3e6061,light:0xffbc6d,floor:0xb98265}
}

function trimLight(f,u,v,t,w,c){
 f.panel(u,v,t,w,.093,c,MAT.LAMP)
}

function checker(f,u,v,t,w,h,cols,c1,c2){
 for(let k=0;k<cols;k++)for(let row=0;row<2;row++){
   const du=(k+.5-cols*.5)*w/cols
   f.panel(u+du,v+(row-.5)*h*.5,t,w/cols,h*.5,(row+k)%2?c1:c2)
 }
}

function steppedSign(f,name,index,scheme,lod){
 const {m}=f,{frame,light,body}=scheme
 const [x,y,z]=f.p(0,0,1.53)
 shell(m,x,z,17.4,3.26,1.49,lod?1:4,y+5.25,y+5.55,frame,0,BOTH)
 f.plate(0,7.18,.16,13.4,3.29,1.93,frame)
 if(!lod&&name){
   neon(f,name,0,7.18,2.169,name==='CORSA'?9.63:11.86,1.95,light,false,.124)
   for(const s of sides)trimLight(f,0,7.18+s*1.35,2.166,12.58,body)
 }else f.label(0,7.18,2.16,12.55,2.99,index)
 if(lod)return
 trimLight(f,0,5.396,3.19,14.28,light)
 for(const s of sides){
   for(let j=0;j<3;j++){
     const w=2.84-j*.71
     f.plate(s*(6.61+w*.5),7.28-.49*j,.03,w,.26,1.06,body)
     trimLight(f,s*(6.65+w*.5),7.28-.49*j,1.137,w-.21,light)
   }
 }
}

function facade(m,b,lod,c){
 const {x,y,z,w,d,gap,room}=b,{frame,body,light,wall}=c
 const type=room.type,car=type==='garage'||type==='dealer'
 const full=lod===0,front=z+d*.5
 const outside=new Face(m,x,y,front)
 const header=type==='radio'?'SOLARA FM':type==='arcade'?'ARCADE':b.mark===4?'CORSA':''
 const mark=type==='arcade'?46:b.mark
 steppedSign(outside,header,mark,c,lod)
 const span=(w-gap)*.5
 for(const s of sides){
   const u=s*(w+gap)*.25
   const door=s*(gap*.5+.32)
   outside.plate(door,2.588,.198,.63,5.29,.49,body)
   outside.panel(door,2.588,.734,.22,4.97,light,MAT.LAMP)
   if(!full)continue
   outside.plate(u,5.312,.206,span-.29,.29,1.31,frame)
   trimLight(outside,u,5.302,1.566,span-.57,light)
   outside.plate(u,.455,.2,span-.35,.93,.21,frame)
   const fit=span-2.04
   const glazed=type!=='garage',arched=type==='cafe'||type==='bank'
   if(glazed){
     const panes=4
     outside.panel(u,2.986,.254,fit,4.142,frame,MAT.WINDOW,[[0,1],[panes,1],[panes,0],[0,0]])
     for(let j=0;j<=panes;j++){
       const q=u+(j/panes-.5)*fit
       outside.plate(q,3.04,.253,.27,4.236,.221,wall,MAT.STUCCO,false)
       if(arched&&j<panes)arch(outside,q+fit/(panes*2),3.42,.25,fit/panes-.27,1.42,5.16,.22,wall,8)
     }
     outside.panel(u,1.28,.306,fit,.132,body)
     if(type==='cafe'||type==='shop')awning(outside,u,4.824,.47,fit,1.62,.92,body)
     if(type==='radio'||type==='arcade')for(let j=-1;j<=1;j++){
       const width=fit*(.32-.07*j)
       outside.panel(u,2.77+j*.32,.56,width,.13,j?body:light,j?0:MAT.LAMP)
     }
   }else{
     outside.panel(u,3.05,.26,fit,4.09,0x435261)
     for(let j=1;j<=8;j++)outside.panel(u,1.27+.44*j,.306,fit-.12,.078,0x758790)
     for(let k=-2;k<=2;k++)outside.panel(u+k*fit*.19,3.26,.351,fit*.15,.54,0x202c3c,MAT.GLOSS)
     checker(outside,u,.676,.461,span-.61,.52,30,ivory,black)
   }
   if(s===1){
     const pos=gap*.5+2.36
     outside.plate(pos,2.53,.28,2.53,.79,.38,frame)
     outside.label(pos,2.53,.7,2.36,.63,car?49:60)
   }
   const side=new Face(m,x+s*(w*.5+.225),y,z,s,'x')
   side.panel(0,3.59,.061,d-1.42,1.9,frame,MAT.WINDOW,[[0,1],[9,1],[9,0],[0,0]])
   side.plate(0,2.5,.024,d,.31,.25,body)
   side.plate(0,.35,.01,d,.78,.149,frame)
   side.plate(0,3.29,.04,8.48,2.45,.49,frame)
   side.label(0,3.29,.578,8.18,2.12,mark)
 }
 if(type==='radio'){
   // Red and ivory transmitter above the studio, visible on approach.
   const mast=x-14.4
   for(let i=0;i<5;i++){
     m.tube([mast,y+6.85+i*2.35,z],[mast,y+9.2+i*2.35,z],.41-.057*i,6,i%2?ivory:red,0,.353-.057*i,false)
   }
   m.tube([mast,y+18.6,z],[mast,y+19.2,z],.21,6,red,MAT.GLOW)
   if(full)for(let k=0;k<3;k++){
     const arm=1.53-k*.31
     m.tube([mast-arm,y+12.6+k*2,z],[mast+arm,y+12.6+k*2,z],.081,6,ivory,MAT.METAL)
   }
 }
}

// No props in the doorway or in front of the counter. Widths and wall
// depths correspond to the collision data, including the wider car bays.
function roomShell(m,b,lod,c){
 const {x,y,z,w,d,gap,room}=b,{frame,wall,floor}=c
 const back=z-d*.5,front=z+d*.5
 const audio=room.type==='radio'||room.type==='arcade'
 const clear=5.25
 if(lod)flat(m,x,y+.05,z,w,d,floor)
 else litFloor(m,b,c)
 flat(m,x,y+.066,front,gap,.53,frame)
 m.box(x,y+2.55,back,w+.45,5.49,.46,wall,MAT.STUCCO)
 for(const s of sides){
   m.box(x+s*w*.5,y+2.54,z+.015,.45,5.51,d-.43,wall,MAT.STUCCO)
   const width=(w-gap)*.5+.225
   m.box(x+s*(gap+width)*.5,y+2.55,front,width,5.53,.4,wall,MAT.STUCCO)
 }
 shell(m,x,z,w+1.01,d+1.08,.67,lod?1:3,y+clear,y+6.65,audio?frame:wall,0,BOTH)
 shell(m,x,z,w+1.68,d+1.69,1.07,lod?1:3,y+6.65,y+6.97,c.body,0,BOTH,0,1,.84,0xafa69b)
 if(lod)return
 const fill=audio?shade(frame,.72):mixColor(wall,frame,.15)
 const ceiling=audio?0x342f3d:shade(wall,.89)
 flat(m,x,y+5.211,z,w-.41,d-.37,ceiling)
 const rear=new Face(m,x,y,back+.23)
 rear.panel(0,2.65,.018,w-.35,5.23,fill,MAT.STUCCO)
 rear.plate(0,.39,.025,w-.51,.72,.071,frame)
 for(const s of sides){
   const side=new Face(m,x+s*(w*.5-.225),y,z,-s,'x')
   side.panel(0,2.65,.02,d-.44,5.22,fill,MAT.STUCCO)
   side.plate(0,.37,.025,d-.49,.68,.069,frame)
   const frontFace=new Face(m,x,y,front-.2,-1)
   const u=(w+gap)*.25*s
   frontFace.panel(u,2.65,.036,(w-gap)*.5-.39,5.23,fill,MAT.STUCCO)
   frontFace.panel(u,3.22,.057,(w-gap)*.5-2.31,2.96,frame,MAT.WINDOW,[[0,1],[6,1],[6,0],[0,0]])
   frontFace.panel(u,.58,.063,(w-gap)*.5-.62,1.05,frame)
   for(let j=-1;j<=1;j++){
     const cx=x+s*13.4
     const cz=z+j*8.23
     m.box(cx,y+5.027,cz,14.3,.28,.67,frame)
     flat(m,cx,y+4.878,cz,13.77,.41,audio?c.light:0xffdfa0,MAT.GLOW)
   }
 }
}

// A 12.22 × 1.5 m counter with a rounded kickboard and a slim inlaid edge.
function counter(m,b,lod,c){
 const {x,y,z,w,d,room}=b
 const px=x+w*.25,pz=z-d*.21,width=w*.26
 const timber=room.type==='cafe'||room.type==='radio'
 shell(m,px,pz,width,1.5,.42,lod?1:3,y+.049,y+1.05,c.frame,0,lod?TOP:0)
 if(lod)return
 shell(m,px,pz,width+.071,1.55,.44,3,y+.969,y+1.042,c.light,MAT.LAMP)
 shell(m,px,pz,width+.155,1.636,.47,4,y+1.042,y+1.141,timber?0x945733:c.body,0,BOTH,0,1,.84,timber?0xab6c45:0x88868b)
 const panel=new Face(m,px,y,pz+.751)
 for(let k=-4;k<=4;k++)panel.panel(k*1.115,.527,.016,1.07,.648,timber?walnut:shade(c.frame,1.39))
 trimLight(panel,0,.17,.028,10.96,c.body)
 if(room.type==='radio')return
 // Mechanical till and receipt slot. The display is angled towards the door.
 m.box(px,y+1.26,pz,1.08,.241,.82,black)
 m.box(px,y+1.55,pz-.067,.967,.362,.67,0x67696e,0,-.17)
 panel.panel(0,1.581,-.416,.689,.215,0x202637)
 for(let k=-2;k<=2;k++)panel.panel(k*.118,1.573,-.399,.077,.094,0x61e2ac,MAT.GLOW)
 panel.panel(0,1.28,-.307,.65,.046,0x898581)
 panel.label(-2.87,.585,.046,2.42,.55,room.type==='arcade'?46:b.mark)
 return {px,pz}
}


function record(f,u,v,t,r,accent){
 f.medallion(u,v,t,r*2,r*2,black,0,0,24)
 f.medallion(u,v,t+.015,r*1.69,r*1.69,0x405269,0,.948)
 f.medallion(u,v,t+.021,r*.71,r*.71,accent)
 f.medallion(u,v,t+.032,r*.17,r*.17,ivory,0,0,8)
}
function speaker(f,u,v){
 f.plate(u,v,.049,1.31,2.1,.263,black)
 for(const i of [0,1]){
   const y=v-.32+i*.91,w=i?.49:1.04
   f.medallion(u,y,.349,w,w,0x57616a)
   f.medallion(u,y,.367,w*.86,w*.86,0x0b121e)
   f.medallion(u,y,.381,w*.39,w*.39,0x30374a,0,0,10)
 }
}

function decks(m,x,y,z){
 for(const s of sides){
   const X=x+s*1.26
   m.box(X,y+.061,z,1.24,.12,1.16,0x202534)
   disc(m,X,y+.132,z,.531,0xbab9aa)
   disc(m,X,y+.144,z,.491,0x111728)
   disc(m,X,y+.153,z,.409,0x4c5566,0,.393)
   disc(m,X,y+.158,z,.17,s<0?red:amber,0,0,16)
   m.tube([X,y+.16,z],[X,y+.218,z],.034,6,ivory,MAT.METAL)
   const a=[X+.46*s,y+.22,z-.39],b=[X+.21*s,y+.186,z+.22]
   m.tube([a[0],y+.121,a[2]],a,.077,7,0x687686,MAT.METAL)
   m.tube(a,b,.027,6,ivory,MAT.METAL)
   m.box(...b,.084,.093,.132,red)
 }
 // Eight channels with a dark slot, plastic fader and backlit cue pads.
 m.box(x,y+.059,z,1.19,.12,1.17,0x4c535d)
 for(let i=0;i<8;i++){
   const X=x+(i-3.5)*.136
   flat(m,X,y+.124,z-.19,.033,.534,black)
   m.box(X,y+.146,z-.33+.075*((i*3)%5),.091,.049,.067,ivory)
   for(let j=0;j<3;j++)flat(m,X,y+.127,z+.14+j*.134,.09,.079,j===0?red:j===1?aqua:amber,MAT.LAMP)
 }
 // Balanced microphone boom to the right of the presenter, leaving the
 // sight line from the door and the player's side of the console clear.
 const foot=[x+.86,y,z+.647],hinge=[x+.86,y+.92,z+.647]
 const tip=[x+.31,y+.566,z-.386]
 m.tube(foot,hinge,.032,7,black)
 m.tube(hinge,tip,.024,7,black)
 m.tube(tip,[tip[0]-.06,tip[1]-.02,tip[2]-.14],.067,8,0x9c9b95,MAT.METAL,.078)
 m.ellipsoid([tip[0]-.09,tip[1]-.03,tip[2]-.156],[.096,.09,.129],8,5,black)
}

function reelDeck(m,x,y,z){
 const f=new Face(m,x,y,z)
 m.box(x,y+.566,z-.222,2.27,1.123,.447,0xc0ad8e)
 f.panel(0,.438,.019,2.14,.795,0x3c4652)
 for(const s of sides){
   const u=s*.571
   f.medallion(u,.829,.055,.9,.9,black,0,0,20)
   f.medallion(u,.829,.073,.77,.77,0xa9aeb0,MAT.GLOSS,0,20)
   for(let i=0;i<3;i++){
     const a=TAU*i/3+.27*s
     f.medallion(u+.21*Math.cos(a),.829+.21*Math.sin(a),.09,.18,.18,0x302a34,0,0,8)
   }
   f.medallion(u,.829,.098,.12,.12,0x222531,0,0,8)
   f.panel(u,.228,.052,.56,.211,0xffcd6c,MAT.LAMP)
   for(let j=-1;j<=1;j++)f.panel(u+j*.092,.249,.071,.016,.105,ink)
 }
 f.panel(0,.498,.102,.41,.13,black)
}

// Solara FM, the permanent story studio. Presenter (429.8,306.78), listener
// (429.8,310.4). The circular recording rug at (420,316) is fully walkable.
function studio(m,b,c,rear){
 const {x,y,z,w,d}=b
 const f=rear
 // Soft acoustic slats around a brushed metal and enamel station badge.
 for(let i=-18;i<=18;i++){
   const u=i*1.215,h=3.91-.58*Math.abs(Math.sin(i*.95))
   f.plate(u,2.63,.036,1.148,h,.074,Math.abs(i)%2?0x4c5363:0x364459)
 }
 f.plate(0,2.77,.111,13.65,3.8,.135,0x14283a)
 f.medallion(0,2.75,.268,4.83,4.83,0xc55a48,0,0,28)
 f.medallion(0,2.75,.293,4.44,4.44,0xff9764,MAT.LAMP,.971,28)
 for(let i=-2;i<=2;i++)f.panel(0,2.745+i*.69,.315,5.067,.132,0x14283a)
 f.panel(0,2.85,.347,13.21,1.99,0x14283a)
 neon(f,'SOLARA FM',0,2.85,.378,11.44,1.24,aqua,false,.126)
 for(const s of sides){
   trimLight(f,s*4.29,1.373,.337,4.1,amber)
   speaker(f,s*7.84,2.633)
   for(let i=0;i<25;i++){
     const u=s*(9.25+i*.514),v=2.533
     const height=.34+2.32*(.5+.5*Math.sin(i*.975+s*.05))*(.8+.2*Math.cos(i*.48))
     f.panel(u,v,.161,.27,height,i%4===0?0xffbe63:c.light,MAT.LAMP)
     f.panel(u,v+height*.5+.15,.174,.26,.139,0xe36151,MAT.GLOW)
   }
   const side=new Face(m,x+s*(w*.5-.225),y,z,-s,'x')
   for(let k=-2;k<=2;k++){
     const u=k*4.64
     side.plate(u,2.63,.029,3.689,3.469,.08,0x695143)
     side.panel(u,2.63,.152,3.351,3.135,0xaa9575)
     record(side,u,2.774,.177,1.2,k%2?red:amber)
     side.panel(u,1.374,.181,1.14,.18,bronze,MAT.METAL)
   }
 }
 // The groove and centre label are inlays. Only the thin outer perimeter
 // light is emissive, keeping skin tones readable during the dialogue.
 disc(m,x,y+.059,z+2,5.66,0x182439,0,0,44)
 disc(m,x,y+.065,z+2,5.29,aqua,MAT.LAMP,5.224,44)
 disc(m,x,y+.067,z+2,4.77,0x445162,0,4.694,40)
 disc(m,x,y+.066,z+2,2.19,0xb94f42,0,0,32)
 disc(m,x,y+.072,z+2,.49,0xddd4bd,0,0,16)
 disc(m,x,y+4.837,z+2,5.137,black,0,4.406,40)
 disc(m,x,y+4.81,z+2,4.85,0xf5c584,MAT.GLOW,4.59,40)
 for(const s of sides){
   for(const a of sides)m.tube([x+s*3.35,y+4.834,z+2+a*3.35],[x+s*3.35,y+5.23,z+2+a*3.35],.052,5,black,0,.052,false)
 }
 const px=x+9.8,pz=z-d*.21
 decks(m,px,y+1.144,pz)
 reelDeck(m,x+15.35,y+1.147,pz+.31)
 const desk=new Face(m,px,y,pz+.75)
 desk.plate(0,.544,.041,2.41,.664,.076,black)
 neon(desk,'LIVE',0,.544,.141,1.772,.388,0xff5143,false,.145)
}


function garage(m,b,c,rear){
 const {x,y,z,w,d,room}=b
 const showroom=room.type==='dealer'
 const brand=b.mark===4?'CORSA':''
 rear.plate(0,2.788,.025,13.4,3.54,.131,c.frame)
 if(brand)neon(rear,brand,0,2.877,.217,9.98,1.882,amber,false,.147)
 else rear.label(0,2.811,.211,11.44,2.85,b.mark)
 for(const s of sides){
   const f=new Face(m,x+s*(w*.5-.225),y,z,-s,'x')
   if(showroom){
     f.plate(0,2.655,.027,19.1,3.871,.123,c.frame)
     f.label(0,2.743,.18,12.4,2.996,b.mark)
     for(let i=0;i<5;i++){
       const u=(i-2)*3.93
       f.medallion(u,1.169,.184,.65,.65,screens[(i+(s>0?1:0))%6],MAT.GLOSS)
     }
   }else{
     // Recessed red tool cabinets, inset rollers and wall-mounted wheels.
     for(let k=0;k<4;k++){
       const u=(k-1.5)*5.84
       f.plate(u,1.189,.028,5.57,2.149,.199,red)
       for(let j=0;j<5;j++){
         const v=.423+j*.364
         f.panel(u,v,.249,5.323,.309,shade(red,.85))
         f.panel(u,v+.06,.273,1.54,.057,0x959b9e,MAT.METAL)
       }
       f.medallion(u,3.607,.121,2.25,2.25,black,0,0,16)
       f.medallion(u,3.607,.154,1.517,1.517,0x8e969c,MAT.METAL,0,16)
       f.medallion(u,3.607,.166,1.236,1.236,0x3e4555,0,0,14)
       f.medallion(u,3.607,.19,.516,.516,0x9ca5ab,MAT.METAL,0,9)
     }
   }
   const u=s*14.77
   rear.plate(u,2.698,.036,14.67,4.35,.124,shade(c.frame,1.44))
   rear.label(u,3.183,.201,8.77,2.082,showroom?7:s>0?49:4)
   if(!showroom)checker(rear,u,1.229,.203,14.14,.912,25,ivory,black)
   // Keep the 11 m vehicle aperture clear, with the lift retracted into the
   // ceiling. Painted service rails do not intersect wheels or character feet.
   flat(m,x+s*2.569,y+.061,z,.159,d-.62,c.light)
   for(let j=0;j<12;j++)flat(m,x+s*2.978,y+.067,z-10.95+j*2,.68,.204,ivory)
   m.box(x+s*4.273,y+4.881,z,.263,.317,d-.58,c.body)
   flat(m,x+s*4.273,y+4.713,z,.109,d-.886,c.light,MAT.GLOW)
 }
 if(!showroom){
   // A spanner and a brake disc on the workbench, clear of the main aisle.
   const cx=x+w*.25-3.68,cz=z-d*.21
   disc(m,cx,y+1.153,cz,.584,black,0,0,22)
   disc(m,cx,y+1.159,cz,.458,0xa9aeb3,MAT.METAL,.238,22)
   m.box(cx+1.382,y+1.18,cz,.191,.076,.785,0x9fa6aa,MAT.METAL,0,.47)
   disc(m,cx+1.56,y+1.218,cz+.34,.186,0x959ca0,MAT.METAL,.098,10)
 }
}

function shelving(f,u,width,seed,books){
 const rng=random(seed)
 f.plate(u,2.443,.025,width,3.59,.061,0x795341)
 const n=books?9:6,step=(width-.29)/n
 for(let row=0;row<4;row++){
   const shelf=.849+row*.846
   f.plate(u,shelf,.061,width,.121,.22,0xc18955)
   for(let i=0;i<n;i++){
     const x=u+(i+.5-n*.5)*step,h=books?rng(.526,.746):rng(.416,.691)
     f.panel(x,shelf+.061+h*.5,.136,step*rng(.74,.97),h,rng.pick(screens))
     f.panel(x,shelf+.148+h*.41,.153,step*.41,.087,ivory)
   }
 }
}

function market(m,b,c,rear){
 const {x,y,z,w,room,seed}=b
 const coffee=room.type==='cafe'
 rear.plate(0,2.749,.022,14.364,3.9,.127,c.frame)
 rear.label(0,2.809,.213,11.91,2.872,b.mark)
 for(const s of sides){
   const side=new Face(m,x+s*(w*.5-.225),y,z,-s,'x')
   shelving(rear,s*15.42,11.837,seed+s*.69,!coffee)
   if(coffee){
     for(let j=-1;j<=1;j++){
       const u=j*7.88
       side.panel(u,2.65,.039,6.76,3.65,0xac754f)
       side.panel(u,2.65,.065,6.29,3.22,0xffddb4)
       side.label(u,2.65,.087,5.82,1.52,[24,30,62][j+1])
     }
   }else for(let j=-1;j<=1;j++)shelving(side,j*7.68,6.72,seed+j*.33+s*.235,false)
 }
 const px=x+w*.25,pz=z-b.d*.21
 if(coffee){
   // Suspended brass shades and an espresso machine with a row of cups.
   for(let k=-2;k<=2;k++){
     const cx=px+k*2.32
     m.tube([cx,y+4.487,pz],[cx,y+5.25,pz],.037,5,black,0,.037,false)
     m.tube([cx,y+4.136,pz],[cx,y+4.514,pz],.55,11,bronze,MAT.METAL,.185,false)
     disc(m,cx,y+4.132,pz,.544,0xffbf73,MAT.GLOW,0,12)
   }
   const stage=new Face(m,px,y,pz)
   stage.plate(-3.61,1.721,-.46,2.315,1.157,.882,c.body)
   stage.panel(-3.61,1.568,.461,1.917,.561,black)
   for(let i=0;i<3;i++){
     const u=-4.231+i*.609
     m.tube([px+u,y+1.295,pz+.539],[px+u,y+1.554,pz+.539],.113,8,ivory,0,.16)
     stage.plate(u,1.821,.468,.14,.184,.162,0x9e9a94,MAT.METAL)
   }
   for(let i=0;i<3;i++){
     const cx=px+1.964+i*.886
     disc(m,cx,y+1.162,pz,.379,ivory,0,0,12)
     m.tube([cx,y+1.16,pz],[cx,y+1.487,pz],.154,8,ivory,0,.192)
     disc(m,cx,y+1.491,pz,.164,0x533321,0,0,10)
   }
 }else{
   for(let i=0;i<8;i++){
     const cx=px+1.52+i*.523
     m.box(cx,y+1.436,pz,.437,.59,.56,screens[i%screens.length])
   }
 }
}

function vault(m,b,c,rear){
 const {x,y,z,w}=b
 rear.plate(0,2.629,.032,5.36,5.12,.129,0x464e56)
 rear.medallion(0,2.629,.159,4.51,4.51,c.frame,0,0,32)
 rear.medallion(0,2.629,.183,4.27,4.27,bronze,MAT.METAL,.855,32)
 rear.medallion(0,2.629,.205,3.37,3.37,0x536275,MAT.METAL,0,32)
 rear.medallion(0,2.629,.236,1.609,1.609,bronze,MAT.METAL,.83,24)
 rear.medallion(0,2.629,.251,.384,.384,bronze,MAT.METAL)
 for(let k=0;k<12;k++){
   const a=TAU*k/12
   rear.medallion(1.59*Math.cos(a),2.629+1.59*Math.sin(a),.258,.138,.138,black,0,0,6)
 }
 for(const s of sides){
   const f=new Face(m,x+s*(w*.5-.225),y,z,-s,'x')
   f.label(0,2.899,.163,11.66,2.81,b.mark)
   for(let i=0;i<9;i++){
     const u=s*(5.17+i*1.94)
     for(let j=0;j<4;j++){
       const v=1.297+j*.916
       rear.panel(u,v,.066,1.851,.834,c.frame)
       rear.panel(u,v,.082,.578,.132,bronze,MAT.METAL)
     }
   }
 }
}

function arcadeHall(m,b,c,rear){
 const {x,y,z,w}=b
 rear.plate(0,2.65,.059,12.64,3.82,.149,black)
 neon(rear,'ARCADE',0,2.626,.271,10.821,1.962,c.light,false,.13)
 const rng=random(b.seed)
 for(const s of sides){
   const side=new Face(m,x+s*(w*.5-.225),y,z,-s,'x')
   side.medallion(0,2.676,.064,4.33,4.33,0xeb7257,MAT.GLOW,0,24)
   for(let k=0;k<7;k++)side.panel(0,2.89-.29*k,.083,4.49,.048+.023*k,black)
   for(let j=-21;j<=21;j++){
     const u=j*.56,h=rng(.477,2.523)*(.49+.51*Math.min(1,Math.abs(j*.136)))
     side.panel(u,h*.5+.44,.114,.522,h,black)
     side.panel(u,h+.457,.123,.493,.103,j%3?c.light:aqua,MAT.LAMP)
   }
   for(let j=0;j<6;j++){
     const u=s*(8.16+j*2.544)
     rear.panel(u,2.6,.129,1.98,3.912,shade(c.body,.71))
     rear.medallion(u,3.135,.19,1.338,1.338,j%2?aqua:c.light,MAT.LAMP,.74,8)
     trimLight(rear,u,1.74,.166,1.528,c.light)
   }
   for(let j=0;j<4;j++){
     const run=j*4.267+1.407
     flat(m,x+s*run,y+.062,z,.094,22.17,aqua,MAT.LAMP)
   }
 }
 for(let k=-3;k<=3;k++)flat(m,x,y+.069,z+k*3.294,28.456,.077,c.light,MAT.LAMP)
}

export function service(m,b,lod){
 const c=venues[b.room.type]
 if(lod===2){
   shell(m,b.x,b.z,b.w,b.d,0,0,b.y-.32,b.y+b.h,c.wall,MAT.FACADE,TOP,4.21)
   return
 }
 roomShell(m,b,lod,c)
 facade(m,b,lod,c)
 counter(m,b,lod,c)
 if(lod===1)return
 interior(m,b,c)
 const rear=new Face(m,b.x,b.y,b.z-b.d*.5+.23)
 switch(b.room.type){
   case 'radio':studio(m,b,c,rear);break
   case 'garage':case 'dealer':garage(m,b,c,rear);break
   case 'arcade':arcadeHall(m,b,c,rear);break
   case 'bank':vault(m,b,c,rear);break
   default:market(m,b,c,rear)
 }
}

