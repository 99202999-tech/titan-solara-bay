// Mesh vocabulary shared by the Solara street façades and walk-in venues.
// All dimensions are metres. Everything joins the chunk mesh in the world
// worker, including signs, small light fittings and the curved balcony fronts.
import {PI,TAU,shade} from '../core/math.js'
import {MAT} from '../core/mesh.js'
import {labelUV} from '../assets/labels.js'

export const ivory=0xffeed4,ink=0x203349,bronze=0xc99657
export const TOP=1,BASE=2,BOTH=3
const axes=[[0,1],[1,0],[0,-1],[-1,0]]
const circles=new Map()
function arc(steps) {
 if(!circles.has(steps)){
  const angles=[]
  for(let i=0;i<steps;i++)angles.push([Math.cos(i*PI*.5/steps),Math.sin(i*PI*.5/steps)])
  angles.push([0,1])
  circles.set(steps,angles)
 }
 return circles.get(steps)
}

// A convex, rounded floor plate. Normals are continuous around the bends.
// Integer UV spans let window frames land exactly at the tangent points.
// Stacking these profiles avoids hidden floors in multi-storey façades.
export function shell(m,x,z,w,d,r,steps,bottom,top,col,mat=0,lids=0,bay=0,rows=1,ao=.84,roof=col,roofMat=MAT.CEMENT){
 const X=w*.5,Z=d*.5
 const a=bay?Math.floor(Math.abs(x)%37):0
 const b=bay?Math.floor(Math.abs(z)%23):0
 if(r<.01||steps===0){
   const corners=[[x-X,z+Z],[x+X,z+Z],[x+X,z-Z],[x-X,z-Z]]
   for(let i=0;i<4;i++){
     const [u,v]=corners[i],[p,q]=corners[(i+1)&3]
     const cols=bay?Math.max(1,Math.round((i%2?d:w)/bay)):1
     const f=m.count,[nx,nz]=axes[i]
     m.vert(u,bottom,v,nx,0,nz,col,mat,a,b+rows,ao)
     m.vert(p,bottom,q,nx,0,nz,col,mat,a+cols,b+rows,ao)
     m.vert(p,top,q,nx,0,nz,col,mat,a+cols,b)
     m.vert(u,top,v,nx,0,nz,col,mat,a,b)
     m.index(f,f+1,f+2).index(f,f+2,f+3)
   }
   if(lids&TOP)m.quad([x-X,top,z+Z],[x+X,top,z+Z],[x+X,top,z-Z],[x-X,top,z-Z],roof,roofMat)
   if(lids&BASE)m.quad([x-X,bottom,z-Z],[x+X,bottom,z-Z],[x+X,bottom,z+Z],[x-X,bottom,z+Z],shade(col,.78))
   return
 }
 const rad=Math.min(r,X-.06,Z-.06)
 const bend=arc(steps),columns=bay?Math.max(1,Math.round(rad*PI*.5/bay)):1
 const first=m.count,segments=(steps+1)*4
 let u=a
 for(let i=0;i<=4;i++){
   const [dx,dz]=axes[i&3],cx=x+(dx+dz)*(X-rad),cz=z+(dz-dx)*(Z-rad)
   const end=u+columns
   for(let j=0;j<=(i===4?0:steps);j++){
     const [cos,sin]=bend[j],nx=dx*cos+dz*sin,nz=dz*cos-dx*sin
     const px=cx+nx*rad,pz=cz+nz*rad,t=u+columns*j/steps
     const k=m.vert(px,bottom,pz,nx,0,nz,col,mat,t,b+rows,ao)
     m.vert(px,top,pz,nx,0,nz,col,mat,t,b)
     if(k!==first)m.index(k-2,k,k+1).index(k-2,k+1,k-1)
   }
   u=end+(bay?Math.max(1,Math.round(((i%2?w:d)-2*rad)/bay)):1)
 }
 // The ring is convex. Triangulate each cap with the minimum n - 2
 // triangles, using the tangent at the end of the first long side as anchor.
 for(let flag=1;flag<=2;flag++)if(lids&flag){
   const up=flag===TOP,ny=up?1:-1,y=up?top:bottom,skin=up?roofMat:0
   const c=up?roof:shade(col,.78)
   const anchor=m.count
   for(let i=0;i<segments;i++){
     const p=(first+i*2)*7
     const k=m.vert(m.f[p],y,m.f[p+2],0,ny,0,c,skin)
     if(i>1){
       if(up)m.index(anchor,k-1,k)
       else m.index(anchor,k,k-1)
     }
   }
 }
}

