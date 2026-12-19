import {distance,d2,clamp,random,hash,lerp,PI,TAU} from '../core/math.js'
import {landings,districts,placeName,district,serviceAreas} from '../world/geo.js'
import {weatherTypes} from './profile.js'
import {money} from './catalog.js'

export const perks={
 tracker:{price:950,label:'Cassetteradar',note:'Toont alle ongevonden cassettes op de kaart en de minimap.'},
 boots:{price:730,label:'Loopschoenen',note:'Langer sprinten en sneller herstellen.'},
 marine:{price:1100,label:'Zwemvinnen',note:'Sneller zwemmen in de baai.'},
 shield:{price:2350,label:'Pechhulp',note:'Herstel na een zware botsing kost de helft.'}
}
export const radarSites=[
 [232,720,135,'Boulevard'],[-240,120,165,'Gran Vía'],[960,-302,140,'Oostring'],[-1410,120,188,'Westbrug'],
 [0,-1984,178,'Túnel Azul'],[2290,25,224,'Startbaan'],[-480,-188,122,'Avenida Alta'],[-2390,120,125,'Brisa'],
 [1440,282,103,'Vrachtterminal'],[-840,480,105,'Paseo Azul'],[413,-840,165,'Autovía Norte'],[120,91,125,'Neón'],
 [1710,-1820,160,'Centella'],[-120,357,122,'Calle Palma'],[720,-252,125,'Villa Rosa'],[120,-598,118,'Altos']
].map(([x,z,goal,name],i)=>({x,z,goal,name,id:'speed-'+i}))
export const awards=[
 ['first','Proefrit','Rijd je eerste kilometer.',s=>s.stats.driven>=1000,250],
 ['tour','Stadskenner','Ontdek tien gebieden.',s=>s.visited.length>=10,900],
 ['music','Dubbele A-kant','Vind tien cassettes.',s=>s.found.length>=10,1200],
 ['archive','Volledige catalogus','Vind alle 64 cassettes.',s=>s.found.length>=64,7000],
 ['air','Wolkenkrabber','Vlieg vijf kilometer.',s=>s.stats.flown>=5000,850],
 ['captain','Zeerot','Vaar acht kilometer.',s=>s.stats.sailed>=8000,900],
 ['fish','Door het schuim','Zwem een kilometer.',s=>s.stats.swum>=1000,700],
 ['street','Flitsend','Passeer de 220 km/u.',s=>s.stats.bestSpeed>=220,760],
 ['collector','Volle garage','Bezit zes voertuigen.',s=>Object.keys(s.garage).length>=6,1300],
 ['sprint','Halve marathon','Leg 21 kilometer te voet af.',s=>s.stats.walked>=21097,2800],
 ['clean','Onvindbaar','Schud de politie drie keer af.',s=>s.stats.escapes>=3,860],
 ['wanted','Onder druk','Bereik het vijfde politieniveau.',s=>s.stats.maxHeat>=5,800],
 ['sideways','Dwarsligger','Drift in totaal 60 seconden.',s=>s.stats.drift>=60,950],
 ['flycar','Los van de grond','Land na vijf sprongen.',s=>s.stats.jumps>=5,850],
 ['perfect','Verzameld goud','Verdien vijf gouden medailles.',s=>Object.values(s.jobs).filter(j=>j.medal===3).length>=5,2450],
 ['rally','Routinier','Win een medaille in twintig races.',s=>Object.values(s.jobs).filter(j=>j.medal>0).length>=20,3500],
 ['film','Contactvel','Voltooi twaalf fotoreizen.',s=>s.cards.length>=12,1750],
 ['sun','Zomer van 89','Speel het hele verhaal uit.',s=>s.story>=19,3800],
 ['meter','Vaste klant','Voltooi vijf taxiritten.',s=>s.stats.taxis>=5,2000],
 ['seven','Hoge score','Win drie keer in de arcadehal.',s=>s.stats.arcade>=3,1000],
 ['radar','Fotofinish','Breek alle zestien snelheidsdoelen.',s=>radarSites.every(o=>(s.records[o.id]||0)>=o.goal),4800],
 ['thousand','Verre reizen','Rijd 150 kilometer over land.',s=>s.stats.driven>=150000,4700]
].map(([id,title,desc,test,bonus])=>({id,title,desc,test,bonus}))

