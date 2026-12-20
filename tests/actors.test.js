import test from 'node:test'
import assert from 'node:assert/strict'
import {game,step} from './fixture.js'
import {PRESETS} from '../src/core/config.js'
import {angle,distance,heading} from '../src/core/math.js'
import {VEHICLES} from '../src/assets/vehicles.js'
import {lanePoint} from '../src/game/actors.js'
import {restingInput} from '../src/game/game.js'
import {serviceAreas,landings} from '../src/world/geo.js'

const empty={traffic:0,people:0}
const ambient=sim=>sim.people.filter(p=>!p.fixed)
const traffic=sim=>sim.vehicles.filter(v=>v.owner==='traffic')
const sound=(sim,key)=>sim.events.filter(e=>e.type==='sfx'&&e.data===key)
const noTraffic=()=>game('sandbox',empty)

test('Guided drive reaches the first stop without contact at every traffic setting',()=>{
  for(const cfg of [empty,...Object.values(PRESETS)]){
    const sim=game('story',cfg)
    assert.equal(sim.jobs.task.id,'story-0')
    const stop=sim.jobs.stage,input={...restingInput,gas:1}
    for(let i=0;i<23*60&&sim.jobs.live?.step===0;i++)sim.update(input,1/60)
    assert.equal(sim.jobs.live?.step,1,'traffic '+cfg.traffic)
    assert.ok(distance(sim.focus,stop)<stop.radius)
    assert.ok(Math.abs(sim.focus.speed)<4)
    assert.equal(sim.vehicle.damage,0)
    assert.equal(sim.save.stats.crashes,0)
    assert.equal(sim.wanted.level,0)
  }
})

test('All service interiors can be entered, used and left through their door',()=>{
  const sim=noTraffic()
  assert.equal(sim.plan.rooms.length,serviceAreas.length)
  for(const room of serviceAreas){
    sim.moveTo(null,{x:room.x,z:room.door+7,dir:0})
    step(sim,3.8,{gas:1})
    assert.equal(sim.inRoom?.room.id,room.id,room.label)
    assert.equal(sim.explore.prompt?.id,room.id)
    sim.interact()
    assert.equal(sim.events.at(-1).type,'open')
    assert.equal(sim.events.at(-1).data,room.type)
    step(sim,4.6,{gas:-1})
    assert.ok(!sim.inRoom,room.label)
    assert.ok(sim.player.z>room.door)
  }
})

test('Pushing into a wall cannot farm walking distance, footsteps or stamina loss',()=>{
  const sim=game('story',empty)
  sim.jobs.stop()
  const room=serviceAreas.at(-1)
  sim.moveTo(null,{x:room.x,z:room.door+7,dir:0})
  const input={gas:1,sprint:true}
  step(sim,6,input)
  const {walked}=sim.save.stats,steps=sound(sim,'step').length,stamina=sim.player.stamina
  step(sim,2,input)
  assert.equal(sim.player.action,'idle')
  assert.equal(sim.player.speed,0)
  assert.ok(Math.abs(sim.save.stats.walked-walked)<.01)
  assert.equal(sound(sim,'step').length,steps)
  assert.ok(sim.player.stamina>=stamina)
  assert.equal(sim.inRoom.room.id,room.id)
})

test('Jump has an ascent, descent and single landing even with the key held',()=>{
  for(const hz of [30,60,120]){
    const sim=noTraffic()
    sim.moveTo(null,{x:2270,z:100,dir:0})
    const p=sim.player,y=p.y,actions=new Set()
    let height=y
    const input={...restingInput,jump:true}
    for(let i=0;i<2*hz;i++){
      sim.update(input,1/hz)
      actions.add(p.action);height=Math.max(height,p.y)
    }
    assert.ok(actions.has('jump')&&actions.has('fall'))
    assert.ok(height-y>1.2&&height-y<1.6)
    assert.equal(p.action,'idle')
    assert.ok(Math.abs(y-p.y)<.01)
    assert.equal(sound(sim,'jump').length,1)
  }
})

test('The ceiling contains a low-gravity jump inside a shop',()=>{
  const sim=noTraffic()
  const shop=serviceAreas.find(r=>r.type==='shop')
  sim.rules.gravity=.25
  sim.moveTo(null,{x:shop.x,z:shop.z})
  const y=sim.player.y
  let high=y
  for(let i=0;i<150;i++){
    sim.update({...restingInput,jump:i===0},1/60)
    high=Math.max(high,sim.player.y)
    assert.equal(sim.inRoom?.room.id,shop.id)
  }
  assert.ok(high-y>2&&high-y<3.6)
  assert.equal(sim.player.action,'idle')
})

