import test from 'node:test'
import assert from 'node:assert/strict'
import {game,step} from './fixture.js'
import {VEHICLES,doorSpec} from '../src/assets/vehicles.js'
import {boardingPose} from '../src/game/boarding.js'
import {Camera,trafficSweep} from '../src/game/camera.js'
import {fresh,normalize} from '../src/game/profile.js'
import {distance} from '../src/core/math.js'
import {spawnVehicle} from '../src/game/vehicles.js'
const noTraffic={people:0,traffic:0,autoCam:true,shake:32,fov:66}
const load=(save,mode='story')=>game(normalize(JSON.parse(JSON.stringify(save)),mode),noTraffic)
const place=key=>key==='jet'?{x:-335,z:906,dir:0}:key==='heli'?{x:2055,z:-62,dir:0}:{x:245,z:716,dir:-Math.PI/2}

test('Door sequences are finite and visibly swing in both directions, for every vehicle and camera mode',()=>{
 for(const first of [true,false]){
   const sim=game('sandbox',noTraffic)
   const camera=new Camera(sim.cfg)
   for(const key of Object.keys(VEHICLES)){
     sim.moveTo(key,place(key))
     const car=sim.vehicle
     sim.first=first
     camera.reset(sim)
     for(const leaving of [true,false]){
        const previous=camera.calculate(sim,1/60)
        assert.equal(previous.first,first)
        assert.ok(sim.useVehicle(),key)
        let peak=0,count=0
        while(sim.transfer&&count++<200){
          const t=sim.transfer
          const p=boardingPose(t,sim.player)
          const cam=camera.calculate(sim,1/60)
          assert.equal(cam.first,false)
          assert.ok([p.x,p.y,p.z,p.dir,p.phase,...cam.eye,...cam.target,cam.fov].every(Number.isFinite),key)
          assert.ok(t.open>=0&&t.open<=1)
          peak=Math.max(peak,t.open)
          step(sim,1/60)
        }
        assert.ok(peak>.98)
        assert.ok(!sim.transfer,key)
        assert.equal(sim.driving,!leaving)
        camera.finishTransfer(sim)
        if(leaving)assert.equal(sim.closest,car)
        else assert.equal(sim.vehicle,car)
        step(sim,.16)
     }
   }
 }
})

test('Autostop works forward and in reverse, preserves steering and can be cancelled',()=>{
 for(const direction of [1,-1]){
   const sim=game('sandbox',noTraffic)
   const car=sim.vehicle
   step(sim,2,{gas:direction})
   const start=Math.abs(car.speed)
   assert.ok(start>5)
   sim.useVehicle()
   assert.equal(sim.stopping,car)
   step(sim,.23,{turn:.17,gas:direction})
   assert.ok(Math.abs(car.steer)>.02)
   assert.ok(Math.abs(car.speed)<start)
   sim.useVehicle()
   assert.equal(sim.stopping,null)
   assert.equal(sim.vehicle,car)
   sim.useVehicle()
   for(let i=0;i<320&&sim.driving;i++){
     step(sim,1/60,{gas:direction})
     assert.ok(car.speed*direction>-.3)
   }
   assert.equal(sim.vehicle,null)
   assert.equal(car.speed,0)
   assert.equal(sim.lastRide,car)
 }
})

test('A parked car survives an on-foot save and can be re-entered, including after walking away',()=>{
 const sim=game('story',noTraffic),car=sim.vehicle
 sim.modify('comet','paint',0x3394ee)
 car.damage=.35;car.nitro=.43
 const before=sim.snapshot()
 assert.equal(before.parked,null)
 sim.useVehicle();step(sim,2)
 const parked=sim.snapshot()
 assert.equal(parked.spawn.driving,false)
 const restored=load(parked)
 assert.equal(restored.vehicle,null)
 assert.equal(restored.lastRide?.key,'comet')
 assert.equal(restored.closest,restored.lastRide)
 assert.equal(restored.lastRide.paint,0x3394ee)
 assert.equal(restored.lastRide.damage,.35)
 assert.equal(restored.lastRide.nitro,.43)
 assert.ok(distance(car,restored.lastRide)<.001)
 step(restored,10,{yaw:Math.PI*.5,gas:1})
 assert.ok(distance(restored.focus,restored.lastRide)>18)
 const again=load(restored.snapshot())
 assert.equal(again.closest,null)
 assert.ok(distance(again.lastRide,car)<.001)
 restored.useVehicle()
 assert.equal(restored.vehicle,null)
 const nearby=load(parked)
 nearby.useVehicle();step(nearby,2)
 assert.equal(nearby.vehicle,nearby.lastRide)
 assert.equal(nearby.snapshot().parked,null)
 assert.equal(nearby.jobs.task.id,'story-0')
 assert.equal(nearby.vehicles.filter(v=>v.owner==='player'&&v.key==='comet').length,1)
})