// Tapered elliptical bands form the observation gallery. Use the actual
// slope of the profile for smooth normals on both the soffit and the roof.
export function oval(m,x,z,w,d,bottom,top,a,b,steps,col,mat,roof=null){
 const first=m.count,dx=w*.5,dz=d*.5,slope=(a-b)/(top-bottom)
 const bays=Math.round(PI*(w+d)*.5/2.39),rows=Math.max(1,Math.round((top-bottom)/3.41))
 for(let i=0;i<=steps;i++){
   const angle=i*TAU/steps,ux=Math.sin(angle),uz=Math.cos(angle)
   const xx=dx*ux,zz=dz*uz,nx=ux/dx,nz=uz/dz,k=1/Math.hypot(nx,nz,slope)
   const u=bays*i/steps
   const j=m.vert(x+xx*a,bottom,z+zz*a,nx*k,slope*k,nz*k,col,mat,u,rows,.83)
   m.vert(x+xx*b,top,z+zz*b,nx*k,slope*k,nz*k,col,mat,u,0)
   if(i)m.index(j-2,j,j+1).index(j-2,j+1,j-1)
 }
 if(roof===null)return
 const origin=m.count
 for(let i=0;i<steps;i++){
   const p=(first+i*2+1)*7
   const j=m.vert(m.f[p],top,m.f[p+2],0,1,0,roof,MAT.METAL)
   if(i>1)m.index(origin,j-1,j)
 }
}

// Local coordinates on any cardinal wall, including the inside of a room.
// u grows towards the viewer's right, v upwards and t out of the wall.
export class Face {
 constructor(m,x,y,z,side=1,axis='z'){
   this.m=m;this.x=x;this.y=y;this.z=z
   this.dx=axis==='x'?side:0;this.dz=axis==='z'?side:0
 }
 p(u,v,t){return [this.x+this.dz*u+this.dx*t,this.y+v,this.z+this.dz*t-this.dx*u]}
 panel(u,v,t,w,h,c,mat=0,uv){
   const l=u-w*.5,r=u+w*.5,b=v-h*.5,a=v+h*.5
   this.m.quad(this.p(l,b,t),this.p(r,b,t),this.p(r,a,t),this.p(l,a,t),c,mat,uv)
 }
 // Plate attached at t and projecting depth towards the street. No rear face.
 plate(u,v,t,w,h,depth,c,mat=0,ends=true){
   const l=u-w*.5,r=u+w*.5,b=v-h*.5,a=v+h*.5,e=t+depth
   const p=this.p(l,b,e),q=this.p(r,b,e),s=this.p(r,a,e),o=this.p(l,a,e)
   const j=this.p(l,b,t),k=this.p(r,b,t),n=this.p(r,a,t),g=this.p(l,a,t)
   this.m.quad(p,q,s,o,c,mat)
   if(ends){
     this.m.quad(o,s,n,g,c,mat)
     this.m.quad(j,k,q,p,c,mat)
   }
   this.m.quad(q,k,n,s,c,mat)
   this.m.quad(j,p,o,g,c,mat)
 }
 label(u,v,t,w,h,index,tint=0xffffff){
   this.panel(u,v,t,w,h,tint,MAT.SIGN,labelUV(index))
 }
 // Flat disks and elliptical inlays are indexed, including narrow annuli.
 medallion(u,v,t,w,h,c,mat=0,hole=0,steps=16){
   const {m,dx,dz}=this
   const f=m.count
   if(!hole)m.vert(...this.p(u,v,t),dx,0,dz,c,mat)
   for(let i=0;i<steps;i++){
     const th=TAU*i/steps,x=Math.cos(th)*w*.5,y=Math.sin(th)*h*.5
     const k=m.vert(...this.p(u+x,v+y,t),dx,0,dz,c,mat)
     const next=i===steps-1?f+(hole?0:1):k+(hole?2:1)
     if(hole){
       m.vert(...this.p(u+x*hole,v+y*hole,t),dx,0,dz,c,mat)
       m.index(k,next,next+1).index(k,next+1,k+1)
     }else m.index(f,k,next)
   }
 }
}

