import {boardWheel,advanceWheel} from './lucero.js'
import {tickPassengers} from './passengers.js'
import {avoidEncounter,tickMeeting} from './meeting.js'
import {angle,TAU,PI,clamp,lerp,heading,localPoint,distance,d2,random,hash} from '../core/math.js'
import {start,landings,serviceAreas,placeName} from '../world/geo.js'
import {isTunnel,tunnelY} from '../world/terrain.js'
import {Weather} from './profile.js'
import {newPlayer,walk,Population,Pursuit} from './actors.js'
import {spawnVehicle,drive,stop,settle,stock,GARAGE,UPGRADES,place} from './vehicles.js'
import {requestVehicle,advanceBoarding,parkState,restoreParked,detailsOf} from './boarding.js'
import {Jobs} from './jobs.js'
import {Explore,rankFor,perks} from './explore.js'
import {fmtDistance,money} from './catalog.js'
import {VEHICLES} from '../assets/vehicles.js'
import {STYLES} from '../assets/people.js'
import {beginClimb,climbStep,pierTarget,pierTick} from './pier.js'

export const restingInput=Object.freeze({gas:0,turn:0,lift:0,jump:false,sprint:false,yaw:0,horn:false})
const fixedActors=[
 [404,323,9,'dance',1.8],[435,309,9,'wave',2.2],[312,71+600,8,'look',3.13],[-418,691,5,'idle',2.8],
 [392,778,10,'dance',0],[390,778,6,'dance',0],[397,781,13,'clap',0],[-350,860,11,'wave',0],
 [-382,768,5,'rest',.5],[-340,754,6,'dance',2.5],[-332,754,11,'clap',2.9],[1745,-1784,10,'salute',0],
 [64,433,12,'dance',1.2],[1511,530,8,'look',2.5],[2087,-102,7,'wave',PI]
]

