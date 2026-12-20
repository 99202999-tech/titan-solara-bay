import {PI,TAU,lerp,hash,shade,random} from '../core/math.js'
import {TILE} from './geo.js'
import {pebble} from './road-detail-land.js'

const up=[0,1,0],white=0xf5ebd7
const flat=(m,x,z,w,d,y,c,mat=0)=>{
 m.quad([x-w*.5,y,z+d*.5],[x+w*.5,y,z+d*.5],[x+w*.5,y,z-d*.5],[x-w*.5,y,z-d*.5],c,mat)
}

// Continuous surfaces live in the global mesh. Small inlays and beach
// objects belong to the streamed tiles and never require additional draws.
export function promenade(m,o){
 const {x,y,z,w,d}=o
 const width=w-20,north=z-d*.5,south=z+d*.5
 const cross=(a,b,h,k,col,mat=26,len=w)=>{
   const l=x-len*.5,r=x+len*.5
   m.quad([l,h,b],[r,h,b],[r,k,a],[l,k,a],col,mat)
 }
 cross(north+.36,south-.48,y+.014,y+.014,0xd1bb9d)
 cross(north,north+.36,y+.014,y+.073,0xf0cd91)
 cross(north,north,y+.073,y-.08,0xb88967)
 cross(south-.48,south,y+.08,y+.014,0xf0cd91)
 cross(south,south,y-.14,y+.08,0x92745f)
 cross(729,729.27,5.052,5.085,0x746e6b,26,width)
 cross(729.27,north,5.052,5.052,0x478c88,17,width)
 for(const line of [729.38,731.13])flat(m,x,line,width,.086,5.068,white,18)
 for(const s of [-1,1]){
   const at=z+s*4.74
   flat(m,x,at,w,.56,y+.028,0xb37559,26)
   flat(m,x,at+s*.42,w,.14,y+.028,0x76706a,26)
 }
}

function cycleSymbol(m,x,z,s){
 const p=(u,v)=>[x+u*s,5.076,z+v*s]
 for(const d of [-1,1])for(let i=0;i<10;i++){
   const circle=(a,r)=>p(.61*d+r*Math.cos(a),r*Math.sin(a)-.19)
   const a=TAU*i/10,b=TAU*(i+1)/10
   m.quad(circle(a,.332),circle(a,.422),circle(b,.422),circle(b,.332),white,18,undefined,up)
 }
 const stroke=(x,z,u,v)=>{
   const len=Math.hypot(u-x,v-z),dx=(v-z)*.042/len,dz=(u-x)*.042/len
   m.quad(p(x-dx,z+dz),p(x+dx,z-dz),p(u+dx,v-dz),p(u-dx,v+dz),white,18,undefined,up)
 }
 stroke(-.61,-.19,-.17,.23);stroke(-.61,-.19,0,-.19)
 stroke(0,-.19,.47,.23);stroke(.43,.39,.61,-.19)
 stroke(-.17,.23,.47,.23);stroke(-.23,.41,0,-.19)
 stroke(-.43,.41,-.09,.41);stroke(.26,.41,.5,.41)
 stroke(2,-.12,3.8,-.12);stroke(2.93,.36,3.8,-.12);stroke(2.93,-.61,3.8,-.12)
}