test('A blocked door sends the driver to the other side and two blocked sides keep the car parked',()=>{
 const sim=game('sandbox',noTraffic)
 const v=sim.vehicle
 const block=side=>spawnVehicle('van',{x:v.x,y:v.y,z:v.z-2.45*side,dir:v.dir})
 sim.vehicles.push(block(-1))
 sim.useVehicle()
 assert.equal(sim.transfer.side,1)
 step(sim,1.8)
 assert.ok(sim.focus.z<v.z)
 assert.equal(sim.closest,v)
 sim.useVehicle();step(sim,1.8)
 assert.equal(sim.vehicle,v)
 sim.vehicles.push(block(1))
 assert.equal(sim.useVehicle(),false)
 assert.equal(sim.transfer,null)
 assert.equal(sim.vehicle,v)
})

test('Changing vehicles, recovering, and accessible reduced motion never leave a door hanging',()=>{
 const s=game('sandbox',noTraffic)
 s.useVehicle();step(s,.33)
 assert.ok(s.transfer.open>.5)
 s.recover()
 assert.equal(s.transfer,null)
 s.useVehicle();step(s,.23)
 s.moveTo('moto',place('moto'))
 assert.equal(s.transfer,null)
 s.cfg.reduced=true
 s.useVehicle()
 assert.equal(s.transfer,null)
 assert.equal(s.driving,false)
 s.useVehicle()
 assert.equal(s.driving,true)
 assert.equal(s.vehicle.key,'moto')
})

test('Old profiles still load and invalid parked vehicle fields are bounded',()=>{
 const s=fresh()
 delete s.parked
 assert.equal(normalize(s,'story').parked,null)
 s.spawn.driving=false
 s.parked={key:'ghost',x:3,z:2}
 assert.equal(normalize(s,'story').parked,null)
 Object.assign(s.parked,{key:'hatch',owner:'law',damage:7,kit:-8,nitro:-1,paint:Infinity})
 const p=normalize(s,'story').parked
 assert.equal(p.owner,'loan')
 assert.equal(p.damage,1)
 assert.equal(p.kit,0)
 assert.equal(p.nitro,0)
 assert.ok(Number.isFinite(p.paint))
})

test('A third person camera cannot sit inside the bonnet of a parked car',()=>{
 const s=game('sandbox',noTraffic)
 const car=s.vehicle
 s.enterExit()
 const p=s.player
 const cam=new Camera(s.cfg)
 cam.reset(s)
 const start=[p.x,p.y+1.35,p.z]
 for(let i=0;i<72;i++){
   cam.yaw=Math.PI*i/36
   cam.pitch=-.03
   const c=cam.calculate(s,.07)
   assert.ok(c.first||trafficSweep(s,start,c.eye)>.999)
 }
 assert.ok(trafficSweep(s,start,[car.x,car.y+.6,car.z])<.9)
 assert.ok(doorSpec(car.key))
})


test('Loan cars retain damage, nitro, lamps and colors while driving without being added to the garage',()=>{
 const sim=game('story',noTraffic)
 sim.jobs.stop()
 assert.ok(sim.jobs.start('work-0'))
 assert.equal(sim.vehicle.owner,'loan')
 Object.assign(sim.vehicle,{damage:.37,nitro:.58,headlights:2,paint:0xc0ffee})
 sim.jobs.live.damage=.44
 const restored=load(sim.snapshot())
 assert.equal(restored.vehicle.key,'cab')
 assert.equal(restored.vehicle.owner,'loan')
 assert.equal(restored.vehicle.nitro,.58)
 assert.equal(restored.vehicle.damage,.37)
 assert.equal(restored.vehicle.headlights,2)
 assert.equal(restored.vehicle.paint,0xc0ffee)
 assert.equal(restored.save.garage.cab,undefined)
 assert.equal(restored.jobs.live.damage,.44)
})
test('Borrowing a matching model does not repaint or repair an owned car through a save',()=>{
 const sim=game('story',noTraffic)
 sim.save.garage.comet.damage=.48
 sim.vehicle.owner='borrowed'
 Object.assign(sim.vehicle,{paint:0x174471,damage:.9})
 const restored=load(sim.snapshot())
 assert.equal(restored.vehicle.owner,'borrowed')
 assert.equal(restored.vehicle.paint,0x174471)
 assert.equal(restored.vehicle.damage,.9)
 assert.notEqual(restored.save.garage.comet.paint,restored.vehicle.paint)
 assert.equal(restored.save.garage.comet.damage,.48)
})

