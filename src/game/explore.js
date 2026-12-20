import {distance,d2,clamp,random,hash,lerp,PI,TAU} from '../core/math.js'
import {landings,districts,placeName,district,serviceAreas} from '../world/geo.js'
import {pierPrompt} from './pier.js'
import {atCabinet} from '../world/cabinets.js'
import {weatherTypes} from './profile.js'
import {money} from './catalog.js'

export const perks={
 tracker:{price:950,label:'Tape Tracker',note:'Shows missing tapes on the map and minimap.'},
 boots:{price:730,label:'Running Shoes',note:'Sprint longer and recover faster.'},
 marine:{price:1100,label:'Swim Fins',note:'Swim faster across the bay.'},
 shield:{price:2350,label:'Roadside Assistance',note:'Pay half for recovery after a serious crash.'}
}
export const radarSites=[
 [232,720,135,'Boulevard'],[-240,120,165,'Gran Vía'],[960,-302,140,'East Loop'],[-1410,120,188,'West Bridge'],
 [0,-1984,178,'Túnel Azul'],[2290,25,224,'Runway'],[-480,-188,122,'Avenida Alta'],[-2390,120,125,'Brisa'],
 [1440,282,103,'Cargo Terminal'],[-840,480,105,'Paseo Azul'],[413,-840,165,'Autovía Norte'],[120,91,125,'Neón'],
 [1710,-1820,160,'Centella'],[-120,357,122,'Calle Palma'],[720,-252,125,'Villa Rosa'],[120,-598,118,'Altos']
].map(([x,z,goal,name],i)=>({x,z,goal,name,id:'speed-'+i}))
export const awards=[
 ['first','Test Drive','Drive your first kilometer.',s=>s.stats.driven>=1000,250],
 ['tour','Local Knowledge','Discover 10 districts.',s=>s.visited.length>=10,900],
 ['music','Double A-Side','Find 10 tapes.',s=>s.found.length>=10,1200],
 ['archive','Complete Collection','Find all 64 tapes.',s=>s.found.length>=64,7000],
 ['air','Skyscraper','Fly 5 km.',s=>s.stats.flown>=5000,850],
 ['captain','Old Salt','Travel 8 km by boat.',s=>s.stats.sailed>=8000,900],
 ['fish','Through the Surf','Swim 1 km.',s=>s.stats.swum>=1000,700],
 ['street','Speed Demon','Reach 220 km/h.',s=>s.stats.bestSpeed>=220,760],
 ['collector','Full Garage','Own 6 vehicles.',s=>Object.keys(s.garage).length>=6,1300],
 ['sprint','Half Marathon','Cover 21.1 km on foot.',s=>s.stats.walked>=21097,2800],
 ['clean','Gone Without a Trace','Lose the cops 3 times.',s=>s.stats.escapes>=3,860],
 ['wanted','Under Pressure','Reach wanted level 5.',s=>s.stats.maxHeat>=5,800],
 ['sideways','Sideways','Drift for a total of 60 seconds.',s=>s.stats.drift>=60,950],
 ['flycar','Airborne','Land 5 jumps.',s=>s.stats.jumps>=5,850],
 ['perfect','Gold Rush','Earn 5 gold medals.',s=>Object.values(s.jobs).filter(j=>j.medal===3).length>=5,2450],
 ['rally','Seasoned Racer','Earn medals in 20 races.',s=>Object.values(s.jobs).filter(j=>j.medal>0).length>=20,3500],
 ['film','Contact Sheet','Complete 12 photo trips.',s=>s.cards.length>=12,1750],
 ['sun','Summer of ’89','Finish the story.',s=>s.story>=19,3800],
 ['meter','Regular Fare','Complete 5 taxi fares.',s=>s.stats.taxis>=5,2000],
 ['seven','High Score','Win 3 games at the arcade.',s=>s.stats.arcade>=3,1000],
 ['radar','Photo Finish','Beat all 16 speed targets.',s=>radarSites.every(o=>(s.records[o.id]||0)>=o.goal),4800],
 ['thousand','Long Haul','Drive 150 km.',s=>s.stats.driven>=150000,4700]
].map(([id,title,desc,test,bonus])=>({id,title,desc,test,bonus}))

