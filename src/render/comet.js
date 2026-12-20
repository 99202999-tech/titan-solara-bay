import {mat4} from 'gl-matrix'
import {VEHICLES} from '../assets/vehicles.js'
import {clamp,transform,apply} from '../core/math.js'
import {BLEND,CAST,MAIN} from './batch.js'
import {readComet,cometPath,cometLimit,headPivot} from './comet-pack.js'

const asset='comet-v1'
const spec=VEHICLES.comet
const lifts=new WeakMap()

export async function decodeCometStream(stream){
  const reader=stream.pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks=[]
  let total=0
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    total+=value.byteLength
    if(total>cometLimit){
      await reader.cancel()
      throw Error('C12 model exceeds maximum size')
    }
    chunks.push(value)
  }
  const bytes=new Uint8Array(total)
  let pos=0
  for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.byteLength}
  return readComet(bytes.buffer)
}

// One asset per renderer. The same cancellation and retry lifetime as the
// existing scene props. Missing assets always keep the standard car playable.
export function primeComet(models){
  const {props:p,r}=models
  if(!r.backend?.createMesh||r.cfg.detail<1||!p||p.abort.signal.aborted||p.loaded.has(asset))return
  if(p.pending.has(asset))return p.pending.get(asset)
  if(typeof DecompressionStream!=='function'||p.retry.get(asset)>performance.now())return
  const job=(async()=>{
    const signal=AbortSignal.any([p.abort.signal,AbortSignal.timeout(14000)])
    const response=await fetch(cometPath,{signal})
    if(!response.ok||!response.body)throw Error('Missing C12 model')
    const parts=await decodeCometStream(response.body)
    if(signal.aborted)return
    const buffers={}
    try{
      for(const [name,part] of Object.entries(parts))buffers[name]=r.backend.createMesh(part)
      p.loaded.set(asset,buffers)
    }catch(error){
      for(const gpu of Object.values(buffers))r.backend.free(gpu)
      throw error
    }
  })().catch(()=>{
    if(!p.abort.signal.aborted)p.retry.set(asset,performance.now()+24000)
  }).finally(()=>p.pending.delete(asset))
  p.pending.set(asset,job)
  return job
}

// Rotate already posed components around a physical hinge. Their positions
// remain in body coordinates, including when the damage shader deforms them.
function pivot(m,root,point,rx,ry){
  const local=transform(...point,rx,ry,0,1,1,1,m.child)
  local[12]-=point[0]*local[0]+point[1]*local[4]+point[2]*local[8]
  local[13]-=point[0]*local[1]+point[1]*local[5]+point[2]*local[9]
  local[14]-=point[0]*local[2]+point[1]*local[6]+point[2]*local[10]
  return mat4.multiply(m.temp,root,local)
}
function lampAngle(car,time,on){
  let lift=lifts.get(car)
  if(!lift){
    lift={value:on,last:time}
    lifts.set(car,lift)
  }
  const d=Math.min(1,Math.abs(time-lift.last)*3.76)
  lift.value+=Math.max(-d,Math.min(d,on-lift.value))
  lift.last=time
  return .433*lift.value*lift.value*(3-2*lift.value)
}
function glints(m,root,brake,light){
  const {cam,atmo}=m.r
  if(!brake&&(!light||atmo.night<.13))return
  const along=(cam.eye[0]-root[12])*root[8]+(cam.eye[2]-root[14])*root[10]
  for(const s of [-1,1]){
    if(along>.08){
      const strength=brake*.146+atmo.night*light*.09
      const p=apply(root,[s*.64,.637,2.208])
      m.glow(...p,.841,0xff2914,strength,44,.397)
    }else if(along<-.08&&light){
      const p=apply(root,[s*.621,.691,-1.999])
      m.glow(...p,1.072,0xffdfb1,atmo.night*.371,44,.76)
    }
  }
}

// The existing first-person shell supplies a separate bonnet, dashboard and
// articulated hands. Only the raised headlights rise above its sight line.
export function cockpitLamps(m,car,root){
  if(m.r.cfg.detail<1)return
  const parts=m.props?.loaded.get(asset)
  if(!parts){primeComet(m);return}
  const on=(car.light??m.r.atmo.night>.24)?1:0
  const angle=lampAngle(car,m.time||0,on)
  if(angle>.16)m.r.batch.instance(parts.lamps,pivot(m,root,headPivot,angle,0),MAIN,
    car.paint??0xffffff,car.accent??0xffcc66,0,2*on/255)
}

export function drawComet(m,car,root,flags,opening,hinge,windowSide){
  const parts=m.props?.loaded.get(asset)
  if(!parts){primeComet(m);return false}
  const {paint=0xffffff,accent=0xffcc66,damage=0,turn=0,kit}=car
  const b=m.r.batch,strength=clamp(damage)*.89
  const brake=car.brake?1:0,light=(car.light??m.r.atmo.night>.24)?1:0
  const status=(brake+2*light+(car.speed<-.35?4:0))/255
  const rally=kit===2||kit==='rally'
  const street=kit===1||kit==='street'||kit==='spoiler'||kit==='trim'
  const attach=(name,frame=root,pass=flags)=>b.instance(parts[name],frame,pass,
    pass===BLEND?0xffffff:paint,accent,strength,status,1,turn)
  attach('body')
  attach('glass',root,BLEND)
  if(street||rally)attach(rally?'rally':'street')
  const angle=lampAngle(car,m.time||0,light)
  attach('lamps',angle?pivot(m,root,headPivot,angle,0):root)
  for(const side of [-1,1]){
    const frame=opening===side?pivot(m,root,hinge.door.pivot,0,hinge.door.angle*hinge.open):root
    const key=side<0?'left':'right'
    attach(key,frame)
    // Frameless windows drop clear of the seals during boarding. Reflective
    // side glass can now stay up while the seated driver remains visible.
    if(!opening||side!==windowSide)attach(key+'Glass',frame,BLEND)
    if(rally)attach(side<0?'rallyLeft':'rallyRight',frame)
  }
  for(const [i,[ox,oy,oz,radius,width,steer]] of spec.wheels.entries()){
    const yaw=steer?-(car.wheelAngle??(car.steer||0)*.46):0
    const y=oy+(car.suspension?.[i]||0),sign=Math.sign(ox)
    const wheel=transform(ox,y,oz,-(car.odometer||0)/radius,yaw,0,sign,1,1,m.child)
    b.instance(i<2?parts.frontRim:parts.rearRim,mat4.multiply(m.temp,root,wheel),flags)
    const pad=transform(ox,y,oz,0,yaw,0,sign,1,1,m.child)
    pad[12]+=pad[0]*width*.183
    pad[14]+=pad[2]*width*.183
    b.instance(parts.caliper,mat4.multiply(m.temp,root,pad),flags&~CAST)
  }
  glints(m,root,brake,light)
  return true
}
