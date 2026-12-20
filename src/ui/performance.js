import {clamp,lerp,PI} from '../core/math.js'
import {by,txt,html,hide,esc,pad} from './elements.js'
import {Simulation,restingInput} from '../game/game.js'
import {fresh} from '../game/profile.js'

const dec=(n,d=1)=>Number(n.toFixed(d))
const kb=n=>Math.round(n/1024/1024)
export function summarize(durations){
 if(!durations.length)return {frames:0,seconds:0,meanFPS:0,p50ms:0,p95ms:0,p99ms:0,onePercentLow:0}
 const sorted=durations.slice().sort((x,y)=>x-y)
 const p=n=>sorted[Math.max(0,Math.ceil(sorted.length*n)-1)]
 const sum=durations.reduce((a,b)=>a+b,0)
 const tail=sorted.slice(sorted.length-Math.ceil(sorted.length*.01))
 return {frames:sorted.length,seconds:dec(sum*.001,3),meanFPS:dec(sorted.length*1000/sum,2),p50ms:dec(p(.5),2),
   p95ms:dec(p(.95),2),p99ms:dec(p(.99),2),onePercentLow:dec(1000*tail.length/tail.reduce((a,b)=>a+b,0),2)}
}
export function sample(r,world,sim){
 return {size:[r.w,r.h],scale:dec(r.auto.scale,2),triangles:Math.round(r.batch.triangles),instances:r.batch.length-1,drawCalls:r.backend.calls,
  chunks:world.active,detailed:world.upgrades.size,culling:world.occluded,pending:world.pending,
  gpuTimer:r.backend.timer?.kind||null,gpuMedianMs:r.backend.timer?.median()??null,
  meshMiB:kb(r.backend.ram),sampleCount:r.backend.msaa?4:1,surfacesMiB:kb((r.photos?.bytes||0)+(r.surfaces?.bytes||0)+(r.backend.trees?.bytes||0)),scans:r.photos?.loaded||0,renderTargetsMiB:kb(r.backend.targetBytes),heapMiB:performance.memory?kb(performance.memory.usedJSHeapSize):null,
  vehicles:sim.vehicles.filter(v=>!v.hidden).length,people:sim.people.length}
}
export class Monitor {
 constructor(app){
   this.app=app
   this.el=document.createElement('div');this.el.id='monitor';this.el.hidden=true
   this.el.innerHTML=`<div><b></b> FPS <i></i></div><canvas width="336" height="70"></canvas><pre></pre>`
   by('game').append(this.el)
   this.cv=this.el.querySelector('canvas');this.c=this.cv.getContext('2d',{willReadFrequently:true})
   this.total=0;this.next=.1;this.buf=[];this.frames=0;this.fps=0
 }
 reset(){
   this.total=0;this.frames=0;this.next=.1;this.buf.length=0
 }
 hide(){hide(this.el,true)}
 toggle(){
   const cfg=this.app.cfg
   cfg.meter=(cfg.meter+1)%3
   this.app.saveOptions()
   this.reset()
   if(!cfg.meter)this.hide()
 }
 tick(seconds,cpu){
   const {cfg,r,sim,stream}=this.app,mode=cfg.meter
   if(!mode&&!this.app.benchmark){this.hide();return}
   this.buf.push(seconds*1000);this.total+=seconds;this.frames++
   if(this.buf.length>168)this.buf.shift()
   if(this.total<this.next)return
   this.fps=this.frames/this.total
   this.next=.48;this.total=0;this.frames=0
   hide(this.el,false)
   txt(this.el.querySelector('b'),String(Math.round(this.fps)))
   txt(this.el.querySelector('i'),r.backend.name+'  ·  '+cfg.preset)
   const full=mode===2||this.app.benchmark
   hide(this.cv,!full)
   const pre=this.el.querySelector('pre');hide(pre,!full)
   if(!full)return
   const c=this.c,goal=1000/cfg.goal
   c.clearRect(0,0,336,70);c.fillStyle='#ffae54';c.fillRect(0,44,336,1)
   for(let i=0;i<this.buf.length;i++){
     const dt=this.buf[i],h=clamp(26*dt/goal,1,69)
     c.fillStyle=dt<goal*1.1?'#52eddf':dt<goal*1.8?'#efbd59':'#ff6553';c.fillRect(334-i*2,70-h,1.66,h)
   }
   const d=sample(r,stream,sim),s=summarize(this.buf)
   const v=`${r.w}×${r.h}  ·  ${Math.round(r.auto.scale*100)}%  ·  ${r.backend.bc?'BC1':'RGBA'}
P95 ${s.p95ms} ms · CPU ${dec(cpu)} ms
GPU ${d.gpuMedianMs==null?'—':d.gpuMedianMs+' ms'} · Budget ${dec(goal,2)} ms
${d.drawCalls} calls · ${Math.round(d.triangles/1000)}k tris
${d.instances} instances · ${d.chunks} chunks
${d.culling} occluded · ${d.pending} queued
Meshes ${d.meshMiB} · RT ${d.renderTargetsMiB} MiB
Surfaces ${d.surfacesMiB} MiB · ${d.scans}/13 scans${d.sampleCount===4?' · 4× MSAA':''}
${d.heapMiB!=null?'JS '+d.heapMiB+' MiB · ':''}${d.vehicles} v · ${d.people} p`
   txt(pre,v)
 }
}

