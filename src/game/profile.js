import {cleanPier} from './pier.js'
import {cleanChoices} from './cinema.js'
import {clamp} from '../core/math.js'
import {start} from '../world/geo.js'
import {GARAGE,stock} from './vehicles.js'
export const version=3
export const storageBase='titan.solara.v3.'
export const weatherTypes={clear:'Clear',partly:'Partly cloudy',overcast:'Overcast',rain:'Rain',mist:'Fog',storm:'Thunderstorm'}
export const defaultRules=()=>({
 police:true,damage:1,traffic:1,people:1,flow:1,gravity:1,daySpeed:1,weather:'auto',
 unlimited:false,fastTravel:false,speed:1,freeze:false,freeCars:false
})
export function fresh(mode='story'){
 const sandbox=mode==='sandbox'
 const garage={comet:stock('comet')}
 if(sandbox)for(const key of Object.keys(GARAGE))garage[key]=stock(key)
 return {version,mode,seconds:0,stamp:Date.now(),money:sandbox?999999:1800,xp:0,
   garage,active:'comet',style:0,styleColors:{},wardrobe:[0],story:0,ending:'',choices:{},jobs:{},tasks:{},found:[],visited:['playa'],cards:[],
   achievements:[],params:{...defaultRules(),...(sandbox?{damage:.25,fastTravel:true,freeCars:true,unlimited:true}:{})},
   stats:{driven:0,walked:0,swum:0,flown:0,sailed:0,races:0,bestSpeed:0,drift:0,jumps:0,airtime:0,deliveries:0,taxis:0,
          photos:0,caught:0,escapes:0,maxHeat:0,earned:0,crashes:0,repairs:0,activities:0,beacons:0,arcade:0},
   parked:null,pier:cleanPier(null),spawn:{...start,key:'comet',driving:true},climate:{hour:17.44,type:'clear',remaining:130},trip:null,objective:null,radio:0,
   waypoint:null,unlockedFast:['playa'],perks:{tracker:false,boots:false,marine:false,shield:false},records:{},intro:false,
   generation:0,day:1,payouts:[],daily:[],ghosts:{},seen:[],combo:0}
}
const finite=(x,d=0,a=0,b=1e10)=>Number.isFinite(x)?clamp(x,a,b):d
const keys=Object.keys
const int=(x,d,a,b)=>Math.floor(finite(x,d,a,b))
function spot(x){
 if(!x||!Number.isFinite(x.x)||!Number.isFinite(x.z))return null
 return {x:clamp(x.x,-3690,3690),z:clamp(x.z,-3690,3690),y:finite(x.y,5,-10,675),dir:finite(x.dir,0,-1e5,1e5)}
}
export function normalize(data,mode){
 if(!data||typeof data!=='object'||data.version!==version||data.mode!==mode||!data.spawn)throw Error('This is not a valid TITAN save for the selected mode.')
 const s=fresh(mode)
 s.pier=cleanPier(data.pier)
 for(const k of ['seconds','money','xp','stamp','story','generation','day','combo'])s[k]=finite(data[k],s[k])
 s.style=int(data.style,0,0,3)
 s.active=Object.hasOwn(GARAGE,data.active)?data.active:'comet'
 s.radio=int(data.radio,0,-1,4)
 s.intro=!!data.intro
 s.choices=cleanChoices(data.choices)
 s.ending=['open','studio'].includes(data.ending)?data.ending:''
 for(const k of keys(s.stats))s.stats[k]=finite(data.stats?.[k])
 for(const k of keys(s.perks))s.perks[k]=!!data.perks?.[k]
 for(const k of keys(GARAGE)){
    const row=data.garage?.[k]
    if(row&&typeof row==='object'){
      const v=stock(k)
      v.paint=int(row.paint,v.paint,0,0xffffff);v.accent=int(row.accent,v.accent,0,0xffffff)
      for(const field of ['engine','grip','armor','boost'])v[field]=int(row[field],0,0,3)
      v.kit=int(row.kit,0,0,2);v.damage=finite(row.damage,0,0,1)
      s.garage[k]=v
    }
 }
 for(const k of ['found','visited','achievements','cards','unlockedFast','seen','daily']){
   if(Array.isArray(data[k]))s[k]=[...new Set(data[k].filter(q=>typeof q==='string'&&/^[\w.:-]{1,70}$/.test(q)))].slice(0,2000)
 }
 if(Array.isArray(data.wardrobe))s.wardrobe=[...new Set([0,...data.wardrobe.filter(n=>Number.isInteger(n)&&n>=0&&n<4)])]
 for(let i=0;i<4;i++)if(data.styleColors?.[i])s.styleColors[i]=int(data.styleColors[i],0,0,0xffffff)
 if(mode==='sandbox'){
   const rules=data.params
   for(const k of keys(s.params)){
     const val=rules?.[k]
     if(typeof s.params[k]==='boolean'&&typeof val==='boolean')s.params[k]=val
     if(typeof s.params[k]==='number')s.params[k]=finite(val,s.params[k],['gravity','speed'].includes(k)?.25:0,k==='daySpeed'?24:2)
   }
   s.params.weather=Object.hasOwn(weatherTypes,rules?.weather)?rules.weather:'auto'
 }
 for(const k of ['jobs','tasks','records']){
    const map=data[k]
    if(map&&typeof map==='object')for(const [id,val] of Object.entries(map).slice(0,2000)){
      if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,62}$/.test(id))continue
      if(typeof val==='number')s[k][id]=finite(val)
      else if(val&&typeof val==='object')s[k][id]={count:int(val.count,0,0,1e6),best:finite(val.best),medal:int(val.medal,0,0,3),score:finite(val.score)}
    }
 }
 const spawn=spot(data.spawn)
 if(spawn){
    s.spawn={...spawn,key:Object.hasOwn(GARAGE,data.spawn.key)?data.spawn.key:'comet',driving:!!data.spawn.driving}
 }
 const details=(v,key)=>{
    const base=stock(key)
    return {paint:int(v.paint,base.paint,0,0xffffff),accent:int(v.accent,base.accent,0,0xffffff),
      kit:int(v.kit,0,0,2),damage:finite(v.damage,0,0,1),pitch:finite(v.pitch,0,-.8,.8),nitro:finite(v.nitro,1,0,1),
      headlights:int(v.headlights,0,0,2),
      owner:['player','loan','public','borrowed'].includes(v.owner)?v.owner:'loan'}
 }
 // Before edition 2 only owned cars retained damage during a drive.
 if(s.spawn.driving&&data.spawn.car) s.spawn.car=details(data.spawn.car,s.spawn.key)
 const parked=spot(data.parked),v=data.parked
 if(!s.spawn.driving&&parked&&Object.hasOwn(GARAGE,v.key)){
    s.parked={...parked,key:v.key,...details(v,v.key)}
 }
 const climate=data.climate
 if(climate){
   s.climate.hour=finite(climate.hour,17.42,0,24)
   s.climate.type=Object.hasOwn(weatherTypes,climate.type)?climate.type:'clear'
   s.climate.remaining=finite(climate.remaining,120,0,600)
 }
 s.waypoint=spot(data.waypoint)
 if(data.trip&&typeof data.trip.id==='string'&&/^[a-z0-9-]{1,40}$/.test(data.trip.id)){
   const t=data.trip
   // The original third slot kept a zero-based stage, not a waypoint id.
   // Preserve destinations for saves made before the pier & studio additions.
   let step=int(t.step,0,0,1000)
   if(!t.edition&&step>0){
     if(t.id==='story-0')step++
     if(t.id==='story-1')step+=2
   }
   s.trip={id:t.id,edition:2,step,time:finite(t.time),progress:finite(t.progress),badge:finite(t.badge),damage:finite(t.damage)}
   if(typeof t.reply==='string'&&Object.hasOwn(s.choices,t.reply))s.trip.reply=t.reply
 }
 if(data.ghosts&&typeof data.ghosts==='object'){
   for(const [id,points] of Object.entries(data.ghosts).slice(0,24)){
      if(!/^[a-z0-9-]{1,40}$/.test(id)||!Array.isArray(points))continue
      if(points.length<=800&&points.every(p=>Array.isArray(p)&&p.length===5&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7)))s.ghosts[id]=points
   }
 }
 return s
}
export function hasSave(mode='story'){
 try{return !!(localStorage.getItem(storageBase+mode)||localStorage.getItem(storageBase+mode+'.bak'))}catch{return false}
}
export function loadProfile(mode='story'){
 for(const suffix of ['','.bak']){
  try{
    const raw=localStorage.getItem(storageBase+mode+suffix)
    if(raw)return normalize(JSON.parse(raw),mode)
  }catch{}
 }
 return fresh(mode)
}
export function storeProfile(s){
 s.stamp=Date.now()
 const key=storageBase+s.mode
 try{
    const previous=localStorage.getItem(key)
    const raw=JSON.stringify(s)
    if(previous&&previous.length<1048576){
       try{if(JSON.parse(previous).version===version)localStorage.setItem(key+'.bak',previous)}catch{}
    }
    localStorage.setItem(key,raw)
    return true
 }catch{
    try{
       const compact={...s,ghosts:{}}
       localStorage.setItem(key,JSON.stringify(compact))
       return true
    }catch{return false}
 }
}
export const weatherLook={clear:[0,.085,0],partly:[0,.37,0],overcast:[0,.76,.19],rain:[.74,.84,.12],mist:[.08,.64,.94],storm:[1,1,.28]}
export class Weather {
 constructor(s){
  const c=s.climate
  this.hour=c.hour;this.type=c.type;this.remaining=c.remaining
  const [rain,cloud,mist]=weatherLook[this.type]
  this.rain=rain;this.cloud=cloud;this.mist=mist;this.flash=0;this.next=6
 }
 change(type,immediate=false){
   this.type=type;this.remaining=150
   if(immediate)[this.rain,this.cloud,this.mist]=weatherLook[type]
 }
 update(sim,dt){
   const rules=sim.rules
   if(!rules.freeze){
      this.hour+=dt*rules.daySpeed/80
      if(this.hour>=24){this.hour-=24;sim.save.day++}
   }
   this.remaining-=dt
   const locked=rules.weather!=='auto'
   if(locked&&this.type!==rules.weather)this.change(rules.weather)
   if(this.remaining<=0&&!locked){
      this.change(sim.rng.pick(['clear','clear','partly','rain','partly','mist','storm','overcast']))
      this.remaining=sim.rng(76,207)
   }
   const [r,c,m]=weatherLook[this.type]
   const f=1-Math.exp(-dt*.14)
   this.rain+=(r-this.rain)*f;this.cloud+=(c-this.cloud)*f;this.mist+=(m-this.mist)*f
   this.flash=Math.max(0,this.flash-dt*3)
   if(this.type==='storm'&&(this.next-=dt)<0){
     this.flash=.54;this.next=sim.rng(5,14)
     sim.emit('sfx','thunder')
   }
 }
}
