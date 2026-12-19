// Distances in metres, headings clockwise from north (-Z), Y up.
export const PI=Math.PI, TAU=PI*2, DEG=PI/180
export const clamp=(n,min=0,max=1)=>n<min?min:n>max?max:n
export const lerp=(a,b,t)=>a+(b-a)*t
export const invlerp=(a,b,x)=>clamp((x-a)/(b-a))
export const smooth=(x)=>x*x*(3-2*x)
export const ease=(a,b,x)=>smooth(invlerp(a,b,x))
export const mod=(a,b)=>a-b*Math.floor(a/b)
export const angle=a=>mod(a+PI,TAU)-PI
export const approach=(x,t,amount)=>x+clamp(t-x,-amount,amount)
export const damp=(x,t,k,dt)=>t+(x-t)*Math.exp(-k*dt)
export const dampAngle=(x,t,k,dt)=>angle(x+angle(t-x)*(1-Math.exp(-k*dt)))
export const sq=(a)=>a*a
export const d2=(a,b)=>sq(a.x-b.x)+sq(a.z-b.z)
export const distance=(a,b)=>Math.sqrt(d2(a,b))
export const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
export const localPoint=(p,right,forward,dir=p.dir)=>({x:p.x+right*Math.cos(dir)+forward*Math.sin(dir),z:p.z+right*Math.sin(dir)-forward*Math.cos(dir)})
export const rgb=(c)=>[(c>>>16&255)/255,(c>>>8&255)/255,(c&255)/255]
export const packColor=([r,g,b])=>(Math.round(clamp(r)*255)<<16)|(Math.round(clamp(g)*255)<<8)|Math.round(clamp(b)*255)
export const mixColor=(a,b,t)=>{const [r,g,h]=rgb(b),c=rgb(a);return packColor([lerp(c[0],r,t),lerp(c[1],g,t),lerp(c[2],h,t)])}
export const mixVec=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
export const shade=(a,v)=>packColor(rgb(a).map(x=>x*v))
export const unit=(a)=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
export function hash(x,z=0,seed=0) {
  let n=Math.imul(x,0x68e31da4)^Math.imul(z,0xb5297a4d)^Math.imul(seed+31,0x1b56c4e9)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
export function random(seed=0) {
  let state=(seed*968543211)|0
  function next(a=0,b=1) {
    let v=state=(state+0x6d2b79f5)|0
    v=Math.imul(v^(v>>>15), v|1)
    v^=v+Math.imul(v^(v>>>7),v|61)
    return lerp(a,b,((v^(v>>>14))>>>0)/4294967296)
  }
  next.int=(a,b)=>Math.floor(next(a,b+1))
  next.pick=arr=>arr[Math.floor(next()*arr.length)]
  return next
}
export function noise(x,z,seed=0) {
  const xi=Math.floor(x),zi=Math.floor(z),s=smooth(x-xi),t=smooth(z-zi)
  return lerp(lerp(hash(xi,zi,seed),hash(xi+1,zi,seed),s),lerp(hash(xi,zi+1,seed),hash(xi+1,zi+1,seed),s),t)
}
export function projectSegment(x,z,a,b,out={}) {
  let vx=b.x-a.x,vz=b.z-a.z,dx=x-a.x,dz=z-a.z
  const t=out.t=clamp((dx*vx+dz*vz)/(vx*vx+vz*vz||1))
  out.x=a.x+vx*t;out.z=a.z+vz*t
  dx=x-out.x;dz=z-out.z
  out.dist2=dx*dx+dz*dz
  return out
}
export function rotate(x,y,z,rx=0,ry=0,rz=0){
  let a=x*Math.cos(rz)-y*Math.sin(rz), b=x*Math.sin(rz)+y*Math.cos(rz)
  let c=b*Math.sin(rx)+z*Math.cos(rx)
  return [a*Math.cos(ry)+c*Math.sin(ry), b*Math.cos(rx)-z*Math.sin(rx), -a*Math.sin(ry)+c*Math.cos(ry)]
}
export function transform(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx,out=new Float32Array(16)){
  let a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz)
  out[0]=(c*e+d*b*f)*sx;out[1]=a*f*sx;out[2]=(c*b*f-d*e)*sx;out[3]=0
  out[4]=(d*b*e-c*f)*sy;out[5]=a*e*sy;out[6]=(c*b*e+d*f)*sy;out[7]=0
  out[8]=d*a*sz;out[9]=-b*sz;out[10]=c*a*sz;out[11]=0
  out[12]=x;out[13]=y;out[14]=z;out[15]=1
  return out
}
export function apply(matrix,[x,y,z],w=1) {
  return [matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12]*w, matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13]*w, matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]*w]
}
