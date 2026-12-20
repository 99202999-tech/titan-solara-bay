import {paintedSlab} from './road-detail-trim.js'
import {PI,TAU,lerp,hash,shade} from '../core/math.js'
import {sign} from './architecture.js'

const ivory=0xefe9d9,gold=0xf5c15f,asphalt=0x626671,steel=0x505664
const up=[0,1,0]
const paint=(marks,x,z,w,d,c,mat=18)=>marks.push([x-w*.5,x+w*.5,z-d*.5,z+d*.5,c,mat])
const rect=(m,x,z,w,d,y,c,mat=18)=>{
 m.quad([x-w*.5,y,z+d*.5],[x+w*.5,y,z+d*.5],[x+w*.5,y,z-d*.5],[x-w*.5,y,z-d*.5],c,mat)
}
const disc=(m,x,y,z,inner,outer,n,col,mat)=>{
 const pt=(i,r)=>[x+Math.cos(i*TAU/n)*r,y,z+Math.sin(i*TAU/n)*r]
 for(let i=0;i<n;i++)m.quad(pt(i,inner),pt(i,outer),pt(i+1,outer),pt(i+1,inner),col,mat,undefined,up)
}

export function parkPath(m,o,lod){
 const {x,y,z,w,d}=o
 const near=lod<2
 // Four entrances terminate in a ring around the central fountain.
 for(let k=0;k<4;k++){
   const a=k*PI/2,u=Math.cos(a),v=Math.sin(a)
   const size=(k%2?d:w)*.5
   const p=(s,q)=>{
     const l=lerp(7.45,size,s)
     const shift=Math.sin(s*PI)*Math.sin(s*TAU)*1.84+q
     return [x+u*l-v*shift,y,z+v*l+u*shift]
   }
   const count=near?12:3
   for(let j=0;j<count;j++){
     const a=j/count,b=(j+1)/count
     m.quad(p(a,-3.83),p(a,3.83),p(b,3.83),p(b,-3.83),0xd6b990,23,undefined,up)
     if(near)for(const s of [-1,1])m.quad(p(a,s*3.83),p(a,s*4.06),p(b,s*4.06),p(b,s*3.83),0xb69472,26,undefined,up)
   }
 }
 disc(m,x,y+.012,z,5.6,8.52,near?32:12,0xdcbd96,26)
 disc(m,x,y+.012,z,8.52,8.88,near?32:12,0x92755e,26)
 if(!lod)for(let k=0;k<24;k++){
   const p=(a,r)=>[x+r*Math.cos(a*TAU/24),y+.024,z+r*Math.sin(a*TAU/24)]
   m.tri(p(k-.23,7.36),p(k+.23,7.36),p(k,8.27),k%2?0xa6704d:0x427b79,26,undefined,up)
 }
}

export function parkingLot(m,o,lod){
 const {x,y,z,w,d}=o
 const short=d<15,airport=d>600,pit=y>20
 const h=airport?y-.061:y+.006
 const marks=[]
 if(lod===2){paintedSlab(m,o,h,asphalt,marks);return}
 if(short){
   // A through route from the pavement to the garage door.
   for(const s of [-1,1]){
     for(let j=0;j<5;j++){
       const px=x+s*(6.68+j*4.16)
       paint(marks,px,z-.63,.122,9.87,0xe5d6b1)
       if(!lod&&j!==4)paint(marks,px+2.08*s,z-4.81,2.4,.32,0x99978c,26)
     }
     paint(marks,x+s*15.0,z+4.41,16.9,.13,0xd3c6a9)
     paint(marks,x+s*5.25,z,.13,d-.22,gold)
   }
   paintedSlab(m,o,h,asphalt,marks)
   return
 }
 const row=(x,z,dx,dz,step,count)=>{
   for(let j=0;j<=count;j++)paint(marks,x+dx*step*j,z+dz*step*j,dx?.15:5.35,dz?.15:5.35,gold)
 }
 if(pit||airport){
   for(const s of [-1,1])row(x+s*(w*.5-2.94),z-d*.5+3,0,1,airport?14.1:6.25,Math.floor((d-6)/(airport?14.1:6.25)))
   for(let j=0;j<d-8;j+=15)paint(marks,x,z-d*.5+7+j,.17,6.1,ivory)
 }else{
   const count=Math.floor((w-6)/5.5),spacing=(w-6)/count
   for(const s of [-1,1])row(x-w*.5+3,z+s*(d*.5-3),1,0,spacing,count)
 }
 paintedSlab(m,o,h,asphalt,marks)
 if(pit){
   for(const offset of [-64,69]){
     const z0=z+offset
     rect(m,x-w*.5-8,z0,16,14,h-.035,asphalt,17)
     for(const s of [-1,1])rect(m,x-w*.5-8,z0+s*6.66,16,.21,h-.012,ivory)
   }
 }
}

