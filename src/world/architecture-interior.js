import {MAT} from '../core/mesh.js'
import {clamp,mixColor,shade,random} from '../core/math.js'
import {Face,ivory,bronze,shell,disc,flat,TOP,BOTH} from './architecture-forms.js'

const sides=[-1,1]
const covers=[0xd97c5d,0x337f72,0x315173,0xdfb66f,0xa7546a,0x66527e]
const black=0x232934

// Bake bounce and contact shade once during chunk generation. Irregular
// sampling at the edges keeps the falloff at the skirting short without
// a screen-space pass or lightmap texture on integrated GPUs.
export function litFloor(m,b,c){
 const {x,y,z,w,d,room,furniture}=b
 const audio=room.type==='radio'||room.type==='arcade'
 const mat=audio?0:room.type==='garage'?MAT.CEMENT:MAT.TILE
 const objects=[...furniture,{x:w*.25,z:-d*.21,w:w*.26,d:1.5}]
 const cols=23,rows=15,count=cols+1
 const sample=(i,n,span)=>i===0?-span*.5:i===n?span*.5:(i-n*.5)*(span-2.24)/(n-2)
 for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
   const u=sample(col,cols,w),v=sample(row,rows,d)
   let reach=Math.min(w*.5-Math.abs(u),d*.5-Math.abs(v))
   for(const obj of objects){
     reach=Math.min(reach,Math.max(Math.abs(obj.x-u)-obj.w*.5,Math.abs(obj.z-v)-obj.d*.5))
   }
   const occlusion=.61+.39*clamp(reach*.74)
   const spot=Math.max(0,1-Math.abs(v-Math.round(v/8.23)*8.23)*.241)
   const light=spot*clamp(1.46-Math.abs(Math.abs(u)-13.4)*.126)
   const day=clamp(1-Math.abs(u)/b.gap)*clamp((v-4)/8)
   const tint=mixColor(c.floor,audio?0x619cbd:0xffe6bc,.23*light+day*.23)
   const color=shade(tint,occlusion*(.89+.14*light+.19*day))
   const k=m.vert(x+u,y+.05,z+v,0,1,0,color,mat,0,0,.81+.19*occlusion)
   if(row&&col)m.index(k-count-1,k-1,k).index(k-count-1,k,k-count)
 }
}

function palm(m,x,y,z,height,rng){
 const h=y+height
 m.tube([x,y+.05,z],[x,h,z],.361,10,0xa96247,MAT.STUCCO,.515,false)
 m.tube([x,h-.174,z],[x,h,z],.526,10,0xd78e58,MAT.STUCCO,.534,false)
 disc(m,x,h,z,.534,0x453e30,0,0,10)
 for(let j=0;j<12;j++){
   const a=j*2.39996,dx=Math.sin(a),dz=Math.cos(a)
   const length=rng(.6,1.05),lift=rng(.739,1.71)
   const color=rng.pick([0x3e8b6d,0x6a925b,0x31735e,0x5ca273])
   const p=[x+dx*.13,h-.037,z+dz*.13]
   const mid=[x+dx*length*.44,h+lift*.77,z+dz*length*.44]
   const tip=[x+dx*length,h+lift*.56,z+dz*length]
   for(const side of sides){
     const edge=[mid[0]+side*dz*.169,mid[1]-.116,mid[2]-side*dx*.169]
     m.tri(p,edge,mid,color,MAT.LEAF)
     m.tri(mid,edge,tip,shade(color,1.17),MAT.LEAF)
   }
 }
}

function sofa(m,x,y,z,item,c,radio){
 const {w,d,h,face,bottom}=item
 const leather=radio?0x91452d:c.body
 if(item.kind==='seat'){
   shell(m,x,z,w-.19,d-.132,.14,1,y+.051,y+.336,shade(c.frame,.61))
   shell(m,x,z,w,d,.19,2,y+.313,y+h,leather,0,TOP,0,1,.76,shade(leather,1.16),0)
   const front=new Face(m,x,y,z+face*d*.5,face)
   front.panel(0,.481,.024,w-.38,.027,ivory)
 }else{
   shell(m,x,z,w,d,.077,1,y+bottom,y+h,leather,0,TOP,0,1,.81,shade(leather,1.14),0)
   const f=new Face(m,x,y,z+d*.5*face,face)
   for(let j=-2;j<=2;j++)f.panel(j*w*.167,.834,.009,.038,.462,shade(leather,.72))
 }
}

function coffee(m,x,y,z){
 disc(m,x,y+.006,z,.198,ivory,0,0,12)
 m.tube([x,y+.012,z],[x,y+.227,z],.088,9,0xf6e0bf,0,.136,false)
 disc(m,x,y+.231,z,.136,0x3e2118,0,0,10)
}

