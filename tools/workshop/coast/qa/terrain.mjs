import {readFileSync,writeFileSync} from 'node:fs'
import {Terrain,SIDE,STEP} from '../src/world/terrain.js'
import {EDGE} from '../src/world/geo.js'
import {Plan,piers,stageInfo} from '../src/world/plan.js'
import {RoadNet} from '../src/world/roads.js'
import {beachSpots} from '../src/world/beach.js'
import {sandRelief} from '../src/world/sandbars.js'
import assert from 'node:assert/strict'
const raw=readFileSync('qa/original.f32')
const original=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
const terrain=Object.assign(Object.create(Terrain.prototype),{data:original.slice(),surfaces:new Map()})
const previous=Object.assign(Object.create(Terrain.prototype),{data:original,surfaces:new Map()})
const index=(x,z)=>(x+EDGE)/STEP+(z+EDGE)/STEP*SIDE
const terrainStats={max:0,min:0,changes:0,maxSlope:0,steep:0,maxShift:0,worst:null,maxSeat:0,anchors:0,moved:[],maxFloorDrift:0}
for(let z=735;z<=990;z+=STEP)for(let x=-940;x<=980;x+=STEP){
 const i=index(x,z),delta=sandRelief(x,z)
 if(!delta)continue
 terrain.data[i]+=delta
 terrainStats.changes++;terrainStats.max=Math.max(terrainStats.max,delta);terrainStats.min=Math.min(terrainStats.min,delta)
}
writeFileSync('qa/beach.f32',new Uint8Array(terrain.data.buffer))
function shore(t,x,y=0){
 let a=795,b=895
 for(let k=0;k<12;k++) {const p=(a+b)*.5;if(t.at(x,p)>y)a=p;else b=p}
 return (a+b)*.5
}
for(let x=-900;x<=900;x++){
 const d=Math.abs(shore(terrain,x)-shore(previous,x))
 if(d>terrainStats.maxShift){terrainStats.maxShift=d;terrainStats.worst=x}
 for(let z=745;z<880;z++){
   const h=terrain.at(x,z),next=terrain.at(x,z+1)
   const grade=Math.hypot(next-h,terrain.at(x+1,z)-h)
   terrainStats.maxSlope=Math.max(terrainStats.maxSlope,grade)
   if(grade>.15)terrainStats.steep++
   if(z>=822&&z<866&&next>h+.001)throw Error('Reverse shelf '+x+'/'+z)
 }
}
const plan=Object.assign(Object.create(Plan.prototype),{roads:new RoadNet(),worker:true,terrain,tiles:new Map(),walls:null,buildings:[],features:[],decor:[],foliage:[],parking:[],signals:[],extras:[],rooms:[],major:[]})
plan.coast()
for(const o of plan.decor.concat(beachSpots)){
 if(!['kiosk','stage','parasol','court','lifeguard','neon','bench'].includes(o.key)&&!o.kind)continue
 const {x,z}=o,change=terrain.at(x,z)-previous.at(x,z)
 if(Math.abs(change)>1e-6)terrainStats.moved.push({x,z,kind:o.kind||o.key,change})
 const [nx,ny,nz]=terrain.normal(x,z,1)
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,u=Math.sin(angle),v=Math.cos(angle)
   const grade=Math.abs(terrain.at(x+u,z+v)-terrain.at(x,z))
   terrainStats.maxSeat=Math.max(terrainStats.maxSeat,grade)
   const dy=terrain.at(x+u,z+v)-terrain.at(x,z)+(u*nx+v*nz)/ny
   terrainStats.maxFloorDrift=Math.max(Math.abs(dy),terrainStats.maxFloorDrift)
 }
 terrainStats.anchors++
}
for(const p of piers){
 for(let x=p.x-p.w*.5-5;x<p.x+p.w*.5+5;x+=1)for(let z=p.z-p.d*.5;z<p.z+p.d*.5;z+=1)assert.equal(terrain.at(x,z),previous.at(x,z))
}
for(const [x,z] of [[-244,760],[-245.88,764.81],[-267,794],[-339,813],[-326,880],[-401,949],[-443,791],[-405.75,778.25],[391.25,760],[390,768],[-339,735.25],[740,898],[-743,875],[-335,906]]){
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)assert.equal(terrain.at(x+i,z+j),previous.at(x+i,z+j))
}
for(let i=0;i<=700;i++){
 const x=-296+687*i/700,z=760+17*i/700
 assert.equal(terrain.at(x,z),previous.at(x,z))
}
console.log(JSON.stringify(terrainStats,null,2))
