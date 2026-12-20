// English performance player. One active line, a bounded cache and a 60 Hz
// amplitude envelope for the cinematic rig. No remote speech service.
import {clamp} from '../core/math.js'
function envelope(buffer){
  const n=Math.ceil(buffer.duration*60),samples=buffer.getChannelData(0),win=buffer.sampleRate/60
  const bins=new Uint8Array(n+1)
  for(let i=0;i<n;i++){
     let sum=0
     for(let j=Math.floor(i*win),end=Math.min(samples.length,Math.floor((i+1)*win));j<end;j++){
        sum+=samples[j]*samples[j]
     }
     bins[i]=Math.round(255*clamp((Math.sqrt(sum/win)-.009)*6.8))
  }
  return bins
}
export class Voice {
 constructor(audio){
   this.sound=audio
   this.cache=new Map()
   this.current=null
   this.suspended=true
   this.hold=false
   this.bus=null
 }
 get enabled(){
    const a=this.sound
    return !!a.ctx&&a.cfg.volume>0&&a.cfg.fx>0&&!a.cfg.mute&&!a.closed
 }
 async load(path){
    if(!this.enabled||!path||!/^(dialogue|archief|pier)\/[a-z0-9-]+$/.test(path))return null
    if(this.cache.has(path)){
       const hit=this.cache.get(path)
       this.cache.delete(path);this.cache.set(path,hit)
       return hit
    }
    const job=fetch('./cues/'+path+'.ogg',{signal:AbortSignal.timeout(8500)})
       .then(r=>r.ok?r.arrayBuffer():null)
       .then(bytes=>bytes?this.sound.ctx.decodeAudioData(bytes):null)
       .then(buffer=>buffer?{buffer,bins:envelope(buffer)}:null)
       .catch(()=>null)
    this.cache.set(path,job)
    if(this.cache.size>8)this.cache.delete(this.cache.keys().next().value)
    const data=await job
    if(!data&&this.cache.get(path)===job)this.cache.delete(path)
    return data
 }
 get waiting(){return !!this.current?.loading}
 get active(){return !!this.current?.src}
 get elapsed(){
    const c=this.current
    if(!c)return 0
    return c.offset+(c.src?Math.max(0,this.sound.ctx.currentTime-c.start):0)
 }
 get duration(){return this.current?.data?.buffer.duration||0}
 get mouth(){
    if(!this.active)return undefined
    const a=this.current.data.bins,t=this.elapsed*60,i=Math.floor(t)
    return ((a[i-1]||0)*.18+(a[i]||0)*.56+(a[i+1]||0)*.26)/255
 }
 speak(path,kind='film'){
    this.stop()
    if(!this.enabled||!path)return
    const c=this.current={kind,path,loading:true,offset:0}
    this.load(path).then(data=>{
       if(c!==this.current)return
       c.data=data;c.loading=false
       if(!data){this.stop();return}
       this.resume()
    })
 }
 resume(){
    const c=this.current,sound=this.sound,ctx=sound.ctx
    if(!c?.data||c.src||!this.enabled||this.hold||this.suspended||document.hidden)return
    if(c.offset+.005>=c.data.buffer.duration){this.stop();return}
    const node=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime
    c.start=t;c.src=node;c.gain=gain
    node.buffer=c.data.buffer;node.connect(gain);gain.connect(sound.fx)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(c.kind==='radio'?1.39:1.28,t+.011)
    node.onended=()=>{
      node.disconnect();gain.disconnect()
      if(c===this.current&&c.src===node){
         c.offset=c.data.buffer.duration
         this.stop()
      }
    }
    if(sound.speechGate){
       sound.speechGate.gain.setTargetAtTime(.32,t,.095)
    }
    node.start(t,c.offset)
 }
 pause(freeze){
    this.suspended=!!freeze
    if(freeze)this.detach()
    else this.resume()
 }
 hidden(flag){
    this.hold=!!flag
    if(flag)this.detach()
    else this.resume()
 }
 detach(){
    const c=this.current,s=this.sound
    if(!c?.src||!s.ctx)return
    const t=s.ctx.currentTime
    c.offset=this.elapsed
    c.gain.gain.cancelScheduledValues(t)
    c.gain.gain.setTargetAtTime(0,t,.007)
    c.src.stop(t+.04)
    c.src=null
    if(s.speechGate)s.speechGate.gain.setTargetAtTime(1,t,.18)
 }
 stop(){
    this.detach();this.current=null
 }
 // The private answer to the two short tones, split from the archival cue.
 answer(long){
    if(!this.enabled)return
    const s=this.sound,ctx=s.ctx
    const notes=long?[[0,554.37,1.34]]:[[0,659.26,.205],[.39,739.99,.224]]
    for(const [offset,freq,dur] of notes){
       const osc=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+offset
       osc.frequency.setValueAtTime(freq*.934,start)
       osc.frequency.exponentialRampToValueAtTime(freq,start+.043)
       for(let i=3;i<Math.floor(dur*25);i++)osc.frequency.linearRampToValueAtTime(freq*(1+.004*Math.sin(i*1.3)),start+i/25)
       osc.frequency.linearRampToValueAtTime(freq*.973,start+dur)
       gain.gain.setValueAtTime(0,start)
       gain.gain.linearRampToValueAtTime(.115,start+.041)
       gain.gain.exponentialRampToValueAtTime(.063,start+dur-.052)
       gain.gain.exponentialRampToValueAtTime(.0001,start+dur+.06)
       osc.connect(gain).connect(s.fx);osc.start(start);osc.stop(start+dur+.08)
       osc.onended=()=>{osc.disconnect();gain.disconnect()}
    }
 }
}

