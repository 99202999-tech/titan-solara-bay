import {PI,lerp,shade} from '../core/math.js'
import {sign} from './architecture.js'

const steel=0x5c6270,rust=0xb84433,salmon=0xe97a4e,cream=0xe1d5be
const led=0x37bfe3
const offset=(a,y)=>[a[0],a[1]+y,a[2]]

// The centre cable is parabolic in world space. Its end spans continue
// down to the two anchorages instead of following the rises in the road.
function suspension(x){
 const t=(-x-1200)/480
 if(t<0)return lerp(6.7,107.1,1+2*t)
 if(t>1)return lerp(108.1,8.7,2*t-2)
 return 107.1+t-264*t*(1-t)
}
export function bridgeSpan(m,e,p,lod){
 const {a,b,half:h}=e
 const full=lod===0,near=lod!==2,main=e.type==='bridge'
 const clear=a.junction||b.junction
 const skin=(x,y,u,v,col,mat=0)=>{
   m.quad(p(0,x,y),p(1,x,y),p(1,u,v),p(0,u,v),col,mat)
 }
 const lip=h+1.12
 skin(-lip,-1.62,lip,-1.62,0x525562)
 for(const s of [-1,1]){
   const outer=lip*s,mid=(h+.9)*s,inside=(h+.65)*s
   const colour=main?0x934032:0x508487
   skin(outer,-1.62,outer,-.27,colour)
   skin(outer,-.27,outer,.04,0xc0b29f,26)
   skin(s*h,0,inside,.04,0xaaa39a,26)
   if(clear)skin(inside,.04,outer,.04,cream,26)
   else{
     // Inset safety barrier with a splayed foot and a continuous cap.
     const face=(h+.77)*s
     skin(inside,.04,inside,.29,0x7d7a80,26)
     skin(inside,.29,face,.54,0x9e9a98,26)
     skin(face,.54,face,1.02,0xaeaaa5,26)
     skin(face,1.02,outer,1.02,cream,26)
     skin(outer,1.02,outer,.04,0xcab9a4,26)
     if(near){
       const outerSide=outer+.06*s
       skin(outer,-.36,outerSide,-.36,0xc27761)
       skin(outerSide,-.36,outerSide,-.52,main?salmon:0x7cbbbe)
       const strip=(a,b,x,y,z,c,mat=0)=>m.quad(p(a,x,y),p(b,x,y),p(b,x,z),p(a,x,z),c,mat)
       strip(.38,.462,face-.014*s,.75,.9,0x283146)
       strip(.394,.441,face-.026*s,.768,.88,0xffbc50,5)
       strip(.94,.949,face-.012*s,.55,.994,0x665f61)
       // Closed bearing ends keep the outer lip dark below the deck.
       if(full){
         const q=p(.52,outerSide,-.98)
         m.box(...q,.17,1.25,.25,main?0x7e3832:steel,0,0,-e.dir)
       }
     }
   }
   if(main){
     const top=t=>{
       const q=p(t,mid)
       q[1]=suspension(q[0])
       return q
     }
     m.tube(top(0),top(1),.398,near?8:4,0xd9513a,0,.398,false)
     if(!clear){
       const wire=full?.144:near?.269:.416
       m.tube(p(0,mid,.97),top(0),wire,near?5:4,0xba4b39,0,wire,false)
       if(near){
         const q=top(0)
         m.tube(offset(q,-.57),offset(q,.5),.454,7,0x773b38,0,.454,false)
         m.tube(p(0,mid,1.01),p(0,mid,1.58),.221,7,0x843832,0,.18)
       }
     }
   }
   if(near&&!clear&&e.id%(main?2:4)===0){
     const foot=p(.32,mid,.98),stem=p(.32,mid,7.2)
     const arm=p(.32,mid-s*1.52,8.02),end=p(.32,mid-s*3.13,8.02)
     m.tube(foot,stem,.118,6,steel,2,.084,false)
     m.tube(stem,arm,.088,6,steel,2,.068,false)
     m.tube(arm,end,.112,6,steel,2,.12)
     m.tube(offset(arm,-.09),offset(end,-.09),.087,6,0xffd69a,5)
   }
 }
 // The support spacing and footprint match the pillars in Plan.bridge.
 if(e.id%5===0){
   const [x,y,z]=p(.5,0),n=near?10:6
   m.tube([x,-18,z],[x,y-2.71,z],1.85,n,0x787777,26,1.55,false)
   m.tube([x,y-4.1,z],[x,y-2.5,z],1.54,n,0xa39a8b,26,2.1,false)
   m.box(x,y-2.22,z,h*1.96,1.37,3.8,0x817e7e,26,0,-e.dir)
   if(near){
     if(y>11)for(const s of [-1,1])m.tube(p(.5,0,-7.2),p(.5,h*s*.63,-2.61),1.04,7,0x8a8882,26,.76,false)
     m.tube([x,-1.5,z],[x,.58,z],2.08,n,0x535760,0,2.04)
     if(full)for(const s of [-1,1])m.box(...p(.5,h*.89*s,-2.11),.19,.32,3.86,0xf4b044,5,0,-e.dir)
   }
 }
}

