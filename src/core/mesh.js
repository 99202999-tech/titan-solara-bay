import {transform,apply,unit,TAU} from './math.js'

// Position f32x3, normal + AO snorm8x4, sRGB + surface unorm8x4, UV f32x2.
// Same binary layout for worker, WebGPU and WebGL, without repacking.
export const STRIDE=28
export const MAT = Object.freeze({
  PLAIN:0,PAINT:1,METAL:2,GLASS:3,GLOW:4,LAMP:5,BRAKE:6,HEAD:7,RED:8,BLUE:9,
  RUBBER:10,CLOTH:11,TRIM:12,GLOSS:13,LEFT:14,RIGHT:15,LEAF:16,ROAD:17,MARK:18,
  WINDOW:19,FACADE:20,SIGN:21,GRASS:22,SAND:23,ROCK:24,WATER:25,CEMENT:26,
  STUCCO:27,BRICK:28,TILE:29,POOL:30,FLAG:31,STRIP:32,GRID:33,
  PALM:34,BARK:35,OPTIC:36,REAR_VIEW:37,LEFT_MIRROR:38,RIGHT_MIRROR:39,
  SHADOW:40,SPRITE:41,BEAM:42,RING:43,FLARE:44,RAIN:45,FOAM:46,SMOKE:47,TEAK:51
})
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)))
const boxIndices=[[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[6,7,3,2],[0,1,5,4]]
const boxNormals=[[0,0,1],[0,0,-1],[-1,0,0],[1,0,0],[0,1,0],[0,-1,0]]
const UV=[[0,1],[1,1],[1,0],[0,0]]
const circles=new Map()
function circle(s) {
  if(!circles.has(s)) circles.set(s,Array.from({length:s},(_,i)=>[Math.cos(TAU*i/s),Math.sin(TAU*i/s)]))
  return circles.get(s)
}
export class Mesh {
  constructor(reserve=128) {
    this.count=0;this.length=0
    this.grow(reserve)
    this.indices=new Uint32Array(reserve*2)
  }
  grow(n) {
    const data=new ArrayBuffer(STRIDE*n)
    const b=new Uint8Array(data)
    if(this.b)b.set(this.b)
    this.data=data;this.b=b;this.f=new Float32Array(data);this.n=new Int8Array(data)
  }
  child(){return new Mesh()}
  vert(x,y,z,nx,ny,nz,color,mat=0,u=0,v=0,ao=1) {
    const i=this.count++,k=i*7,j=i*STRIDE
    if(j>=this.b.length)this.grow(Math.max(32,i*2))
    const {b,f,n}=this
    f[k]=x;f[k+1]=y;f[k+2]=z
    n[j+12]=Math.round(nx*127);n[j+13]=Math.round(ny*127);n[j+14]=Math.round(nz*127);n[j+15]=Math.round(ao*127)
    b[j+16]=color>>16;b[j+17]=color>>8;b[j+18]=color;b[j+19]=mat
    f[k+5]=u;f[k+6]=v
    return i
  }
  index(a,b,c) {
    const i=this.length
    if(i+3>this.indices.length){
      const ni=new Uint32Array(Math.max(72,this.indices.length*2));ni.set(this.indices);this.indices=ni
    }
    this.indices[i]=a;this.indices[i+1]=b;this.indices[i+2]=c
    this.length=i+3
    return this
  }
  tri(a,b,c,col,mat=0,uv=UV,n=normal(a,b,c)) {
    const i=this.count
    this.vert(...a,...n,col,mat,...uv[0]);this.vert(...b,...n,col,mat,...uv[1]);this.vert(...c,...n,col,mat,...uv[2])
    return this.index(i,i+1,i+2)
  }
  quad(a,b,c,d,col,mat=0,uv=UV,n=normal(a,b,c),ao=null) {
    const i=this.count
    this.vert(...a,...n,col,mat,...uv[0],ao?.[0]);this.vert(...b,...n,col,mat,...uv[1],ao?.[1])
    this.vert(...c,...n,col,mat,...uv[2],ao?.[2]);this.vert(...d,...n,col,mat,...uv[3],ao?.[3])
    return this.index(i,i+1,i+2).index(i,i+2,i+3)
  }
  box(x,y,z,w,h,d,col,mat=0,rx=0,ry=0,rz=0){
    const t=(rx||ry||rz)?transform(x,y,z,rx,ry,rz):null
    const p=[]
    for(let i=0;i<8;i++){
      const a=i&1?w*.5:-w*.5,b=i&2?h*.5:-h*.5,c=i&4?d*.5:-d*.5
      p.push(t?apply(t,[a,b,c]):[x+a,y+b,z+c])
    }
    for(let i=0;i<6;i++) {
      const [a,b,c,d]=boxIndices[i],norm=boxNormals[i]
      this.quad(p[a],p[b],p[c],p[d],col,mat,UV,t?apply(t,norm,0):norm)
    }
    return this
  }
  tube(a,b,r,s,col,mat=0,endR=r,caps=true){
    s=Math.max(3,Math.floor(s))
    const delta=sub(b,a),axis=unit(delta)
    const u=unit(cross(axis,Math.abs(axis[1])<.9?[0,1,0]:[1,0,0])),v=cross(axis,u)
    const ring=circle(s)
    let top=[],bot=[]
    for(let i=0;i<s;i++){
      const [c,d]=ring[i], x=u[0]*c+v[0]*d, y=u[1]*c+v[1]*d,z=u[2]*c+v[2]*d
      bot.push([a[0]+x*r,a[1]+y*r,a[2]+z*r])
      top.push([b[0]+x*endR,b[1]+y*endR,b[2]+z*endR])
    }
    for(let i=0;i<s;i++){
      const j=(i+1)%s
      if(!r)this.tri(a,top[j],top[i],col,mat)
      else if(!endR)this.tri(bot[i],bot[j],b,col,mat)
      else this.quad(bot[i],bot[j],top[j],top[i],col,mat)
    }
    if(caps)for(const [rad,p,norm] of [[r,bot,axis.map(v=>-v)],[endR,top,axis]])if(rad){
      const base=this.count
      for(let i=0;i<s;i++)this.vert(...p[i],...norm,col,mat)
      for(let i=1;i<s-1;i++)if(p===top)this.index(base,base+i,base+i+1);else this.index(base,base+i+1,base+i)
    }
    return this
  }
  ellipsoid(center,radii,s,rings,col,mat=0,rx=0,ry=0,rz=0){
    const t=transform(...center,rx,ry,rz),circ=circle(s)
    const base=this.count
    for(let j=0;j<=rings;j++) {
      const lat=Math.PI*j/rings
      for(let i=0;i<s;i++){
        const [c,d]=circ[i],r=Math.sin(lat)
        const p=[c*r,Math.cos(lat),d*r]
        const pos=apply(t,p.map((x,k)=>x*radii[k]))
        const norm=unit(apply(t,p.map((x,k)=>x/(radii[k]||1)),0))
        const a=base+j*s+i,b=base+j*s+(i+1)%s
        this.vert(...pos,...norm,col,mat,i/s,j/rings)
        if(j<rings){
          if(j!==0)this.index(a,b,a+s)
          if(j!==rings-1)this.index(b,b+s,a+s)
        }
      }
    }
    return this
  }
  add(m,pos=[0,0,0],rot=[0,0,0],scale=[1,1,1]){
    const base=this.count, t=transform(...pos,...rot,...scale), it=transform(...pos,...rot,...scale.map(v=>1/v))
    const {b,f,n}=m
    for(let i=0;i<m.count;i++){
      const j=i*STRIDE,k=i*7
      this.vert(...apply(t,[f[k],f[k+1],f[k+2]]),...unit(apply(it,[n[j+12],n[j+13],n[j+14]],0)),(b[j+16]<<16)|(b[j+17]<<8)|b[j+18],b[j+19],f[k+5],f[k+6],n[j+15]/127)
    }
    for(let i=0;i<m.length;i+=3)this.index(base+m.indices[i],base+m.indices[i+1],base+m.indices[i+2])
    return this
  }
  freeze() {
    const indices=this.count<=65535?new Uint16Array(this.indices.subarray(0,this.length)):this.indices.slice(0,this.length)
    return {vertices:this.b.slice(0,this.count*STRIDE),indices}
  }
}