// Inset arch: the flat spandrel sits in front of the glazing. The curved
// soffit is real geometry, important from pavement height under the awning.
export function arch(face,u,spring,t,width,rise,lintel,depth,col,steps=8,edge=0){
 const {m,dx,dz}=face,T=t+depth
 const half=width*.5
 let last,base
 for(let i=0;i<=steps;i++){
   const a=PI*i/steps,du=-Math.cos(a),dv=Math.sin(a)
   const x=u+half*du,y=spring+rise*dv
   const inner=face.p(x,y,T)
   const a1=m.vert(...inner,dx,0,dz,col,MAT.STUCCO)
   m.vert(...face.p(x,lintel,T),dx,0,dz,col,MAT.STUCCO)
   if(i)m.index(last,a1,a1+1).index(last,a1+1,last+1)
   last=a1
   const nx=-du*rise,nv=-dv*half,inv=1/Math.hypot(nx,nv)
   const k=m.vert(...inner,dz*nx*inv,nv*inv,-dx*nx*inv,edge||col,edge?MAT.LAMP:0)
   m.vert(...face.p(x,y,t),dz*nx*inv,nv*inv,-dx*nx*inv,shade(col,.55),edge?MAT.LAMP:0)
   if(i)m.index(base,base+1,k+1).index(base,k+1,k)
   base=k
 }
}

export function sign(m,x,y,z,width,height,number,face=1,axis='z',tint=0xffffff){
 new Face(m,x,y,z,face,axis).label(0,0,0,width,height,number,tint)
}


// Sloped canvas with an alternating scalloped valance and closed end caps.
export function awning(face,u,v,t,w,projection,drop,col,striped=true){
 const {m}=face
 const count=striped?2*Math.round(w*.87)+1:1,step=w/count
 const e=t+projection,b=v-drop
 for(let i=0;i<count;i++){
   const a=u-w*.5+i*step,c=a+step
   const fabric=i%2?ivory:col
   const k=face.p(a,b,e),l=face.p(c,b,e)
   m.quad(k,l,face.p(c,v,t),face.p(a,v,t),fabric)
   const f=face.p(a,b-.18,e),g=face.p(c,b-.18,e)
   m.quad(f,g,l,k,fabric)
   if(striped)m.tri(f,face.p(a+.5*step,b-.265,e),g,fabric)
 }
 const l=u-w*.5,r=u+w*.5
 m.tri(face.p(l,b,t),face.p(l,b,e),face.p(l,v,t),shade(col,.82))
 m.tri(face.p(r,b,e),face.p(r,b,t),face.p(r,v,t),shade(col,.82))
}

// Original TITAN wordmark from the main menu. Its geometry is split into
// horizontal trapezoids so the sunset stripes stay crisp at street level.
const marqueeBands=[[0,72,0xfff6dc],[74,84,0xffb349],[86,95,0xff743e],[97,106,0xff3854]]
const distantBand=[[0,106,0xffdb94]]
export function titan(f,u,v,t,width,height,detail=true){
 const p=(x,y)=>f.p(u+width*((x*.978+21-y*.1944)/490-.5),v+height*(.5-y/106),t)
 const slices=detail?marqueeBands:distantBand
 const strip=(y0,y1,l0,r0,l1=l0,r1=r0)=>{
   for(const [low,high,tint] of slices){
     const a=Math.max(y0,low),b=Math.min(y1,high)
     if(a>=b)continue
     const v0=(a-y0)/(y1-y0),v1=(b-y0)/(y1-y0)
     const left=l1-l0,right=r1-r0
     f.m.quad(p(l0+v1*left,b),p(r0+v1*right,b),p(r0+v0*right,a),p(l0+v0*left,a),tint,MAT.STRIP)
   }
 }
 strip(1,29,1,108)
 strip(29,105,36,73)
 strip(1,105,115,153)
 strip(1,29,160,273,160,260)
 strip(29,105,195,233)
 const left=y=>280-45*(y-1)/104,right=y=>326+43*(y-1)/104
 strip(1,28,280,326,left(28),right(28))
 strip(28,63,left(28),300.5,left(63),287)
 strip(28,63,300.5,right(28),314,right(63))
 strip(63,88,left(63),right(63),left(88),right(88))
 strip(88,105,left(88),278,235,272)
 strip(88,105,323,right(88),329,369)
 strip(1,53,373,409,373,441)
 strip(1,53,441,476)
 strip(53,105,373,407)
 strip(53,105,407,476,439,476)
}

