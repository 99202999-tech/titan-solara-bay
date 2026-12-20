import {TILE,EDGE,block,chunkAt,tileID,district,cityWidth,serviceAreas,cityParks,cityPlazas} from './geo.js'
import {random,hash,clamp,lerp,PI,TAU,shade,DEG} from '../core/math.js'
import {LANDMARKS} from '../assets/landmarks.js'
import {FLORA} from '../assets/flora.js'
import {Obstacles} from './collision.js'
import {furnishings} from './architecture-furniture.js'
import {cabinets} from './cabinets.js'
import {towerRoof,roofSolids} from './architecture-roofs.js'
export const HARBOR_Z=544
export const paint=[0xf14935,0x357eb1,0x108883,0xe29d3c,0x202c46,0xffeee0,0x924154,0xababb7,0xf78229,0x5e4788,0x86bf9e]
export const stucco=[0xf1d1b3,0xe8a68b,0xf2e5d6,0x8bc4ce,0xebe0cb,0xe5a46f,0xebe5db,0xd18d88,0x87bfae,0x9caec6]
const towerColor=[0x92acbc,0xc0c7ca,0x57738b,0xc49889,0x86abae,0xb5c4d6,0xc6bab0,0x719dac]
const trim=[0xff6073,0x09d6ca,0xffb051,0x2d83c4,0x13b6b2,0xef694a,0x8891ec]
const bridgeY=x=>5+2*((-x-960)/960)+18*Math.sin(Math.PI*((-x-960)/960))**2
export const stageInfo={x:390,y:4.7,z:768}
export const piers=[{x:-360,z:861,w:40,d:156,y:3.15},{x:733,z:875,w:6,d:154,y:1.55},{x:-775,z:820,w:5,d:100,y:1.7}]
export const wheelPlace={x:-360,z:899,y:3.15,rot:PI*.5}
export const parkSpawns=[
  ['moto',317,696,-1.56],['cab',211,726,-1.57],['hatch',72,710,-1.52],
  ['cab',-330.5,730.1,-1.57],['dune',-305,730,1.57],['cab',-75,606,1.57],['saloon',-199,233,-1.57],
  ['moto',-950,311,0],['van',362,-343,0],['freight',1290,421,0],
  ['freight',1544,438,PI],['dune',1792,124,1.57],['van',1431,290,0],
  ['hatch',2004,-85,0],['moto',2008,-85,0],['comet',1772,-1710,PI],
  ['moto',1777,-1710,PI],['dune',-1153,-1600,.37],['comet',-2110,125,1.57],
  ['moto',-2670,145,-1.57],['dune',-2480,888,-1.57],['saloon',-70,-3234,PI],
  ['jet',740,898,PI],['jet',-743,875,PI],['jet',-335,906,PI],
  ['jet',-2515,1215,PI],['jet',1516,669,PI],['jet',-1170,254,1.57],
  ['heli',2055,-62,0],['heli',1584,292,0],['heli',-90,63,0],['heli',-2210,542,0]
]
export const roofPads=parkSpawns.filter(p=>p[0]==='heli').map(([key,x,z])=>({x,z}))
export const towers=[[-1200,120],[-1680,120]]
export const rampSpots=[[1632,361,0],[1735,260,PI],[-314,788,PI/2],[3036,-1330,0],[-2502,880,PI/2],[586,-660,0],[2128,-335,PI],[2172,432,0]]
const group=(map,key)=>{
 let t=map.get(key)
 if(!t){t={houses:[],decor:[],objects:[],vehicles:[],foliage:[],bounds:0};map.set(key,t)}
 return t
}
// Declarative placement plan. Collision and the mesh worker consume the same
// deterministic source, so changing detail settings cannot move a garage.
export class Plan {
 constructor(terrain,worker=false){
  this.terrain=terrain;this.roads=terrain.roads;this.tiles=new Map()
  this.walls=worker?null:new Obstacles()
  this.worker=worker
  this.buildings=[];this.features=[];this.major=[];this.decor=[];this.foliage=[]
  this.parking=[];this.signals=[];this.extras=[];this.rooms=[]
  this.city()
  this.rural()
  this.coast()
  this.bridge()
  this.services()
  if(!worker)this.woods()
 }
 tile(x,z){return group(this.tiles,chunkAt(x,z))}
 house(x,y,z,w,d,h,style,color,mark,seed,side=1,room=null){
   const b={x,y,z,w,d,h,style,color,mark,seed,side,room}
   this.tile(x,z).houses.push(b)
   this.buildings.push(b)
   if(!room){
    this.walls?.add(x,z,w,d,y-4,y+h,0,'building')
   }else{
    this.rooms.push(b)
    const gap=room.type==='garage'||room.type==='dealer'?11:4.8
    b.gap=gap
    const front=z+d*.5
    this.walls?.add(x,z-d*.5,w,.46,y-.3,y+h)
    this.walls?.add(x-w*.5,z,.45,d,y-.3,y+h)
    this.walls?.add(x+w*.5,z,.45,d,y-.3,y+h)
    for(const sig of [-1,1])this.walls?.add(x+(w+gap)*.25*sig,front,(w-gap)*.5,.4,y-.3,y+h)
    this.walls?.add(x,z,w,d,y+5.25,y+h,0,'building')
    this.walls?.add(x+w*.25,z-d*.21,w*.26,1.5,y,y+1.07,0,'counter')
    b.furniture=furnishings(room.type)
    for(const f of b.furniture)this.walls?.add(x+f.x,z+f.z,f.w,f.d,y+f.bottom,y+f.h,0,'furniture')
    this.terrain.addDeck(x,z,w,d,y+.05)
   }
   b.roof=towerRoof(b)
   if(this.walls&&b.roof)roofSolids(this.walls,b.roof)
   return b
 }
 feature(type,x,y,z,w,d,h=0,rot=0,col=0xffffff,extra=null) {
   const o={type,x,y,z,w,d,h,rot,col,extra}
   if(Math.max(w,d)>180)this.major.push(o)
   else this.tile(x,z).objects.push(o)
   this.features.push(o)
   return o
 }
 prop(key,x,y,z,rot=0,s=1,color=0xffffff,solid=true){
   const info=LANDMARKS[key]
   if(!info)throw Error('Missing model '+key)
   const obj={key,x,y,z,rot,s,color,rad:Math.hypot(info.height,info.width*.5,info.depth*.5)*s}
   this.tile(x,z).decor.push(obj);this.decor.push(obj)
   if(solid&&this.walls) {
     const c=Math.cos(rot),q=Math.sin(rot)
     for(const [ox,oz,w,d] of info.blocks){
       const small=info.height<3||['lamp','neon','windsock','busstop','lifeguard','floodlight'].includes(key)
       this.walls.add(x+(ox*c+oz*q)*s,z+(-ox*q+oz*c)*s,w*s,d*s,y-.4,y+info.height*s,rot,small?'soft':'prop')
     }
   }
   return obj
 }
 flora(key,x,y,z,rng,s=1,solid=true) {
   const data=FLORA[key]
   const obj={key,x,y:y-.09,z,rot:rng(0,TAU),variant:rng.int(0,2),s,color:0xffffff,rad:Math.max(data.height,data.radius)*s}
   this.tile(x,z).foliage.push(obj);this.foliage.push(obj)
   if(solid&&this.walls&&(data.height>4||key==='rock')){
     const r=key==='rock'?2.7*s:Math.max(.4,Math.min(.86,data.height*.045))*s
     this.walls.add(x,z,r,r,y-.4,y+data.height*s,0,key==='rock'?'rock':'tree')
   }
   return obj
 }
 city(){
   for(let i=-8;i<8;i++)for(let j=-7;j<6;j++){
     const x=i*TILE+60,z=j*TILE+60,zone=district(x,z),key=i+','+j
     const seed=hash(i,j,171)
     const rng=random(seed)
     const originX=x-60,originZ=z-60
     const left=originX+cityWidth(i,'z')+4.4,right=x+60-cityWidth(i+1,'z')-4.4
     const top=originZ+cityWidth(j,'x')+4.4,bottom=z+60-cityWidth(j+1,'x')-4.4
     const centerX=(left+right)*.5,centerZ=(top+bottom)*.5
     const w=right-left,d=bottom-top
     const park=cityParks.has(key),plaza=cityPlazas.has(key),service=serviceAreas.find(q=>q.i===i&&q.j===j)
     const height=5.21
     this.feature('block',centerX,5,centerZ,w+8.45,d+8.45,.19,0,park?0x72a85f:0xc2bdb2,{park,plaza})
     this.terrain.addDeck(centerX,centerZ,w+8.6,d+8.6,height)
     // Street trees, lamps and awnings never cross the traffic lanes.
     for(const side of [-1,1]){
       let tz=side===1?bottom+2.3:top-2.3
       const tx=side===1?right+2.3:left-2.3
       const palms=j>=3||i===-8||zone==='neon'||zone==='vista'
       for(let k=0;k<4;k++){
         if(k===0||k===3){
          if(side===1)this.prop('lamp',left+w*(k+.5)/4,height,tz,PI)
          if(side===-1)this.prop('lamp',tx,height,top+d*(k+.5)/4,PI*.5)
         }
         if((k===0||k===3||(!service&&k!==2&&rng()>.57))&&!(side===1&&j===5&&k===0&&i===2)){
           this.flora(palms?rng.pick(['palm','fan','palm']):rng.pick(['bloom','oak','cypress']),left+w*(k+.25)/4,height,tz-1.6*side,rng,rng(.58,.98))
         }
         if(k===1||k===3)this.flora(palms?'fan':rng.pick(['oak','cypress','bloom']),tx-1.1*side,height,top+d*(k+.26)/4,rng,rng(.47,.83))
       }
       if(side===-1&&rng()<.35)this.prop('busstop',centerX-7,height,tz-.2)
       if(side===1&&!service&&rng()<.5)this.prop(rng.pick(['bench','news','bin','mailbox']),centerX+9,height,tz-.58,PI)
       if(rng()<.75)this.prop('hydrant',tx,height,top+14)
     }
     if(service){
       this.house(service.x,height,service.z,47,26,6.8,'service',rng.pick(stucco),service.index,seed,1,service)
       const h=zone==='centro'?rng(28,66):rng(9,24)
       this.house(centerX,height,top+16,w-4,29,h,'hotel',rng.pick(stucco),rng.int(7,31),rng(),-1)
       for(let k=0;k<5;k++)this.flora('bush',left+3,height,bottom-5-k*3.2,rng,1.15,false)
       if(service.type==='garage')this.prop('fuel',right-9.2,height,centerZ+15,0,.8)
       if(service.type==='arcade')for(let k=0;k<5;k++)this.prop('arcade',x-17+k*2,height+.05,service.z-9,PI,1,paint[k])
       this.feature('lot',service.x,height+.021,service.z+19,50,12)
       continue
     }
     if(park){
       this.prop('fountain',x,height,z,0,1.27)
       this.feature('park',x,height+.03,z,w,d)
       for(let k=0;k<20;k++){
         const sx=rng.pick([-1,1]),sz=rng.pick([-1,1])
         this.flora(rng.pick(['oak','bloom','cypress','palm']),x+sx*rng(9,w*.45),height,z+sz*rng(9,d*.45),rng,rng(.72,1.1))
       }
       for(let k=0;k<8;k++){
         const sign=k%2?-1:1,sz=Math.floor(k/2)*14-21
         this.prop('bench',x+sign*5,height,z+sz,sign*PI*.5)
         this.flora('flowers',x+sign*5,height,z+sz+2.8,rng,2)
       }
       this.prop('playground',x-20,height,z-16)
       continue
     }
     if(plaza){
       if(key==='-1,0'){
         this.house(-37,height,41,38,47,227,'spire',0x719eb6,0,seed)
         this.prop('fountain',x+14,height,z+28)
       }else{
         this.feature('lot',centerX,height+.025,centerZ,w*.8,d*.82)
         this.prop('kiosk',left+14,height,bottom-7,PI)
         this.prop('fuel',right-15,height,top+16)
         for(let k=0;k<8;k++){
           const p={x:left+13+k*6,z:top+12,dir:PI,key:rng.pick(['hatch','saloon','cab','dune','van','moto','comet']),paint:rng.pick(paint)}
           this.parking.push(p)
         }
       }
       continue
     }
     const downtown=zone==='centro',res=zone==='rosa'||zone==='norte'||zone==='palmas'
     const nx=res?3:rng()>.57&&zone!=='playa'?2:3
     const nz=res&&rng()>.5?3:2,cw=w/nx,cd=d/nz
     for(let u=0;u<nx;u++)for(let v=0;v<nz;v++){
       const bx=left+(u+.5)*cw,bz=top+(v+.5)*cd
       const face=v===0?-1:1
       const spaceX=zone==='playa'?rng(3,8):res?rng(5,11):rng(3,9)
       const spaceZ=res?rng(12,18):rng(7,16)
       const ww=cw-spaceX,dd=cd-spaceZ
       let style='hotel',heightBase=0
       const big=clamp(1-Math.hypot(bx,bz+115)/620)
       const bseed=rng()
       if(downtown){
        style=rng.pick(['glass','tower','glass','deco','hotel'])
        heightBase=style==='hotel'?rng(18,44):rng(36,83)+big*rng(24,118)
       }else if(res){
        style=zone==='norte'&&rng()>.62?'brick':'villa'
        heightBase=style==='brick'?rng(8,21):rng()<.55?4.7:7.7
       }else if(zone==='neon'){
        style=rng.pick(['hotel','deco','deco','brick','glass']);heightBase=rng(11,51)
       }else if(zone==='playa'){
        style=rng.pick(['hotel','deco','hotel','shop','hotel']);heightBase=style==='shop'?6.8:rng(10,32)
       }else{
        style=rng.pick(['villa','hotel','shop','brick']);heightBase=style==='villa'||style==='shop'?7.6:rng(12,30)
       }
       const col=rng.pick(downtown&&style!=='deco'?towerColor:stucco)
       const sign=rng.int(3,31)
       this.house(bx,height,bz,ww,dd,heightBase,style,col,sign,bseed,face)
       if(style==='villa'){
         this.feature('yard',bx,height+.014,bz,ww+3,dd+7,.1,face,0x799c60)
         this.flora(rng.pick(['palm','oak','bloom']),bx-ww*.39,height,bz+face*(dd*.5+3),rng,rng(.58,.78))
         for(let k=0;k<3;k++)this.flora('blossom',bx-ww*.19+k*2.7,height,bz+face*(dd*.5+1.1),rng,.95,false)
       }else if(rng()<.48)this.flora('banana',bx+ww*.42,height,bz+face*(dd*.5+1.3),rng,1.25)
     }
   }
   for(const node of this.roads.junctions){
     if(!node.signal)continue
     for(const link of node.links){
       const {e,sign}=link
       const tx=e.tx*sign,tz=e.tz*sign
       const x=node.x+tx*(node.half+2.6)+tz*(e.half+1.1)
       const z=node.z+tz*(node.half+2.6)-tx*(e.half+1.1)
       const dir=Math.atan2(tx,-tz)
       this.signals.push({node,x,z,dir,tx,tz})
       this.feature('signal',x,5.08,z,0,0,0,-dir,0xffffff,{tx,tz})
     }
   }
 }