const stash=[
 [285,732,'In de schaduw van de palmen'],[-411,710,'Naast Café Mar'],[336,696,'Bij de garagepoort'],[-326,822,'Waar het zand ophoudt'],
 [-360,878,'Kijk naar het reuzenrad'],[-375,815,'Bij de eerste strandtent'],[738,891,'Bij de rode boot'],[-803,788,'Aan de rand van de jachthaven'],
 [405,321,'Achter het mengpaneel'],[61,448,'Onder de gevel van Club 86'],[-170,-55,'Een spelletje tussendoor'],[-671,209,'Kijk bij de showroom'],
 [-66,48,'Aan de voet van de toren'],[181,-182,'Bij het water van het park'],[-280,430,'Tussen de paden'],[787,547,'Park van Villa Rosa'],
 [-748,546,'Onder de parasol'],[535,174,'Bij de kersenbloesem'],[917,208,'Langs de oostring'],[71,-513,'Tijd voor koffie'],
 [-894,-176,'Palmen aan de baai'],[-648,-632,'Aan de noordkant van het park'],[-396,-283,'Bij de gele pomp'],[665,-391,'Zoek het winkeltje'],
 [1476,521,'Waar kranen uitladen'],[1274,463,'De blauwe containers'],[1624,350,'Bij de springschans'],[1522,547,'Waar de zee de kade raakt'],
 [2114,114,'Onder de verkeerstoren'],[2050,-151,'In de buurt van de hangar'],[2290,-485,'Einde van de startbaan'],[2201,454,'Kijk naar de windzak'],
 [1781,-1695,'Het asfalt van Centella'],[1743,-1870,'Aan de rand van de pits'],[2527,-1666,'In de buitenbocht'],[3032,-1318,'Bij het rode zand'],
 [1021,-1883,'Volg de wieken'],[1110,-2060,'Bij de derde rij turbines'],[875,-1848,'Noordelijke oever'],[1258,-1371,'Aan de weg naar het circuit'],
 [-284,-2185,'Boven de wolken'],[-778,-1752,'Een bocht met uitzicht'],[-1174,-1580,'Zoek de dennen'],[-1108,-2124,'Midden in Bosque Azul'],
 [-874,-2918,'Aan de noordkust'],[-154,-3283,'Een licht voor de schepen'],[4,-1883,'Volg de blauwe lampen'],[-1139,-742,'Tussen twee oevers'],
 [-1440,130,'Midden boven de baai'],[-1903,127,'Na de rode brug'],[-2260,357,'De tuinen van Brisa'],[-2500,687,'Waar de weg afbuigt'],
 [-2738,-655,'Een haarspeld op het eiland'],[-2890,-814,'Waar de dennen ophouden'],[-2531,925,'Welkom in La Caleta'],[-1811,13,'Onder de westelijke vuurtoren'],
 [-1260,1860,'Een klein eiland voor de kust'],[-1700,1638,'De ronde rots'],[-620,2356,'Het hart van het grote eiland'],[125,1878,'Een vergeten strand'],
 [793,2095,'Aan de voet van een palm'],[1214,1946,'In de oostelijke eilandengroep'],[1640,1688,'De zuidelijke vuurtoren'],[2700,2860,'De verste eilandtop']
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
export const rankName=rank=>['Nieuwkomer','Koerier','Straatkenner','Navigator','Pionier','Veteraan','Icoon','Legende'][Math.min(7,Math.floor((rank-1)/2))]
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
         const unit=sim.cfg.km?' km/u':' mph'
         const msg=cam.name+' · '+Math.round(speed*(sim.cfg.km?1:.62137))+unit
         if(speed>=cam.goal&&best<cam.goal){
            sim.earn(650,120,false)
            sim.notify(msg+' · doel gehaald!  +$ 650','aqua','camera');sim.emit('sfx','record')
         }else sim.notify(msg+(speed>best?' · record':''),'gold','camera')
         if(speed>cam.goal*1.35&&!sim.jobs.active)sim.wanted.add(.87,'Geflitst')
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
      sim.notify('Snelreis vrijgespeeld · '+p.name,'aqua','map')
   }
   let closest=null,dist=Infinity
   for(const t of this.tapes)if(!s.found.includes(t.id)){
     const d=Math.hypot(o.x-t.x,o.z-t.z,o.y-t.y)
     if(d<dist){dist=d;closest=t}
     if(d<(sim.vehicle?3.5:2.55)){
       s.found.push(t.id)
       sim.earn(360,80,false)
       sim.notify('Cassette '+String(t.index+1).padStart(2,'0')+' · '+s.found.length+'/64  +$ 360','aqua','spark')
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
     if(Math.hypot(o.x+360,o.z-899)<17&&Math.abs(o.y-3.15)<6)this.prompt={type:'wheel',label:'Rit in het reuzenrad'}
     if(Math.hypot(o.x-392,o.z-768)<17&&Math.abs(o.y-5)<6)this.prompt={type:'stage',label:'Podium · Solara FM'}
   }
   if(!sim.sandbox)for(const a of awards)if(!s.achievements.includes(a.id)&&a.test(s)){
     s.achievements.push(a.id)
     sim.earn(a.bonus,165,false)
     sim.notify(a.title+' · '+money(a.bonus),'gold','trophy')
     sim.emit('sfx','record')
   }
 }
}