export function landingPad(m,o,lod){
 const {x,y,z,w,d}=o
 const near=lod!==2
 m.box(x,y-.037,z,w,.074,d,0x404c57,17)
 disc(m,x,y+.026,z,8.71,9.18,near?40:18,0xffbe48,18)
 rect(m,x,z,4.92,1,y+.026,ivory)
 for(const s of [-1,1])rect(m,x+3*s,z,1.08,8,y+.026,ivory)
 if(near)for(let j=0;j<8;j++){
   const theta=TAU*j/8
   const a=x+Math.cos(theta)*10.7,b=z+Math.sin(theta)*10.7
   m.tube([a,y,b],[a,y+.12,b],.16,6,0x50575a)
   m.tube([a,y+.12,b],[a,y+.207,b],.137,6,0x31ffcf,5,.11)
 }
}

export function finishGantry(m,o,lod){
 const {x,y,z,w,h,extra}=o,top=y+h
 const width=w*.5,full=lod===0,near=lod!==2
 for(const f of [-1,1]){
   const px=x+width*f
   m.tube([px,y-.19,z],[px,y+.58,z],.49,near?8:4,0x7d7a70,26,.388)
   m.tube([px,y+.58,z],[px,top+1.08,z],.275,near?8:4,steel,2,.225)
   m.tube([px,top-2.25,z],[px-f*2.15,top-.9,z],.177,6,steel,2)
   m.tube([px,y+.59,z],[px,y+2.37,z],.29,6,0xd45c42,0,.276)
 }
 m.box(x,top,z,12.37,2.79,1.1,0x162139)
 for(const s of [-1,1]){
   sign(m,x,top,z+s*.687,11.86,2.47,extra,s)
   for(const f of [-1,1]){
     m.tube([x+f*6.1,top+s*1.08,z],[x+f*width,top+s*1.08,z],.13,5,steel,2)
     if(near)for(let j=0;j<8;j++){
       const y=top+s*(j%2?-.46:.46)
       m.quad([x+f*(6.18+j*.67),y-.46,z],[x+f*(6.85+j*.67),y-.46,z],[x+f*(6.85+j*.67),y+.46,z],[x+f*(6.18+j*.67),y+.46,z],s<0?ivory:0x18202d)
     }
   }
   if(full){
     m.box(x,top+s*1.32,z,12.4,.115,1.28,0xff7647,5)
     for(let j=-2;j<=2;j++)m.box(x+j*2.51,top-1.42,z+.26*s,2.33,.089,.22,0xffdcaa,5)
   }
 }
}

// The landing strip points north and south. Segmented numerals are part of
// the runway geometry, with their baselines facing the arriving pilot.
const digits={
 1:'bc',3:'abcdg',6:'acdefg',8:'abcdefg'
}
const segments={a:[0,8,7.4,1.6],b:[2.9,4,1.6,6.4],c:[2.9,-4,1.6,6.4],d:[0,-8,7.4,1.6],
 e:[-2.9,-4,1.6,6.4],f:[-2.9,4,1.6,6.4],g:[0,0,7.4,1.6]}
export function runway(m,o){
 const {x,z,w,d}=o
 const y=o.y-.088,pale=0xe6e1d6
 const marks=[]
 for(const s of [-1,1]){
   paint(marks,x+s*(w*.5-2.13),z,.54,d-.28,pale)
   for(let k=-6;k<=6;k++)paint(marks,x+k*4.85,z+s*(d*.5-25),2.72,31,pale)
   for(let i=0;i<2;i++){
     const number=(s>0?'36':'18')[i]
     for(const segment of digits[number]){
       const [side,north,dx,dz]=segments[segment]
       paint(marks,x+s*((i-.5)*12+side),z+s*(d*.5-66-north),dx,dz,pale)
     }
   }
   for(const side of [-1,1]){
     paint(marks,x+side*15,z+s*(d*.5-143),5.45,33,pale)
     for(let k=0;k<3;k++)paint(marks,x+side*(14.3+3*k),z+s*(d*.5-242),1.34,17,pale)
     for(let k=0;k<6;k++){
       const offset=side*(4.4+k*.72),ink=shade(0x383c46,.98+.16*hash(k,s,24))
       paint(marks,x+offset,z+s*(d*.5-217-36*hash(s,k)),.56,82+34*hash(s,k,37),ink,17)
     }
   }
 }
 for(let i=-15;i<=15;i++)paint(marks,x,z+32*i,1,16,pale)
 paintedSlab(m,o,y,0x484b55,marks)
 // Short taxiways reconnect the apron and the runway across the verge.
 const edge=x-w*.5
 for(const target of [-240,120,345]){
   m.box(edge-18,y-.065,target,36,.126,26,0x565960,17)
   rect(m,edge-18,target,36,.24,y+.025,gold)
   for(const s of [-1,1]){
     rect(m,edge-18,target+12.17*s,36,.23,y+.025,gold)
     m.tri([edge,y-.002,target+13*s],[edge,y-.002,target+25*s],[edge-12,y-.002,target+13*s],0x565960,17,undefined,up)
   }
 }
}