test('First-person strafing, third-person facing and exhausted sprint recovery',()=>{
  const sim=game('story',empty)
  sim.jobs.stop()
  sim.moveTo(null,{x:2260,z:310,dir:0})
  sim.first=true
  step(sim,1,{turn:1})
  assert.ok(sim.player.x>2263)
  assert.ok(Math.abs(sim.player.dir)<.01)
  sim.first=false
  step(sim,.6,{turn:1})
  assert.ok(Math.abs(angle(sim.player.dir-Math.PI/2))<.01)
  step(sim,2,{gas:1,sprint:true})
  assert.equal(sim.player.action,'run')
  const s=sim.player.stamina
  step(sim,14,{gas:1,sprint:true})
  assert.ok(sim.player.stamina<s)
  assert.equal(sim.player.action,'walk')
  step(sim,3)
  step(sim,1,{gas:1,sprint:true})
  assert.equal(sim.player.action,'run')
})

test('Swimmers float at rest, swim under the eastern pier and recover on the beach',()=>{
  const sim=noTraffic()
  sim.moveTo(null,{x:738,z:882})
  step(sim,2)
  assert.equal(sim.player.action,'tread')
  assert.ok(Math.abs(sim.player.y)<.09)
  assert.equal(sound(sim,'splash').length,0)
  step(sim,4,{gas:1,sprint:true,yaw:-Math.PI/2})
  assert.equal(sim.player.action,'swim')
  assert.ok(sim.player.x<728)
  assert.ok(sound(sim,'splash').length>0)
  step(sim,13,{gas:1,sprint:true})
  assert.ok(!sim.player.swimming)
  assert.equal(sim.player.action,'run')
  assert.ok(sim.save.stats.swum>40)
  assert.ok(sim.save.stats.walked>30)
})

test('Beach storytelling, both swim challenges and the sprint finish using movement input',()=>{
  for(const id of ['story-14','skill-9','skill-10','skill-11']){
    const sim=noTraffic();sim.rules.unlimited=false
    assert.ok(sim.jobs.start(id))
    const input={...restingInput,gas:1,sprint:true}
    for(let i=0;i<120*30&&sim.jobs.live;i++){
      input.yaw=heading(sim.focus,sim.jobs.stage)
      sim.update(input,1/30)
      if(sim.jobs.live?.inside&&sim.jobs.stage?.type==='scene'){
        assert.equal(sim.jobs.stage.who,'ines')
        assert.equal(sim.jobs.action(),true)
        assert.equal(sim.events.at(-1).type,'scene')
        sim.jobs.next()
      }
    }
    assert.equal(sim.jobs.result?.job.id,id)
    assert.ok(!sim.jobs.result.failed,id)
    assert.equal(sim.save.jobs[id].count,1)
  }
})

test('Enter and exit all vehicle models, including a boat from the water',()=>{
  const sim=noTraffic()
  for(const key of Object.keys(VEHICLES)){
    const pos=key==='jet'?{x:-335,z:906}:key==='heli'?{x:-90,z:63}:{x:245,z:716}
    sim.moveTo(key,pos)
    const v=sim.vehicle
    sim.enterExit()
    assert.ok(!sim.vehicle,key)
    step(sim,.4)
    assert.ok(sim.closest===v,key)
    assert.equal(sim.player.swimming,key==='jet')
    sim.enterExit()
    assert.ok(sim.vehicle===v,key)
  }
  sim.moveTo('heli',{x:2055,z:-62})
  sim.vehicle.y=sim.vehicle.ground+30
  sim.enterExit()
  assert.equal(sim.kind,'heli')
  sim.moveTo('comet',{x:245,z:716})
  sim.vehicle.speed=12
  sim.enterExit()
  assert.equal(sim.kind,'car')
})

