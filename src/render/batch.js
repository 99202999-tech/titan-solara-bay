import {transform} from '../core/math.js'
export const MAIN=1,CAST=2,MIRROR=4,BLEND=8,ALL=MAIN|CAST|MIRROR
export const INSTANCE=64
const ID=transform()
function store(buf,f,i,m,color,accent,damage,brake,alpha,turn) {
 const j=i*16,k=i*INSTANCE
 f[j]=m[0];f[j+1]=m[4];f[j+2]=m[8];f[j+3]=m[12]
 f[j+4]=m[1];f[j+5]=m[5];f[j+6]=m[9];f[j+7]=m[13]
 f[j+8]=m[2];f[j+9]=m[6];f[j+10]=m[10];f[j+11]=m[14]
 buf[k+48]=color>>16;buf[k+49]=color>>8;buf[k+50]=color;buf[k+51]=damage*255
 buf[k+52]=accent>>16;buf[k+53]=accent>>8;buf[k+54]=accent;buf[k+55]=brake*255
 f[j+14]=alpha;f[j+15]=turn
}
const grow=(group,size)=>{
 const bytes=new Uint8Array(size*INSTANCE)
 if(group.bytes)bytes.set(group.bytes)
 group.bytes=bytes;group.f=new Float32Array(bytes.buffer)
 group.max=size
}
export class Batch {
 constructor(){
  this.draws=[];this.pool=[];this.tmp=transform()
  grow(this,2048)
  store(this.bytes,this.f,0,ID,0xffffff,0xffffff,0,0,1,0)
 }
 begin(){
  for(const g of this.draws)g.count=0
  this.draws.length=0;this.length=1;this.triangles=0
 }
 world(mesh,flags=ALL){
  if(!mesh||!mesh.count||!flags)return
  let g=mesh.direct
  if(!g)g=mesh.direct={mesh,flags,start:0,count:1}
  g.flags=flags;g.count=1
  this.draws.push(g)
 }
 instance(mesh,matrix,flags=ALL,color=0xffffff,accent=0xffffff,damage=0,brake=0,alpha=1,turn=0) {
  if(!mesh||!mesh.count||!flags)return
  const indices=mesh.groups??(mesh.groups=[])
  let g=indices[flags]
  if(!g){
    g=indices[flags]={mesh,flags,start:1,count:0}
    grow(g,4)
  }
  if(!g.count)this.draws.push(g)
  if(g.count>=g.max)grow(g,g.max*2)
  store(g.bytes,g.f,g.count++,matrix,color,accent,damage,brake,alpha,turn)
  this.length++
 }
 place(mesh,x,y,z,ry=0,s=1,flags=ALL,color=0xffffff,accent=0xffffff,alpha=1){
  this.instance(mesh,transform(x,y,z,0,ry,0,s,s,s,this.tmp),flags,color,accent,0,0,alpha)
 }
 finish(){
  if(this.length>this.max)grow(this,Math.max(this.max*2,this.length+16))
  let i=1
  for(const g of this.draws){
    if(g.flags&(BLEND|MAIN))this.triangles+=g.count*g.mesh.count/3
    if(!g.bytes)continue
    g.start=i
    this.bytes.set(g.bytes.subarray(0,g.count*INSTANCE),i*INSTANCE)
    i+=g.count
  }
  return this.bytes.subarray(0,i*INSTANCE)
 }
}