// The tower columns taper in both axes. The small corner facets catch
// sunlight along the entire height, even at the lowest mesh setting.
export function bridgeTower(m,x,y,z,lod){
 const near=lod<2,full=lod===0
 for(const s of [-1,1]){
   const centre=z+s*14
   const ring=(w,d,h)=>{
     const q=.43
     return [[w-q,d],[-w+q,d],[-w,d-q],[-w,q-d],[q-w,-d],[w-q,-d],[w,q-d],[w,d-q]].map(([u,v])=>[x+u,y+h,centre+v])
   }
   const band=(lower,upper,col,mat=0)=>{
     for(let j=0;j<8;j++){
       const k=(j+1)%8
       m.quad(lower[j],lower[k],upper[k],upper[j],j%2?shade(col,1.13):col,mat)
     }
   }
   band(ring(3.43,2.71,-18-y),ring(3.06,2.38,-.2),0x77797c,26)
   band(ring(2.94,2.2,-.26),ring(2.44,1.83,93.62),rust)
   m.box(x,y-.05,centre,6.27,.64,4.92,0xb5a798,26)
   m.box(x,y+93.66,centre,5.51,1.2,4.18,salmon)
   m.tube([x,y+94.2,centre],[x,y+94.96,centre],.48,near?8:5,0xff412e,4,.34)
   if(near){
     for(const h of [6.8,23,48,73,88.4]){
       const f=h/94
       m.box(x,y+h,centre,6.06-f,.75,4.53-.71*f,0xcd6142)
     }
     for(const f of [-1,1])for(const q of [-1,1]){
       const pt=(h,w,d)=>[x+f*w,y+h,centre+q*d]
       m.quad(pt(.5,2.975,1.16),pt(.5,2.975,1.64),pt(92.8,2.49,1.3),pt(92.8,2.49,.96),0xe57e52,5)
     }
     if(full){
       for(const h of [2.4,8.2,14.2,20.2])for(const f of [-1,1]){
         m.box(x+f*2.9,y+h,centre,.19,.94,1.23,0x643a39)
       }
     }
   }
 }
 for(const h of [25,50,75,90]){
   m.box(x,y+h,z,4.59,2.82,27,rust)
   m.box(x,y+h+1.41,z,4.78,.31,27,salmon)
   if(h>25)for(const s of [-1,1]){
     const low=h===90?76.4:h-23.6
     m.tube([x+.41*s,y+low,z+s*12.23],[x+.41*s,y+h-1.19,z-s*12.23],.78,4,rust,0,.71,false)
   }
 }
 // Shallow corbels continue the lower crossbeam into the piers.
 for(const s of [-1,1]){
   const edge=u=>23.61-5.5*(u*u*u)
   for(let j=0;j<5;j++){
     const a=j/5,b=(j+1)/5,ca=z+s*(3+9.4*a),cb=z+s*(3+9.4*b)
     for(const f of [-1,1]){
       const vx=x+2.246*f
       m.quad([vx,y+edge(a),ca],[vx,y+edge(b),cb],[vx,y+23.65,cb],[vx,y+23.65,ca],rust)
     }
     m.quad([x-2.246,y+edge(a),ca],[x+2.246,y+edge(a),ca],[x+2.246,y+edge(b),cb],[x-2.246,y+edge(b),cb],0x773531)
   }
   if(near)sign(m,x+2.329*s,y+25,z,12,2.7,45,s,'x')
 }
 // White relay visible from the west quay during the photo investigation.
 if(x===-1200)whiteRelay(m,x,y+43,z+16,1)
}
export function whiteRelay(m,x,y,z,k){
 m.tube([x,y-4*k,z],[x,y+10*k,z],.22*k,7,0xe5e6db,2,.14*k)
 for(let j=0;j<3;j++){
   const dx=x+(j-1)*1.32*k
   m.box(dx,y+1.9*k,z+.29*k,.89*k,4.74*k,.44*k,0xf5ecd5)
   m.tube([dx,y+4.1*k,z+.29*k],[dx,y+7.6*k,z+.29*k],.08*k,5,0xffeed9)
 }
 m.box(x,y,z+.1*k,4.5*k,.25*k,.49*k,0xaaa9ab,2)
}