// A fixed route runs on an isolated sandbox. Durations use real timestamps
// between presented animation callbacks, including the player's frame cap.
export const benchmarkScenes=[
 {title:'Bulevar del Sol',x:360,z:714.4,dir:-PI*.5,hour:17.65,weather:'clear',key:'comet'},
 {title:'Puente del Sol',x:-1210,z:115,dir:-PI*.5,hour:14,weather:'partly',key:'moto'},
 {title:'Distrito Neón',x:118,z:447,dir:0,hour:21.5,weather:'rain',key:'volt'},
 {title:'Sierra Cobalto',x:-559,z:-1645,dir:.91,hour:7.25,weather:'mist',key:'heli',height:227},
 {title:'Bahía Índigo',x:-703,z:1040,dir:1.76,hour:11,weather:'clear',key:'jet'}
]
export class Run {
 constructor(app){
   this.sim=new Simulation(app.stream,app.cfg,fresh('sandbox'))
   this.sim.rules.freeze=true;this.sim.rules.police=false
   this.n=-1;this.rows=[];this.all=[];this.details=[];this.settings={}
   for(const option of ['preset','scale','goal','dynamic','limit','draw','detail','shadow','reflection','probe','ao','bloom','aa','blur','particles','traffic','people','textures','scans','portraits','fineHair','relief','clouds','ssr','shafts','dof','hdr','bounce'])this.settings[option]=app.cfg[option]
   this.duration=8
   this.priming=1.4
   this.advance(app)
 }
 advance(app){
   this.n++;this.current=benchmarkScenes[this.n]
   if(!this.current)return
   const c=this.current,s=this.sim
   app.r.backend.timer?.reset()
   this.gpuSerial=app.r.backend.timer?.serial;this.gpu=[]
   this.elapsed=0;this.samples=[];this.minScale=Infinity;this.maxScale=0;this.submit=[]
   this.first=true
   s.moveTo(c.key,{...c,y:c.height})
   s.weather.change(c.weather,true);s.weather.hour=c.hour
   app.camera.reset(s);app.r.frames=0
   app.effects.reset()
   app.stream.retarget(c.x,c.z)
   by('bench-title').textContent=pad(this.n+1)+' / 05    '+c.title
 }
 tick(app,dt,cpu){
   if(this.first){this.first=false;return false}
   if(this.elapsed>=this.priming){
      const timer=app.r.backend.timer
      if(timer&&timer.serial!==this.gpuSerial&&timer.latest!=null){
        this.gpuSerial=timer.serial;this.gpu.push(timer.latest)
      }
      this.samples.push(dt*1000);this.all.push(dt*1000);this.submit.push(cpu)
      this.minScale=Math.min(this.minScale,app.r.auto.scale)
      this.maxScale=Math.max(this.maxScale,app.r.auto.scale)
   }
   this.elapsed+=dt
   by('bench-progress').style.width=100*clamp((this.n+this.elapsed/this.duration)/benchmarkScenes.length)+'%'
   if(this.elapsed>=this.duration&&this.samples.length){
     const timings=summarize(this.gpu)
     this.rows.push({name:this.current.title,gpu:this.gpu.length?{samples:timings.frames,p50ms:timings.p50ms,p95ms:timings.p95ms}:null,...summarize(this.samples),scaleMin:dec(this.minScale,2),scaleMax:dec(this.maxScale,2),
         submitMeanMs:dec(this.submit.reduce((a,b)=>a+b,0)/this.submit.length,2),finalFrame:sample(app.r,app.stream,this.sim)})
     this.advance(app)
     if(!this.current)return true
   }
   return false
 }
 frame(app,dt){
   const s=this.sim,c=this.current,driver={...restingInput,gas:.61,yaw:c.dir}
   if(c.key==='heli')driver.lift=0
   const frames=Math.max(1,Math.ceil(dt*60))
   for(let i=0;i<frames;i++)s.update(driver,dt/frames)
   const v=s.focus
   const camera=app.camera.calculate(s,dt,driver)
   const a=c.dir+Math.sin(this.elapsed*.44)*.63
   const d=c.key==='heli'?23:9+3*Math.cos(.38*this.elapsed)
   const eye=[v.x-d*Math.sin(a),v.y+d*(c.key==='heli'?.42:.43)+.7,v.z+d*Math.cos(a)]
   return {...camera,eye,target:[v.x+Math.sin(c.dir)*3.3,v.y+1.25,v.z-Math.cos(c.dir)*3.3],first:false}
 }
 result(app){
   const r=app.r
   return {name:'TITAN · Solara Bay',version:1,test:'Five-scene drive',timestamp:new Date().toISOString(),
     userAgent:navigator.userAgent,renderer:r.backend.name,device:r.backend.deviceName,hardware:app.hw,
     viewport:[r.width,r.height],devicePixelRatio,settings:this.settings,all:summarize(this.all),scenes:this.rows}
 }
}