// Sand details are conformal meshes. Samples come from the same five-metre
// triangles that carry the beach and the physics surface.
function beachKit(m,t,o,rng){
 const {x,z,rot,s,color}=o,c=Math.cos(rot),q=Math.sin(rot)
 const px=x+c*(s+1.23),pz=z-q*(s+1.23)
 const point=(u,v,rise)=>{
   const a=px+c*u+q*v,b=pz-q*u+c*v
   return [a,t.at(a,b)+rise,b]
 }
 if(rng()<.72){
   const pigment=rng.pick([color,0xe68863,0x2d99a2,0xedc14f])
   const u=rng(.39,.57)
   let prev
   for(const v of [-1,-.9,-.84,-.74,.81,.87,.94,1]){
     const left=point(-u,v,.026+rng(-.006,.008)),right=point(u,v,.026+rng(-.006,.008))
     const folded=point(.03,v,.039+rng(-.006,.019))
     if(prev){
       const col=v===-.9||v===-.74||v===.87||v===1?white:pigment
       m.quad(prev[0],left,folded,prev[1],col,11)
       m.quad(prev[1],folded,right,prev[2],shade(col,.94),11)
     }
     prev=[left,folded,right]
   }
 }else{
   // A narrow hand-shaped surfboard, downturned rails and two paint bands.
   const N=12
   for(let j=0;j<N;j++){
     const a=j/N,b=(j+1)/N
     const rail=(l,k)=>{
       const tip=(l-.5)*2
       return point(k*(.07+.296*Math.sqrt(Math.max(0,1-tip*tip))),tip*1.17,.066+.14*tip**4-.043*Math.abs(k))
     }
     const colorBand=j===3||j===4||j===7?color:white
     for(const side of [-1,1])m.quad(rail(a,0),rail(a,side),rail(b,side),rail(b,0),colorBand,13)
   }
 }
}

function oats(m,t,x,z,rng){
 const y=t.at(x,z)
 for(let i=0;i<11;i++){
   const a=TAU*i/11,u=Math.cos(a),v=Math.sin(a)
   const h=rng(.28,.95),len=rng(.29,.83)
   const base=[x+u*.06,y-.08,z+v*.06]
   const knee=[x+u*len*.44+.04,y+h*.76,z+v*len*.44]
   const point=[x+u*len+.13,y+h*rng(.74,1.12),z+v*len]
   const left=[knee[0]-v*.043,knee[1],knee[2]+u*.043]
   const right=[knee[0]+v*.043,knee[1],knee[2]-u*.043]
   const c=rng.pick([0xbdab66,0xa0a057,0x959457,0xc0ad67])
   m.tri(base,left,right,c,16)
   m.tri(left,right,point,shade(c,1.11),16)
 }
}
function footprint(m,t,x,z,ang,s){
 const ca=Math.cos(ang),sa=Math.sin(ang)
 const centre=m.vert(x,t.at(x,z)+.013,z,0,1,0,0xad875b,23)
 for(let i=0;i<7;i++){
   const a=i/7*TAU,u=.064*Math.cos(a)*s,v=.131*Math.sin(a)
   const ax=x+u*ca+v*sa,bz=z+v*ca-u*sa
   m.vert(ax,t.at(ax,bz)+.013,bz,0,1,0,i===5?0xcaaa74:0xe1c38f,23)
   m.index(centre,centre+1+i,centre+1+(i+1)%7)
 }
}
function tideline(m,t,x,z,rng){
 for(let j=0;j<4;j++){
   const a=x+rng(-.4,.4),b=z+rng(-.42,.42)
   const r=rng(.038,.117),y=t.at(a,b)-.004
   pebble(m,a,y,b,r,r*.48,rng.pick([0xf8e2bc,0xc48e69,0xbda891,0xb89276]),rng)
 }
 if(rng()>.57)return
 for(let k=0;k<4;k++){
   let x1=x,z1=z
   for(let i=0;i<3;i++){
     const x2=x1+rng(.09,.31),z2=z1+rng(-.13,.13)
     const h1=t.at(x1,z1)+.015,h2=t.at(x2,z2)+.015
     m.quad([x1,h1,z1-.022],[x1,h1,z1+.022],[x2,h2,z2+.022],[x2,h2,z2-.022],k%2?0x8c7849:0x9d8b59,22)
     x1=x2;z1=z2
   }
 }
}
export function beachTile(m,t,tile,i,j,lod){
 const origin=i*TILE
 if(lod===2||i< -8||i>=8||(j!==6&&j!==7))return
 const rng=random(hash(i,j,186))
 if(j===6){
   cycleSymbol(m,origin+53,730.25,i%2?1:-1)
   for(let k=0;k<18;k++){
     const x=origin+(k+.5)*TILE/18
     flat(m,x,737.5,.034,11.44,5.048,0x997d65)
     if(!lod)for(const s of [-1,1]){
       const z=737.5+4.74*s
       flat(m,x,z,.27,.39,5.064,k%3?0xf0c685:0xe0deb9,26)
     }
   }
   if(tile)for(const o of tile.decor){
     if(o.key==='parasol'&&!lod&&rng()<.63)beachKit(m,t,o,rng)
   }
   if(lod)return
   for(let k=0;k<6;k++){
     const x=origin+rng(1,TILE-1),z=rng(745.1,754.6)
     for(let q=0;q<3;q++)oats(m,t,x+rng(-1,1),z+rng(-.38,.38),rng)
   }
   for(let k=0;k<3;k++){
     const start=origin+rng(12,TILE-12),z=rng(750,808),angle=rng(-.45,.45)
     for(let q=0;q<26;q++){
       const s=q%2?1:-1
       const x=start+q*.638*Math.sin(angle)+s*.121+.21*Math.sin(.28*q)
       if(rng()>.09)footprint(m,t,x,z+q*.638*Math.cos(angle),angle+.12*s,s)
     }
   }
 }
 if(lod)return
 for(let k=0;k<16;k++){
   const x=origin+rng(1,TILE-1)
   let low=798,high=881
   for(let n=0;n<8;n++){
     const mid=(high+low)*.5
     if(t.at(x,mid)>.18)low=mid
     else high=mid
   }
   const z=low+rng(-1.5,1.1)
   if(Math.floor(z/TILE)===j&&t.at(x,z)>.044)tideline(m,t,x,z,rng)
 }
}