const archSegments=6
const arch=(k,extra=0)=>{
 const a=k*PI*.5/archSegments,r=3.25+extra
 return [4.75+Math.cos(a)*r,4.55+Math.sin(a)*r]
}
export function tunnelSpan(m,e,p,lod){
 const full=lod===0,near=lod!==2
 const line=(x,y,u,v,col,mat=26,a=0,b=1)=>{
   m.quad(p(a,x,y),p(b,x,y),p(b,u,v),p(a,u,v),col,mat)
 }
 line(-4.75,7.8,4.75,7.8,0x3e424b)
 for(const s of [-1,1]){
   for(let j=0;j<archSegments;j++){
     const [a,y]=arch(j),[b,z]=arch(j+1)
     line(a*s,y,b*s,z,shade(0x737682,1-j*.07))
   }
   line(8*s,4.55,8*s,1.57,0xa6a39b)
   line(8*s,1.57,8*s,1.35,0x28aab8,5)
   line(8*s,1.35,8*s,.71,0x345169,0)
   line(8*s,.71,8*s,-.12,0x474957)
   line(6.72*s,.18,8*s,.18,0xa39e92)
   line(6.72*s,-.1,6.72*s,.18,0x726f6c)
   line(4.82*s,7.61,5.33*s,7.61,0x171f2d,0)
   for(const a of [.035,.535])line(4.88*s,7.577,5.27*s,7.577,0xffdfb8,4,a,a+.43)
   if(near){
     const seam=(x,y,u,v,col)=>line(x*s,y,u*s,v,col,0,.071,.084)
     seam(7.98,.18,7.98,4.55,0x525662)
     for(let j=0;j<archSegments;j++){
       const [a,y]=arch(j,-.02),[b,z]=arch(j+1,-.02)
       seam(a,y,b,z,0x393e47)
     }
     line(7.97*s,2.74,7.97*s,2.79,0x464448,0)
     line(7.976*s,3.67,7.976*s,3.74,0x7f7c74,0)
     line(7.975*s,4.38,7.975*s,4.5,0x35373b,0)
     line(6.702*s,.042,6.702*s,.135,0xffb05a,4,.21,.45)
     line(6.702*s,.042,6.702*s,.135,0xffb05a,4,.71,.95)
     const q=p(.084,s*7.923)
     m.box(...offset(q,1.91),.206,1.37,.64,0x273446)
     m.box(q[0]-s*.124,q[1]+1.91,q[2],.062,.99,.42,led,4)
     if(e.id%4===0){
       const box=p(.57,s*7.85,1.34)
       m.box(...box,.34,1.83,1.42,0x9d3e2d)
       m.box(box[0]-.18*s,box[1]+.28,box[2],.06,.81,.94,0x2a3643)
       m.box(box[0]-.18*s,box[1]-.5,box[2],.07,.23,.7,0xffdbc2,4)
     }
   }
 }
 if(near)line(-4.75,7.782,4.75,7.782,0x262d37,0,.071,.084)
 if(full&&e.id%5===0)for(const s of [-1,1]){
   const a=p(.54,2.68*s,7.01),b=p(.78,2.68*s,7.01)
   m.tube(a,b,.544,12,0x70737d,2,.544,false)
   for(const t of [.54,.78]){
     const face=p(t,s*2.68,7.01),k=t===.54?1:-1
     m.tube(face,p(t+.03*k,s*2.68,7.01),.569,12,0x242934,0)
     m.tube(p(t-.008*k,s*2.68,7.01),face,.113,7,0xa9a9a9,2)
     m.box(...p(t+.02*k,s*2.68,7.62),.26,.39,.2,steel,2)
   }
 }
}