test('Low has a full local pedestrian budget, regional paths and adjustable density',()=>{
  const sim=game('sandbox',PRESETS.Low)
  const town=ambient(sim)
  assert.equal(town.length,PRESETS.Low.people)
  assert.ok(town.filter(p=>distance(sim.focus,p)<50).length>=4)
  const start=town.map(p=>({x:p.x,z:p.z}))
  step(sim,2)
  assert.ok(town.filter((p,i)=>distance(p,start[i])>.5).length>=14)
  for(const id of ['port','brisa','north']){
    sim.travel(landings.find(place=>place.id===id))
    const walkers=ambient(sim)
    assert.ok(walkers.length>0&&walkers.every(p=>p.path),id)
    assert.ok(walkers.every(p=>p.y>0&&!p.hidden))
  }
  sim.rules.people=0;sim.rules.traffic=0
  step(sim,.65)
  assert.equal(ambient(sim).length,0)
  assert.equal(traffic(sim).length,0)
  assert.ok(sim.people.every(p=>p.fixed&&p.hidden))
  sim.rules.people=1;sim.rules.traffic=1
  sim.travel(landings[0])
  assert.equal(ambient(sim).length,PRESETS.Low.people)
  assert.ok(traffic(sim).length>0)
  assert.ok(sim.people.every(p=>!p.hidden))
})

test('Pedestrians react to the horn but ordinary road traffic does not trigger a crime',()=>{
  const sim=game('sandbox',{people:7,traffic:0})
  const walker=ambient(sim)[0]
  Object.assign(walker,{x:sim.focus.x,z:sim.focus.z-6,y:sim.focus.y,panic:0,rest:0})
  step(sim,.2,{horn:true})
  assert.equal(walker.action,'panic')
  assert.ok(walker.speed>2)
  assert.equal(sim.wanted.level,0)
  step(sim,3)
  assert.notEqual(walker.action,'panic')
})

function trafficFixture(){
  const sim=game('sandbox',{traffic:1,people:0})
  const v=traffic(sim)[0]
  const e=sim.roads.nearest(60,0,9).e
  const p=lanePoint(e,1,.6)
  Object.assign(v,p,{e,t:.6,sign:1,outer:false,pace:1,speed:14,vx:14,vz:0,curve:null,plan:null})
  assert.ok(e.b.signal)
  sim.time=(18-e.b.phase)%18
  return {sim,v,e}
}
function advance(sim,v,seconds){
  for(let i=0;i<seconds*60;i++){
    sim.time+=1/60
    sim.population.driveAI(v,1/60)
  }
}

test('Traffic queues before red lights, signals intent and turns without snapping',()=>{
  const {sim,v,e}=trafficFixture()
  const right=e.b.links.find(k=>k.to.z>e.b.z)
  v.plan={...right,turn:1,depth:10.2,diff:Math.PI/2,node:e.b};v.turn=1
  advance(sim,v,7)
  assert.ok(v.speed<.1&&v.brake)
  assert.ok(v.x>95&&v.x<e.b.x-e.b.half)
  assert.equal(v.turn,1)
  let turning=false
  for(let i=0;i<60*8;i++){
    const prev={x:v.x,z:v.z}
    advance(sim,v,1/60)
    if(v.curve)turning=true
    assert.ok(distance(prev,v)<.45)
  }
  assert.ok(turning)
  assert.ok(v.z>13)
  assert.equal(v.turn,0)
})

test('A stopped traffic vehicle can be taken over and its NPC steering is released',()=>{
  const sim=game('sandbox',{traffic:1,people:0})
  sim.moveTo(null,{x:278,z:714.4})
  const car=traffic(sim)[0]
  Object.assign(car,{x:sim.player.x+2.4,y:sim.player.y,z:sim.player.z,dir:0,speed:0,vx:0,vz:0,turn:1})
  sim.enterExit()
  assert.ok(sim.vehicle===car)
  assert.equal(car.owner,'borrowed')
  assert.equal(sim.wanted.level,1)
  step(sim,.2)
  assert.equal(car.driver,null)
  assert.equal(car.turn,0)
  assert.ok(!traffic(sim).includes(car))
})

test('Heat escalates to five levels, respects the crime lock and clears when disabled',()=>{
  const sim=noTraffic(),law=sim.wanted
  law.add(1)
  law.add(3)
  assert.equal(law.level,1)
  for(let level=2;level<=5;level++){
    law.add(1,'test',true)
    assert.equal(law.level,level)
  }
  law.add(3,'test',true)
  assert.equal(law.level,5)
  assert.equal(sim.save.stats.maxHeat,5)
  step(sim,2)
  assert.ok(law.units.length>=1&&law.units.length<=6)
  sim.rules.police=false
  step(sim,.1)
  assert.equal(law.level,0)
  assert.equal(law.units.length,0)
  assert.ok(!sim.vehicles.some(v=>v.owner==='law'))
  law.add(5,'test',true)
  assert.equal(law.level,0)
})

