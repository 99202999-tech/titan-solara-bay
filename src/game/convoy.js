// Optional, invitation-only local driving. No server, no user accounts or relay.
import {clamp,dampAngle,lerp} from '../core/math.js'
import {VEHICLES} from '../assets/vehicles.js'
import {MAX} from '../world/geo.js'
const actions=['idle','walk','run','swim','tread','jump','fall','sit']
const within=(n,d=0,a=-1e4,b=1e4)=>Number.isFinite(n)?clamp(n,a,b):d
const paint=c=>Math.round(within(c,0xffffff,0,0xffffff))

export function remoteState(s){
 if(!s||s.v!==1||![s.x,s.y,s.z,s.dir].every(Number.isFinite)||Math.max(Math.abs(s.x),Math.abs(s.z))>MAX+50||s.y< -14||s.y>800)return null
 const key=Object.hasOwn(VEHICLES,s.key)?s.key:''
 const color=paint(s.accent)
 return {x:s.x,y:s.y,z:s.z,dir:within(s.dir),key,accent:color,paint:paint(s.paint),brake:!!s.brake,light:!!s.light,
   kit:Math.round(within(s.kit,0,0,2)),style:Math.round(within(s.style,0,0,3)),speed:within(s.speed,0,-160,160),action:actions.includes(s.action)?s.action:'idle',
   roll:within(s.roll,0,-2,2),pitch:within(s.pitch,0,-2,2),rotor:within(s.rotor),phase:within(s.phase),odometer:within(s.odometer,0,-1e7,1e7),
   swimming:!!s.swimming,ground:within(s.ground,s.y,-20,800)}
}
function payload(sim){
 const v=sim.focus,p=sim.player
 return JSON.stringify({v:1,x:v.x,y:v.y,z:v.z,dir:v.dir,key:sim.vehicle?.key||'',speed:v.speed,roll:v.roll,pitch:v.pitch,ground:v.ground,
  brake:v.brake,light:v.light,kit:v.kit,paint:v.paint,accent:v.accent,style:p.style,phase:p.phase,action:p.action,rotor:v.rotor,odometer:v.odometer,swimming:p.swimming})
}
function unpack(text,type){
 const code=text.trim()
 if(!code.startsWith('TITAN1-')||code.length>24000)throw Error('Ongeldige code')
 const {sdp,type:kind}=JSON.parse(atob(code.slice(7)))
 if(type!==kind||typeof sdp!=='string'||!sdp.includes('m=application ')||/m=(audio|video) /.test(sdp))throw Error('Type code')
 return {sdp,type}
}
function gather(pc){
 if(pc.iceGatheringState==='complete')return Promise.resolve()
 return new Promise(ok=>{
    const timeout=setTimeout(done,5000)
    function done(){clearTimeout(timeout);pc.removeEventListener('icegatheringstatechange',changed);ok()}
    function changed(){if(pc.iceGatheringState==='complete')done()}
    pc.addEventListener('icegatheringstatechange',changed)
 })
}
export class Convoy{
 constructor(onChange=()=>{}){this.onChange=onChange;this.close()}
 close(){
    const old=this.pc
    this.pc=null;this.dc=null;this.last=null;this.other=null;this.role='';this.code='';this.status='Uit';this.elapsed=1
    old?.close()
 }
 announce(label){this.status=label;this.onChange(label)}
 attach(pc,c){
    if(c.label!=='titan-drive'||this.dc||this.pc!==pc){c.close();return}
    this.dc=c
    c.onopen=()=>{if(pc===this.pc){this.code='';this.announce('Verbonden')}}
    c.onclose=()=>{if(pc===this.pc){this.close();this.announce('Verbinding verbroken')}}
    c.onmessage=({data})=>{
       if(this.pc!==pc||typeof data!=='string'||data.length>1200)return
       let s
       try{s=remoteState(JSON.parse(data))}catch{return}
       if(!s)return
       this.last=s
       if(!this.other||s.key!==this.other.key||Math.hypot(s.x-this.other.x,s.z-this.other.z)>34)this.other={...s}
    }
 }
 async begin(role,encoded=''){
   const invite=role==='invite'
   const incoming=invite?null:unpack(encoded,'offer')
   this.close()
   const pc=this.pc=new RTCPeerConnection({iceServers:[]})
   this.role=role
   pc.onconnectionstatechange=()=>{
      if(pc===this.pc&&pc.connectionState==='failed'){this.close();this.announce('Geen directe verbinding mogelijk')}
   }
   if(invite){
      this.attach(pc,pc.createDataChannel('titan-drive',{ordered:false,maxRetransmits:0}))
      await pc.setLocalDescription(await pc.createOffer())
   }else{
      pc.ondatachannel=event=>this.attach(pc,event.channel)
      await pc.setRemoteDescription(incoming)
      await pc.setLocalDescription(await pc.createAnswer())
   }
   await gather(pc)
   if(this.pc!==pc)return
   if(!pc.localDescription.sdp.includes('a=candidate:')){this.close();throw Error('Geen netwerkadres')}
   this.code='TITAN1-'+btoa(JSON.stringify(pc.localDescription))
   this.announce(invite?'Wacht op de antwoordcode':'Deel je antwoordcode')
 }
 async accept(code){
   const answer=unpack(code,'answer')
   await this.pc.setRemoteDescription(answer)
   if(!this.connected)this.announce('Verbinding maken…')
 }
 get connected(){return this.dc?.readyState==='open'}
 update(sim,dt){
   if(!this.connected)return
   this.elapsed+=dt
   if(this.elapsed>=.066&&this.dc.bufferedAmount<4800){
     this.elapsed=0;this.dc.send(payload(sim))
   }
   if(this.last){
     const a=this.other,b=this.last,t=1-Math.exp(-15*dt)
     const x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t),z=lerp(a.z,b.z,t)
     const dir=dampAngle(a.dir,b.dir,15,dt)
     Object.assign(a,b,{x,y,z,dir})
   }
 }
 draw(models,sim,cam){
   const a=this.other
   if(!a||!this.connected)return
   const d=Math.hypot(sim.focus.x-a.x,sim.focus.z-a.z,sim.focus.y-a.y)
   if(d<1.6||d>650)return
   if(a.key)models.car(a,d<42,a)
   else models.person(a,d<42)
   const height=(VEHICLES[a.key]?.height||1.85)+1.2
   models.glow(a.x,a.y+height,a.z,Math.min(11,1+d*.05),0x38ffed,.96)
 }
}