function buoyRing(m,x,y,z,s){
 const n=16
 const point=(a,r)=>[x+s*.248,y+Math.sin(a)*r,z+Math.cos(a)*r]
 for(let i=0;i<n;i++){
   const a=TAU*i/n,b=TAU*(i+1)/n
   m.quad(point(a,.272),point(a,.437),point(b,.437),point(b,.272),i%4?0xf16a36:white)
 }
}
export function pier(m,o,t,lod){
 const {type,x,y,z,w,d}=o,wood=type==='pier',near=lod<2,full=lod===0
 const pigment=wood?0x966d50:0xa69b89,mark=wood?0xf5cb8e:0xf5b748
 const count=wood?Math.floor(d/(near?full?.56:1.55:4.7)):Math.floor(d/5.6)
 const cols=wood?(full?Math.ceil(w/8):1):1
 m.box(x,y-.34,z,w,.543,d,wood?0x62453a:0x716b64)
 for(let j=0;j<count;j++){
   const z0=z+d*((j+.5)/count-.5)
   for(let k=0;k<cols;k++){
     const px=x+w*((k+.5)/cols-.5)
     const c=shade(pigment,.96+hash(j,k,5)*(wood?.195:.08))
     flat(m,px,z0,w/cols-.016,d/count-.019,y,c,wood?0:26)
   }
 }
 for(const s of [-1,1]){
   const px=x+(w*.5-.34)*s
   m.box(px,y-.037,z,.66,.142,d,wood?0x865337:0x81796e)
   if(!wood)flat(m,px-s*.52,z,.26,d,y+.019,mark,18)
   const n=Math.floor(d/12)
   for(let j=0;j<=n;j++){
     const z0=z+(d-1)*(j/n-.5),bottom=Math.min(y-1.42,t.at(px,z0)-.7)
     const centre=[px,y+.22,z0]
     m.tube([px,bottom,z0],centre,.32,near?8:4,pigment,wood?0:26,.284)
     if(!near)continue
     m.tube([px,y+.18,z0],[px,y+.31,z0],.304,8,mark,0,.316)
     if(j<n){
       const z1=z0+(d-1)/n
       if(wood&&bottom<.48)m.tube([px,.24,z0],[px,y-.5,z1],.104,5,0x65483b,0,.104,false)
       if(full&&!wood){
         for(let q=0;q<4;q++){
           const pz=z0+1.3+q*2.7
           flat(m,px,pz,.61,1.19,y+.056,q%2?0x322d29:mark,18)
         }
       }
     }
     if(j%4===2&&full){
       m.tube([px,y+.2,z0],[px,y+1.37,z0],.086,6,0x684d40)
       buoyRing(m,px,y+.94,z0,s)
     }
   }
 }
}
