// Streaming and animation for the close-range digital double. The standard
// rig supplies the neck transform, head turn and target for both eyes. The
// shoulders, prop handoff, collisions and animation time are not replaced.
import {mat4} from 'gl-matrix'
import {clamp,ease} from '../core/math.js'
import {PortraitGPU} from './portrait-gpu.js'
import {PortraitGL} from './portrait-gl.js'
import {decodeFace} from '../assets/face-format.js'

const {sin,cos,hypot}=Math
export const portraitSlots=Object.freeze([0,9,12])
const slots=new Set(portraitSlots)
export const castEnabled=cfg=>cfg.portraits&&cfg.detail>=1.28&&['High','Ultra','Extreme','Cinematic','Custom'].includes(cfg.preset)

export function directExpression(data,root,h,actor,day){
  mat4.multiply(data,root,h)
  const {style=0,speaking,mouth,gaze,phase=0,action}=actor
  const talk=clamp(speaking??Number(action==='talk'))
  const m=clamp(mouth??(.31+.21*sin(phase*6.37)+.15*sin(phase*12.47))*talk)
  const base=phase-.864-style*.361
  const t=Math.atan2(sin(base),cos(base))
  const blink=action==='reach'?0:ease(-.143,-.019,t)*(1-ease(.02,.218,t))
  let yaw=.006,pitch=0
  if(gaze){
    const x=gaze[0]-h[12],y=gaze[1]-h[13],z=gaze[2]-h[14]
    const axis=j=>x*h[j]+y*h[j+1]+z*h[j+2]
    const u=axis(0),v=axis(4)-.0813,w=axis(8)+.0784
    yaw=clamp(Math.atan2(u,-w),-.305,.305)
    pitch=clamp(Math.atan2(v,hypot(u,w)),-.224,.204)
  }
  // Saccades are fast, small and independent of the jaw envelope.
  yaw+=.015*sin(phase*1.12)+.034*ease(.812,.923,sin(phase*1.628+.91))
  pitch+=.007*cos(phase*1.3)-.021*ease(.81,.928,sin(phase*2.365-.83))
  data[16]=blink
  data[17]=clamp(m*.912)
  data[18]=m*(.34+.237*sin(phase*5.31)+.17*cos(phase*9.71))
  data[19]=(.096+.086*sin(phase*1.39))*(1-.64*m)
  data[20]=clamp(.17+.163*cos(phase*1.61)+.14*talk*sin(phase*2.95)+.25*m)
  data[21]=clamp(.213+.121*cos(phase*2.111)-.18*m)
  data[22]=data[23]=0
  data[24]=yaw;data[25]=pitch;data[26]=.135*(1-day);data[27]=.81
  return data
}

