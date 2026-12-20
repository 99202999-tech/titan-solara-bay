import {mat4,vec3} from 'gl-matrix'
import {LocalProbe,probeSize} from './probe.js'
import {Batch} from './batch.js'
import {Mesh} from '../core/mesh.js'
import {DEG,clamp} from '../core/math.js'
import {GLBackend} from './gl.js'
import {GPUBackend} from './gpu.js'
import {uniformSize,fields} from './shaders.js'
import {makeTextures,Surfaces} from './textures.js'
import {Canopy,leafResolution} from './canopy.js'
import {GPUTime} from './timings.js'
import {Photographs} from './photographs.js'
import {lightAt} from './lighting.js'
import {AutoScale,wantsMSAA,wantsFXAA} from '../core/config.js'
function uniforms(){
 const data=new Float32Array(uniformSize)
 const obj={data}
 let offset=0
 for(const [k,type] of Object.entries(fields)){
  let n=type==='mat4x4f'?16:4
  obj[k]=data.subarray(offset,offset+n)
  offset+=n
 }
 return obj
}
export class Renderer {
 static async create(canvas,cfg,hardware,failure=()=>{}){
   const requested=cfg.backend
   let backend,warning=''
   const preferGPU=requested==='WebGPU'||(requested==='Auto'&&hardware.webgpu&&!hardware.soft&&!['Low','Potato'].includes(hardware.preset))
   const textures=await makeTextures(cfg.detail<1.1)
   if(preferGPU){
     try{
       const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
       if(!adapter)throw Error('No compatible WebGPU adapter')
       const requiredFeatures=['texture-compression-bc','timestamp-query'].filter(k=>adapter.features.has(k))
       const device=await adapter.requestDevice({requiredFeatures})
       backend=await new GPUBackend(canvas,adapter,device).init(textures,wantsMSAA(cfg.aa))
       device.lost.then(info=>{if(info.reason!=='destroyed')failure(info.message||'GPU connection lost')})
       device.addEventListener('uncapturederror',event=>failure(event.error.message))
     }catch(e){
       warning=e.message
       console.warn('WebGPU → WebGL 2',e)
       // Canvas context type is immutable once the GPU context has been requested.
       const copy=canvas.cloneNode(false)
       canvas.replaceWith(copy);canvas=copy
     }
   }
   if(!backend){
     backend=await new GLBackend(canvas).init(textures)
     canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();failure('Graphics context lost')})
   }
   backend.trees=new Canopy(backend)
   await backend.trees.update(512)
   return new Renderer(backend,cfg,hardware,warning)
 }
 constructor(backend,cfg,hw,warning){
   this.backend=backend;this.canvas=backend.canvas;this.cfg=cfg;this.hw=hw;this.warning=warning
   this.batch=new Batch()
   backend.timer=new GPUTime(backend)
   backend.trees.update(leafResolution(cfg.detail))
   this.photos=new Photographs(backend)
   this.photos.update(cfg.scans||0)
   this.surfaces=new Surfaces(backend)
   this.surfaces.update(cfg.textures||0)
   this.auto=new AutoScale(cfg,hw)
   this.u=uniforms();this.v=uniforms()
   this.probe=new LocalProbe(uniforms)
   this.view=mat4.create();this.proj=mat4.create()
   this.shadowView=mat4.create();this.shadowProjection=mat4.create()
   this.screen=new Float32Array(4)
   this.planes=Array.from({length:6},()=>new Float32Array(4))
   this.frames=0
   this.resize()
 }
 resize(force=false){
   const cfg=this.cfg,cv=this.canvas
   const fxScale=cfg.aa==='SSAA'?1.33:1
   const ww=Math.max(2,cv.clientWidth||innerWidth),hh=Math.max(2,cv.clientHeight||innerHeight)
   const low=cfg.detail<.8,dpr=Math.min(devicePixelRatio,low?1:1.75)
   // One 1080p ceiling for both renderers, including high-DPI displays.
   // Preserve the viewport aspect ratio and leave UI typography at native DPI.
   const ceiling=Math.min(1920/ww,1080/hh)
   const scale=Math.min(ceiling,this.auto.scale*fxScale*Math.min(dpr,ceiling))
   const w=Math.max(4,Math.round(ww*scale/2)*2),h=Math.max(4,Math.round(hh*scale/2)*2)
   const ms=wantsMSAA(cfg.aa)
   const post=Boolean(ms||cfg.hdr||cfg.ssr||cfg.dof||cfg.shafts||wantsFXAA(cfg.aa)||cfg.ao||cfg.bloom||cfg.blur||cfg.brightness!==100||cfg.contrast!==104||cfg.saturation!==106||cfg.vignette!==15)
   const cube=probeSize(cfg.probe)
   const key=[w,h,cube,cfg.shadow,cfg.reflection,post,cfg.hdr,ms,ww,hh].join()
   if(this.sizeKey===key&&!force)return
   this.sizeKey=key;this.width=ww;this.height=hh;this.w=w;this.h=h;this.post=post
   this.backend.resize(w,h,cfg.shadow,cfg.reflection,post,cfg.hdr,ms,cube)
 }
 model(fn){
   const m=new Mesh()
   fn(m)
   const mesh=this.backend.createMesh(m.freeze())
   if(mesh&&m.leafMask)mesh.leafMask=true
   return mesh
 }
 project(x,y,z,out={}){
   const m=this.u.vp
   const w=m[3]*x+m[7]*y+m[11]*z+m[15]
   const nx=(m[0]*x+m[4]*y+m[8]*z+m[12])/(Math.abs(w)||.01),ny=(m[1]*x+m[5]*y+m[9]*z+m[13])/(Math.abs(w)||.01)
   out.x=this.width*(.5+.5*nx);out.y=this.height*(.5-.5*ny)
   out.front=w>0;out.visible=w>.08&&Math.abs(nx)<1.02&&Math.abs(ny)<1.02;out.w=w
   return out
 }
 frustum(){
  let m=this.u.vp
  for(let i=0;i<6;i++){
    const axis=i>>1,s=i%2===0?1:-1
    let p=this.planes[i]
    p[0]=m[3]+s*m[axis];p[1]=m[7]+s*m[4+axis]
    p[2]=m[11]+s*m[8+axis];p[3]=m[15]+s*m[12+axis]
    const len=Math.hypot(p[0],p[1],p[2])
    for(let k=0;k<4;k++)p[k]/=len
  }
 }
 visible(x,y,z,r){
  for(const p of this.planes)if(p[0]*x+p[1]*y+p[2]*z+p[3]<-r)return false
  return true
 }
 begin(cam,weather,elapsed,dt,lights={}){
   this.backend.trees.update(leafResolution(this.cfg.detail))
   this.photos.update(this.cfg.scans||0)
   this.surfaces.update(this.cfg.textures||0)
   this.auto.sample(dt)
   this.resize()
   const {u,v,cfg}=this,eye=cam.eye,target=cam.target
   this.cam=cam;this.atmo=lightAt(weather,cfg.draw)
   const l=this.atmo
   const near=cam.near||.12
   u.prev.set(u.vp)
   mat4.perspective(this.proj,(cam.fov||cfg.fov)*DEG,this.width/this.height,near,cfg.draw*1.48)
   mat4.lookAt(this.view,eye,target,cam.up||[0,1,0])
   mat4.multiply(u.vp,this.proj,this.view)
   mat4.invert(u.inv,u.vp)
   if(this.frames<1)u.prev.set(u.vp)
   this.frustum()
   this.forward=vec3.normalize([],vec3.subtract([],target,eye))
   this.right=[this.view[0],this.view[4],this.view[8]]
   this.up=[this.view[1],this.view[5],this.view[9]]
   const frame=cam.film,close=frame&&frame.shot!=='wheel'
   const range=close?9:frame?46:cfg.shadow>=3072?75:cfg.shadow>=2048?57:42
   this.shadowRange=range
   const focus=vec3.scaleAndAdd([],eye,this.forward,range*.32)
   if(cam.ground!==undefined)focus[1]=cam.ground
   this.shadowFocus=focus
   mat4.lookAt(this.shadowView,vec3.scaleAndAdd([],focus,l.sun,360),focus,[0,1,0])
   const step=2*range/Math.max(cfg.shadow,1)
   for(let j=12;j<14;j++)this.shadowView[j]=Math.round(this.shadowView[j]/step)*step
   mat4.ortho(this.shadowProjection,-range,range,-range,range,1,750)
   mat4.multiply(u.light,this.shadowProjection,this.shadowView)
   u.eye.set([...eye,elapsed%50000]);u.sun.set([...l.sun,l.daylight]);u.key.set(l.key);u.ambient.set(l.ambient)
   // shadow size in metres per texel and a diffused key above the scene.
   u.key[3]=step
   if(close){
      const indoor=frame.stage.id==='studio'||frame.stage.id==='splice'
      u.practical.set([...frame.spot(1.47,2.38,.73),(indoor?.67:.37)+.19*l.night])
   }else if(Math.abs(eye[0]-420)<24&&Math.abs(eye[2]-314)<14&&eye[1]<11){
      u.practical.set([428.99,8.489,309.686,.62])
   }else u.practical.fill(0)
   u.horizon.set(l.horizon);u.zenith.set(l.zenith);u.sky.set(l.sky);u.fog.set([...l.fog,l.density])
   u.weather.set([l.rain,l.cover,cfg.flashes?l.flash:0,1])
   this.mirror=!!(cfg.reflection&&cam.mirror!==false)
   u.view.set([this.w,this.h,cfg.shadow?1/cfg.shadow:0,this.mirror?cfg.reflection:0])
   u.fx.set([cfg.ao*.01,cfg.bloom*.01,wantsFXAA(cfg.aa)||wantsMSAA(cfg.aa)&&!this.backend.msaa?1:0,cfg.reduced?0:cfg.blur*.01*clamp(1/(Math.max(dt,.001)*60),.25,2)])
   u.lamp.set(lights.pos||[0,0,0,0]);u.axis.set(lights.axis||[0,0,0,0])
   u.params.set([cfg.draw,clamp(l.night*1.4+l.rain*.48),cfg.shadow>=2048?1:0,1])
   u.tone.set([cfg.brightness*.01,cfg.saturation*.01,cfg.vignette*.01,cfg.contrast*.01]);u.misc.set([near,lights.damage||0,0,0])
   u.envFx.set([cfg.ssr*.01,cfg.dof*.01,cfg.shafts*.01,this.backend.hdr?1:0])
   u.scan.set([this.photos.size,this.photos.mask,cfg.detail,this.backend.trees.current])
   u.surface.set([this.surfaces.current,cfg.relief*.01,cfg.clouds,cfg.bounce*.01])
   if(close){
      u.tone[2]=Math.max(.25,u.tone[2])
      // Focus on the speaking plane. Low presets retain a single forward pass.
      if(cfg.preset!=='Custom'&&cfg.detail>=1){
         const wide=['wide','out'].includes(frame.shot)
         u.envFx[1]=Math.max(u.envFx[1],(wide?.23:.61)*Math.min(1.65,cfg.detail))
      }
   }
   u.misc[2]=cam.focus||Math.max(7,vec3.distance(cam.eye,cam.target)+2);u.misc[3]=cfg.preset==='Potato'?1:0
   this.probe.begin(u,cam.film?null:lights.probe,probeSize(cfg.probe),cam.first,this.frames===0)
   v.data.set(u.data);v.params[3]=-1;v.eye[1]=-v.eye[1];v.view[3]=0
   this.batch.begin()
   return this.batch
 }
 end(){
   const b=this.backend
   b.timer.start(this.cfg.meter===2||this.measuring)
   const cfg=this.cfg
   const compact=cfg.detail<.8&&!cfg.hdr&&!cfg.shadow&&!cfg.probe&&!cfg.reflection&&!cfg.ssr&&!cfg.scans&&!wantsMSAA(cfg.aa)
   b.render(this.batch,{compact,faces:this.probe.faces,cast:!!this.cfg.shadow,main:this.u.data,mirror:this.mirror?this.v.data:null})
   b.timer.finish()
   this.frames++
 }
 dispose(){this.backend.trees.dispose();this.backend.timer.dispose();this.photos.reset();this.surfaces.stop();this.backend.dispose()}
}
