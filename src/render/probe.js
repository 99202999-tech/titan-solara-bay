import {mat4} from 'gl-matrix'

// The six cube sides share the same world axes on both APIs. The vertex
// shader accounts for the opposite framebuffer Y conventions.
export const directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
const up=[[0,-1,0],[0,-1,0],[0,0,1],[0,0,-1],[0,-1,0],[0,-1,0]]
const far=229,near=.16
const all=63<<4
export const probeSize=value=>[128,192,256,384].includes(value)?value:0
export class LocalProbe {
 constructor(uniforms){
   this.buffers=directions.map((dir,i)=>({u:uniforms(),id:i,flag:16<<i,dir}))
   this.faces=[]
   this.view=mat4.create()
   this.projection=mat4.perspective(mat4.create(),Math.PI/2,1,near,far)
   this.mask=0;this.next=0;this.step=0
   this.lastLight=-5
 }
 begin(u,car,res,first,reset=false){
   this.faces.length=0
   this.mask=0
   if(!res||!car){
     this.active=false
     u.localProbe.fill(0);u.rear.fill(0)
     return
   }
   const x=car.x,y=car.y+(car.bounce||0)+1.21,z=car.z
   const rearX=-Math.sin(car.dir||0),rearZ=Math.cos(car.dir||0)
   const big=reset||!this.active||res!==this.size||Math.abs(this.lastLight-u.sun.w)>.22||
     (x-this.x)**2+(y-this.y)**2+(z-this.z)**2>21**2
   this.active=true;this.x=x;this.y=y;this.z=z;this.size=res
   this.lastLight=u.sun.w
   u.localProbe.set([x,y,z,res])
   u.rear.set([rearX,0,rearZ,1])
   // Fill all faces at a cut. Then prioritize the side behind the driver.
   // In chase view only one face is rendered per frame on High and Ultra.
   if(big)this.mask=all
   else {
     const priority=Math.abs(rearX)>Math.abs(rearZ)?(rearX>0?0:1):(rearZ>0?4:5)
     const count=res>=384?3:res>=256?2:1
     if(first&&(count>1||this.step%3===0))this.mask|=16<<priority
     for(let i=this.mask?1:0;i<count;i++){
       while(this.mask&(16<<this.next))this.next=(this.next+1)%6
       this.mask|=16<<this.next
       this.next=(this.next+1)%6
     }
   }
   this.step++
   for(const f of this.buffers){
     if(!(this.mask&f.flag))continue
     const {u:local,dir}=f
     local.data.set(u.data)
     const target=[x+dir[0],y+dir[1],z+dir[2]]
     mat4.lookAt(this.view,u.localProbe,target,up[f.id])
     mat4.multiply(local.vp,this.projection,this.view)
     local.eye.set([x,y,z,u.eye[3]])
     local.params[0]=far/1.48;local.misc[0]=near
     this.faces.push(f)
   }
 }
 visible(x,y,z,r){
   if(!this.mask)return 0
   const dx=x-this.x,dy=y-this.y,dz=z-this.z
   if(dx*dx+dy*dy+dz*dz>(r+far)**2)return 0
   const pad=r*1.416
   const a=Math.abs(dx),b=Math.abs(dy),c=Math.abs(dz)
   const sx=Math.max(b,c)-pad,sy=Math.max(a,c)-pad,sz=Math.max(a,b)-pad
   return this.mask&((dx>=sx?16:0)|(-dx>=sx?32:0)|(dy>=sy?64:0)|(-dy>=sy?128:0)|(dz>=sz?256:0)|(-dz>=sz?512:0))
 }
}

