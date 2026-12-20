import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readGLB} from '../src/core/glb.js'
import {Mesh} from '../src/core/mesh.js'
import {LANDMARKS} from '../src/assets/landmarks.js'
import {RoadNet} from '../src/world/roads.js'
import {chunkAt} from '../src/world/geo.js'
import {StreetKit} from '../src/render/street-kit.js'
import {MAIN,CAST,MIRROR,Batch} from '../src/render/batch.js'

const glb=readGLB(readFileSync(new URL('../public/models/avenida.glb',import.meta.url)))
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' ≠ '+b)

function street(tx,tz){
 const post={x:248,z:732,tx,tz,node:{signal:true,phase:0},dir:Math.atan2(tx,-tz)}
 const tile={flags:MAIN}
 const plan={signals:[post],tiles:new Map([[chunkAt(post.x,post.z),tile]])}
 const batch=new Batch(),eye=[0,7.65,0],glows=[]
 const r={cam:{eye},batch,visible:()=>true,probe:{visible:()=>16},shadowRange:190,shadowFocus:eye}
 const set=Object.fromEntries(Array.from(glb,([name,m])=>[name,{name,count:m.length}]))
 const props={request:()=>set}
 const models={r,world:{plan,roads:RoadNet.prototype},props,glow:(...args)=>glows.push(args),get:(name,make)=>{
   const m=new Mesh();make(m)
   return {name,count:m.length}
 }}
 const kit=new StreetKit(models)
 function draw(distance,time,detail=1,flags=MAIN){
   eye[0]=post.x+tx*distance;eye[2]=post.z+tz*distance
   tile.flags=flags
   batch.begin();glows.length=0
   kit.signals(tile,time,1,detail)
   batch.finish()
   return batch.draws
 }
 return {post,draw,glows,kit,props}
}

test('Avenida signal glass faces the incoming lane and follows both sides of each clearance interval',()=>{
 for(const [tx,tz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const {draw,post,glows}=street(tx,tz)
   for(const time of [0,7.79,7.8,8.99,9,16.79,16.8,18]){
     const red=RoadNet.prototype.isRed(post.node,post.dir,time)
     const [body,lens]=draw(5,time)
     assert.equal(body.mesh.name,'signal')
     assert.equal(lens.mesh.name,red?'signalRed':'signalGreen')
     for(const g of [body,lens]){
       close(g.f[2],tx);close(g.f[10],tz)
     }
     close(body.f[7],5.08)
     close(lens.f[3],post.x+tx*.246);close(lens.f[7],red?10.06:8.93);close(lens.f[11],post.z+tz*.246)
     assert.equal(glows.length,1)
     close(glows[0][1],lens.f[7])
   }
   draw(-5,9)
   assert.equal(glows.length,0,'The backboard masks the glow')
 }
})

test('Street hardware reuses cheaper parts at distance and keeps light out of shadow passes',()=>{
 const {draw,kit}=street(1,0)
 const names=(meters,q=1)=>draw(meters,9,q).map(g=>g.mesh.name)
 assert.deepEqual(names(12),['signal','signalGreen'])
 assert.deepEqual(names(15),['signal','signalGreenFar'])
 assert.deepEqual(names(12,.5),['signalMid','signalGreenFar'])
 assert.deepEqual(names(120),['signalFar','signalGreenFar'])
 assert.deepEqual(names(165),['signalFar'])
 assert.deepEqual(names(500),[])
 assert.equal(kit.lamp(15,1).name,'lamp')
 assert.equal(kit.lamp(15,.5).name,'lampMid')
 assert.equal(kit.lamp(100,1).name,'lampFar')
 const draws=draw(7,9,1,MAIN|MIRROR|CAST|16)
 assert.deepEqual(draws.map(g=>[g.mesh.name,g.flags]),[
   ['signal',MAIN|MIRROR|CAST],['signalFar',16],['signalGreen',MAIN|MIRROR],['signalGreenFar',16]
 ])
})

test('Missing Blender file leaves a physical pole and working red and green lenses',()=>{
 const {draw,kit,props}=street(1,0)
 props.request=()=>null
 assert.equal(kit.lamp(7,1),null)
 for(const time of [0,9]){
   const [body,lens]=draw(7,time)
   assert.ok(body.mesh.count&&lens.mesh.count)
   assert.equal(lens.mesh.name,'lamp'+(time===0?0xff2518:0x24ff99))
 }
})

test('The lamp bowl surrounds the existing night light at every distance',()=>{
 const anchor=LANDMARKS.lamp.light
 for(const name of ['lamp','lampMid','lampFar']){
   const m=glb.get(name)
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
   for(let i=0;i<m.count;i++){
     if(m.b[28*i+19]!==5)continue
     for(let k=0;k<3;k++){
       lo[k]=Math.min(lo[k],m.f[7*i+k])
       hi[k]=Math.max(hi[k],m.f[7*i+k])
     }
   }
   for(let k=0;k<3;k++)assert.ok(lo[k]<anchor[k]&&hi[k]>anchor[k],name+' light escaped on axis '+k)
 }
})
