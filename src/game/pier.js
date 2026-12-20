// South Pier, 1989. Optional side story. Stamps can be collected in any
// order and the journal coexists with a main job, a replay and a custom pin.
import {clamp,d2,ease,heading,PI} from '../core/math.js'

const people=[
  ['Jo','Citrus',9,'#f8aa46','Fresh orange juice','Refills stamina',12],
  ['Gus','Fish Fry',5,'#8bd3f4','Fish & chips','Three minutes of free sprints',43],
  ['Liv','Photos',13,'#fe8294','Photo album','See the pictures you took',0],
  ['Nell','Scoops',11,'#ffb1d0','Lemon ice','One minute of free sprints',16],
  ['Ben','Surf',2,'#72dec5','Swim fins','Swim faster for good',1100],
  ['Sal','Tickets',7,'#ffdf97','Lucero','Find the Ferris wheel entrance',0],
  ['Hal','Pier photographer',5,'#f6c373']
]
export const stalls=people.slice(0,6).map(([name,label,style,color,item,benefit,cost],index)=>({
 type:'pier',index,name,label,style,color,item,benefit,cost,
 x:index<3?-371.75:-348.25,z:801+index%3*20,y:3.15,radius:2.16,
 dir:index<3?-PI/2:PI/2
}))
export const ladders=[{type:'ladder',label:'Climb onto the pier',x:-380.03,z:860,end:-378.65,dir:PI/2},
 {type:'ladder',label:'Climb onto the pier',x:-339.97,z:883,end:-341.35,dir:-PI/2}]
export const wheelStop={x:-360,z:886.8,y:3.15,title:'Ride Lucero',radius:8,type:'foot'}
export const photoSpot={x:-244,z:760,title:'Photograph Hal',radius:3.35,type:'foot'}
export const halSpot={x:-245.88,z:764.81}
export const pierTitle='The Seventh Face'
export function cleanPier(data){
 const stamps=Number.isInteger(data?.stamps)?clamp(data.stamps,0,63):0
 const photo=stamps===63&&data?.photo===true
 return {stamps,photo,complete:photo&&data?.complete===true,track:!!stamps&&data?.track===true}
}
export const stampCount=s=>stalls.reduce((n,k)=>n+Number(!!(s.stamps&1<<k.index)),0)
export function pierPrompt(sim){
 const p=sim.player
 if(sim.vehicle||sim.ride||sim.climbing||Math.abs(p.x+360)>24||p.z<795||p.z>895)return null
 if(p.swimming)return ladders.find(k=>d2(k,p)<2.35**2)||null
 if(Math.abs(p.y-3.15)>1)return null
 return stalls.find(k=>d2(k,p)<k.radius*k.radius)||null
}

