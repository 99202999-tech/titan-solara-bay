import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {game,step} from './fixture.js'
import {readGLB} from '../src/core/glb.js'
import {cabinets} from '../src/world/cabinets.js'

test('Turbo 89 rests on the venue floor with a solid body matching the Blender mesh',async()=>{
 const sim=game('sandbox',{traffic:0,people:0})
 const parts=readGLB(await readFile(new URL('../public/models/arcade.glb',import.meta.url)))
 const body=parts.get('arcade')
 assert.ok(body?.count&&parts.get('arcadeStick')?.count)
 let width=0,depth=0,base=Infinity,top=-Infinity
 for(let i=0;i<body.count;i++){
   const j=i*7
   width=Math.max(width,Math.abs(body.f[j]))
   depth=Math.max(depth,Math.abs(body.f[j+2]))
   base=Math.min(base,body.f[j+1])
   top=Math.max(top,body.f[j+1])
 }
 assert.ok(cabinets.length)
 for(const {x,y,z} of cabinets){
   assert.ok(Math.abs(sim.floorAt(x,z)-y-base)<.001)
   const shape=sim.walls.circle(x,z,y+.13,.34,1.52)?.hit
   assert.equal(shape?.kind,'furniture')
   assert.equal(shape.bottom,y)
   for(const margin of [shape.w-width,shape.d-depth,shape.top-y-top]){
     assert.ok(margin>=0&&margin<.025,'No protruding mesh or invisible barrier')
   }
 }
})

test('Walk in, stop at each control panel, interact and return to normal venue actions',()=>{
 const sim=game('sandbox',{traffic:0,people:0})
 for(const {x,z} of cabinets){
   const b=sim.plan.rooms.find(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)
   const {room}=b
   sim.moveTo(null,{x:b.x,z:room.door+3})
   step(sim,5.2,{gas:1},30)
   assert.equal(sim.inRoom?.room.id,room.id)
   assert.equal(sim.explore.prompt?.id,room.id)
   // Follow the aisle from the doorway, turn and walk up to the controls.
   step(sim,Math.abs(x-b.x)/3.26,{turn:Math.sign(x-b.x)},30)
   step(sim,3.2,{gas:1},30)
   step(sim,.3,{},30)
   assert.ok(Math.abs(sim.player.x-x)<.12,room.label)
   assert.ok(sim.player.z-z>.8&&sim.player.z-z<.85,room.label)
   assert.deepEqual(sim.explore.prompt,{type:'arcade',label:'Play Turbo 89'})
   sim.interact()
   assert.deepEqual(sim.events.at(-1),{type:'open',data:'arcade'})
   step(sim,1,{gas:-1},30)
   assert.equal(sim.explore.prompt?.id,room.id)
   sim.interact()
   assert.deepEqual(sim.events.at(-1),{type:'open',data:room.type})
   // Keep the rear service aisle and the motorcycle approach usable.
   sim.moveTo(null,{x,z:z-1})
   step(sim,.3,{},30)
   assert.equal(sim.explore.prompt?.id,room.id)
   sim.moveTo('moto',{x,z:z+2})
   step(sim,.3,{},30)
   assert.equal(sim.explore.prompt?.id,room.id)
 }
})