export class Portraits {
 constructor(models){
   this.models=models
   this.b=models.r.backend
   this.loaded=new Map()
   this.pending=new Map()
   this.failures=new Map()
   this.queue=[]
   this.active=new WeakMap()
   this.clock=0
   this.stamps=new Map()
   this.expected=new Set()
   this.closed=false
 }
 async load(style){
   if(!slots.has(style)||this.closed)return null
   this.stamps.set(style,++this.clock)
   if(this.loaded.has(style))return this.loaded.get(style)
   if(this.pending.has(style))return this.pending.get(style)
   if(this.failures.get(style)>performance.now())return null
   const job=this.build(style).catch(e=>{
     if(!this.closed){
       this.failures.set(style,performance.now()+46000)
       this.problem=String(e.message||e);console.warn('Portrait fallback · '+this.problem)
     }
     return null
   }).finally(()=>this.pending.delete(style))
   this.pending.set(style,job)
   return job
 }
 async build(style){
   const b=this.b,props=this.models.props
   if(!this.init){
      const pipeline=b.device?new PortraitGPU(b):new PortraitGL(b)
      this.init=pipeline.init().then(pipe=>{if(this.closed)pipe.dispose();return this.pipe=pipe})
   }
   const read=name=>props.file('./cast/'+style+'/'+name)
   const image=bytes=>createImageBitmap(new Blob([bytes],{type:'image/png'}),
      {premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'})
   const textures=[]
   let finished=false
   try{
      const [pipe,mesh,...maps]=await Promise.all([this.init,
         read('face.bin').then(source=>this.models.world.decodeCast?this.models.world.decodeCast(source):decodeFace(source)),
         ...['skin.png','detail.png'].map(file=>read(file).then(image).then(bitmap=>{
            if(finished||this.closed){bitmap.close();throw Error('Closed scene')}
            textures.push(bitmap);return bitmap
         }))])
      if(this.closed)return null
      if(!mesh||!mesh.indices.length)throw Error('Missing portrait mesh')
      const asset=pipe.upload(mesh,maps)
      asset.bytes=mesh.vertices.byteLength+mesh.indices.byteLength+112+maps.reduce((sum,t)=>sum+Math.ceil(t.width*t.height*16/3),0)
      asset.data=new Float32Array(28)
      this.b.ram+=asset.bytes
      this.loaded.set(style,asset)
      return asset
   }finally{
     finished=true
     for(const bitmap of textures)bitmap.close()
   }
 }
 // The film in progress and the cast currently being prefetched must
 // survive eviction. Release cold portraits on a frame boundary, before
 // recording any passes. Costume meshes are unique to the matching face.
 trim(frame){
   const cap=castEnabled(this.models.r.cfg)?(this.models.r.cfg.detail>1.5?6:4):0
   if(this.loaded.size<=cap)return
   const keep=new Set(cap?this.expected:[])
   if(cap)keep.add(this.models.walking?.style)
   if(frame)for(const id of this.active.get(frame)||[])keep.add(id)
   const byAge=[...this.loaded.keys()].sort((a,b)=>(this.stamps.get(a)||0)-(this.stamps.get(b)||0))
   for(const id of byAge){
      if(this.loaded.size<=cap)break
      if(keep.has(id))continue
      const asset=this.loaded.get(id)
      this.pipe.free(asset)
      this.b.ram-=asset.bytes
      this.loaded.delete(id)
      this.models.releaseFitting?.(id)
   }
 }
 prepare(actors,primary=true){
   if(!castEnabled(this.models.r.cfg))return Promise.resolve([])
   if(primary)this.expected=new Set(actors.map(a=>a.style))
   return Promise.all(actors.map(a=>this.load(a.style)))
 }
 begin(frame){
   this.queue.length=0
   if(frame&&!this.active.has(frame)){
      // Never change a face halfway through a line. Failed streams keep the
      // fallback rig until a future conversation or a replay.
      const styles=[]
      if(castEnabled(this.models.r.cfg))for(const actor of frame.actors){
        if(this.loaded.has(actor.style))styles.push(actor.style)
      }
      this.active.set(frame,styles)
   }
   this.trim(frame)
 }
 pose(actor,root,h,roaming=false){
    const b=this.b,r=this.models.r
    if(roaming){
       if(r.cam.film||!castEnabled(r.cfg))return false
    }else if(!actor.cinema||!this.active.get(r.cam.film)?.includes(actor.style))return false
    const asset=this.loaded.get(actor.style)
    if(!asset||!this.pipe||this.queue.includes(asset))return false
    this.stamps.set(actor.style,++this.clock)
    this.pipe.prepare(asset,directExpression(asset.data,root,h,actor,r.u.sun[3]))
    this.queue.push(asset)
    r.batch.triangles+=asset.count/3
    b.portraits=this
    return true
 }
 draw(pass,kind){
   if(this.queue.length)this.pipe.draw(this.queue,pass,kind)
 }
 dispose(){
   this.closed=true
   this.queue.length=0
   this.b.portraits=null
   for(const asset of this.loaded.values()){
     this.pipe.free(asset)
     this.b.ram-=asset.bytes
   }
   this.loaded.clear()
   this.pipe?.dispose()
 }
}