export function pierTarget(sim){
 const s=sim.save.pier
 if(!s?.track||s.complete||sim.ride||sim.vehicle||sim.climbing||sim.jobs.active)return null
 if(s.photo)return wheelStop
 if(s.stamps===63)return {...photoSpot,y:sim.floorAt(photoSpot.x,photoSpot.z)}
 let d=Infinity,stall
 for(const k of stalls){
   if(s.stamps&1<<k.index)continue
   const gap=d2(sim.player,k)
   if(gap<d){d=gap;stall=k}
 }
 if(stall)return {...stall,type:'foot',title:'Talk to '+stall.name+' at '+stall.label}
 return null
}
export function readyToPose(sim){
 const s=sim.save.pier
 return !!s&&s.stamps===63&&!s.photo&&!sim.vehicle&&!sim.ride&&!sim.climbing&&
   !sim.player.swimming&&d2(sim.player,photoSpot)<photoSpot.radius**2
}
export function poseHeight(sim){return sim.floorAt(halSpot.x,halSpot.z)}
export function halDirection(sim){
 if(readyToPose(sim))return heading(halSpot,tripodMark)
 const dir=heading(halSpot,sim.player)
 const along=Math.hypot(sim.player.x-halSpot.x,sim.player.z-halSpot.z)
 return along>14?heading(halSpot,photoSpot):dir
}
const shutterDirection=heading(photoSpot,halSpot)+.181
const lensPitch=.043,lensZoom=.42
const setback=4.36*lensZoom*Math.cos(lensPitch)
export const tripodMark={
 x:photoSpot.x-Math.sin(shutterDirection)*setback,
 z:photoSpot.z+Math.cos(shutterDirection)*setback,
 yaw:shutterDirection,pitch:lensPitch,zoom:lensZoom
}
export function frameHal(sim,camera){
 // The photographer stands to the left of the wheel. The player supplies
 // the foreground and chooses the lens and angle in the real photo mode.
 // The real tripod is set up on this patch of sand. Aim and zoom remain free.
 const y=sim.floorAt(photoSpot.x,photoSpot.z)
 camera.tripod={x:photoSpot.x,z:photoSpot.z,y,ground:y,speed:0}
 camera.yaw=shutterDirection
 camera.pitch=lensPitch;camera.zoom=lensZoom;camera.photoFov=35
 camera.photoHeight=sim.floorAt(tripodMark.x,tripodMark.z)-y+.984+4.36*lensZoom*Math.sin(lensPitch)
}
function framed(cam,x,y,z,aspect){
 const [a,b,c]=cam.eye
 let h=cam.target[0]-a,j=cam.target[1]-b,k=cam.target[2]-c
 const length=Math.hypot(h,j,k)||1
 h/=length;j/=length;k/=length
 const flat=Math.hypot(h,k)||1
 const rightX=-k/flat,rightZ=h/flat
 const X=x-a,Y=y-b,Z=z-c
 const projected=(h*X+j*Y+k*Z)*Math.tan(cam.fov*PI/360)
 if(projected<=0)return false
 return Math.abs(rightX*X+rightZ*Z)<projected*aspect*.95&&
   Math.abs(-h*j*X/flat+flat*Y-k*j*Z/flat)<projected*.94
}
export function pierShot(sim,cam,aspect=16/9){
 if(!readyToPose(sim)||!cam||sim.jobs.stage?.type==='photo'&&sim.jobs.live?.inside)return false
 const y=poseHeight(sim)
 return framed(cam,halSpot.x,y+1.69,halSpot.z,aspect)&&framed(cam,halSpot.x,y+.12,halSpot.z,aspect)&&
   framed(cam,-360,30.15,899,aspect)
}

export function stamp(sim,index){
 const k=stalls[index]
 if(!k||pierPrompt(sim)!==k)return false
 const s=sim.save.pier,bit=1<<index
 const repeat=!!(s.stamps&bit)
 s.stamps|=bit
 if(!s.complete)s.track=true
 if(!repeat){
    sim.emit('sfx','checkpoint')
    sim.notify(k.label+'  ·  '+stampCount(s)+'/6 stamps','aqua','check')
    sim.saveNow()
 }
 tellPier(sim,index)
 return true
}
export function buyPier(sim,index){
 const k=stalls[index]
 if(!k||pierPrompt(sim)!==k||!k.cost)return false
 if(index===4){
    if(!sim.buyPerk('marine'))return false
    sim.notify('Swim fins equipped','aqua','check')
    return true
 }
 if(!sim.pay(k.cost))return false
 const p=sim.player
 p.stamina=1;p.tired=false
 if(index===1||index===3)p.sprintMeal=Math.max(p.sprintMeal,index===1?180:60)
 sim.notify(k.item+'  ·  '+k.benefit,'aqua','spark');sim.saveNow()
 return true
}
export function filePierPhoto(sim){
 const s=sim.save.pier
 if(s.photo||!readyToPose(sim))return false
 s.track=true;s.photo=true
 sim.save.stats.photos++
 sim.notify('Print ready  ·  Ride Lucero for the last turn','gold','camera')
 sim.emit('sfx','record')
 sim.saveNow()
 return true
}
export function pierTick(sim){
 const s=sim.save.pier
 if(!s||s.complete||s.stamps!==63)return
 if(!s.photo){
    if(readyToPose(sim)&&!sim.halIntroduced&&!sim.jobs.active){
       sim.halIntroduced=true
       tellPier(sim,6)
    }
    return
 }
 const ride=sim.ride
 if(!ride||!ride.dedication)return
 const elapsed=sim.time-ride.start
 const beats=[1.05,9.12,23.72]
 const line=ride.lines||0
 if(line<beats.length&&elapsed>=beats[line]){
    ride.lines=line+1
    tellPier(sim,7+line)
 }
 if(elapsed>=28.2){
    s.complete=true;s.track=false
    sim.earn(1250,300,false)
    sim.emit('sfx','record')
    sim.notify('The Seventh Face  ·  +$1,250   +300 XP','gold','trophy')
    sim.saveNow()
 }
}