test('A stopped suspect is arrested without repeated collisions and receives one fine',()=>{
  for(const level of [1,2,5]){
    const sim=noTraffic()
    const balance=sim.save.money
    sim.wanted.add(level,'test',true)
    step(sim,13)
    assert.equal(sim.wanted.level,0)
    assert.equal(sim.save.stats.caught,1)
    assert.equal(sim.save.stats.escapes,0)
    assert.equal(sim.save.money,balance-85-70*level)
    assert.equal(sim.vehicle.damage,0)
  }
})

test('A patrol searches the last sighting instead of spawning at a hidden suspect',()=>{
  const sim=noTraffic(),law=sim.wanted
  law.add(2)
  step(sim,3)
  assert.ok(law.seen&&law.units.length)
  const reported={...law.report}
  sim.moveTo(null,{x:420,z:311})
  step(sim,5)
  assert.ok(!law.seen&&law.escape>0)
  assert.deepEqual(law.report,reported)
  assert.ok(law.units.every(v=>distance(v,sim.focus)>160))
  step(sim,law.duration+1)
  assert.equal(sim.save.stats.escapes,1)
  assert.equal(sim.save.stats.caught,0)
  assert.equal(law.level,0)
})

test('Evade activity finishes through actual driving, without manually clearing police',()=>{
  const sim=noTraffic()
  sim.jobs.start('skill-7')
  const input={...restingInput,gas:1,sprint:true}
  for(let i=0;i<50*60&&sim.jobs.live;i++)sim.update(input,1/60)
  assert.equal(sim.jobs.result?.job.id,'skill-7')
  assert.ok(!sim.jobs.result.failed)
  assert.equal(sim.save.stats.escapes,1)
})

test('A driver brakes for a person and resumes when the lane clears',()=>{
  const {sim,v}=trafficFixture()
  sim.enterExit()
  Object.assign(sim.player,{x:v.x+18,y:v.y,z:v.z})
  advance(sim,v,3)
  assert.ok(v.speed<.25&&v.brake)
  assert.ok(sim.player.x-v.x>VEHICLES[v.key].length*.5+1)
  sim.player.z+=7
  advance(sim,v,.8)
  assert.ok(v.speed>1)
})

test('Maximum sandbox traffic and pedestrian multipliers keep finite, unique, reusable actors',()=>{
  const sim=game('sandbox',PRESETS.Ultra)
  Object.assign(sim.rules,{people:2,traffic:2,flow:2,weather:'rain'})
  sim.population.refresh(true)
  const active=new Set(traffic(sim))
  assert.ok(active.size>74)
  assert.ok(ambient(sim).length>145)
  const input={...restingInput,gas:1,sprint:true}
  for(let i=0;i<120;i++){
    sim.update(input,1/30)
    const cars=traffic(sim),walkers=ambient(sim)
    assert.ok(cars.length<=2*sim.cfg.traffic)
    assert.ok(walkers.length<=2*sim.cfg.people)
    assert.equal(new Set(cars).size,cars.length)
    assert.equal(new Set(walkers).size,walkers.length)
    for(const a of [...cars,...walkers])assert.ok(Number.isFinite(a.x+a.y+a.z+a.dir+a.speed))
  }
  const pool=new Set(traffic(sim))
  sim.rules.traffic=0
  sim.population.refresh(true)
  assert.equal(traffic(sim).length,0)
  sim.rules.traffic=1
  sim.population.refresh(true)
  assert.ok(traffic(sim).some(v=>pool.has(v)))
  assert.ok(traffic(sim).every(v=>!v.hidden))
})

test('A lunch restores free sprint temporarily, even when starting exhausted',()=>{
  const sim=noTraffic()
  sim.rules.unlimited=false
  sim.moveTo(null,{x:2260,z:310,dir:0})
  const p=sim.player,input={gas:1,sprint:true}
  p.stamina=0
  step(sim,.25,input)
  assert.equal(p.action,'walk')
  p.sprintMeal=180
  step(sim,2,input)
  assert.equal(p.action,'run')
  assert.ok(Math.abs(p.sprintMeal-178)<.01)
  assert.ok(p.stamina>.23)
  step(sim,2,input)
  const before=p.stamina
  p.sprintMeal=.15
  step(sim,2,input)
  assert.equal(p.sprintMeal,0)
  assert.ok(p.stamina<before)
})
