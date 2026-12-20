import {leaveMeeting} from './meeting.js'
import {catalog,generateWork,asPoint,fmtTime,money,sections} from './catalog.js'
import {story,crew,routeFor} from './story.js'
import {clamp,lerp,angle,heading,distance,d2,PI,localPoint} from '../core/math.js'
import {spawnVehicle,stock} from './vehicles.js'
import {VEHICLES} from '../assets/vehicles.js'

const racePosition=(path,distanceTravelled,start=0)=>{
 let index=start
 while(index<path.length-2&&path[index+1].d<distanceTravelled)index++
 const a=path[index],b=path[index+1]
 const t=clamp((distanceTravelled-a.d)/Math.max(.00001,b.d-a.d))
 return {x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),y:lerp(a.y,b.y,t)+.12,dir:heading(a,b),index}
}
export const medals=['','Bronze','Silver','Gold']
export const progressFor=(job,time)=>job.gold?(time<=job.gold?3:time<=job.gold*1.35?2:1):0
export class Jobs {
 constructor(sim){
  this.sim=sim;this.list=catalog(sim)
  this.live=null;this.result=null;this.hint='';this.rivals=[];this.ghost=null
 }
 get task(){return this.live?.job||null}
 get stage(){return this.task?.steps[this.live.step]||null}
 get active(){return !!this.live}
 get currentStory(){return story[this.sim.save.story]||null}
 get ready(){return this.live?.countdown>0}
 get marker(){
   const p=this.stage
   if(!p||!Number.isFinite(p.x))return null
   const h=p.type==='ring'?p.y:p.type==='buoy'||p.type==='swim'||p.type==='swimmer'?0:this.sim.floorAt(p.x,p.z)
   return {...p,y:h}
 }
 find(id){return this.list.find(j=>j.id===id)}
 allowed(job){return !!job&&(this.sim.sandbox||job.category!=='story'||job.index<=this.sim.save.story)}
 restore(trip){
    const job=trip&&this.find(trip.id)
    if(!this.allowed(job)||trip.step>=job.steps.length)return false
    this.start(job.id,true,trip)
    const previous=this.live.job.steps[trip.step-1]
    if(previous?.who&&!this.stage?.who&&distance(this.sim.focus,previous)<72){
       // Restore the witness and recorder, without replaying the farewell.
       this.sim.goodbye={stage:previous,at:this.sim.time-4}
    }
    return true
 }
 serialize(){
   if(!this.active)return null
   const {job,step,time,progress,badge,damage}=this.live
   return {id:job.id,edition:2,step,time,progress,badge,damage,...(this.live.reply?{reply:this.live.reply}:{})}
 }
 start(id,restore=false,trip=null){
    const sim=this.sim,definition=this.find(id)
    if(!this.allowed(definition))return false
    const job=routeFor(definition,sim.save.choices)
    this.clean()
    this.result=null;this.hint=''
    const reset={step:0,time:0,progress:0,badge:0,damage:0}
    this.live={job,...reset,...trip,countdown:!restore&&job.race?3.12:0,hold:0,drift:0,skid:0,entered:false,ghost:[],lastSample:-1,
       replay:sim.save.jobs[job.id]?.count>0,distance:0,place:1,initial:0}
    if(!restore){
      if(sim.wanted.level&&!sim.sandbox)sim.wanted.clear()
      if(job.at){
        const p=asPoint(job.at)
        sim.moveTo(job.key||null,p,{loan:true})
      }
      if(job.hour!==undefined)sim.weather.hour=job.hour
      if(job.weather)sim.weather.change(job.weather,true)
      sim.save.waypoint=null
      this.live.initial=sim.vehicle?.damage||0
    }
    if(job.heat&&!['stop','scene','studio','choice'].includes(this.stage.type))sim.wanted.add(job.heat,'Alarm in Solara',true)
    if(job.rivals)this.beginRivals()
    if(job.race)this.newGhost()
    if(!restore)sim.radio(job.voice,job.brief||job.description,8.5,job.nl,job.category==='story'?'call-'+job.index:null)
    sim.emit('job',job)
    sim.saveNow()
    return true
 }
 beginRivals(){
   const sim=this.sim,j=this.task
   const path=j.path.map(p=>({...p,d:0}))
   for(let i=1;i<path.length;i++)path[i].d=path[i-1].d+distance(path[i-1],path[i])
   this.course=path;this.courseLength=path.at(-1).d
   for(let i=0;i<3;i++){
     const v=spawnVehicle(['hatch','saloon','dune'][i],path[0],'rival')
     v.paint=[0x3fcdb7,0xf6ce57,0xa96ae1][i]
     v.meters=-5.8-i*6;v.offset=[-3.1,2.1,-.4][i];v.pace=[1.06,.9,.76][i]*j.dist/j.gold;v.cursor=0
     this.rivals.push(v);sim.vehicles.push(v)
   }
   this.updateRivals(0)
 }
 updateRivals(dt){
   const q=this.live
   if(!q||!this.rivals.length)return
   const j=q.job
   q.place=1
   const est=(q.step+clamp(1-q.distance/160))/j.steps.length*j.dist
   for(let i=0;i<this.rivals.length;i++){
    const v=this.rivals[i]
    if(!this.ready){
      v.speed=Math.min(v.pace*(1+.07*Math.sin(q.time*.4+i)),q.time*8)
      v.meters+=dt*v.speed;v.odometer+=dt*v.speed
    }
    if(v.meters<0){
      const offset=localPoint(this.course[0],v.offset,v.meters,heading(this.course[0],this.course[1]))
      v.x=offset.x;v.z=offset.z;v.y=v.ground=this.course[0].y+.12;v.dir=heading(this.course[0],this.course[1])
    }else{
      const k=v.meters%this.courseLength
      if(this.course[v.cursor].d>k)v.cursor=0
      const p=racePosition(this.course,k,v.cursor)
      const off=localPoint(p,v.offset,0,p.dir)
      v.x=off.x;v.z=off.z;v.y=v.ground=p.y;v.dir=p.dir;v.cursor=p.index
      v.vx=Math.sin(p.dir)*v.speed;v.vz=-Math.cos(p.dir)*v.speed
    }
    if(v.meters>est)q.place++
    if(v.meters>=j.dist)v.hidden=true
   }
 }
 newGhost(){
   const run=this.sim.save.ghosts[this.task.id]
   this.ghost=null
   if(run?.length>=2&&!this.task.rivals){
     const key=this.task.key
     const v=spawnVehicle(key,{x:0,z:0},'ghost')
     v.paint=0x5ff6e4
     this.ghost={v,run,k:0}
   }
 }
 ghostTick(){
    const sim=this.sim,q=this.live,obj=sim.focus
    if(q.time-q.lastSample>=.39&&q.ghost.length<800){
      q.ghost.push([Math.round(q.time*100),Math.round(obj.x*10),Math.round(obj.y*10),Math.round(obj.z*10),Math.round(angle(obj.dir)*1000)])
      q.lastSample=q.time
    }
    const g=this.ghost
    if(!g)return
    const t=q.time*100
    while(g.k<g.run.length-1&&g.run[g.k+1][0]<t)g.k++
    if(!g.run[g.k+1]){this.ghost=null;return}
    const a=g.run[g.k],b=g.run[g.k+1],f=clamp((t-a[0])/(b[0]-a[0]))
    g.v.x=lerp(a[1],b[1],f)/10;g.v.y=lerp(a[2],b[2],f)/10;g.v.z=lerp(a[3],b[3],f)/10
    g.v.dir=a[4]*.001+angle((b[4]-a[4])*.001)*f
 }
 clean(){
   for(const v of this.rivals)this.sim.removeVehicle(v)
   this.rivals.length=0;this.ghost=null
   this.live=null;this.hint=''
 }
 stop(reason='',silent=false){
   if(!this.live)return
   const data=this.live
   this.clean()
   if(reason){
     this.result={failed:true,job:data.job,reason,time:data.time}
     this.sim.emit('sfx','fail')
     this.sim.emit('result',this.result)
   }else if(!silent)this.sim.notify('Mission canceled','gold','flag')
   this.sim.saveNow()
 }
 complete(){
   const sim=this.sim,s=sim.save,q=this.live,job=q.job
   const old=s.jobs[job.id]||{count:0,medal:0,best:0}
   const medal=progressFor(job,q.time)
   const record=!!job.race&&(!old.best||q.time<old.best)
   const score=job.race?Math.round(q.time*100):q.progress
   s.jobs[job.id]={count:old.count+1,best:!old.best||q.time<old.best?q.time:old.best,medal:Math.max(old.medal,medal),score:Math.max(score,old.score||0)}
   let bonus=medal*110
   if(job.rivals){
     q.place=1+this.rivals.filter(v=>v.meters>=job.dist).length
     if(q.place===1)bonus+=450
   }
   if(job.fragile&&q.damage<.06)bonus+=220
   if(job.category==='work'){
     s.generation++
     // The route seed is shared by the whole dispatch board. Refresh every
     // offer together so restoring a different job yields the same address.
     for(let i=0;i<this.list.length;i++){
       const j=this.list[i]
       if(j.category==='work')this.list[i]=generateWork(sim,j.index)
     }
     if(job.index===0)s.stats.taxis++
     else s.stats.deliveries++
   }
   if(job.category==='photo'&&!s.cards.includes(job.id))s.cards.push(job.id)
   if(job.category==='story'&&s.story===job.index)s.story++
   if(job.race){
    s.stats.races++
    if(record&&q.ghost.length>2&&!job.rivals)s.ghosts[job.id]=q.ghost
   }
   s.stats.activities++
   const payout=Math.floor(job.reward*(old.count&&job.category!=='work'?.58:1))+bonus
   const xp=job.category==='story'?360:old.count?80:210
   sim.earn(payout,xp,false)
   let unlocked=''
   if(job.unlock&&!s.garage[job.unlock]){
     s.garage[job.unlock]=stock(job.unlock)
     unlocked=VEHICLES[job.unlock].name
   }
   const result=this.result={job,time:q.time,medal,record,payout,xp,bonus,place:q.place,unlocked}
   this.clean()
   sim.emit('sfx',record?'record':'complete')
   sim.emit('result',result)
   sim.saveNow()
 }
 next(){
  const q=this.live,stage=this.stage,sim=this.sim
  if(!q)return
  if(stage.who){leaveMeeting(sim,stage);delete q.reply}
  if(stage.line)sim.radio(q.job.voice,stage.line,7,stage.nl,q.job.category==='story'?'call-'+q.job.index+'-'+q.step:null)
  if(q.job.id==='story-0'&&q.step===0&&sim.cfg.trafficAssist&&sim.vehicle)sim.holdAtPier=true
  if(stage.type==='photo')sim.save.stats.photos++
  if(++q.step>=q.job.steps.length){this.complete();return}
  q.hold=0;q.progress=0;q.entered=false;q.distance=Infinity;q.inside=false;this.hint=''
  sim.emit('sfx','checkpoint')
  sim.emit('checkpoint',q.step)
  if(!q.job.race)sim.saveNow()
 }
 escaped(level){
   if(this.stage?.type==='evade')this.next()
   else if(this.live)this.live.badge=level
 }
 land(metres){
   if(this.stage?.type==='jump')this.live.progress=Math.max(this.live.progress,metres)
 }
 hit(amount){
   if(!this.live)return
   this.live.damage+=amount
   this.live.skid=0;this.live.drift=0
 }
 resetPoint(){
   const q=this.live
   if(!q||!q.job.at||!q.job.race&&q.job.category!=='skill')return null
   const prev=q.job.steps[q.step-1]
   q.time+=4
   if(!prev)return asPoint(q.job.at)
   const p={x:prev.x,z:prev.z,dir:heading(prev,this.stage)}
   if(prev.type==='ring')p.y=prev.y
   return p
 }
 photoReady(cam){
   const st=this.stage
   if(st?.type!=='photo'||distance(this.sim.focus,st)>st.radius)return false
   const [x,y,z]=cam.eye
   const ax=st.subject[0]-x,ay=st.subject[1]-y,az=st.subject[2]-z
   const bx=cam.target[0]-x,by=cam.target[1]-y,bz=cam.target[2]-z
   const cosine=(ax*bx+ay*by+az*bz)/(Math.hypot(ax,ay,az)*Math.hypot(bx,by,bz)||1)
   return cosine>.92
 }
 action(){
   const sim=this.sim,s=this.stage
   if(!s||!this.live.inside)return false
   if(s.type==='tune'){
     sim.emit('minigame',{game:'tune',job:this.task.id});return true
   }
   if(s.type==='scene'||s.type==='choice'||s.type==='studio'){
     if(sim.vehicle||sim.transfer||sim.player.swimming||Math.abs(sim.player.y-sim.floorAt(s.x,s.z))>1.8)return false
     sim.emit(s.type,s);return true
   }
   if(s.type==='photo'){
     sim.emit('photo',true);return true
   }
   if(s.type==='stop'&&Math.abs(sim.focus.speed)<5.4){this.next();return true}
   return false
 }
 update(dt,input){
   const sim=this.sim,q=this.live,v=sim.vehicle,o=sim.focus
   this.hint=''
   if(!q)return
   const job=q.job,st=this.stage
   if(!st)return
   if(q.countdown>0){
     const marker=Math.ceil(q.countdown)
     q.countdown=Math.max(q.countdown-dt,0)
     if(marker!==Math.ceil(q.countdown))sim.emit('sfx',q.countdown?'tick':'confirm')
     return
   }
   const conversation=['scene','studio','choice'].includes(st.type)
   // Deliver the parts before the deadline. Repairs and conversations afterwards
   // are untimed, including a player who reads with subtitles.
   q.timed=!!job.limit&&!conversation
   if(!conversation)q.time+=dt
   if(q.timed&&q.time>job.limit){this.stop('Out of time.');return}
   if(job.fragile&&q.damage>job.fragile){this.stop('The cargo is too badly damaged.');return}
   q.distance=Number.isFinite(st.x)?distance(st,o):0
   q.inside=q.distance<(st.radius||0)
   if(job.race){this.ghostTick();this.updateRivals(dt)}
   if(job.key&&!conversation&&!(st.type==='foot'||st.type==='swim')&&v?.key!==job.key&&st.type!=='evade'){
     this.hint='Get in the '+VEHICLES[job.key].name
     q.inside=false
     return
   }
   const speed=Math.abs(o.speed||0)
   let done=false
   switch(st.type){
     case 'gate':
       done=!!v&&q.inside&&Math.abs(sim.floorAt(st.x,st.z)-o.y)<10
       if(!v&&q.inside)this.hint='Get in a vehicle'
       break
     case 'buoy':done=v?.kind==='boat'&&q.inside;break
     case 'ring':
       q.distance=Math.hypot(q.distance,st.y-o.y)
       q.inside=q.distance<st.radius
       done=v?.kind==='heli'&&q.inside
       if(!done&&Math.hypot(st.x-o.x,st.z-o.z)<st.radius*2)this.hint=st.y>o.y?'Climb to the ring':'Descend to the ring'
       break
     case 'land':
       if(q.inside){
        const land=v?.kind==='heli'&&v.y-v.ground<1&&speed<2.8
        q.hold=land?q.hold+dt:0;done=q.hold>.8
        if(!land)this.hint='Slow down and touch down on the pad'
       }
       break
     case 'stop':
       if(q.inside&&speed>4)this.hint='Slow down inside the circle'
       q.hold=q.inside&&speed<4?q.hold+dt:0
       done=q.hold>.61
       break
     case 'foot':done=!v&&q.inside;if(v&&q.distance<40)this.hint='Get out and continue on foot';break
     case 'photo':if(q.inside)this.hint='Open the camera to take a photo';break
     case 'scene':case 'choice':case 'studio':
       if(v||sim.transfer||sim.player.swimming||Math.abs(o.y-sim.floorAt(st.x,st.z))>1.8)q.inside=false
       if(v&&q.distance<62)this.hint='Get out and continue on foot'
       else if(!v&&q.distance<28&&!q.inside)this.hint=st.type==='studio'?'Walk up to the tape deck':'Walk up to '+crew[st.who].name
       break
     case 'tune':break
     case 'swim':case 'swimmer':done=!v&&o.swimming&&q.inside;break
     case 'runner':done=!v&&q.inside;break
     case 'evade':done=!sim.wanted.level&&q.time>1;break
     case 'drift':
       if(v?.slip>.28&&speed>5){
         q.skid+=dt
         q.drift+=Math.floor(4+Math.abs(v.side)*v.slip*1.7)*dt*7*clamp(q.skid,.96,2.5)
       }else{
         q.progress+=Math.floor(q.drift);q.skid=q.drift=0
       }
       done=q.progress>=st.target
       break
     case 'jump':done=q.progress>=st.target;break
     case 'speed':q.progress=Math.max(q.progress,Math.floor(speed*3.6));done=q.progress>=st.target;break
   }
   if(done)this.next()
 }
}
