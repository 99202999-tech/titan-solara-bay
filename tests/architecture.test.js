import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture,game} from './fixture.js'
import {Mesh} from '../src/core/mesh.js'
import {buildHouse} from '../src/world/architecture.js'
import {roofPads} from '../src/world/plan.js'

test('Tower and radio antennas meet the helicopter before the roof slab at every LOD',()=>{
 const {plan,walls}=fixture()
 const mesh=new Mesh(3000)
 const towers=plan.buildings.filter(b=>b.roof)
 assert.ok(towers.some(b=>b.style==='spire'))
 assert.ok(towers.some(b=>b.room?.type==='radio'))
 for(const b of towers){
   const {x,z,top}=b.roof.at(-1)
   const hit=walls.trace([x,top+8,z],[x,b.y+b.h,z],0,true).hit
   assert.equal(hit?.kind,'rooftop')
   assert.equal(hit.top,top)
   assert.equal(walls.roof(x,z),top)
   for(const lod of [0,1,2]){
     mesh.count=mesh.length=0
     buildHouse(mesh,b,lod)
     let highest=-Infinity
     for(let i=0;i<mesh.count;i++)highest=Math.max(highest,mesh.f[i*7+1])
     assert.ok(Math.abs(highest-top)<.001,b.style+' at '+x+', '+z+', LOD '+lod)
   }
 }
})

test('All helipads and flight paths between the ring centres remain clear',()=>{
 const sim=game('story',{traffic:0,people:0})
 const {walls}=sim
 for(const {x,z} of roofPads){
   assert.equal(walls.trace([x,sim.floorAt(x,z)+6,z],[x,676,z],4,true).hit,null)
 }
 const flights=sim.jobs.list.filter(job=>job.steps.some(s=>s.type==='ring'))
 assert.ok(flights.length)
 for(const job of flights){
   // Take off vertically above the hangars before following the first leg.
   const [x,z]=job.at
   let from=[x,sim.floorAt(x,z)+38,z]
   for(const p of job.steps){
     if(p.type!=='ring'&&p.type!=='land')continue
     const to=[p.x,p.type==='land'?sim.floorAt(p.x,p.z)+6:p.y,p.z]
     assert.equal(walls.trace(from,to,3,true).hit,null,job.id+' '+p.title)
     from=to
   }
 }
})

test('Service furniture is solid and keeps doorways and studio scenes accessible',()=>{
 const {plan,walls}=fixture()
 for(const b of plan.rooms){
   const {x,y,z,room,furniture,gap}=b
   assert.ok(furniture.length,room.id)
   for(const f of furniture){
     assert.ok(Math.abs(f.x)-f.w*.5>=gap*.5+.5,room.id+' aisle')
     const hit=walls.circle(x+f.x,z+f.z,y+.13,.34,1.52)
     assert.equal(hit?.hit.kind,'furniture',room.id+' '+f.kind)
   }
   for(const u of [-gap*.5+.68,0,gap*.5-.68]){
     assert.equal(walls.trace([x+u,y+1,room.door+2],[x+u,y+1,z-8],.34).hit,null,room.id)
   }
   if(room.type==='radio'){
     for(const [a,d] of [[420,316],[428,313],[420,321],[429.8,306.78],[429.8,310.4]]){
       assert.equal(walls.circle(a,d,y+.18,.53,1.52),null,'studio '+a+', '+d)
     }
   }
 }
})
