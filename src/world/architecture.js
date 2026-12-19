import {MAT} from '../core/mesh.js'
import {clamp,lerp,shade,random,PI,TAU} from '../core/math.js'
import {labelUV} from '../assets/labels.js'
const tileWhite=0xf2e5d6,metal=0x5c6474,glass=0x284363,dark=0x233145
const neon=[0xff5467,0x33e7dd,0xffcd6c,0x4abeee,0x39e3de,0xff604f,0xdd8af9]
export function sign(m,x,y,z,width,height,number,face=1,axis='z',tint=0xffffff){
 const a=width*.5*face,b=height*.5
 if(axis==='z')m.quad([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],tint,21,labelUV(number))
 else m.quad([x,y-b,z+a],[x,y-b,z-a],[x,y+b,z-a],[x,y+b,z+a],tint,21,labelUV(number))
}
function panels(m,x,y,z,w,d,h,col,mat,sw=2.7,sh=3.45){
  const pt=[[w*.5,d*.5],[w*.5,-d*.5],[-w*.5,-d*.5],[-w*.5,d*.5]]
  const rows=Math.max(1,Math.round(h/sh))
  for(let i=0;i<4;i++){
    const [a,b]=pt[i],[c,e]=pt[(i+1)%4]
    const columns=Math.max(1,Math.round((i%2?w:d)/sw))
    m.quad([x+a,y,z+b],[x+c,y,z+e],[x+c,y+h,z+e],[x+a,y+h,z+b],col,mat,[[0,rows],[columns,rows],[columns,0],[0,0]],undefined,[.68,.68,1,1])
  }
  m.quad([x-w*.5,y+h,z+d*.5],[x+w*.5,y+h,z+d*.5],[x+w*.5,y+h,z-d*.5],[x-w*.5,y+h,z-d*.5],shade(col,.82),26)
}
function floorTrim(m,x,y,z,w,d,col,lip=.25,height=.3,mat=0){
  m.box(x,y,z,w+lip*2,height,d+lip*2,col,mat)
}
function villa(m,b,lod){
 const {x,y,z,w,d,h,color,seed,side}=b
 const s=seed>.43,top=y+h,facade=z+d*.5*side
 panels(m,x,y-.41,z,w,d,h+.41,color,MAT.FACADE,4,h<6?5:3.85)
 const left=x-w*.5-.4,right=x+w*.5+.4,front=z+d*.5+.46,back=z-d*.5-.46
 const roof=seed>.59?0xab5e4d:seed>.25?0xa16856:0x55647c
 if(s){
   const ridge=top+Math.min(3.9,w*.14)
   const topL=[x-w*.29,ridge,z],topR=[x+w*.29,ridge,z]
   m.quad([left,top,front],[right,top,front],topR,topL,roof,29)
   m.quad([right,top,back],[left,top,back],topL,topR,roof,29)
   m.tri([right,top,front],[right,top,back],topR,roof,29)
   m.tri([left,top,back],[left,top,front],topL,roof,29)
 }else floorTrim(m,x,top,z,w,d,tileWhite,.55,.44)
 if(lod>=2)return
 floorTrim(m,x,y+.12,z,w,d,shade(color,.62),.1,.4)
 if(h>6)floorTrim(m,x,y+h*.51,z,w,d,tileWhite,.45,.32)
 m.box(x,y+1.55,facade,2.1,3.06,.62,0x544143)
 m.box(x+w*.3,y+1.53,facade,w*.31,3.09,.55,0xd1c0ae,27)
 m.box(x+w*.155,y+3.26,facade+side*.83,w*.67,.32,2.25,tileWhite)
 if(lod>0)return
 for(let j=0;j<4;j++)m.box(x+w*.3,y+.56+j*.66,facade+side*.3,w*.31,.07,.07,0x9b9792)
 m.box(x+.7,y+1.51,facade+side*.35,.14,.45,.1,0xc0ad8e,2)
 m.box(x,y+1.94,facade+side*.33,1.35,.72,.08,glass,3)
 for(let i=0;i<3;i++)m.box(x,y+.12+.12*i,facade+side*(1.9-.47*i),3.7,.24,.53,0xe6dbce,26)
 if(seed<.7)m.box(x-w*.27,top+.6,z+.23*d,1.24,2.8,1.05,shade(color,.73),28)
}
function warehouse(m,b,lod){
 const {x,y,z,w,d,h,color,mark,side}=b
 m.box(x,y+h*.47-.43,z,w,h*.98+1.4,d,color,27)
 floorTrim(m,x,y+h,z,w,d,0x737e89,1,.65,2)
 if(lod===2)return
 for(const q of [-1,1]){
  const face=z+q*(d*.5+.075)
  const doors=Math.floor(w/18)
  for(let i=0;i<doors;i++){
   const cx=x+(i-(doors-1)*.5)*15
   m.box(cx,y+3.35,face,10.5,6.7,.4,0x455366,2)
   if(lod===0)for(let k=1;k<7;k++)m.box(cx,y+.9*k,face+q*.22,10.1,.065,.09,0x8594a2,2)
  }
  if(h>10)sign(m,x,y+h-4.1,face+.25*q,w*.21,4.6,mark,q)
 }
 if(lod===0){
   for(let i=-1;i<=1;i++)m.box(x+i*w*.28,y+h+.55,z,2.3,.57,d-.6,0xb1c3c6,3)
   for(const q of [-1,1])for(let i=0;i<6;i++)m.box(x+q*w*.5,y+h*.5,z+(i-2.5)*d*.189,.66,h,.44,0x5e7180,2)
 }
}
function service(m,b,lod){
 const {x,y,z,w,d,h,color,room,mark,gap}=b
 const top=y+5.25,front=z+d*.5,back=z-d*.5
 const a=neon[mark%neon.length]
 if(lod===2){panels(m,x,y,z,w,d,h,color,20);return}
 m.box(x,y+.012,z,w,.06,d,0xc3b7ab,29)
 m.box(x,y+2.7,back,w,5.4,.51,color,27)
 for(const s of [-1,1]){
   m.box(x+w*.5*s,y+2.7,z,.5,5.4,d,color,27)
   const wx=(w-gap)*.5,px=x+(w+gap)*.25*s
   m.box(px,y+2.66,front,wx,5.3,.48,room.type==='garage'?shade(color,.85):glass,room.type==='garage'?27:3)
   m.box(x+(gap*.5+.13)*s,y+2.65,front,.42,5.3,.78,a,5)
   m.box(px,y+.6,front,wx,1.2,.72,color)
   if(lod===0)for(let k=-2;k<=2;k++)m.box(px+k*wx*.18,y+2.6,front,.13,5.2,.58,tileWhite)
 }
 m.box(x,top+(h-5.25)*.5,z,w+.25,h-5.25,d+.25,color,27)
 floorTrim(m,x,y+h,z,w,d,0xf5ebdf,.7,.53)
 m.box(x,top-.2,front+1,w+.8,.48,3.4,0x253850)
 m.box(x,top-.22,front+2.74,w+.8,.25,.08,a,4)
 m.box(x,top+1.3,front+.8,14.4,3.7,.68,dark)
 sign(m,x,top+1.3,front+1.16,14,3.45,mark)
 if(lod===1)return
 const counterY=y+1.12
 m.box(x+w*.25,y+.53,z-d*.21,w*.26,1.07,1.5,dark)
 m.box(x+w*.25,counterY,z-d*.21,w*.26+.14,.12,1.65,a,5)
 m.box(x+w*.22,y+1.48,z-d*.21,.92,.72,.3,metal,2)
 m.box(x+w*.22,y+1.48,z-d*.21+.16,.79,.59,.04,0x70dbcc,4)
 sign(m,x,y+2.9,back+.28,12,3,mark)
 const rng=random(b.seed)
 for(const side of [-1,1])for(let k=0;k<4;k++){
   m.box(x+w*.24*side,top-.07,z-9+k*6,7,.1,.52,0xffe6af,4)
   m.box(x+w*.47*side,y+.2,z-9+k*5,1.5,.4,4.85,dark)
   if(room.type==='shop'||room.type==='cafe'||room.type==='garage'){
    for(let i=0;i<3;i++){
     m.box(x+w*.47*side,y+1+i*.7,z-9+k*5,1.34,.1,4.78,metal,2)
     for(let j=0;j<5;j++)m.box(x+w*.47*side,y+1.31+i*.7,z-11+k*5+j*.87,.77,.48,.69,rng.pick(neon))
    }
   }
 }
 if(room.type==='garage'||room.type==='dealer'){
    for(const s of [-1,1]){
     m.box(x+2.6*s,y+.063,z+.7,.15,.035,d-.7,0xffc936,18)
     m.box(x+3.5*s,y+2.2,z,1,4.4,1,0x2d687c,2)
     m.box(x+3.5*s,y+.45,z,.86,.27,3,0xf5ad37)
    }
 }else{
   m.box(x-5,y+.055,z+5.5,15,.029,7,0x306078,11)
   if(room.type==='radio')for(let k=-3;k<=3;k++)m.box(x-12+k*1.11,y+1.8,back+.75,.87,rng(1,3.55),.5,a,4)
 }
}
function highrise(m,b,lod){
 const {x,y,z,w,d,h,color,style,mark,seed,side}=b
 const top=y+h,front=z+side*d*.5,accent=neon[mark%neon.length]
 const isTower=['spire','glass','tower'].includes(style),deco=style==='deco',hotel=style==='hotel'
 const lobby=style==='shop'?h*.69:Math.min(5,h*.47)
 const setback=isTower?1.12:.17
 const mat=isTower?19:20
 const body=style==='brick'?0xb9806d:color
 if(lod===2){
   panels(m,x,y-.42,z,w,d,h+.42,body,mat,isTower?2.45:3.72)
 }else{
   panels(m,x,y-.24,z,w,d,lobby+.24,shade(color,.72),19,2.7,lobby)
   panels(m,x,y+lobby,z,w-setback,d-setback,h-lobby,body,mat,isTower?2.45:3.72)
   floorTrim(m,x,y+lobby,z,w,d,shade(color,1.02),.72,.54)
   floorTrim(m,x,top,z,w-setback,d-setback,shade(color,.81),.4,.57)
   if(isTower){
     for(const i of [-1,1])for(const j of [-1,1])m.box(x+(w-setback-1.11)*i*.5,y+h*.5,z+(d-setback-1.11)*j*.5,1.68,h,1.68,color,2)
   }
   if(hotel||deco){
      const floors=Math.floor((h-lobby)/3.72)
      for(let i=0;i<floors;i++){
        if(lod===1&&i%3!==0)continue
        const height=y+lobby+(h-lobby)*(i+1)/(floors+1)
        if(deco)floorTrim(m,x,height,z,w,d,tileWhite,.47,.29)
        else{
          m.box(x,height,front+side*.64,w*.87,.26,1.89,tileWhite)
          if(lod===0){
            m.box(x,height+.58,front+side*1.46,w*.87,.86,.107,0x628ea1,3)
            for(const sign of [-1,1])m.box(x+sign*w*.43,height+.54,front+side*.74,.22,1.08,1.68,color)
          }
        }
      }
   }
   // Keep the cadence of the bays aligned with the procedural facade UVs.
   if(lod===0 && h>lobby+3){
     const rows=Math.max(1,Math.round((h-lobby)/3.45)),bay=(h-lobby)/rows
     const trim=shade(body,.73)
     const trimH=isTower?.13:.25
     for(let i=1;i<rows;i++){
       if(i>7&&i%3!==0)continue
       const fy=y+lobby+i*bay
       if(!deco&&!hotel)floorTrim(m,x,fy,z,w-setback,d-setback,trim,.24,trimH)
     }
     for(const q of [-1,1]){
       const face=z+q*(d-setback)*.5
       const edge=x+q*(w-setback)*.5
       const spanX=Math.max(2,Math.round((w-setback)/(isTower?2.45:3.72)))
       const spanZ=Math.max(2,Math.round((d-setback)/(isTower?2.45:3.72)))
       for(let j=1;j<spanZ;j+=2){
          const cz=z+(j/spanZ-.5)*(d-setback)
          m.box(edge,y+(h+lobby)*.5,cz,.49,h-lobby,isTower?.14:.34,trim,isTower?2:27)
       }
       if(!hotel)for(let j=1;j<spanX;j+=2){
          const cx=x+(j/spanX-.5)*(w-setback)
          m.box(cx,y+(h+lobby)*.5,face,isTower?.15:.37,h-lobby,.51,trim,isTower?2:27)
       }
       // Deep shopfront canopies, soffit lighting and striped fabric valances.
       const streetZ=z+q*(d*.5+1.04)
       if(q!==side){
         m.box(x,y+lobby-.42,streetZ,w*.94,.34,2.38,isTower?metal:shade(accent,.72),isTower?2:0)
         m.box(x,y+lobby-.58,streetZ+q*1.15,w*.94,.14,.12,isTower?0x99deec:accent,5)
       }
       m.box(edge+q*1.18,y+lobby-.28,z,2.1,.28,d*.9,dark,2)
       m.box(edge+q*2.15,y+lobby-.45,z,.17,.22,d*.9,accent,5)
       for(let j=1;j<5;j++){
         m.box(edge+q*.5,y+lobby*.44,z+d*(j-2.5)*.24,.76,lobby*.88,.55,shade(body,.79),27)
       }
       if(!isTower&&!hotel&&!deco){
         const bw=(w-setback)/spanX
         for(let j=1;j<spanX-1;j+=3){
           const cx=x+(j+.5-spanX*.5)*bw
           for(let k=1;k<Math.min(5,rows);k++){
              if((j+mark)%4===0)continue
              const height=y+lobby+k*bay
              m.box(cx,height,face+q*.72,bw*1.3,.19,1.63,tileWhite)
              m.box(cx,height+.55,face+q*1.46,bw*1.28,.92,.075,0x608593,3)
              m.box(cx,height+1.04,face+q*1.46,bw*1.31,.082,.14,metal,2)
              for(let a of [-1,1])m.box(cx+a*bw*.627,height+.55,face+q*.77,.12,1.03,1.52,trim)
           }
         }
       }
     }
   }
   if(mark%3!==1||style==='shop'){
     const tw=Math.min(11.5,w*.77),height=Math.min(2.15,lobby*.53)
     m.box(x,y+lobby-.64,front+side*.61,tw+.29,height+.24,1.34,0x2d3948)
     sign(m,x,y+lobby-.64,front+side*1.32,tw,height,mark,side)
   }
   if(lod===0){
     for(const a of [-1,1]){
       m.box(x+a*(w*.5-.6),y+lobby*.5,front,.99,lobby,1.21,body,27)
       m.box(x+a*2.15,y+lobby*.41,front+side*.2,.2,lobby*.82,.42,metal,2)
       m.box(x+a*(w*.5-.6),y+lobby*.5,z-side*d/2,.99,lobby,1.21,body,27)
     }
     m.box(x,y+lobby*.34,front+side*.05,4.15,lobby*.68,.13,0x25445b,3)
     m.box(x,y+lobby*.34,front+side*.18,.12,lobby*.68,.21,tileWhite,2)
     m.box(x,y+.16,z,w+.6,.63,d+.54,shade(color,.62),26)
     if(!isTower){
      m.box(x,y+lobby-.29,front+side*1.03,w+.1,.22,2.16,accent,0,-.12*side)
      m.box(x,y+lobby-.18,front+side*2.13,w+.1,.28,.13,accent,5)
     }
     if(h>18&&seed<.69){
       const ht=Math.min(h*.5,15)
       const xx=x+w*.45
       m.box(xx,y+ht*.5+6,front+side*.8,1.27,ht,1.43,dark)
       for(let j=0;j<8;j++)m.box(xx,y+6.6+j*(ht-1)/7,front+side*1.55,1,.49,.1,accent,4)
     }
     if(deco||isTower){
       for(const ax of [-1,1])m.box(x+ax*(w*.5-.71),y+h*.5,front+side*.19,.18,h,.23,accent,5)
     }
   }
 }
 if(style==='spire'){
   for(let j=0;j<4;j++){
    const s=.79-.145*j
    panels(m,x,top+j*10,z,w*s,d*s,10,0x88afba,19)
    floorTrim(m,x,top+j*10,z,w*s,d*s,0x55faec,.65,.82,5)
   }
   m.tube([x,top+40,z],[x,top+87,z],2.65,8,0xadc4c9,2,.29)
   m.box(x,top+87,z,1,1,1,0xff554b,4)
   sign(m,x,top-12,z+d*.5+.19,28,8,0,1)
 }else if(isTower&&h>41){
   const s=seed*.39+.31
   panels(m,x,top,z,w*s,d*s,Math.max(4,h*.12),shade(color,.78),19)
   floorTrim(m,x,top+.26,z,w,d,accent,.25,.41,5)
   if(seed>.54){
    const ht=top+h*.12
    m.tube([x,ht,z],[x,ht+14,z],.41,6,0xc5c5ce,2,.17)
    m.box(x,ht+14,z,.61,.85,.61,0xff3131,4)
   }
   if(lod<2&&seed<.37)sign(m,x,top-4,front+side*.1,w*.74,5.4,mark,side)
 }else if(lod<2){
   m.box(x+w*.11,top+1.27,z-d*.14,w*.29,2.62,d*.21,shade(color,.77),26)
   if(lod===0){
    m.box(x-w*.24,top+.74,z-2,2.48,1.45,2.2,0xa0b1ba,2)
    m.tube([x-w*.24,top+1.41,z-2],[x-w*.24,top+1.51,z-2],.79,10,dark)
    if(seed<.4)m.box(x,top,z,w+.04,.3,d+.21,accent,5)
   }
 }
}
export function buildHouse(m,b,lod){
 if(b.style==='villa')villa(m,b,lod)
 else if(b.style==='warehouse')warehouse(m,b,lod)
 else if(b.room)service(m,b,lod)
 else highrise(m,b,lod)
}
