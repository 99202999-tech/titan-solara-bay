// Present a fractional step on high refresh displays while physics stays at
// 60 Hz. The interpolation buffer is reused. It never writes to a save and
// every authoritative value is restored before the next game action.
import {angle,clamp} from '../core/math.js'
const walking=['x','y','z','dir','phase','ground']
const driving=['x','y','z','dir','rotor','ground','pitch','roll','steer','wheelAngle','odometer','bounce']
const boarding=['elapsed','progress','outside','open','playhead']
const chair=['phase']
export class DisplayMotion {
 constructor(){
    this.items=[]
    this.clear()
 }
 clear(){
    this.sim=null
    for(const entry of this.items)entry.target=null
    this.size=0;this.applied=false
 }
 track(target,fields){
   const i=this.size++
   let a=this.items[i]
   if(!a)a=this.items[i]={from:new Float64Array(driving.length),to:new Float64Array(driving.length)}
   a.target=target;a.fields=fields
   for(let j=0;j<fields.length;j++)a.from[j]=target[fields[j]]
 }
 capture(sim){
   const old=this.size
   this.size=0
   this.sim=sim;this.step=sim.frame;this.start=sim.time
   this.track(sim.player,walking)
   const f=sim.focus
   for(const v of sim.vehicles){
      if(v===sim.vehicle||v.owner==='traffic'||v.owner==='law'||v.owner==='rival'){
         if(!v.hidden&&Math.abs(v.x-f.x)<155&&Math.abs(v.z-f.z)<155)this.track(v,driving)
      }
   }
   for(const p of sim.people){
      if(!p.hidden&&Math.abs(p.x-f.x)<95&&Math.abs(p.z-f.z)<95)this.track(p,walking)
   }
   if(sim.transfer)this.track(sim.transfer,boarding)
   if(sim.ride)this.track(sim.ride,chair)
   for(let i=this.size;i<old;i++)this.items[i].target=null
 }
 present(sim,fraction){
   if(this.applied||sim!==this.sim||this.step+1!==sim.frame||fraction>=.99999)return
   this.applied=true
   this.end=sim.time
   const gap=1-clamp(fraction)
   sim.time=this.end-gap*(this.end-this.start)
   for(let i=0;i<this.size;i++){
      const a=this.items[i],{target:o,from,to,fields}=a
      // Do not glide through the map when recovering or teleporting.
      a.skip=(fields===walking||fields===driving)&&
          (Math.abs(o.x-from[0])>3||Math.abs(o.y-from[1])>2||Math.abs(o.z-from[2])>3)
      if(a.skip)continue
      for(let j=0;j<fields.length;j++){
         const k=fields[j],v=o[k]
         to[j]=v
         if(!Number.isFinite(from[j])||!Number.isFinite(v)||from[j]===v)continue
         let delta=v-from[j]
         if(k==='dir'||k==='phase'||k==='rotor')delta=angle(delta)
         o[k]=v-delta*gap
      }
   }
 }
 restore(){
   if(!this.applied)return
   this.sim.time=this.end
   for(let i=0;i<this.size;i++){
      const a=this.items[i]
      if(a.skip)continue
      for(let j=0;j<a.fields.length;j++){
         if(Number.isFinite(a.to[j]))a.target[a.fields[j]]=a.to[j]
      }
   }
   this.applied=false
 }
}
