import test from 'node:test'
import assert from 'node:assert/strict'
import {game} from './fixture.js'
import {distance,heading} from '../src/core/math.js'
import {restingInput} from '../src/game/game.js'

const empty={traffic:0,people:0}

function checkMeeting(sim,mark,who){
 assert.equal(mark?.type,'scene')
 assert.equal(mark.who,who)
 assert.equal(sim.vehicle,null,'The player must reach the conversation on foot')
 assert.ok(!sim.player.swimming,'The player must be back on dry land')
 assert.ok(distance(sim.focus,mark)<mark.radius,'The player must be close enough to talk to '+who)
 const floor=sim.floorAt(mark.x,mark.z)
 assert.ok(floor>0,'The actor must be on dry land')
 assert.equal(sim.walls.circle(mark.x,mark.z,floor,.4,1.8),null,'The actor must have room to stand')
 const eye=[sim.focus.x,sim.focus.y+1.6,sim.focus.z]
 const target=[mark.x,floor+1.6,mark.z]
 assert.equal(sim.walls.trace(eye,target,.1).hit,null,'The player must be able to see '+who)
}

// Drive, swim and walk using normal movement input. Stop before advancing
// the conversation so the location checks stay independent of the UI.
for(const hz of [30,60]){
 test(`Park by the pier, open the door and walk to Rafa at ${hz} Hz`,()=>{
   const sim=game('story',empty)
   const {jobs}=sim,car=sim.vehicle,stop=jobs.stage
   assert.equal(jobs.task.id,'story-0')
   const input={...restingInput,gas:1}
   for(let i=0;i<26*hz&&jobs.stage===stop;i++)sim.update(input,1/hz)
   const mark=jobs.stage
   assert.equal(mark?.who,'rafa','The pier stop should unlock the meeting')
   assert.ok(distance(car,stop)<stop.radius,'The Comet should stop at the pier')
   assert.equal(car.damage,0,'The opening drive should be collision-free')

   assert.ok(sim.useVehicle(),'The player should be able to leave the Comet')
   let opened=false
   for(let i=0;i<4*hz&&(sim.stopping||sim.transfer);i++){
     if(sim.transfer?.open>.8)opened=true
     sim.update(restingInput,1/hz)
   }
   assert.ok(opened,'The door must visibly swing open')
   assert.ok(!sim.stopping&&!sim.transfer&&!sim.vehicle,'The exit animation should finish')
   const start=distance(sim.focus,mark)
   for(let i=0;i<16*hz&&distance(sim.focus,mark)>=mark.radius-.15;i++){
     input.yaw=heading(sim.focus,mark)
     sim.update(input,1/hz)
   }
   assert.ok(distance(sim.focus,mark)<start,'Walking must bring the player closer to Rafa')
   checkMeeting(sim,mark,'rafa')
 })

 test(`Swim around the pier and come ashore to meet Inés at ${hz} Hz`,()=>{
   const sim=game('sandbox',empty)
   sim.rules.unlimited=false
   const {jobs}=sim
   assert.ok(jobs.start('story-14'))
   const mark=jobs.task.steps.find(s=>s.who==='ines')
   assert.ok(mark,'The beach route should end with Inés')
   const input={...restingInput,gas:1,sprint:true}
   const swims=new Set()
   for(let i=0;i<120*hz&&jobs.active;i++){
     const stage=jobs.stage
     if(stage===mark&&distance(sim.focus,mark)<mark.radius-.15)break
     input.yaw=heading(sim.focus,stage)
     sim.update(input,1/hz)
     if(stage.type==='swim'&&sim.player.swimming)swims.add(stage)
   }
   assert.equal(swims.size,2,'Both swimming legs must be reached in the water')
   assert.ok(sim.save.stats.swum>150,'The route must include the swim around the pier')
   assert.ok(sim.save.stats.walked>60,'The player must walk across the beach')
   checkMeeting(sim,mark,'ines')
 })
}