function table(m,x,y,z,item,c,radio){
 const {w,d,h}=item,top=y+h
 for(const s of sides){
   const u=x+s*w*.333
   m.tube([u,y+.062,z],[u,top-.12,z],.113,7,c.frame,MAT.METAL,.078,false)
   disc(m,u,y+.066,z,.419,black,0,0,10)
 }
 shell(m,x,z,w,d,.27,2,top-.14,top,bronze,0,BOTH,0,1,.71,radio?0xa06448:0xedcc9a,0)
 coffee(m,x-w*.29,top,z-.27)
 if(radio){
   m.box(x+.461,top+.035,z,.83,.068,.554,black)
   flat(m,x+.461,top+.074,z,.77,.482,ivory)
   for(const s of sides)disc(m,x+.46+s*.186,top+.085,z,.099,black,0,0,10)
 }else{
   coffee(m,x+w*.31,top,z+.29)
   m.tube([x,top-.017,z],[x,top+.257,z],.139,7,c.body,MAT.GLOSS,.081)
   for(const sign of sides)m.tube([x,top+.24,z],[x+sign*.137,top+.51,z],.021,5,0x387454)
   m.ellipsoid([x,top+.513,z],[.223,.116,.099],7,4,0xe77862)
 }
}

function recordCrate(m,x,y,z,item,c,rng){
 const {w,d,h}=item
 shell(m,x,z,w,d,.117,2,y+.062,y+h,0x774537,0,TOP,0,1,.86,c.frame,0)
 for(const s of sides){
   const f=new Face(m,x,y,z+s*d*.5,s)
   f.panel(0,.611,.023,w-.27,.866,black)
   for(let i=0;i<20;i++)f.panel((i-9.5)*.136,.632,.039,.115,rng(.64,.79),rng.pick(covers))
   f.label(0,.632,.084,1.38,.35,18)
 }
 for(let i=-1;i<=1;i++){
   const u=x+i*.876
   m.box(u,y+h+.276,z,.758,.593,.349,rng.pick(covers),0,-.196)
   const f=new Face(m,u,y+h,z)
   f.medallion(0,.32,.256,.467,.467,black,0,0,10)
   f.medallion(0,.32,.269,.148,.148,c.light,0,0,8)
 }
}

function display(m,x,y,z,item,c,rng){
 const {w,d,h}=item,long=d>w
 const span=long?d:w
 shell(m,x,z,w,d,.11,1,y+.053,y+h,c.frame,0,TOP,0,1,.81,0xd6ac7d,0)
 const count=Math.floor(span/.8)
 for(const s of sides){
   const f=long?new Face(m,x+s*w*.5,y,z,s,'x'):new Face(m,x,y,z+s*d*.5,s)
   const step=(span-.29)/count
   for(let j=0;j<3;j++){
     const a=.179+j*.47
     f.panel(0,a,.017,span-.211,.067,ivory)
     for(let i=0;i<count;i++){
       const q=step*(i+.5-count*.5)
       f.panel(q,a+.241,.054,step-.052,.371,rng.pick(covers))
       f.panel(q,a+.27,.069,step*.526,.08,ivory)
     }
   }
 }
 for(let i=-1;i<=1;i++){
   const a=long?x:x+i*1.666,b=long?z+i*1.666:z
   m.box(a,y+h+.137,b,1.19,.27,.87,rng.pick(covers))
 }
}

function tools(m,x,y,z,item,c){
 const {w,d,h}=item
 shell(m,x,z,w,d,.11,1,y+.05,y+h,c.body,0,TOP,0,1,.83,0x81909c,MAT.METAL)
 for(const s of sides){
   const f=new Face(m,x,y,z+s*d*.5,s)
   for(let j=0;j<4;j++){
     f.panel(0,.236+j*.224,.02,w-.32,.193,0x923c37)
     f.panel(0,.263+j*.224,.042,1.117,.05,ivory,MAT.METAL)
   }
 }
 const top=y+h
 for(const s of sides){
   const u=x+s*w*.254
   if(item.kind==='bench'){
     m.tube([u,top-.018,z],[u,top+.269,z],.657,14,black,MAT.RUBBER,.647)
     disc(m,u,top+.276,z,.476,0x858b8a,MAT.METAL,0,14)
     disc(m,u,top+.287,z,.214,black,0,0,10)
   }else{
     m.box(u,top+.197,z,1.042,.388,.75,c.frame)
     m.box(u,top+.38,z,1.095,.055,.793,bronze)
   }
 }
}

export function interior(m,b,c){
 const rng=random(b.seed),radio=b.room.type==='radio'
 for(const piece of b.furniture){
   const x=b.x+piece.x,z=b.z+piece.z,y=b.y
   switch(piece.kind){
     case 'palm':palm(m,x,y,z,piece.h,rng);break
     case 'seat':case 'back':sofa(m,x,y,z,piece,c,radio);break
     case 'table':table(m,x,y,z,piece,c,radio);break
     case 'records':recordCrate(m,x,y,z,piece,c,rng);break
     case 'shelf':display(m,x,y,z,piece,c,rng);break
     case 'bench':case 'tools':tools(m,x,y,z,piece,c);break
   }
 }
}