 rural(){
   const rng=random(.88913),t=this.terrain
   // Long-haul freight terminal. Buildings line the service streets, leaving
   // open bays for the articulated vehicle challenges.
   for(const x of [1080,1320,1560,1790])for(const z of [-75,295]){
     const y=t.at(x,z)
     if(z===295&&x===1560)continue
     this.house(x,y+.06,z,x===1790?99:128,z===295?88:132,17,'warehouse',rng.pick([0x8c9d9f,0xaed0ce,0xbd9074,0x899aa9]),36,rng())
     if(z<0)this.prop('hangar',x,y,54,PI,1.42)
     for(let k=0;k<4;k++){
       const px=x-54+k*19,pz=z-105
       this.prop('container',px,t.at(px,pz),pz,0,1.9,rng.pick(paint))
     }
   }
   for(let i=0;i<5;i++){
     const x=1110+i*158
     this.prop('crane',x,5,524,PI)
     for(let k=0;k<12;k++){
       const px=x-48+(k%4)*19,pz=503+Math.floor(k/4)*9
       if(Math.abs(x-px)<14&&pz>512)continue
       const h=rng.int(1,3)
       for(let j=0;j<h;j++)this.prop('container',px,5+j*3.88,pz,0,1.5,rng.pick(paint))
     }
   }
   this.prop('cargo',1250,0,627,PI/2,1.12)
   this.prop('cargo',1713,0,632,-PI/2,.87)
   for(let i=0;i<4;i++)this.prop('floodlight',1317+i*85,5,467,PI)
   this.prop('pontoon',1510,0,675,0,1)
   this.terrain.addDeck(1510,675,3.2,12,.65)
   this.feature('quay',1501,5,603,8,145,4.4,0,0x747c82)
   this.terrain.addDeck(1501,603,8,145,4.95)
   // Airfield.
   this.feature('runway',2290,6.12,38,86,1185)
   this.feature('lot',2132,6.09,45,158,740)
   this.prop('tower',2110,6.15,136,-PI*.5)
   this.prop('terminal',2105,6.13,32,-PI*.5,1.8)
   for(let i=0;i<5;i++)this.prop('hangar',2080,6.13,-151-i*62,-PI*.5,1.8)
   this.prop('airliner',2154,6.15,52,.16,1.25)
   this.prop('airliner',2184,6.15,158,Math.PI,.97)
   this.prop('plane',2130,6.15,-158,-.86)
   this.prop('plane',2135,6.15,-124,-.49)
   this.prop('windsock',2210,6,475)
   for(let i=0;i<42;i++)for(const s of [-1,1])this.prop('runwaylight',2290+42*s,6.14,600-i*28,0,1,i%10===0?0xff4b37:0xeeefbd,false)
   // Wind farm and copper desert.
   for(let i=0;i<15;i++){
     const x=1018+Math.floor(i/5)*103,z=-1895-(i%5)*111+Math.floor(i/5)*25
     this.prop('turbine',x,t.at(x,z)-1,z,rng(-.47,.47),rng(.87,1.23))
   }
   for(const [x,z] of [[-334,-2144],[-737,-2072],[1255,-2485]])this.prop('dish',x,t.at(x,z),z,rng(.3,1.8))
   this.prop('lighthouse',-141,t.at(-141,-3294),-3294,PI)
   this.prop('lighthouse',-1800,t.at(-1800,-3),-3,.9)
   this.prop('lighthouse',1678,t.at(1678,1687),1687,2)
   // Circuit pit lane and grandstands.
   this.feature('lot',1768,24.07,-1790,78,230)
   this.prop('hangar',1798,24.08,-1748,PI*.5,1.4)
   for(let i=0;i<3;i++)this.prop('platform',1683,24,-1840+i*42,-PI*.5,1.7)
   this.feature('gantry',1710,24,-1725,24,1,7,0,0xffffff,56)
   for(let i=0;i<12;i++)this.prop('floodlight',1732,24,-1940+i*23,PI*.5)
   // Brisa villas.
   for(const x of [-2090,-2310,-2550])for(const z of [56,185,334,454,610]){
     const y=t.at(x,z)
     if(y<3||this.roads.nearest(x,z,45))continue
     const style=rng.pick(['villa','hotel','deco'])
     this.house(x,y,z,78,44,style==='villa'?9:rng(14,32),style,rng.pick(stucco),rng.int(4,27),rng())
     for(let j=0;j<4;j++)this.flora(rng.pick(['palm','fan']),x-32+j*20,t.at(x-32+j*20,z+33),z+33,rng)
   }
   for(let i=0;i<8;i++){
     const x=-2690+i*37,z=817
     if(this.roads.nearest(x,z,34))continue
     this.house(x,t.at(x,z),z,25,22,6.2,'villa',rng.pick(stucco),2,rng(),1)
   }
   // Timber cabins, orchards and farm tracks in the foothills.
   for(let j=0;j<9;j++){
     const z=-980-j*71,x=-1290+rng(-52,64),y=t.at(x,z)
     if(y>=3&&!this.roads.nearest(x,z,23))this.house(x,y,z,18,14,5.6,'villa',0xaa7558,2,rng())
   }
   for(let i=0;i<7;i++){
     const x=1190+i*102,z=-557
     this.house(x,t.at(x,z),z,47,38,8,'warehouse',rng.pick([0xb36144,0xa66552,0xc0ad83]),26,rng())
     this.feature('farm',x,t.at(x,z),z+80,92,87)
     // Keep the windbreak on the farm side of the inlet. Preserve all
     // fourteen trees and their RNG calls so later districts stay stable.
     let depth=117
     for(let k=0;k<=117;k+=3){
       const y=t.at(x-45,z+16+k)
       if(y<3.2||Math.abs(y-t.at(x-45,z+19+k))>2.35){depth=Math.max(0,k-3);break}
     }
     for(let j=0;j<14;j++){
       const pz=z+16+depth*j/13
       this.flora('cypress',x-45,t.at(x-45,pz),pz,rng,.65)
     }
   }
 }
 coast(){
   const t=this.terrain,rng=random(.09328)
   for(let i=0;i<84;i++){
     const x=-952+23*i
     this.flora(rng.pick(['palm','palm','fan']),x,5,739+rng(1,4),rng,rng(.82,1.23))
     if(i%2===0)this.prop('neon',x+11,5,736.3,0,.98)
     if(i%5===0)this.prop('bench',x+8,5.08,739,PI)
     if(i%12===1)this.prop('kiosk',x,t.at(x,748),748,-.08)
   }
   this.feature('boardwalk',0,5.02,737.5,1940,12.5)
   for(const p of piers){
     this.feature('pier',p.x,p.y,p.z,p.w,p.d)
     t.addDeck(p.x,p.z,p.w,p.d,p.y)
     for(let i=0;i<Math.floor(p.d/26);i++){
       const z=p.z-p.d*.5+7+i*26
       for(const s of [-1,1])this.prop('neon',p.x+s*(p.w*.5-.4),p.y,z,s*PI*.5,.73)
     }
     if(p.w>14){
       for(let i=0;i<3;i++)for(const s of [-1,1])this.prop('kiosk',p.x+14*s,p.y,p.z-60+i*20,PI*.5*s)
     }
   }
   this.prop('wheel',wheelPlace.x,wheelPlace.y,wheelPlace.z,wheelPlace.rot)
   this.prop('stage',stageInfo.x,t.at(stageInfo.x,stageInfo.z),stageInfo.z,PI)
   for(let i=0;i<24;i++){
     const x=-900+i*77,z=794+Math.sin(i*3.2)*11
     if(piers.some(p=>Math.abs(p.x-x)<p.w*.5+20))continue
     if(i%3===0)this.prop('lifeguard',x,t.at(x,z)-.1,z,PI)
     if(i%5===1)this.prop('court',x,t.at(x,770)+.15,770)
     for(let k=0;k<5;k++){
       const px=x+rng(-25,25),pz=z+rng(-6,18)
       this.prop('parasol',px,t.at(px,pz),pz,rng(0,TAU),rng(.8,1.1),rng.pick(paint),false)
     }
   }
   for(let i=0;i<18;i++){
     const x=rng(-1390,1340),z=rng(1010,1450)
     if(t.at(x,z)<-3&&Math.abs(z-1150)>48)this.prop('sailboat',x,0,z,rng(-PI,PI),rng(.7,1.35))
   }
   for(let i=0;i<8;i++)this.prop('sailboat',-1105,0,-580+i*70,-PI*.38,1.1)
   for(let i=0;i<5;i++){
     const x=-915+i*32
     for(let j=0;j<4;j++){
       const z=860+j*12
       this.prop('pontoon',x,0,z,0,1,0xffffff,false)
       t.addDeck(x,z,3.2,12,.65)
     }
     this.prop('sailboat',x+6,0,876,-PI,.85)
   }
 }
 bridge(){
   const walls=this.walls
   for(const [x,z] of towers){
     this.feature('bridgeTower',x,bridgeY(x),z,0,0,94)
     for(const side of [-1,1])walls?.add(x,z+14*side,6,4.8,-16,bridgeY(x)+94,0,'pylon')
   }
   for(const e of this.roads.edges)if(e.bridge||e.tunnel){
     const x=(e.a.x+e.b.x)*.5,z=(e.a.z+e.b.z)*.5,y=(e.a.y+e.b.y)*.5
     const r=e.tunnel?e.half+1:e.half+.9
     for(const sign of [-1,1]){
       const ox=-e.tz*r*sign,oz=e.tx*r*sign
       if(e.bridge&&(e.a.junction||e.b.junction))continue
       walls?.add(x+ox,z+oz,.48,e.len+.35,y-1,y+(e.tunnel?9:1.04),-e.dir,e.tunnel?'tunnel':'railing')
     }
     if(e.tunnel)walls?.add(x,z,19,e.len+.3,y+7.82,y+9.3,0,'tunnel')
     if(e.bridge){
       // Ground follows the sloped road. Keep the solid underside clear of
       // wheels and walkers at the lower end of each inclined segment.
       const low=Math.min(e.a.y,e.b.y)
       walls?.add(x,z,(e.half+1)*2,e.len+.32,low-1.55,low-.46,-e.dir,'deck')
       if(e.id%5===0)walls?.add(x,z,3,3,-18,y-1.3,0,'pylon')
     }
   }
 }
 services(){
   const t=this.terrain
   for(const {x,y,z,rot} of cabinets)this.walls?.add(x,z,.85,.96,y,y+2.06,rot,'furniture')
   for(const [key,x,z,dir] of parkSpawns)this.parking.push({key,x,z,dir,paint:0xffffff})
   for(const p of roofPads){
     const y=t.at(p.x,p.z)
     this.feature('helipad',p.x,Math.max(y,t.deck(p.x,p.z))+.045,p.z,24,24)
   }
   for(const [x,z,rot] of rampSpots){
     const y=t.ground(x,z,100)
     this.prop('ramp',x,y,z,rot)
     t.addDeck(x,z,Math.abs(Math.sin(rot))>.7?8:6,Math.abs(Math.sin(rot))>.7?6:8,y+.9,.225*(Math.cos(rot)+Math.sin(rot)),Math.abs(Math.sin(rot))>.7?1:0,'ramp')
   }
   for(const v of this.parking)this.tile(v.x,v.z).vehicles.push(v)
 }
 woods(){
   const t=this.terrain
   const rng=random(.45415),under=random(.915734)
   // One deterministic candidate in each cell. Roads, cargo and runways get a
   // clearance margin independent of the current level of detail.
   for(let x=-3390;x<=3420;x+=16)for(let z=-3430;z<=3210;z+=16){
    if(x>-1040&&x<1870&&z>-905&&z<910||x>1830&&z>-625&&z<917)continue
    if(x>1570&&x<2610&&z>-2160&&z<-1240)continue
    if(x<-1830&&x>-2710&&z>12&&z<910)continue
    const px=x+rng(0,15),pz=z+rng(0,15)
    const y=t.at(px,pz)
    if(y<.75||t.normal(px,pz)[1]<.59)continue
    const forest=px<0&&pz<-900,beach=y<13||pz>980,dry=px>1020
    const density=forest?.65:beach?.26:dry?.19:.38
    if(rng()>density||this.roads.nearest(px,pz,23)||this.walls.circle(px,pz,y,3,3))continue
    const steep=t.normal(px,pz)[1]<.78
    const key=steep||rng()<.1?'rock':forest?rng.pick(['pine','pine','pine','oak','cypress']):beach?rng.pick(['palm','bush','fan','rock']):dry?rng.pick(['cactus','rock','rock','bush']):rng.pick(['pine','oak','bush','bloom'])
    this.flora(key,px,y,pz,rng,key==='rock'?rng(.9,3.9):rng(.64,1.44))
    // Separate random stream preserves all existing obstacles, roads and spawns.
    if(!steep && forest && under()<.67){
       for(let i=0;i<3;i++){
          const a=under(0,TAU),r=under(3.5,10)
          const bx=px+Math.cos(a)*r,bz=pz+Math.sin(a)*r
          const by=t.at(bx,bz)
          if(by<1||Math.abs(by-y)>7||this.roads.nearest(bx,bz,12))continue
          const extra=this.flora(i===0?'pine':i===1?'bush':'grass',bx,by,bz,under,i===0?under(.29,.55):under(1.2,2.4),false)
          extra.understory=true
       }
    }
    if(!steep&&rng()<.28)this.flora(rng.pick(['blossom','bush','grass']),px+2,t.at(px+2,pz+3),pz+3,rng,1.9,false)
   }
 }
}
