// Solara Bay Motor Works. Original C12 bodywork, dimensions in metres.
// Helpers for the small formed parts shared by the exterior, cabin and rims.
export const {PI, sin, cos, abs, max, min, sqrt} = Math
export const sides=[-1,1]
export const white=0xffffff, rubber=0x17181c, graphite=0x303036, dark=0x090b0e, steel=0x91959b, silver=0xd4d3c9
export const blend=(a,b,t)=>a+(b-a)*t
export const sat=x=>min(1,max(0,x))
export const span=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>blend(a,b,i/n))
export const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
export const shift=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz]
export const mix3=(a,b,t)=>[blend(a[0],b[0],t),blend(a[1],b[1],t),blend(a[2],b[2],t)]
export const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]]
export const norm=([x,y,z])=>{
  const mag=sqrt(x*x+y*y+z*z)
  return mag>1e-10?[x/mag,y/mag,z/mag]:[0,1,0]
}
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export const smooth=x=>sat(x)**2*(3-2*sat(x))

// Cubic interpolation with monotone slopes keeps the silhouette within the
// measured stations. Each part uses the same rail through a door or panel gap.
export function spline(rows){
  const n=rows.length-1
  const slopes=rows.map((row,i)=>row.slice(1).map((_,k)=>{
    const d=j=>(rows[j+1][k+1]-rows[j][k+1])/(rows[j+1][0]-rows[j][0])
    if(i===0)return d(0)
    if(i===n)return d(n-1)
    const a=d(i-1),b=d(i)
    return a*b>0?2*a*b/(a+b):0
  }))
  return u=>{
    let j=0
    while(j<n-1&&rows[j+1][0]<u)j++
    const a=rows[j],b=rows[j+1],step=b[0]-a[0],t=sat((u-a[0])/step)
    return slopes[j].map((s,k)=>{
      const x=a[k+1],y=b[k+1],m=y-x
      return x+t*(m+(1-t)*((s*step-m)*(1-t)+(m-slopes[j+1][k]*step)*t))
    })
  }
}

// Indexed strips with optional analytic normals. Skip collapsed triangles at
// the apex of a window and where the arch intersects a body character line.
export function patch(m,U,V,sample,col,mat=0,ao=1,normal=null,uv=null){
  const w=U.length,h=V.length,g=m.count
  const points=[]
  for(const v of V)for(const u of U)points.push(sample(u,v))
  const face=(a,b,c)=>{
    const p=points[a],q=points[b],r=points[c]
    const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],s=r[0]-p[0],t=r[1]-p[1],l=r[2]-p[2]
    const i=y*l-z*t,j=z*s-x*l,k=x*t-y*s
    if(i*i+j*j+k*k>1e-16)m.index(g+a,g+b,g+c)
  }
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
    const u=U[i],v=V[j],p=points[k]
    let n
    if(normal)n=normal(u,v,p)
    else {
      const along=sub(points[i+1<w?k+1:k],points[i?k-1:k])
      const side=sub(points[j+1<h?k+w:k],points[j?k-w:k])
      n=norm(cross(along,side))
    }
    const shade=typeof ao==='function'?ao(u,v):ao
    const st=uv?uv(u,v):[i/(w-1),j/(h-1)]
    m.vert(...p,...n,col,mat,st[0],st[1],shade)
    if(i&&j){face(k-w-1,k-w,k);face(k-w-1,k,k-1)}
  }
}
export function line(m,path,r,c,mat=10,n=5){
  for(let i=1;i<path.length;i++)m.tube(path[i-1],path[i],r,n,c,mat,r,false)
}
export function strip(m,U,point,w,c,mat=10,ao=.9){
  patch(m,U,[-w/2,w/2],point,c,mat,ao)
}

// A rounded, inset face. The mapping may be cylindrical or wrap around the
// end of a bumper. Separate bezel and lens faces can share the same UV grid.
export function face(m,map,x,y,w,h,r,c,id=0,d=0,bulge=0,n=2,part=0){
  const a=w*.5,b=h*.5
  const corner=(x,r)=>r>0?[1-r/x,1-r/x*.293,1]:[1]
  const axis=(v,l)=>{
    const e=corner(v,min(r,a*.985,b*.985)),f=e[0]
    return [...e.slice(1).reverse().map(t=>-t),...span(l,-f,f),...e.slice(1)]
  }
  const pt=(u,v)=>{
    let t=u*a,k=v*b
    const dx=max(0,abs(t)-a+r),dy=max(0,abs(k)-b+r)
    if(dx*dy>0){
      const size=sqrt(dx*dx+dy*dy),round=max(0,1-r/size)
      t-=Math.sign(t)*dx*round;k-=Math.sign(k)*dy*round
    }
    return map(x+t,y+k,d+bulge*(1-u*u)*(1-v*v))
  }
  patch(m,axis(a,n),axis(b,bulge?2:1),pt,c,id,.97,null,
    (u,v)=>[u*.5+.5+part*2,v*.5+.5])
}

// Hand-drawn narrow single-stroke lettering. Used for registration, embossed
// wheel marks and silver model badges, always as geometry on the actual part.
const glyphs={
 A:['00395980','1464'],B:['00096987866404','6483816000'],C:['8869290702206081'],
 E:['89090080','0464'],I:['0989','4940','0080'],L:['090080'],M:['0009448980'],N:['00098089'],
 O:['290702206082876929'],R:['00096987866404','4480'],S:['8869290706146482816001'],T:['0989','4940'],
 U:['090220608289'],V:['094089'],X:['0980','0089'],Y:['094489','4440'],
 '0':['290702206082876929'],'1':['274940','2070'],'2':['072969878564120080'],
 '3':['096987866444','6482816000'],'4':['6960','82620259'],'5':['89090464826000'],
 '6':['690702206082846404'],'7':['098930'],'8':['290706246486876929','246483826020021324'],
 '9':['846404062969878260'],'-':['1474']
}
export function lettering(m,map,str,x,y,w,h,thickness,c,id=0,slant=0,slot=0){
  const u=slot*2
  const uv=slot?[[u,0],[u+1,0],[u+1,1],[u,1]]:undefined
  const step=w/(str.length-.26)
  for(let i=0;i<str.length;i++)for(const path of glyphs[str[i]]||[]){
    let prev=null
    for(let j=0;j<path.length;j+=2){
      const a=+path[j]/8,b=+path[j+1]/9
      const p=[x-.5*w+(i+.74*a)*step+(b-.5)*slant,y+(b-.5)*h]
      if(prev){
        const dx=p[0]-prev[0],dy=p[1]-prev[1]
        const scale=thickness*.5/Math.hypot(dx,dy)
        const point=([a,b],s,t)=>map(a+scale*(s*dy+t*dx),b+scale*(-s*dx+t*dy))
        m.quad(point(prev,-1,-.38),point(p,-1,.38),point(p,1,.38),point(prev,1,-.38),c,id,uv)
      }
      prev=p
    }
  }
}