const stash=[
 [285,732,'In the shade of the palms'],[-411,710,'Next to Café Mar'],[336,696,'By the garage door'],[-326,822,'Where the sand ends'],
 [-360,878,'Look toward the Ferris wheel'],[-375,815,'By the first beach bar'],[738,891,'Near the red boat'],[-803,788,'At the edge of the marina'],
 [405,321,'Behind the mixing desk'],[61,448,'Under the Club 86 sign'],[-170,-55,'Time for a quick game'],[-671,209,'Check the showroom'],
 [-66,48,'At the foot of the tower'],[181,-182,'By the park pond'],[-280,430,'Between the paths'],[787,547,'Villa Rosa Park'],
 [-748,546,'Under the parasol'],[535,174,'By the cherry blossoms'],[917,208,'Along the East Loop'],[71,-513,'Time for coffee'],
 [-894,-176,'Palms by the bay'],[-648,-632,'On the north side of the park'],[-396,-283,'By the yellow pump'],[665,-391,'Find the little shop'],
 [1476,521,'Where the cranes unload'],[1274,463,'The blue containers'],[1624,350,'By the jump ramp'],[1522,547,'Where the sea meets the quay'],
 [2114,114,'Below the control tower'],[2050,-151,'Near the hangar'],[2290,-485,'At the end of the runway'],[2201,454,'Look for the windsock'],
 [1781,-1695,'On the track at Centella'],[1743,-1870,'At the edge of the pits'],[2527,-1666,'Outside the bend'],[3032,-1318,'By the red sand'],
 [1021,-1883,'Follow the turbine blades'],[1110,-2060,'By the third row of turbines'],[875,-1848,'North shore'],[1258,-1371,'On the road to the circuit'],
 [-284,-2185,'Above the clouds'],[-778,-1752,'A bend with a view'],[-1174,-1580,'Look for the pines'],[-1108,-2124,'Deep in Bosque Azul'],
 [-874,-2918,'On the north coast'],[-154,-3283,'A light for the ships'],[4,-1883,'Follow the blue lights'],[-1139,-742,'Between two shores'],
 [-1440,130,'Halfway across the bay'],[-1903,127,'Past the red bridge'],[-2260,357,'The gardens of Brisa'],[-2500,687,'Where the road turns'],
 [-2738,-655,'A hairpin bend on the island'],[-2890,-814,'Where the pines end'],[-2531,925,'Welcome to La Caleta'],[-1811,13,'Below the western lighthouse'],
 [-1260,1860,'A small island off the coast'],[-1700,1638,'The round rock'],[-620,2356,'In the heart of the big island'],[125,1878,'A forgotten beach'],
 [793,2095,'At the base of a palm'],[1214,1946,'Among the eastern islands'],[1640,1688,'The southern lighthouse'],[2700,2860,'The farthest island peak']
]
function tapeSpot(sim,x,z,title,i){
 const near=sim.roads.nearest(x,z,16)
 for(let k=0;k<110;k++){
   const radius=k*.51,px=x+Math.sin(k*2.39)*radius,pz=z+Math.cos(k*2.39)*radius
   const y=sim.floorAt(px,pz)
   if(y<-.1||sim.walls.circle(px,pz,y,.75,1.8))continue
   if(!near?.e.tunnel&&!near?.e.bridge&&sim.terrain.normal(px,pz)[1]<.82)continue
   return {id:'tape-'+i,x:px,y,z:pz,title,index:i}
 }
 return {id:'tape-'+i,x,y:sim.floorAt(x,z),z,title,index:i}
}
export const rankFor=xp=>Math.floor(Math.sqrt(xp/150))+1
export const rankName=rank=>['Rookie','Courier','Street Scout','Navigator','Pioneer','Veteran','Icon','Legend'][Math.min(7,Math.floor((rank-1)/2))]
export class Explore {
 constructor(sim){
  this.sim=sim
  this.tapes=stash.map(([x,z,title],i)=>tapeSpot(sim,x,z,title,i))
  this.next=.1;this.trap='';this.lock=0;this.prompt=null;this.closeTape=null;this.closest=null
 }
 update(dt){
   const sim=this.sim,o=sim.focus,s=sim.save
   const loc=placeName(o.x,o.z)
   if(loc!==this.area){
      this.area=loc;this.dwell=0
   }
   this.dwell+=dt;this.lock-=dt
   const landVehicle=sim.vehicle&&!['boat','heli'].includes(o.kind)
   if(landVehicle){
     const speed=Math.floor(Math.abs(o.speed)*3.6)
     s.stats.bestSpeed=Math.max(s.stats.bestSpeed,speed)
     if(speed>=75&&this.lock<0){
       for(const cam of radarSites)if(d2(cam,o)<18*18){
         this.lock=7
         const best=s.records[cam.id]||0
         s.records[cam.id]=Math.max(best,speed)
         const unit=sim.cfg.km?' km/h':' mph'
         const msg=cam.name+' · '+Math.round(speed*(sim.cfg.km?1:.62137))+unit
         if(speed>=cam.goal&&best<cam.goal){
            sim.earn(650,120,false)
            sim.notify(msg+' · Target met!  +$650','aqua','camera');sim.emit('sfx','record')
         }else sim.notify(msg+(speed>best?' · New record':''),'gold','camera')
         if(speed>cam.goal*1.35&&!sim.jobs.active)sim.wanted.add(.87,'Caught speeding')
       }
     }
   }
   if((this.next-=dt)>0)return
   this.next=.14
   const zone=district(o.x,o.z)
   if(this.dwell>1.8&&!s.visited.includes(zone)){
     s.visited.push(zone)
     sim.earn(160,70,false)
     sim.emit('discovery',{name:loc,reward:160})
     sim.emit('sfx','discover')
   }
   for(const p of landings)if(!s.unlockedFast.includes(p.id)&&d2(p,o)<235**2){
      s.unlockedFast.push(p.id)
      sim.notify('Fast travel unlocked · '+p.name,'aqua','map')
   }
   let closest=null,dist=Infinity
   for(const t of this.tapes)if(!s.found.includes(t.id)){
     const d=Math.hypot(o.x-t.x,o.z-t.z,o.y-t.y)
     if(d<dist){dist=d;closest=t}
     if(d<(sim.vehicle?3.5:2.55)){
       s.found.push(t.id)
       sim.earn(360,80,false)
       sim.notify('Tape '+String(t.index+1).padStart(2,'0')+' · '+s.found.length+'/64  +$360','aqua','spark')
       sim.emit('sfx','discover')
       sim.saveNow()
     }
   }
   this.closeTape=dist<42?closest:null
   this.closest=closest
   this.prompt=null
   if(!sim.vehicle||Math.abs(o.speed)<4){
     for(const p of serviceAreas){
       const inside=Math.abs(o.x-p.x)<23.6&&o.z>p.z-13&&o.z<p.z+14
       const door=Math.hypot(o.x-p.x,o.z-p.door)<(p.type==='garage'||p.type==='dealer'?20:8)
       if((inside||door)&&Math.abs(o.y-5)<3){this.prompt=p;break}
     }
     if(!sim.vehicle&&this.prompt&&atCabinet(o))this.prompt={type:'arcade',label:'Play Turbo 89'}
     if(!o.swimming&&Math.hypot(o.x+360,o.z-899)<17&&Math.abs(o.y-3.15)<2.4)this.prompt={type:'wheel',label:'Ride the Ferris wheel'}
     this.prompt=pierPrompt(sim)||this.prompt
     if(Math.hypot(o.x-392,o.z-768)<17&&Math.abs(o.y-5)<6)this.prompt={type:'stage',label:'Solara FM Stage'}
   }
   if(!sim.sandbox)for(const a of awards)if(!s.achievements.includes(a.id)&&a.test(s)){
     s.achievements.push(a.id)
     sim.earn(a.bonus,165,false)
     sim.notify(a.title+' · '+money(a.bonus),'gold','trophy')
     sim.emit('sfx','record')
   }
 }
}