export function beginClimb(sim){
 const k=pierPrompt(sim)
 if(!k||k.type!=='ladder'||sim.transfer)return false
 const p=sim.player
 sim.climbing={k,x:p.x,y:p.y,z:p.z,time:0}
 Object.assign(p,{vx:0,vz:0,vy:0,speed:0,air:0})
 sim.emit('sfx','splash')
 return true
}
export function climbStep(sim,dt){
 const c=sim.climbing,p=sim.player,{k}=c
 c.time+=dt
 const t=clamp(c.time/(sim.cfg.reduced?.45:2.26)),join=ease(0,.22,t),out=ease(.73,1,t)
 if(sim.vehicle){sim.climbing=null;return}
 const near=k.x-Math.sin(k.dir)*.69
 p.x=c.x+(near-c.x)*join+(k.end-near)*out
 p.z=c.z+(k.z-c.z)*join;p.dir=k.dir
 p.y=c.y+(3.15-c.y)*ease(.11,.88,t)+.17*4*out*(1-out)
 p.ground=p.y;p.swimming=t<.18
 p.action=t>.85?'walk':'climb'
 // One half-cycle per rung. 3.064 is the upper rung, 309 mm pitch.
 p.phase=t>.85?t*Math.PI*7.7:(p.y-3.064)*Math.PI/.309
 if(t>=1){
   sim.climbing=null;p.action='idle';p.phase=0
   sim.emit('sfx','step');sim.saveNow()
 }
}


const lines=[
 [
  "Six of us in that window, every summer for twenty years. Funny thing is, there were seven of us.",
  "We staan met z’n zessen in die etalage, al twintig zomers. Gek eigenlijk, want we waren met z’n zevenen."
 ],
 [
  "That blue cap in the corner? That’s Hal. Ten seconds on the timer. He needed eleven.",
  "Die blauwe pet in de hoek? Dat is Hal. De zelfontspanner stond op tien seconden. Hij had er elf nodig."
 ],
 [
  "Dad’s retiring tonight. Just once, I’d like a picture of him on this side of the glass.",
  "Pap gaat vanavond met pensioen. Ik wil maar één keer een foto van hem aan deze kant van de lens."
 ],
 [
  "Every Friday I put seven cones out. Hal’s lemon one always melted before he got back.",
  "Elke vrijdag zette ik zeven ijsjes klaar. Hals citroenijsje was altijd al gesmolten als hij terugkwam."
 ],
 [
  "I made him a longer shutter cable. He cut it up to fix a kid’s fishing rod.",
  "Ik gaf hem een langere draadontspanner. Hij knipte hem door om de hengel van een jochie te maken."
 ],
 [
  "Try the beach, east of here. Get Hal with the wheel behind him. I’ll see to the lights.",
  "Kijk eens op het strand, ten oosten van hier. Zet Hal voor het reuzenrad op de foto. Ik zorg voor de lampjes."
 ],
 [
  "Me? Oh, hang on. I never know where to put my hands.",
  "Ik? O, wacht even. Ik weet nooit wat ik met mijn handen moet doen."
 ],
 [
  "Look at him. He’s standing on his toes. He thinks I won’t notice.",
  "Kijk nou. Hij staat op zijn tenen. Hij denkt zeker dat ik dat niet zie."
 ],
 [
  "This last turn is for the man behind the camera. Happy retirement, Hal.",
  "Dit laatste rondje is voor de man achter de camera. Geniet van je pensioen, Hal."
 ],
 [
  "There he is. All seven of us, at last. I’m keeping the negative.",
  "Daar is hij. Eindelijk zijn we alle zeven bij elkaar. Het negatief houd ik zelf."
 ]
]
export const pierCast=Object.fromEntries(people.map(([name,role,style,color],i)=>['pier'+i,{name,role,style,color}]))
export function tellPier(sim,index){
 const [text,nl]=lines[index]
 const actor=[0,1,2,3,4,5,6,2,5,2][index]
 const duration=clamp(text.length/14+.6,4.2,8.5),clip='turn-'+(index+1)
 sim.pierVoice={index:actor,start:sim.time,end:sim.time+duration,clip,mouth:undefined,speaking:1}
 sim.emit('dialogue',{voice:'pier'+actor,text,nl,clip,duration,channel:'pier'})
}

