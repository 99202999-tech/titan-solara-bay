// Character modelling tools. Use millimetres for the pattern pieces, metres
// for the rig and renderer. All surfaces are built once, on the first instance.
import {TAU,unit,mixColor} from '../core/math.js'

const {sin,cos,hypot}=Math
export const sides=[-1,1]
export const ink=0x17203a,cream=0xffefcf,chrome=0xcad3dc,black=0x111932
export const cloth=11,dye=12,white=0xffffff
const profiles=new Map()
export function circle(n){
  if(!profiles.has(n))profiles.set(n,Array.from({length:n},(_,i)=>[sin(i*TAU/n),-cos(i*TAU/n)]))
  return profiles.get(n)
}

const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const metres=p=>[p[0]*.001,p[1]*.001,p[2]*.001]
export function dot(m,p,r,color,mat=0,n=6,k=3,roll=0){
  m.ellipsoid(metres(p),metres(r),n,k,color,mat,0,0,roll)
}
export function quad(m,a,b,c,d,color,mat=0){
  m.quad(metres(a),metres(b),metres(c),metres(d),color,mat)
}
export function tri(m,a,b,c,color,mat=0){
  m.tri(metres(a),metres(b),metres(c),color,mat)
}

// A grid with one vertex per grid point. A change of fabric splits colour
// and material only. Normals stay continuous over the pattern seams. Points
// are [x, y, z, optional vertex colour, optional AO].
export function surface(m,rows,color,mat=0,loop=false,bands=null,caps=0){
  const n=rows[0].length,last=rows.length-1
  let prevBase
  for(let i=0;i<=last;i++){
    const row=rows[i],lower=rows[i-1]||row,upper=rows[i+1]||row
    const before=bands?.[i],after=bands?.[i+1]
    const c0=before?.[0]??color,k0=before?.[1]??mat
    const c1=after?.[0]??color,k1=after?.[1]??mat
    const c=i?c0:c1,k=i?k0:k1
    const split=i>0&&i<last&&(c0!==c1||k0!==k1)
    const start=m.count
    for(let j=0;j<n;j++){
      const left=row[j-1]||(loop?row[n-1]:row[j])
      const right=row[j+1]||(loop?row[0]:row[j])
      // A ribbon such as a lash may taper to a single point. Use the
      // adjacent section's tangent there and omit the collapsed triangle.
      const tangentAt=!loop&&same(lower[j],upper[j])?(j?j-1:1):j
      const a=lower[tangentAt],b=upper[tangentAt],p=row[j]
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
      const tx=right[0]-left[0],ty=right[1]-left[1],tz=right[2]-left[2]
      const x=dy*tz-dz*ty,y=dz*tx-dx*tz,z=dx*ty-dy*tx
      const len=Math.sqrt(x*x+y*y+z*z)
      const scale=len?1/len:1
      const ao=p[4]??1
      m.vert(p[0]*.001,p[1]*.001,p[2]*.001,x*scale,len?y*scale:1,z*scale,p[3]??c,k,0,0,ao)
    }
    if(i>0){
      for(let j=0;j<n-(loop?0:1);j++){
        const w=(j+1)%n
        if(loop||!same(lower[j],row[j]))m.index(prevBase+j,start+j,start+w)
        if(loop||!same(lower[w],row[w]))m.index(prevBase+j,start+w,prevBase+w)
      }
    }
    prevBase=start
    if(split){
      prevBase=m.count
      for(let j=0;j<n;j++){
        const p=row[j],q=(start+j)*28+12
        m.vert(p[0]*.001,p[1]*.001,p[2]*.001,m.n[q]/127,m.n[q+1]/127,m.n[q+2]/127,p[3]??c1,k1,0,0,p[4]??1)
      }
    }
    if((i===0&&(caps&1))||(i===last&&(caps&2))){
      const axis=unit(cross(delta(row[1],row[0]),delta(row[2],row[0])))
      const base=m.count,sign=i?-1:1
      for(const p of row)m.vert(p[0]*.001,p[1]*.001,p[2]*.001,axis[0]*sign,axis[1]*sign,axis[2]*sign,p[3]??c,k,0,0,p[4]??1)
      for(let j=1;j<n-1;j++){
        if(i)m.index(base,base+j+1,base+j)
        else m.index(base,base+j,base+j+1)
      }
    }
  }
}

// Cut a garment with horizontal cross sections. Each section is
// [height, xRadius, zRadius, zOffset, fabricBelow, matBelow, xOffset, AO].
export function loft(m,profile,sections,color,mat=cloth,caps=3,cut=null){
  if(typeof profile==='number')profile=circle(profile)
  const bands=[]
  const rows=sections.map(([y,rx,rz,z=0,c=color,k=mat,x=0,ao=1])=>{
    bands.push([c,k])
    return profile.map(([u,v])=>{
      const point=[u*rx+x,y,v*rz+z,undefined,ao]
      if(cut)cut(point,u,v)
      return point
    })
  })
  surface(m,rows,color,mat,true,bands,caps)
  return rows
}

// A tapered tube with an elliptical cross section. Guide is the wide axis.
// Parallel transport avoids visible twists at the crown of a curl.
export function sweep(m,path,color,n=5,guide=[1,0,0],mat=0,caps=0){
  const rows=[],bands=[]
  for(let i=0;i<path.length;i++){
    const [x,y,z,rx,ry=rx,c=color,k=mat,ao=1]=path[i]
    const axis=unit(delta(path[i+1]||path[i],path[i-1]||path[i]))
    let v=cross(axis,guide)
    if(hypot(...v)<.001)v=cross(axis,Math.abs(axis[1])<.9?[0,1,0]:[1,0,0])
    v=unit(v)
    const u=guide=cross(v,axis)
    bands.push([c,k])
    rows.push(circle(n).map(([a,b])=>{
      const r=rx*a,t=-ry*b
      return [x+u[0]*r+v[0]*t,y+u[1]*r+v[1]*t,z+u[2]*r+v[2]*t,undefined,ao]
    }))
  }
  surface(m,rows,color,mat,true,bands,caps)
  return rows
}

// Catmull-Rom interpolation for close-up garment patterns and hair.
// Control points on colour and fabric seams remain exact. Passing a numeric
// dimension also works for paths with radius channels instead of tint/AO.
export function smooth(line,closed=false,channels=3){
  const n=line.length,out=[]
  for(let i=0;i<n;i++){
    const a=line[i-1]||(closed?line[n-1]:line[0]),b=line[i]
    const c=line[i+1]||(closed?line[0]:null),d=line[i+2]||(closed?line[(i+2)%n]:line[n-1])
    out.push(b)
    if(!c)break
    const p=[]
    for(let j=0;j<channels;j++)p[j]=(9*(b[j]+c[j])-a[j]-d[j])/16
    if(channels===3){
      if(b[3]!=null&&c[3]!=null)p[3]=mixColor(b[3],c[3],.5)
      if(b[4]!=null||c[4]!=null)p[4]=.5*((b[4]??1)+(c[4]??1))
    }
    out.push(p)
  }
  return out
}
