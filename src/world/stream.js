import {TILE,chunkAt,tileRange,tileCenter,tilePos} from './geo.js'
import {Terrain} from './terrain.js'
import {RoadNet} from './roads.js'
import {Plan} from './plan.js'
import {MAIN,CAST,MIRROR,ALL} from '../render/batch.js'
import {clamp,TAU,mod,distance} from '../core/math.js'

// Conservative angular occlusion against the solid cores of nearby buildings.
// Record both vertical limits so it also works looking down from a helicopter.
class Horizon {
 constructor(){
   this.nearest=new Float32Array(512)
   this.low=new Float32Array(512);this.high=new Float32Array(512)
 }
 reset(eye,plan){
   this.eye=eye
   const [x,y,z]=eye
   this.nearest.fill(Infinity)
   tileRange(x,z,280,id=>{
     const list=plan.tiles.get(id)?.houses
     if(!list)return
     for(const b of list){
       if(b.room||b.h<5)continue
       const dx=b.x-x,dz=b.z-z,dist=Math.hypot(dx,dz)
       const r=Math.min(b.w,b.d)*.43
       if(dist<r+1||dist>300)continue
       const k=512/TAU,span=Math.asin(r/dist)*k,c=Math.atan2(dx,-dz)*k
       const bottom=b.y-y,top=b.y+b.h*.88-y
       const lo=bottom/(bottom<0?dist+r:dist-r),hi=top/(top>0?dist+r:dist-r)
       for(let i=Math.ceil(c-span);i<Math.floor(c+span);i++){
         const j=i&511
         if(this.nearest[j]>dist+r){this.nearest[j]=dist+r;this.low[j]=lo;this.high[j]=hi}
       }
     }
   })
 }
 covered(x,y,z,r,h){
   const dx=x-this.eye[0],dz=z-this.eye[2]
   const dist=Math.sqrt(dx*dx+dz*dz)
   if(dist<r+14)return false
   const k=512/TAU,span=Math.asin(r/dist)*k,c=Math.atan2(dx,-dz)*k
   const bot=y-this.eye[1],top=bot+h
   const lo=bot/(bot<0?dist-r:dist+r),hi=top/(top>0?dist-r:dist+r)
   for(let i=Math.floor(c-span);i<=Math.floor(c+span);i++){
     const j=i&511
     if(this.nearest[j]>=dist-r||this.high[j]<=hi||this.low[j]>=lo)return false
   }
   return true
 }
}
export class Stream {
 constructor(renderer){
  this.r=renderer;this.roads=new RoadNet()
  this.worker=new Worker('./worker.js',{type:'module',name:'TITAN • World'})
  this.prepared=new Map();this.serial=0;this.portraits=new Map();this.base=new Map();this.gpu=new Map();this.upgrades=new Map();this.uploads=[]
  this.horizon=new Horizon();this.visibleTiles=[]
  this.busy=false;this.ticket=0;this.nextUpdate=0;this.time=0;this.occluded=0
 }
 async boot(progress=()=>{}){
  return new Promise((resolve,reject)=>{
    this.worker.onerror=evt=>{this.busy=false;reject(Error(evt.message||'World worker'))}
    this.worker.onmessage=({data})=>{
     if(data.type==='avatar'){
      this.portraits.get(data.serial)?.(data.mesh)
      this.portraits.delete(data.serial)
    }else if(data.type==='cast'){
      this.prepared.get(data.key)?.(data.parts)
      this.prepared.delete(data.key)
    }else if(data.type==='height'){
       this.terrain=new Terrain(this.roads,data.data)
       this.plan=new Plan(this.terrain)
       this.walls=this.plan.walls
       progress(.53,'Building streets and neighborhoods')
     }else if(data.type==='base'){
       this.major=this.r.backend.createMesh(data.major);this.water=this.r.backend.createMesh(data.water)
       this.bytes=0
       for(const c of data.distant){
         this.base.set(c.key,c);this.bytes+=c.vertices.byteLength+c.indices.byteLength
       }
       progress(.72,'Adding traffic and pedestrians')
       resolve(this)
     }else if(data.type==='chunks'){
       this.busy=false
       if(data.ticket===this.ticket)this.uploads.push(...data.chunks)
       else this.sendNext()
     }else if(data.type==='error'){
       this.busy=false;console.error(data.message,data.stack);reject(Error(data.message))
     }
    }
    this.worker.postMessage({type:'init'})
  })
 }
 decodeCast(source){
   const serial=++this.serial
   return new Promise(resolve=>{
      this.portraits.set(serial,resolve)
      this.worker.postMessage({type:'avatar',source,serial},[source])
   })
 }
 audition(style,fine,key,receive,fitting=null){
   if(this.prepared.has(key))return
   this.prepared.set(key,receive)
   this.worker.postMessage({type:'cast',style,fine,key,fitting},fitting?[fitting]:[])
 }
 warm(x,z,{timeout=2200,settle=false}={}){
   this.ticket++
   this.uploads.length=0
   this.retarget(x,z)
   const start=performance.now()
   return new Promise(resolve=>{
    const check=()=>{
      this.accept(48)
      const pending=this.queue.some(e=>e[1]===0)
      if((!pending&&!this.busy&&!this.uploads.length)||performance.now()-start>timeout||
        !settle&&this.upgrades.get(chunkAt(x,z))?.lod===0&&performance.now()-start>200)resolve()
      else setTimeout(check,15)
    }
    check()
   })
 }
 retarget(x,z){
   const step=this.r.cfg.detail
   const nearDist=149*step+46,midDist=329*step+74
   this.queue=[]
   const keys=new Set()
   tileRange(x,z,midDist+80,id=>{
     if(!this.base.has(id))return
     const c=tileCenter(id),dist=Math.hypot(c.x-x,c.z-z)
     const existing=this.upgrades.get(id)
     if(dist>midDist+(existing?66:0))return
     const lod=dist<nearDist+(existing?.lod===0?36:0)?0:1
     keys.add(id)
     const cached=this.upgrades.get(id)
     if(!cached||cached.lod!==lod)this.queue.push([id,lod,dist+lod*200])
   })
   for(const [key,c] of this.upgrades)if(!keys.has(key)){
      this.r.backend.free(c.mesh);this.upgrades.delete(key)
   }
   this.keep=keys;this.queue.sort((a,b)=>a[2]-b[2])
   this.cx=x;this.cz=z;this.sendNext()
 }
 sendNext(){
   if(this.busy||!this.queue?.length||this.uploads.length>10)return
   const jobs=this.queue.splice(0,8)
   this.worker.postMessage({type:'generate',ticket:this.ticket,jobs})
   this.busy=true
 }
 accept(n=4){
   for(let i=0;i<n&&this.uploads.length;i++){
     const c=this.uploads.shift()
     if(!this.keep.has(c.key))continue
     const old=this.upgrades.get(c.key)
     if(old?.lod===c.lod)continue
     this.r.backend.free(old?.mesh)
     this.upgrades.set(c.key,{lod:c.lod,mesh:this.r.backend.createMesh(c)})
   }
   this.sendNext()
 }
 // The far shell stays in compact CPU buffers. GPU meshes retire after a
 // short grace period instead of thrashing if the camera turns back.
 draw(dt){
   const r=this.r,b=r.batch,[ex,ey,ez]=r.cam.eye
   this.time+=dt
   this.occluded=0;this.active=0;this.pending=this.queue?.length||0
   if(this.cx==null||Math.abs(ex-this.cx)+Math.abs(ez-this.cz)>48)this.retarget(ex,ez)
   this.accept()
   this.horizon.reset(r.cam.eye,this.plan)
   this.visibleTiles.length=0
   b.world(this.major,MAIN|MIRROR);b.world(this.water,MAIN)
   const range=r.cfg.draw
   const viewRadius=range+90
   const cfg=r.cfg
   const shadow=r.shadowFocus
   const placeRadius=cfg.detail*416+180
   const record=(id,i,j)=>{
     if(i< -32||j< -32||i>=32||j>=32)return
     const coarse=this.base.get(id),tile=this.plan.tiles.get(id)
     if(!coarse&&!tile)return
     const x=(i+.5)*TILE,z=(j+.5)*TILE
     const dx=x-ex,dz=z-ez
     const dist=Math.sqrt(dx*dx+dz*dz)
     if(dist>viewRadius)return
     const high=coarse?.max??60,low=coarse?.min??0
     const y=(high+low)*.5
     const rad=Math.sqrt((high-low)**2*.25+133**2)
     const cast=cfg.shadow&&Math.abs(x-shadow[0])<r.shadowRange+155&&Math.abs(z-shadow[2])<r.shadowRange+155
     const main=r.visible(x,y,z,rad)
     const mirror=r.mirror&&dist<range*.7&&r.visible(x,-y,z,rad)
     const local=r.probe?.visible(x,y,z,rad)||0
     if(!main&&!cast&&!mirror&&!local)return
     const culled=main&&dist>220&&this.horizon.covered(x,low,z,103,high-low)
     if(culled)this.occluded++
     let flags=(main&&!culled?MAIN:0)|(cast?CAST:0)|(mirror?MIRROR:0)|local
     if(!flags)return
     if(coarse){
       let entry=this.upgrades.get(id)
       if(!entry){
         entry=this.gpu.get(id)
         if(!entry){entry={mesh:r.backend.createMesh(coarse)};this.gpu.set(id,entry)}
         entry.last=this.time
       }
       b.world(entry.mesh,flags)
       this.active++
     }
     if(tile&&(dist<placeRadius||dist<range*.8&&tile.decor.some(o=>o.rad>28))){
       tile.flags=flags;tile.dist=dist;this.visibleTiles.push(tile)
     }
   }
   tileRange(ex,ez,viewRadius,record)
   if(this.time>this.nextUpdate){
     for(const [id,level] of this.gpu)if(level.last<this.time-2.7){
      r.backend.free(level.mesh);this.gpu.delete(id)
     }
     this.nextUpdate=this.time+.8
   }
 }
 dispose(){
  this.worker.terminate()
  for(const resolve of this.prepared.values())resolve(null)
  this.prepared.clear()
  for(const resolve of this.portraits.values())resolve(null)
  this.portraits.clear()
  for(const list of [this.gpu,this.upgrades])for(const x of list.values())this.r.backend.free(x.mesh)
  this.r.backend.free(this.water);this.r.backend.free(this.major)
 }
}