export class Simulation {
 constructor(world,cfg,save,onEvent=()=>{}){
   this.world=world;this.roads=world.roads;this.terrain=world.terrain;this.plan=world.plan;this.walls=world.walls
   this.cfg=cfg;this.save=save;this.emit=onEvent
   this.sandbox=save.mode==='sandbox'
   this.rules=save.params;this.time=save.seconds;this.frame=0;this.nextSave=16;this.input=restingInput
   this.rng=random(.7952+.015*save.day);this.weather=new Weather(save)
   this.vehicle=null;this.player=newPlayer(save.style);this.vehicles=[];this.people=[]
   this.impact=0;this.horn=0;this.closest=null;this.first=false;this.ride=null;this.climbing=null;this.lastRide=null
   this.flashTime=0;this.transfer=null;this.stopping=null;this.gpsTimer=0;this.route=[];this.lastRoute=0;this.routeLeft=0;this.recoveryTime=-10
   this.wanted=new Pursuit(this);this.population=new Population(this)
   this.jobs=new Jobs(this);this.explore=new Explore(this)
   this.resetActors()
   this.player.accent=save.styleColors[save.style]||STYLES[save.style].accent
   const sp=save.spawn
   this.moveTo(sp.driving?sp.key:null,sp,{restore:true,loan:!save.garage[sp.key]})
   restoreParked(this,save.parked)
   if(!this.jobs.restore(save.trip)&&!save.intro){
     this.save.intro=true
     if(!this.sandbox)this.jobs.start('story-0')
     else this.notify('Sandbox · all vehicles unlocked','aqua','cube')
     this.tutorial=20
   }
   this.population.refresh(true)
   tickPassengers(this,0)
   this.findNear();this.updateRoute(1)
 }
 get focus(){return this.vehicle||this.player}
 get kind(){return this.vehicle?.kind||'foot'}
 get objective(){
   const s=this.save.waypoint
   if(s)return {...s,type:'marker',title:'Waypoint',radius:8,y:this.floorAt(s.x,s.z)}
   return this.jobs.marker||pierTarget(this)
 }
 get driving(){return !!this.vehicle}
 get inRace(){return !!this.jobs.task?.race}
 get inAir(){return this.kind==='heli'}
 get inWater(){return this.kind==='boat'||this.player.swimming&&!this.vehicle}
 get canTravel(){return !this.wanted.level&&!this.jobs.active}
 get inRoom(){
  const p=this.focus
  return this.plan.rooms.find(b=>Math.abs(p.x-b.x)<b.w*.5&&Math.abs(p.z-b.z)<b.d*.5&&p.y<b.y+5.25)
 }
 levelFloor(x,z){return this.terrain.ground(x,z,0)}
 floorAt(x,z){
   const road=this.roads.nearest(x,z,16)
   return this.terrain.ground(x,z,road?.y??Infinity,road)
 }
 notify(text,tone='paper',icon='credits'){this.emit('toast',{text,tone,icon})}
 radio(voice,text,duration=7,nl=null,clip=null){this.emit('dialogue',{voice,text,duration,nl,clip})}
 resetActors(){
   for(const p of this.plan.parking){
     let y=p.key==='jet'?0:this.floorAt(p.x,p.z)
     const spec=stock(p.key)
     if(p.paint!==0xffffff)spec.paint=p.paint
     const v=spawnVehicle(p.key,{x:p.x,z:p.z,y,dir:p.dir},'public',spec)
     this.vehicles.push(v)
   }
   for(const [x,z,style,action,dir] of fixedActors){
    const y=this.floorAt(x,z)
    if(!this.walls.circle(x,z,y,.29,1.63))this.people.push({x,y,z,style,action,dir,fixed:true,phase:this.rng(0,TAU),speed:0})
   }
 }
 removeVehicle(v){
   const index=this.vehicles.indexOf(v)
   if(index!==-1)this.vehicles.splice(index,1)
 }
 clearTraffic(){
   for(let i=this.vehicles.length-1;i>=0;i--){
      const v=this.vehicles[i]
      if(v.owner==='traffic'&&v!==this.vehicle)this.population.releaseCar(v)
   }
   for(let i=this.people.length-1;i>=0;i--)if(!this.people[i].fixed)this.people.splice(i,1)
 }
 nearestDock(x,z){
   return this.plan.parking.filter(v=>v.key==='jet').sort((a,b)=>d2(a,{x,z})-d2(b,{x,z}))[0]
 }
 nearestPad(x,z){
   return this.plan.parking.filter(v=>v.key==='heli').sort((a,b)=>d2(a,{x,z})-d2(b,{x,z}))[0]
 }
 // Clear only the placement volume. If a public vehicle already occupies the
 // requested pad it is reused and can later be collected from that pad again.
 freeSpot(p,kind,ignore=null){
   for(const v of this.vehicles){
     if(v===ignore||v.hidden||v.owner==='law'||v.owner==='rival'||Math.abs(v.y-p.y)>4)continue
     const r=kind==='heli'?8:kind==='boat'||v.kind==='truck'?5:3.85
     if(d2(p,v)<r*r){v.hidden=true;v.returnWhenFar=true}
   }
 }
 moveTo(key,p,{loan=false,restore=false,call=false}={}){
   const old=this.vehicle
   if(old)stop(old)
   if(old&&['player','loan'].includes(old.owner))this.removeVehicle(old)
   const {x,z,dir=0}=p
   const y=this.floorAt(x,z)
   const kind=VEHICLES[key]?.kind
   const ground=kind==='boat'?0:kind==='heli'?Math.max(0,y,p.y||0):y
   const spot={x,z,dir,y:ground}
   if(key){
     const saved=restore&&p.car
     const owner=saved&&saved.owner!=='player'?saved.owner:loan&&!this.save.garage[key]?'loan':'player'
     const options=owner==='player'?this.save.garage[key]??stock(key):stock(key)
     const existing=this.vehicles.find(v=>v.owner===owner&&v.key===key)
     if(existing&&(owner==='player'||owner==='loan'))this.removeVehicle(existing)
     this.freeSpot(spot,kind)
     const active=spawnVehicle(key,spot,owner,loan?{...options,damage:0}:options)
     if(saved){
       if(owner!=='player'){
          active.paint=saved.paint;active.accent=saved.accent;active.kit=saved.kit
       }
       active.damage=saved.damage;active.nitro=saved.nitro;active.pitch=saved.pitch
       active.headlights=saved.headlights??0
       if(owner==='public'){
          const twin=this.vehicles.find(a=>a.owner==='public'&&a.key===key&&a.hidden&&d2(a,active)<1)
          if(twin)this.removeVehicle(twin)
       }
     }
     this.vehicle=active
     this.vehicles.push(active)
     if(owner==='player')this.save.active=key
   }else{
     this.vehicle=null
     const h=restore&&p.y!=null?Math.max(y,Math.min(p.y,y+12)):y
     Object.assign(this.player,{x,y:Math.max(-.1,h),z,dir,vy:0,vx:0,vz:0,ground:y,speed:0,air:0,swimming:y<-.75})
   }
   this.ride=null;this.climbing=null;this.transfer=null;this.stopping=null;this.closest=null;this.impact=0;this.horn=0
   this.lastRide=this.vehicle||old||this.lastRide
   if(!restore)this.save.waypoint=null
   this.gpsTimer=0
   if(!call)this.clearTraffic()
   this.population.refresh(true)
   this.emit('warp',{x,z,dir,restore})
 }
 selectVehicle(key,policy='call'){
   const owned=this.save.garage[key]
   if(!owned)return false
   if(this.jobs.active&&this.jobs.task.key&&key!==this.jobs.task.key){
     this.notify('Finish or cancel the current mission first.','gold','flag');return false
   }
   if(this.wanted.level&&!this.sandbox){this.notify('Lose the police first.','red','shield');return false}
   const o=this.focus,kind=VEHICLES[key].kind
   let dest
   if(kind==='boat'){
     dest=this.terrain.at(o.x,o.z)<-1.6&&!this.walls.circle(o.x,o.z,0,2.4,1.8)?{...o}:this.nearestDock(o.x,o.z)
   }else if(kind==='heli'){
     dest=this.sandbox?{x:o.x,z:o.z,y:Math.max(o.y+18,this.walls.roof(o.x,o.z)+10,24),dir:o.dir}:this.nearestPad(o.x,o.z)
   }else if(this.sandbox&&this.terrain.at(o.x,o.z)>0&&!this.walls.circle(o.x,o.z,o.y,2,2.5)){
     dest={x:o.x,z:o.z,dir:o.dir}
   }else dest=this.safeRoad(o)
   if(this.inRace){this.notify('Switch vehicles after the finish.','gold','flag');return false}
   this.moveTo(key,dest,{call:distance(o,dest)<70})
   this.saveNow();return true
 }
 safeRoad(o){
    const r=this.roads.nearest(o.x,o.z)
    const dir=r.dir+(Math.cos(o.dir-r.dir)<0?PI:0)
    const p=localPoint(r,r.e.half>9?2.45:2.33,0,dir)
    return {...p,y:r.y,dir}
 }
 travel(place){
   if(!this.canTravel){this.notify('Finish the mission or lose the police first.','gold','pin');return false}
   if(!this.rules.fastTravel&&!this.save.unlockedFast.includes(place.id))return false
   this.moveTo(['heli','boat'].includes(this.kind)?'comet':this.vehicle?.key||'comet',place,{loan:true})
   this.notify(place.name,'aqua','pin')
   this.saveNow()
   return true
 }
 resetAtRoad(){
   const o=this.focus,road=this.safeRoad(o)
   if(this.vehicle){
     const v=this.vehicle
     const p=v.kind==='boat'?this.nearestDock(o.x,o.z):v.kind==='heli'?this.nearestPad(o.x,o.z):road
     this.freeSpot({...p,y:this.floorAt(p.x,p.z)},v.kind,v)
     place(v,{...p,y:v.kind==='boat'?0:this.floorAt(p.x,p.z)})
   }else{
     this.player=Object.assign(newPlayer(this.save.style),road,{accent:this.save.styleColors[this.save.style]||STYLES[this.save.style].accent,ground:road.y})
   }
 }
 recover(force=false){
   if(!force&&this.time-this.recoveryTime<1.6)return
   this.transfer=null;this.stopping=null
   this.recoveryTime=this.time
   const o=this.focus
   const reset=this.jobs.resetPoint()
   if(!Number.isFinite(o.x+o.z+o.y))this.moveTo('comet',start)
   else if(reset){
     const key=this.jobs.task.key
     this.moveTo(key,reset,{loan:true})
   }else if(this.jobs.task?.key&&!this.vehicle){
     const k=this.jobs.task.key
     const p=k==='heli'?this.nearestPad(o.x,o.z):k==='jet'?this.nearestDock(o.x,o.z):this.safeRoad(o)
     this.moveTo(k,p,{loan:true})
   }else this.resetAtRoad()
   if(this.vehicle?.damage>.9){
      this.vehicle.damage=.57
      const bill=Math.min(this.save.money,this.save.perks.shield?75:150)
      if(!this.sandbox)this.save.money-=bill
      this.notify('Emergency repairs · '+money(this.sandbox?0:bill),'gold','tools')
   }else if(!force)this.notify(reset?'Back at the gate · +4 s':'Back on the road','aqua','pin')
   this.emit('warp',{x:this.focus.x,z:this.focus.z,dir:this.focus.dir})
   this.gpsTimer=0
 }
 sunken(v){
   this.impact=.38
   this.notify('Vehicle submerged · recovery on the way','gold','tools')
   this.recover(true)
 }
 hit(v,force,kind,lost){
   if(v!==this.vehicle)return
   this.emit('sfx','crash');this.emit('crash',{force,x:v.x,y:v.y,z:v.z})
   this.impact=clamp(force/28,.08,1)
   if(force>6.8)this.save.stats.crashes++
   this.jobs.hit(lost)
   if(!this.inRace&&!this.jobs.task?.heat&&['traffic','law','public'].includes(kind)&&force>(kind==='law'?1.5:9))this.wanted.add(kind==='law'?1.35:.7,'Aanrijding')
   if(v.damage>=1)this.notify('Engine damaged · visit a garage for repairs','red','tools')
 }
 land(v,airtime){
   const range=v.airDistance||airtime*Math.abs(v.speed)
   v.airDistance=0
   if(airtime>.31){
     this.emit('sfx','land');this.save.stats.jumps++
     this.save.stats.airtime=Math.max(this.save.stats.airtime,airtime)
     this.jobs.land(range)
     if(range>9)this.notify('Jump · '+fmtDistance(range),'gold','spark')
   }
 }
 setWaypoint(x,z){
   this.save.waypoint=x==null?null:{x,z}
   this.gpsTimer=0;this.updateRoute(0)
 }
 updateRoute(dt){
   const o=this.focus,t=this.objective
   if(!t){this.route.length=0;this.routeLeft=0;return}
   if(this.save.waypoint&&d2(this.save.waypoint,o)<14*14){
      this.save.waypoint=null;this.emit('sfx','checkpoint')
      this.notify('Destination reached','aqua','pin')
      this.gpsTimer=0;return
   }
   if(t.x!==this.lastTargetX||t.z!==this.lastTargetZ)this.gpsTimer=0
   if((this.gpsTimer-=dt)<=0){
     this.gpsTimer=.76;this.lastTargetX=t.x;this.lastTargetZ=t.z
     let path=[]
     if(!this.inAir&&!this.inWater&&!['foot','ring','buoy','swim','swimmer'].includes(t.type)&&distance(o,t)>57){
       const via=this.roads.route(o,t,true)
       if(via.length&&distance(o,via[0])<170&&distance(t,via.at(-1))<225)path=via
     }
     this.route=[{x:o.x,z:o.z},...path,t]
     this.pathDistance=0
     for(let i=2;i<this.route.length;i++)this.pathDistance+=distance(this.route[i-1],this.route[i])
   }
   if(this.route.length){
     this.route[0].x=o.x;this.route[0].z=o.z
     this.routeLeft=this.pathDistance+distance(o,this.route[1])
   }
 }
 findNear(){
   if(this.vehicle||this.transfer){this.closest=null;return}
   const p=this.player
   let best=Infinity,car=null
   for(const v of this.vehicles){
     if(v.hidden||v.owner==='rival'||v.owner==='law'||Math.abs(v.speed)>3.6)continue
     const r=v.kind==='boat'?9.5:v.kind==='heli'?6.25:4.7
     const d=distance(v,p)
     if(d>r||d>=best||Math.abs(p.y-v.y)>3.6)continue
     if(this.walls.trace([p.x,p.y+1.3,p.z],[v.x,v.y+.9,v.z]).hit)continue
     best=d;car=v
   }
   this.closest=car
 }
 // Cut straight to the destination for scripted placement, animate user actions.
 enterExit(animate=false){return requestVehicle(this,animate)}
 useVehicle(){return requestVehicle(this,true)}
 interact(){
   if(this.transfer||this.stopping||this.climbing)return
   if(this.ride){this.useVehicle();return}
   if(this.jobs.action())return
   const where=this.explore.prompt
   if(where){
     if(where.type==='ladder'){beginClimb(this);return}
     if(where.type==='wheel'){
       if(this.vehicle){this.notify('Get out by the Ferris wheel entrance.');return}
       this.ride=boardWheel(this.time)
       this.ride.dedication=!!this.save.pier?.photo&&!this.save.pier.complete
       this.emit('sfx','confirm')
     }else this.emit('open',where.type)
     return
   }
   if(this.closest){this.useVehicle();return}
   if(!this.inAir)this.emit('open','quick')
 }
 earn(value,xp=0,toast=true){
   const before=rankFor(this.save.xp)
   this.save.money+=value;this.save.xp+=xp;this.save.stats.earned+=value
   const after=rankFor(this.save.xp)
   if(after>before)this.notify('Level '+after+' reached','gold','trophy')
   if(toast)this.notify('+'+money(value),'aqua','money')
 }
 pay(cost){
    if(!this.sandbox&&this.save.money<cost){this.notify('Insufficient funds · '+money(cost-this.save.money)+' short','red','money');return false}
    if(!this.sandbox)this.save.money-=cost
    this.emit('sfx','cash');return true
 }
 purchase(key){
   const model=GARAGE[key]
   if(!model||this.save.garage[key]||!this.pay(model.price))return false
   this.save.garage[key]=stock(key);this.saveNow()
   this.notify(VEHICLES[key].name+' added to your garage','aqua','garage')
   return true
 }
 modify(key,field,value){
   const options=this.save.garage[key]
   if(!options)return false
   let cost=0,change=value
   if(field in UPGRADES){
     if(options[field]>=3)return false
     change=options[field]+1;cost=UPGRADES[field].price*change
   }else if(field==='damage'){change=0;cost=Math.ceil(options.damage*525)}
   else if(field==='kit')cost=value?680:0
   else if(field==='paint'||field==='accent')cost=180
   else return false
   if(change===options[field]||!this.pay(cost))return false
   options[field]=change
   if(field==='damage')this.save.stats.repairs++
   for(const v of this.vehicles)if(v.key===key&&v.owner==='player'){
      v.mods=options
      if(['kit','paint','accent','damage'].includes(field))v[field]=change
   }
   this.saveNow();return true
 }
 dress(index,color){
   const s=this.save
   if(!s.wardrobe.includes(index)){
      if(!this.pay(830))return false
      s.wardrobe.push(index)
   }
   if(color&&color!==s.styleColors[index]){
     if(!this.pay(135))return false
     s.styleColors[index]=color
   }
   this.player.style=s.style=index;this.player.accent=s.styleColors[index]||STYLES[index].accent
   this.saveNow();return true
 }
 buyPerk(key){
   if(this.save.perks[key]||!perks[key]||!this.pay(perks[key].price))return false
   this.save.perks[key]=true;this.saveNow();return true
 }
 snapshot(){
   const f=this.focus
   const s=this.save
   s.seconds=this.time
   s.spawn={x:f.x,z:f.z,y:f.y,dir:f.dir,driving:!!this.vehicle,key:this.vehicle?.key||s.active}
   if(this.vehicle)s.spawn.car=detailsOf(this.vehicle)
   s.parked=parkState(this)
   s.climate={hour:this.weather.hour,type:this.weather.type,remaining:this.weather.remaining}
   s.trip=this.jobs.serialize()
   if(this.vehicle?.owner==='player'&&s.garage[f.key])s.garage[f.key].damage=f.damage
   return s
 }
 saveNow(manual=false){
   this.nextSave=16
   if(this.cfg.autoSave||manual)this.emit('save',{save:this.snapshot(),manual})
 }
 update(input,dt){
   this.input=input;this.time+=dt;this.frame++
   this.walkGuide=Math.max(0,(this.walkGuide||0)-dt)
   this.tutorial=Math.max(0,(this.tutorial||0)-dt)
   this.impact=Math.max(0,this.impact-dt*1.12)
   this.horn=Math.max(0,this.horn-dt)
   if(input.horn&&this.vehicle&&this.horn<=0){this.emit('sfx','horn');this.horn=.64}
   this.weather.update(this,dt)
   if(this.jobs.ready)input=restingInput
   // The starter route brakes for the first stop. Do not lurch forward while
   // the same accelerator press is held through the prompt to get out.
   if(this.holdAtPier){
     if(this.jobs.stage?.id!=='pier'||!this.vehicle||input.gas<=0||input.jump||input.sprint||Math.abs(input.turn)>.12)this.holdAtPier=false
     else input={...restingInput,jump:true}
   }
   if(this.stopping){
     const v=this.vehicle
     if(v!==this.stopping)this.stopping=null
     else if(Math.hypot(v.vx,v.vz)<=.6){
       this.stopping=null;this.useVehicle();input=restingInput
     }else{
       const brake=v.kind==='boat'||v.kind==='heli'||Math.abs(v.speed)<.35
       input={...restingInput,gas:brake?0:-Math.sign(v.speed),turn:input.turn,jump:brake}
     }
   }
   if(this.climbing)climbStep(this,dt)
   else if(this.transfer)advanceBoarding(this,dt)
   else if(this.ride){
     if(advanceWheel(this.ride,this.time)){this.ride=null;this.emit('camera')}
   }else if(this.vehicle)drive(this,this.vehicle,input,dt)
   else {walk(this,this.player,input,dt);avoidEncounter(this)}
   const o=this.focus
   pierTick(this)
   const dist=Math.abs(o.speed)*dt
   const stats=this.save.stats
   if(!this.vehicle){
      if(this.player.swimming)stats.swum+=dist
      else stats.walked+=dist
      if(this.frame%5===0)this.findNear()
   }else{
      if(o.kind==='boat')stats.sailed+=dist
      else if(o.kind==='heli')stats.flown+=dist
      else{
       stats.driven+=dist
       if(o.slip>.3)stats.drift+=dt
       if(o.air>0)o.airDistance=(o.airDistance||0)+dist
      }
   }
   tickMeeting(this)
   this.population.update(dt);this.wanted.update(dt)
   for(const v of this.vehicles)if(v!==o&&!['traffic','law','rival'].includes(v.owner)){
      if(v.hidden&&v.returnWhenFar&&d2(v,o)>83*83){v.hidden=false;v.returnWhenFar=false}
      if(!v.hidden&&d2(v,o)<160*160)settle(this,v,dt)
   }
   if(!this.transfer||this.jobs.task?.limit)this.jobs.update(dt,input)
   tickPassengers(this,dt)
   if(!this.transfer)this.explore.update(dt)
   this.updateRoute(dt)
   if((this.nextSave-=dt)<0)this.saveNow()
 }
}
