// Common geometry helpers for TITAN’s original trees and hedges.
const {sin,cos,sqrt,PI,max,min}=Math, TAU=2*PI
const GOLDEN=PI*(3-sqrt(5))
const LEAF=16, FOLD=34, HUSK=35
const clamp=x=>max(0,min(1,x))
const mix=(x,y,t)=>x+(y-x)*t
const unit=v=>{
   const k=1/(Math.hypot(...v)||1)
   return [v[0]*k,v[1]*k,v[2]*k]
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const move=(a,b,f)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f]
const polar=(p,a,r,y=0,z=0)=>[p[0]+r*cos(a)-z*sin(a),p[1]+y,p[2]+r*sin(a)+z*cos(a)]
const color=(r,g,b)=>(min(255,r+.5)|0)<<16|(min(255,g+.5)|0)<<8|(min(255,b+.5)|0)
const tint=(c,k)=>color((c>>16)*k,(c>>8&255)*k,(c&255)*k)
function stream(seed){
 let x=Math.imul(seed+1941,1597334677)
 return (a=0,b=1)=>{
   x^=x<<13;x^=x>>>17;x^=x<<5
   return a+(b-a)*((x>>>0)/4294967296)
 }
}
function bridge(m,l,r){
 for(let i=1;i<l.length;i++)m.index(l[i-1],r[i-1],r[i]).index(l[i-1],r[i],l[i])
}

export {GOLDEN,TAU,FOLD,HUSK,LEAF,clamp,mix,tint,unit,stream,move,sub,cross,polar,bridge}
