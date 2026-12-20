import {TAU,lerp,hash,shade,random} from '../core/math.js'

// Rural lots follow the slope. Extend an inset plinth behind the facade
// corners so that houses stay grounded on the downhill side at all LODs.
export function foundation(m,b,t,lod){
 const {x,y,z}=b,dx=b.w*.5-.17,dz=b.d*.5-.17
 let floor=y
 for(const s of [-1,1]){
   const u=Math.ceil(dx*.44),v=Math.ceil(dz*.44)
   for(let i=0;i<=u;i++)floor=Math.min(floor,t.at(x-dx+2*dx*i/u,z+s*dz))
   for(let i=0;i<=v;i++)floor=Math.min(floor,t.at(x+s*dx,z-dz+2*dz*i/v))
 }
 const margin=lod===0?.34:lod===1?.93:3.3
 floor-=margin
 const roof=y-.15
 const corners=[[dx,dz],[-dx,dz],[-dx,-dz],[dx,-dz]]
 for(let j=0;j<4;j++){
   const [a,c]=corners[j],[u,v]=corners[(j+1)%4]
   m.quad([x+a,floor,z+c],[x+u,floor,z+v],[x+u,roof,z+v],[x+a,roof,z+c],0x92867a,26,undefined,undefined,[.58,.58,.88,.88])
   if(lod===2||roof-floor<2)continue
   const steps=Math.ceil(Math.hypot(u-a,v-c)/6)
   for(let i=1;i<steps;i++){
     const px=x+lerp(a,u,i/steps),pz=z+lerp(c,v,i/steps)
     const foot=t.at(px,pz)-.67
     if(foot<roof-.3)m.box(px,(foot+roof)*.5,pz,.235,roof-foot,.235,0x7d746a,26)
   }
 }
}

export function furrows(m,o,t,lod){
 const {x,z,w,d}=o
 const rng=random(hash(x,z))
 const rows=Math.floor(w/4.15),n=lod===2?5:lod===1?10:21
 for(let j=0;j<rows;j++){
   const cx=x+w*((j+.5)/rows-.5)
   const pigment=rng.pick([0xbd9a48,0xb5a04d,0xc3ac49,0x9c9947])
   const width=w/rows*.416
   const cross=[[-1,-.28,.6],[-.65,.37,.9],[0,.51,1.18],[.65,.37,.96],[1,-.28,.62]]
   let depth=d
   for(let k=0;k<d;k+=2.5){
     const y=t.at(cx,z-d*.5+k)
     if(y<3.12||Math.abs(y-t.at(cx,z-d*.5+k+2.5))>2.25){depth=Math.max(k-1,4);break}
   }
   const base=m.count
   for(let i=0;i<=n;i++)for(const [u,rise,amount] of cross){
     const x1=cx+u*width,z1=z-d*.5+depth*i/n
     const y=t.at(x1,z1)+rise+(i===0||i===n?-.51:0)
     m.vert(x1,y,z1,u*.48,.86,0,shade(pigment,amount*rng(.95,1.04)),22)
   }
   for(let i=0;i<n;i++)for(let q=0;q<4;q++){
     const a=base+i*5+q
     m.index(a,a+5,a+1).index(a+1,a+5,a+6)
   }
   if(lod)continue
   for(let i=0;i<32;i++){
     const x1=cx+rng(-1.22,1.22),z1=z-d*.5+rng(1.4,depth-1.4)
     const y=t.at(x1,z1),tip=[x1+.14,y+rng(.62,.95),z1]
     m.tri([x1-.13,y+.22,z1],[x1+.13,y+.22,z1],tip,0xcdab57,22)
     m.tri([x1,y+.22,z1-.14],[x1,y+.22,z1+.14],tip,0xac9f45,22)
   }
 }
}

// Sparse clusters follow the grade immediately outside the shoulder. The
// plant ribbon and the stones share a hash anchored to the road segment.
export function verge(m,e,t){
 if(e.grid||e.bridge||e.tunnel||e.trimA||e.trimB)return
 if(e.type!=='pass'&&e.type!=='coast'&&e.type!=='gravel')return
 const rng=random(hash(e.id,901,16))
 if(rng()<.41)return
 const side=rng()<.5?1:-1
 const offset=(e.half+2.42)*side,k=rng(.26,.74)
 const x=lerp(e.a.x,e.b.x,k)-e.tz*offset,z=lerp(e.a.z,e.b.z,k)+e.tx*offset
 const arid=x>1210,alpine=t.at(x,z)>174
 for(let j=0;j<5;j++){
   const step=rng(-2.2,2.2),depth=rng(-.32,1.31)
   const a=x+e.tx*step-e.tz*side*depth,b=z+e.tz*step+e.tx*side*depth
   const y=t.at(a,b)-.055
   if(j===0||alpine){
     const w=rng(.12,.34),c=arid?0xab6d4d:0x898273
     pebble(m,a,y,b,w,w*rng(.52,.92),c,rng)
   }else{
     const col=arid?0xc49456:rng.pick([0x75814d,0x84914f,0x96a654])
     for(let q=0;q<5;q++){
       const angle=TAU*q/5,kx=Math.cos(angle),kz=Math.sin(angle)
       m.tri([a-kz*.061,y,b+kx*.061],[a+kz*.061,y,b-kx*.061],[a+kx*.236,y+rng(.27,.58),b+kz*.236],col,22)
     }
   }
 }
}
export function pebble(m,x,y,z,r,h,col,rng){
 const base=m.count,n=6
 m.vert(x+r*.16,y+h,z,0,1,0,shade(col,1.02),24)
 for(let j=0;j<n;j++){
   const a=TAU*j/n,u=Math.cos(a),v=Math.sin(a),s=r*rng(.84,1.16)
   m.vert(x+s*u,y-h*.28,z+s*v*.72,u*.79,.58,v*.79,shade(col,rng(.64,.89)),24)
   m.index(base,base+1+(j+1)%n,base+1+j)
 }
}