const letters={
 T:[[0,1,1,1],[.5,1,.5,0]],U:[[0,1,0,.21,.2,0,.8,0,1,.21,1,1]],
 N:[[0,0,0,1,1,0,1,1]],E:[[1,0,0,0,0,1,1,1],[0,.52,.78,.52]],
 L:[[0,1,0,0,1,0]],A:[[0,0,.44,1,.56,1,1,0],[.17,.35,.83,.35]],
 Z:[[0,1,1,1,0,0,1,0]]
}
function tunnelSign(m,z,y,s){
 const strokes='TUNEL AZUL'
 const line=(x,y0,u,y1)=>{
   const endX=u-x,endY=y1-y0,d=Math.hypot(endX,endY),rx=.085*endX/d,ry=.085*endY/d
   const p=(a,b)=>[s*a,y+b,z+s*3.184]
   m.quad(p(x-ry-rx*.71,y0+rx-ry*.71),p(x+ry-rx*.71,y0-rx-ry*.71),p(u+ry+rx*.71,y1-rx+ry*.71),p(u-ry+rx*.71,y1+rx+ry*.71),0xb9f9ee,4)
 }
 for(let i=0;i<strokes.length;i++){
   const shift=i*1.5-7.25
   for(const path of letters[strokes[i]]||[])for(let j=0;j<path.length-2;j+=2){
     line(shift+path[j],10.62+path[j+1]*1.47,shift+path[j+2],10.62+path[j+3]*1.47)
   }
   if(i===1)line(shift+.44,12.38,shift+.74,12.64)
 }
}

export function tunnelGate(m,z,y,s,lod){
 const front=(x,h,d=2.68)=>[x,y+h,z+s*d]
 const body=0x969282
 const close=(x,v,u,h)=>{
   m.quad(front(x,v,0),front(u,h,0),front(u,h),front(x,v),0x6a6e74,26)
 }
 // The cap covers all five metres of the height-field cut. Its inside
 // profile is identical to each arch through the mountain.
 close(-4.75,7.8,4.75,7.8)
 m.quad(front(-4.75,7.8),front(4.75,7.8),front(4.75,13.43),front(-4.75,13.43),body,26)
 m.quad(front(-13,13.43),front(13,13.43),front(13,13.43,-5.27),front(-13,13.43,-5.27),0x89857e,26)
 m.quad(front(-13,13.43,-5.27),front(13,13.43,-5.27),front(13,12.39,-5.27),front(-13,12.39,-5.27),0x71706c,26)
 for(const f of [-1,1]){
   const panel=(x,h,u,v,c,depth=2.72,mat=26)=>{
     m.quad(front(x*f,h,depth),front(u*f,h,depth),front(u*f,v,depth),front(x*f,v,depth),c,mat)
   }
   close(f*8,-.25,f*8,4.55)
   panel(8,-.25,13,4.55,body,2.68)
   panel(8,4.55,13,13.43,body,2.68)
   panel(8,-.24,9.26,4.55,cream)
   panel(8.13,.14,8.4,4.54,led,2.78,4)
   for(let j=0;j<archSegments;j++){
     const [a,v]=arch(j),[b,h]=arch(j+1)
     close(f*a,v,f*b,h)
     m.quad(front(f*a,v),front(f*b,h),front(f*b,13.43),front(f*a,13.43),body,26)
     const [x0,y0]=arch(j,1.26),[x1,y1]=arch(j+1,1.26)
     m.quad(front(f*a,v,2.72),front(f*b,h,2.72),front(f*x1,y1,2.72),front(f*x0,y0,2.72),cream,26)
     const [c,d]=arch(j,.13),[g,k]=arch(j+1,.13)
     const [u,v0]=arch(j,.4),[w,v1]=arch(j+1,.4)
     m.quad(front(f*c,d,2.78),front(f*g,k,2.78),front(f*w,v1,2.78),front(f*u,v0,2.78),led,4)
   }
   const wing=f*13,end=f*21.6
   m.quad(front(wing,-.28),front(end,-.28,4.92),front(end,2.25,4.92),front(wing,13.43),body,26)
   m.quad(front(wing,13.43),front(end,2.25,4.92),front(end,2.25,-5.27),front(wing,13.43,-5.27),0xaaa69a,26)
   m.quad(front(end,-.28,4.92),front(end,-.28,-5.27),front(end,2.25,-5.27),front(end,2.25,4.92),0x78766e,26)
   for(let j=0;j<4;j++){
     const rise=.32+j*.96
     panel(8.5,rise,9.12,rise+.39,j%2?0x45495a:0xf8a831,2.758)
   }
   m.box(...front(11.25*f,4.38,2.76),.34,8.72,.44,0x62615e)
   m.box(...front(11.25*f,6.05,3),.19,3.57,.14,0xffdf97,4)
 }
 m.box(...front(0,13.4,2.73),26.34,.37,.45,0x635e58)
 m.box(...front(0,8.422,2.73),9.5,1.248,.064,cream,26)
 m.box(...front(0,8.067,2.787),9.5,.268,.044,led,4)
 m.box(0,y+11.44,z+s*2.84,16.9,2.89,.32,0x143e58)
 if(lod<2)tunnelSign(m,z,y,s)
}

