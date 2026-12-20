import {mixColor,lerp} from '../core/math.js'
import {TILE} from './geo.js'

const masks=new WeakMap()
const edges=({x,z,w,d})=>[x-w*.5,x+w*.5,z-d*.5,z+d*.5]

// An oblique camera can no longer resolve a strip of asphalt a few centimetres
// above the grass. Remove the hidden triangles under each large, flat surface.
// An edge cut interpolates the original vertex attributes on that triangle.
export function terrainMask(m,plan,i,j){
 let all=masks.get(plan)
 if(!all){
   all=[]
   for(const o of plan.major){
     if(o.type==='lot'||o.type==='runway'||o.type==='boardwalk')all.push(edges(o))
     if(o.type==='runway'){
       const x=o.x-o.w*.5
       for(const z of [-240,120,345])all.push([x-36,x,z-13,z+13])
     }
     if(o.type==='boardwalk')all.push([-960,960,729,731.25])
   }
   masks.set(plan,all)
 }
 const areas=all.filter(([a,b,c,d])=>a<(i+1)*TILE&&b>i*TILE&&c<(j+1)*TILE&&d>j*TILE)
 if(!areas.length)return null
 const colour=i=>(m.b[i*28+16]<<16)|(m.b[i*28+17]<<8)|m.b[i*28+18]
 const point=(a,b,k,v)=>{
   const {f,n}=m,l=a*7,r=b*7,u=a*28,w=b*28
   const t=(v-f[l+k])/(f[r+k]-f[l+k])
   const val=i=>lerp(f[l+i],f[r+i],t)
   const normal=i=>lerp(n[u+i],n[w+i],t)/127
   return m.vert(k===0?v:val(0),val(1),k===2?v:val(2),normal(12),normal(13),normal(14),
     mixColor(colour(a),colour(b),t),m.b[u+19],val(5),val(6),normal(15))
 }
 const emit=(points,first)=>{
   if(points.length<3)return
   for(let j=first;j<areas.length;j++){
     const [a,b,c,d]=areas[j]
     if(points.every(k=>m.f[k*7]<=a)||points.every(k=>m.f[k*7]>=b)||
        points.every(k=>m.f[k*7+2]<=c)||points.every(k=>m.f[k*7+2]>=d))continue
     if(points.every(k=>m.f[k*7]>=a&&m.f[k*7]<=b&&m.f[k*7+2]>=c&&m.f[k*7+2]<=d))return
     for(const [axis,edge,sign] of [[0,a,1],[0,b,-1],[2,c,1],[2,d,-1]]){
       const inside=[],outside=[]
       let prev=points[points.length-1],s=(m.f[prev*7+axis]-edge)*sign
       for(const k of points){
         const q=(m.f[k*7+axis]-edge)*sign
         if(s*q<0){
           const v=point(prev,k,axis,edge)
           inside.push(v);outside.push(v)
         }
         if(q>=0)inside.push(k)
         if(q<=0)outside.push(k)
         prev=k;s=q
       }
       if(outside.length>=3)emit(outside,j+1)
       points=inside
       if(points.length<3)return
     }
     return
   }
   for(let i=1;i<points.length-1;i++)m.index(points[0],points[i],points[i+1])
 }
 return (a,b,c)=>emit([a,b,c],0)
}

// Coplanar paint and pavement are cut from one slab. A sweep over the
// stripe endpoints creates disjoint rectangles, including the runway IDs.
export function paintedSlab(m,o,y,col,marks){
 // Snap endpoints once to GPU precision. The same stroke can come from
 // two independently calculated glyphs. Sub-ULP differences would split
 // their common x edge, collapsing it again only on upload.
 const [x0,x1,z0,z1]=edges(o).map(Math.fround)
 for(const a of marks)for(let i=0;i<4;i++)a[i]=Math.fround(a[i])
 const xList=[...new Set([x0,x1,...marks.flatMap(a=>[a[0],a[1]])])].sort((a,b)=>a-b)
 // Paired strip edges use the same vertices as both neighbours. A single
 // 1,185 m edge meeting many short dashes would otherwise leave pinholes.
 const edge=new Map()
 for(const x of xList){
   const stops=new Set([z0,z1])
   for(const [a,b,u,v] of marks)if(a<=x&&x<=b){stops.add(u);stops.add(v)}
   edge.set(x,[...stops].sort((a,b)=>a-b))
 }
 const rect=(a,b,u,v,pigment=col,mat=17)=>{
   if(b-a<.0005||v-u<.0005)return
   const left=edge.get(a),right=edge.get(b)
   let i=0,j=0
   while(left[i]<=u+.0001)i++
   while(right[j]<=u+.0001)j++
   const add=(x,z)=>m.vert(x,y,z,0,1,0,pigment,mat)
   let l=add(a,u),r=add(b,u),lc=u,rc=u
   while(lc<v||rc<v){
     const x=Math.min(v,left[i]??v),z=Math.min(v,right[j]??v)
     if(lc<v&&(x<=z||rc===v)){
       const n=add(a,x)
       m.index(l,n,r)
       i++;l=n;lc=x
     }else{
       const n=add(b,z)
       m.index(l,n,r)
       j++;r=n;rc=z
     }
   }
 }
 marks.sort((a,b)=>a[2]-b[2])
 for(let j=0;j<xList.length-1;j++){
   const a=xList[j],b=xList[j+1]
   if(a<x0||b>x1)continue
   let from=z0
   for(const [low,high,u,v,c,id] of marks){
     if(low>=b||high<=a||v<=from||u>=z1)continue
     rect(a,b,from,u)
     rect(a,b,Math.max(u,from),Math.min(v,z1),c,id)
     from=Math.min(v,z1)
   }
   rect(a,b,from,z1)
 }
 const boundary=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]
 for(let j=0;j<4;j++){
   const [x,z]=boundary[j],[u,v]=boundary[(j+1)%4]
   m.quad([x,y,z],[u,y,v],[u,y-.18,v],[x,y-.18,z],col,17)
 }
}