// Monoline neon lettering for the handful of landmark marquees. Paths are
// drawn in a 6×10 grid with mitred joints so there are no overlapping quads.
const alphabet={
 ' ':[],D:[[0,5,0,10,3.8,10,6,7.8,6,2.2,3.8,0,0,0,0,5]],
 A:[[0,0,3,10,6,0],[1.2,3.8,4.8,3.8]],
 C:[[6,8,4.6,10,1.5,10,0,8.5,0,1.5,1.5,0,4.6,0,6,2]],
 E:[[6,10,0,10,0,0,6,0],[0,5,4.8,5]],
 F:[[6,10,0,10,0,0],[0,5,4.8,5]],
 G:[[6,8,4.6,10,1.5,10,0,8.5,0,1.5,1.5,0,6,0,6,4.5,3.4,4.5]],
 H:[[0,0,0,10],[6,0,6,10],[0,5,6,5]],
 I:[[1.3,0,4.7,0],[3,0,3,10],[1.3,10,4.7,10]],L:[[0,10,0,0,6,0]],
 M:[[0,0,0,10,3,5,6,10,6,0]],
 O:[[0,5,0,8.5,1.5,10,4.5,10,6,8.5,6,1.5,4.5,0,1.5,0,0,1.5,0,5]],
 P:[[0,0,0,10,4.7,10,6,8.7,6,6.2,4.7,4.9,0,4.9]],
 R:[[0,0,0,10,4.7,10,6,8.7,6,6.2,4.7,4.9,0,4.9],[2.5,4.9,6,0]],
 S:[[6,8.5,4.5,10,1.5,10,0,8.5,0,6.5,1.5,5,4.5,5,6,3.5,6,1.5,4.5,0,1.5,0,0,1.5]],
 T:[[0,10,6,10],[3,10,3,0]],V:[[0,10,3,0,6,10]]
}
export function neon(face,text,u,v,t,width,height,col,vertical=false,thickness=.105,mat=MAT.STRIP){
 const {m,dx,dz}=face
 const w=vertical?width:width/(text.length*1.35-.35)
 const h=vertical?height/(text.length*1.31-.31):height
 const px=w/6,py=h/10,r=thickness*h*.5
 for(let j=0;j<text.length;j++){
  const x=u-width*.5+(vertical?0:j*w*1.35),y=v+height*.5-h-(vertical?j*h*1.31:0)
  let layer=t
  for(const path of alphabet[text[j]]){
   const f=m.count
   let nx=0,ny=0
   for(let i=0;i<path.length;i+=2){
    let ax=nx,ay=ny
    if(i+2<path.length){
      const vx=(path[i+2]-path[i])*px,vy=(path[i+3]-path[i+1])*py
      const d=Math.hypot(vx,vy)
      nx=-vy/d;ny=vx/d
      if(!i){ax=nx;ay=ny}
    }
    const ratio=r/Math.max(.32,1+nx*ax+ny*ay)
    const mx=(nx+ax)*ratio,my=(ny+ay)*ratio
    const cap=(text[j]==='P'||text[j]==='R')&&path[i]===0&&i===path.length-2
    const a=x+path[i]*px+(cap?r:0),b=y+path[i+1]*py
    m.vert(...face.p(a+mx,b+my,layer),dx,0,dz,col,mat)
    m.vert(...face.p(a-mx,b-my,layer),dx,0,dz,col,mat)
    if(i)m.index(f+i-2,f+i-1,f+i+1).index(f+i-2,f+i+1,f+i)
   }
   layer+=.012
  }
 }
}


export function flat(m,x,y,z,w,d,col,mat=0){
 const a=w*.5,b=d*.5
 m.quad([x-a,y,z+b],[x+a,y,z+b],[x+a,y,z-b],[x-a,y,z-b],col,mat)
}
// A single sided projected circle or annulus. The renderer lights the
// visible side, so this also works on the underside of ceiling fixtures.
export function disc(m,x,y,z,r,col,mat=0,inner=0,steps=24){
 const f=m.count
 if(!inner)m.vert(x,y,z,0,1,0,col,mat)
 for(let i=0;i<steps;i++){
   const a=TAU*i/steps,c=Math.cos(a),s=Math.sin(a)
   const k=m.vert(x+c*r,y,z-s*r,0,1,0,col,mat)
   const end=i===steps-1?f+(inner?0:1):k+(inner?2:1)
   if(!inner)m.index(f,k,end)
   else{
     m.vert(x+c*inner,y,z-s*inner,0,1,0,col,mat)
     m.index(k,end,end+1).index(k,end+1,k+1)
   }
 }
}

