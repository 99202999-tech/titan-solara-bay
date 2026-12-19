import {clamp} from '../core/math.js'
const CELL=32
export class Obstacles {
 constructor(){
   this.cells=new Map();this.shapes=[];this.stamp=0
 }
 add(x,z,w,d,bottom,top,rotation=0,kind='wall'){
   const c=Math.cos(rotation),s=Math.sin(rotation)
   const obj={x,z,w:w*.5,d:d*.5,bottom,top,c,s,kind,last:-1}
   const r=.5*Math.hypot(w,d)
   for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){
     const key=i*512+j
     let list=this.cells.get(key)
     if(!list){list=[];this.cells.set(key,list)}
     list.push(obj)
   }
   this.shapes.push(obj)
   return obj
 }
 each(x,z,r,fn){
   const stamp=++this.stamp
   for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){
     const list=this.cells.get(i*512+j)
     if(list)for(const obj of list){
      if(obj.last===stamp)continue
      obj.last=stamp;fn(obj)
     }
   }
 }
 // Closest point on an oriented rectangle against the actor's active sphere.
 // Return penetration and separating normal in world space.
 circle(x,z,y,r,height=1.6,soft=true,ignoreKind=''){
   let best=0,nx=0,nz=0,hit=null
   this.each(x,z,r,obj=>{
     if(obj.top<=y+.15||obj.bottom>y+height||obj.kind===ignoreKind||(!soft&&obj.kind==='soft'))return
     const {c,s,w,d}=obj,dx=x-obj.x,dz=z-obj.z
     let a=c*dx-s*dz,b=s*dx+c*dz
     if(Math.abs(a)>=w+r||Math.abs(b)>=d+r)return
     let px=a-clamp(a,-w,w),pz=b-clamp(b,-d,d)
     let dist=Math.sqrt(px*px+pz*pz),depth=r-dist
     if(dist<1e-7){
        const edgeX=w-Math.abs(a),edgeZ=d-Math.abs(b)
        if(edgeX<edgeZ){px=a>=0?1:-1;pz=0;depth=r+edgeX}
        else {px=0;pz=b>=0?1:-1;depth=r+edgeZ}
     }else{px/=dist;pz/=dist}
     if(depth<=best)return
     best=depth;nx=c*px+s*pz;nz=-s*px+c*pz;hit=obj
   })
   return hit?{depth:best,nx,nz,hit}:null
 }
 // Slab intersection. Used for cameras, sightlines and aircraft landing.
 trace(a,b,padding=0,rigid=false){
   let time=1,hit=null
   const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5
   const vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2]
   this.each(x,z,Math.max(Math.abs(vx),Math.abs(vz))*.5+padding,o=>{
     if(!rigid&&(o.kind==='soft'||o.kind==='tree'||o.kind==='railing'))return
     const {s,c}=o,dx=a[0]-o.x,dz=a[2]-o.z
     let lo=0,hi=time
     const axis=(p,v,w)=>{
       if(Math.abs(v)<1e-8)return Math.abs(p)<=w+padding
       const i=(-w-padding-p)/v,j=(w+padding-p)/v
       lo=Math.max(lo,Math.min(i,j));hi=Math.min(hi,Math.max(i,j))
       return lo<=hi
     }
     if(!axis(dx*c-dz*s,vx*c-vz*s,o.w)||!axis(dx*s+dz*c,vx*s+vz*c,o.d))return
     if(!axis(a[1]-(o.top+o.bottom)*.5,vy,(o.top-o.bottom)*.5))return
     if(lo<time){time=lo;hit=o}
   })
   return {time,hit}
 }
 roof(x,z,below=Infinity,r=0){
   let top=-Infinity
   this.each(x,z,r,o=>{
    if(o.kind==='tree'||o.kind==='soft'||o.kind==='railing'||o.top>below||o.top<=top)return
    const px=x-o.x,pz=z-o.z
    if(Math.abs(px*o.c-pz*o.s)<=o.w+r&&Math.abs(px*o.s+pz*o.c)<=o.d+r)top=o.top
   })
   return top
 }
}
