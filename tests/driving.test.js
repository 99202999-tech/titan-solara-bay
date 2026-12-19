import test from 'node:test'
import assert from 'node:assert/strict'
import {game,step} from './fixture.js'
import {autoDriver} from './autodriver.js'
import {restingInput} from '../src/game/game.js'
import {GARAGE,topSpeed,spawnVehicle} from '../src/game/vehicles.js'
import {VEHICLES} from '../src/assets/vehicles.js'
import {distance,heading,angle,clamp,random} from '../src/core/math.js'
import {rampSpots} from '../src/world/plan.js'
import {MAX} from '../src/world/geo.js'
import {PRESETS} from '../src/core/config.js'

// Use the actual terrain, obstacles, parked vehicles, job rules and simulation
// loop. Disable random traffic and pedestrians for repeatable measurements.
const quiet={traffic:0,people:0}
const runway={x:2290,z:545,dir:0}
const openRoad={x:1440,z:120,dir:-Math.PI/2}
const forward={...restingInput,gas:1}
const landKeys=Object.keys(GARAGE).filter(key=>VEHICLES[key].wheels.length)
function roadTest(key='comet',where=runway){
 const s=game('sandbox',quiet)
 Object.assign(s.rules,{police:false,damage:1,unlimited:false})
 s.moveTo(key,where)
 return s
}
function until(s,limit,input,done,hz=60){
 for(let i=0;i<Math.ceil(limit*hz)&&!done();i++){
   const controls=typeof input==='function'?input():{...restingInput,...input}
   s.update(controls,1/hz)
 }
 const v=s.focus
 assert.ok(done(),[s.jobs.task?.id||v.key,'timeout',limit,'s at',v.x,v.y,v.z,'speed',v.speed].join(' '))
}
function upgrade(s,field){
 for(let i=0;i<3;i++)assert.equal(s.modify(s.vehicle.key,field),true)
 assert.equal(s.modify(s.vehicle.key,field),false)
}
function finite(v){
 for(const k of ['x','y','z','vx','vy','vz','dir','speed','side','pitch','roll','bounce','odometer','rpm']){
   assert.ok(Number.isFinite(v[k]),v.key+' '+k)
 }
 assert.ok(v.rpm>=0&&v.rpm<=1)
 assert.ok(v.damage>=0&&v.damage<=1)
 assert.ok(v.nitro>=0&&v.nitro<=1)
}

test('Stock vehicles reach rated speeds through every forward gear without nitro',()=>{
 for(const key of landKeys){
   const s=roadTest(key,openRoad),v=s.vehicle
   const gears=new Set()
   const target=GARAGE[key].kmh/3.6
   until(s,34,()=>{
      gears.add(v.gear)
      return forward
   },()=>v.speed>=target*.995)
   assert.deepEqual([...gears],v.kind==='truck'?[1,2,3,4,5]:[1,2,3,4,5,6],key)
   assert.ok(v.speed<=target+.02,key)
   assert.equal(v.damage,0,key)
   assert.equal(v.nitro,1,key)
   assert.ok(v.odometer>100,key)
   finite(v)
 }
})
test('Wet stopping, tyre grip and heavy vehicle braking from 100 km/h',()=>{
 function brake(key,wet,grip){
   const s=roadTest(key),v=s.vehicle
   if(wet)s.weather.change('storm',true)
   if(grip)upgrade(s,'grip')
   until(s,18,forward,()=>v.speed*3.6>=100)
   const start={x:v.x,z:v.z}
   until(s,8,{gas:-1},()=>v.speed<=0)
   assert.equal(v.damage,0)
   return distance(start,v)
 }
 const dry=brake('comet',false,false)
 const wet=brake('comet',true,false)
 assert.ok(dry>25&&dry<37)
 assert.ok(wet>dry*1.14)
 assert.ok(brake('comet',true,true)<wet*.9)
 assert.ok(brake('freight',false,false)>dry*1.5)
})
test('Analog throttle, reverse steering and stationary handbrake',()=>{
 const s=roadTest(),v=s.vehicle
 step(s,2,{gas:.33})
 const gentle=v.speed
 s.moveTo('comet',runway)
 step(s,2,{gas:1})
 assert.ok(s.vehicle.speed>gentle*2)
 step(s,3,{jump:true})
 assert.ok(Math.abs(s.vehicle.speed)<.01)
 step(s,1.5,{gas:-1,turn:1})
 assert.equal(s.vehicle.gear,-1)
 assert.ok(s.vehicle.speed< -2&&s.vehicle.speed>=-13)
 assert.ok(s.vehicle.dir<-.3)
 step(s,2,{jump:true})
 assert.equal(s.vehicle.speed,0)
 assert.equal(s.vehicle.brake,true)
})
test('Steering scales with speed and the motorcycle leans into the turn',()=>{
 for(const key of ['comet','moto','van']){
   const s=roadTest(key)
   step(s,1.75,{gas:1})
   step(s,1,{turn:1,gas:1})
   const v=s.vehicle
   assert.ok(v.x>runway.x+2&&v.dir>.45&&v.dir<1.6,key)
   assert.ok(key==='moto'?v.roll<-.2:v.roll>.02,key)
   assert.ok(v.wheelAngle>0&&v.wheelAngle<=.5,key)
   assert.equal(v.suspension.length,VEHICLES[key].wheels.length)
   if(key!=='moto')assert.ok(v.suspension[0]>v.suspension[1])
   const steeringLock=v.wheelAngle/v.steer
   s.moveTo(key,runway)
   step(s,6,{gas:1})
   step(s,.1,{turn:1,gas:1})
   assert.ok(s.vehicle.wheelAngle/s.vehicle.steer<steeringLock)
   step(s,.9,{gas:1})
   const high=s.vehicle
   assert.ok(high.dir>0&&high.dir<.11,key)
   assert.ok(high.x>runway.x+.25&&high.x<runway.x+3,key)
   assert.ok(high.slip<.2,key)
   finite(high)
 }
})
test('Engine and nitro upgrades affect acceleration, duration and recovery on land, water and in flight',()=>{
 for(const [key,p] of [['comet',runway],['jet',{x:0,z:1100,dir:Math.PI/2}],['heli',{x:2055,z:-62,y:65}]]){
   const base=roadTest(key,p),tuned=roadTest(key,p)
   upgrade(tuned,'engine')
   upgrade(tuned,'boost')
   assert.ok(topSpeed(tuned.vehicle)>topSpeed(base.vehicle)*1.12)
   for(const s of [base,tuned])step(s,1.2,{gas:1})
   assert.ok(tuned.vehicle.speed>base.vehicle.speed,key)
   for(const s of [base,tuned])step(s,4.2,{gas:1,sprint:true})
   assert.equal(base.vehicle.boosting,false,key)
   assert.ok(base.vehicle.boostLock>0,key)
   assert.equal(tuned.vehicle.boosting,true,key)
   const a=base.vehicle.nitro,b=tuned.vehicle.nitro
   for(const s of [base,tuned])step(s,1)
   assert.ok(tuned.vehicle.nitro-b>base.vehicle.nitro-a,key)
   base.rules.unlimited=true
   step(base,.3,{gas:1,sprint:true})
   assert.equal(base.vehicle.boosting,true,key)
   assert.equal(base.vehicle.nitro,1,key)
 }
})
test('Drifting needs actual lateral motion. Holding the handbrake in a straight line earns nothing',()=>{
 const s=game('story',quiet)
 s.jobs.start('skill-0')
 step(s,2,{gas:1})
 step(s,3,{gas:1,jump:true})
 step(s,.5)
 assert.equal(s.jobs.live.progress,0)
 assert.equal(s.save.stats.drift,0)
})
test('All three drift challenges can be banked by releasing the handbrake after a controlled slide',()=>{
 for(let i=0;i<3;i++){
   const s=game('story',quiet)
   s.jobs.start('skill-'+i)
   const v=s.vehicle
   step(s,1.4,{gas:1})
   until(s,55,{gas:1,jump:true,turn:1},()=>!s.jobs.active||s.jobs.live.drift+s.jobs.live.progress>=s.jobs.task.target+3)
   assert.ok(v.slip>.28&&Math.abs(v.side)>2)
   until(s,3,{},()=>!s.jobs.active)
   assert.ok(s.jobs.result&&!s.jobs.result.failed)
   assert.equal(v.damage,0)
 }
})
test('Both speed challenges, with and without a nitro launch',()=>{
 for(const id of ['skill-3','skill-4']){
   const times=[]
   for(const sprint of [false,true]){
     const s=game('story',quiet)
     s.jobs.start(id)
     until(s,24,{gas:1,sprint},()=>!s.jobs.active)
     assert.ok(!s.jobs.result.failed)
     assert.ok(s.vehicle.speed*3.6>=s.jobs.result.job.target)
     times.push(s.jobs.result.time)
   }
   assert.ok(times[1]<times[0])
 }
})
test('Both ramp takeoffs, ballistic travel, suspension compression and recovery at 30, 60 and 120 Hz',()=>{
 for(const id of ['skill-5','skill-6']){
   const distances=[]
   for(const hz of [30,60,120]){
     const s=game('story',quiet)
     s.jobs.start(id)
     const v=s.vehicle
     const target=s.jobs.task.target
     until(s,12,forward,()=>v.air>.15,hz)
     assert.ok(v.vy>0)
     const velocity=v.speed
     step(s,.25,{gas:1,turn:1,sprint:true},hz)
     assert.ok(Math.abs(v.speed-velocity)<.01)
     assert.ok(v.y-v.ground>1)
     assert.ok(v.suspension.every(h=>h<0))
     assert.equal(v.boosting,false)
     let distance=0
     until(s,5,()=>{
       distance=Math.max(distance,v.airDistance)
       return forward
     },()=>!s.jobs.active,hz)
     assert.ok(!s.jobs.result.failed&&distance>=target)
     distances.push(distance)
     assert.equal(v.airDistance,0)
     assert.equal(s.save.stats.jumps,1)
     assert.ok(v.bounce<0)
     assert.equal(v.damage,0)
     step(s,1,{jump:true},hz)
     assert.ok(Math.abs(v.bounce)<.003)
     assert.ok(v.suspension.every(h=>Number.isFinite(h)&&Math.abs(h)<=.16))
   }
   assert.ok(Math.max(...distances)-Math.min(...distances)<2.1)
 }
})
test('Reduced sandbox gravity increases hang time. Reset clears a jump in progress',()=>{
 const s=roadTest('dune')
 function jump(gravity){
   s.rules.gravity=gravity
   s.jobs.start('skill-5')
   until(s,14,forward,()=>!s.jobs.active)
   assert.ok(!s.jobs.result.failed)
   return s.save.stats.airtime
 }
 const normal=jump(1)
 assert.ok(jump(.55)>normal*1.45)
 s.jobs.start('skill-5')
 until(s,11,forward,()=>s.vehicle.air>.25)
 s.recover()
 const v=s.vehicle
 assert.equal(v.air+v.airDistance+Math.abs(v.bounce)+Math.abs(v.vy),0)
 assert.equal(v.y,v.ground)
})
test('Building impact reflects the vehicle, persists damage and respects reinforcement and repairs',()=>{
 function impact(key,armor){
   const s=roadTest(key,{x:33,z:480,dir:0}),v=s.vehicle
   if(armor)upgrade(s,'armor')
   const hit=s.walls.trace([v.x,v.y+.75,v.z],[v.x,v.y+.75,v.z-100],0,true).hit
   assert.equal(hit.kind,'building')
   until(s,8,{gas:1,sprint:true},()=>v.damage>0,30)
   assert.ok(v.z>=hit.z+hit.d+VEHICLES[key].length*.5-.05)
   assert.ok(v.speed<0)
   assert.equal(s.save.stats.crashes,1)
   const loss=v.damage
   assert.equal(s.save.garage[key].damage,loss)
   assert.equal(s.modify(key,'damage',0),true)
   assert.equal(v.damage,0)
   return loss
 }
 const normal=impact('comet',false)
 assert.ok(impact('comet',true)<normal*.55)
 assert.ok(impact('moto',false)>.1)
})
test('A parked heavy truck resists impact more than a motorcycle. Damage rules apply to both bodies',()=>{
 function impact(other,damage){
   const s=roadTest(),v=s.vehicle
   s.rules.damage=damage
   const o=spawnVehicle(other,{x:v.x,y:v.y,z:v.z-44})
   s.vehicles.push(o)
   until(s,6,forward,()=>o.speed>0)
   assert.ok(o.speed>v.speed)
   assert.ok(o.z<v.z)
   return {v,o}
 }
 const heavy=impact('freight',1),light=impact('moto',1)
 assert.ok(heavy.v.speed<light.v.speed)
 assert.ok(heavy.v.damage>light.v.damage)
 assert.ok(heavy.o.damage<light.o.damage)
 const free=impact('freight',0)
 assert.equal(free.v.damage+free.o.damage,0)
})
test('Tunnel lighting follows the lower road. A bridge crossing stays on the deck in both directions',()=>{
 for(const dir of [-Math.PI/2,Math.PI/2]){
   const s=roadTest('comet',{x:dir<0?-850:-1990,z:120,dir})
   const v=s.vehicle
   let high=0
   until(s,30,()=>{
     high=Math.max(high,v.y)
     return forward
   },()=>dir<0?v.x< -1980:v.x> -890)
   assert.ok(high>23&&high<26)
   assert.equal(v.damage,0)
   assert.equal(s.save.stats.jumps,0)
 }
 const s=roadTest('saloon',{x:0,z:-1440,dir:0}),v=s.vehicle
 s.weather.hour=12
 until(s,16,forward,()=>v.z< -1900)
 assert.equal(v.light,true)
 assert.ok(v.y<s.terrain.at(v.x,v.z)-10)
 until(s,16,forward,()=>v.z< -2380)
 assert.equal(v.light,false)
 assert.equal(v.damage,0)
})
test('A vehicle driven into the sea is recovered to a dry road',()=>{
 const s=roadTest('dune',{x:455,z:760,dir:Math.PI})
 until(s,8,forward,()=>s.vehicle.sinking>.25)
 assert.ok(s.vehicle.y<0)
 until(s,3,{},()=>s.recoveryTime>=0)
 assert.equal(s.vehicle.sinking,0)
 assert.equal(s.vehicle.y,s.vehicle.ground)
 assert.ok(s.vehicle.y>0)
 assert.equal(s.vehicle.speed,0)
})
test('The boat stops at the beach, can back away, and prioritises water braking over boost',()=>{
 const s=roadTest('jet',{x:100,z:925,dir:0}),v=s.vehicle
 until(s,9,forward,()=>v.damage>0)
 assert.ok(s.terrain.at(v.x,v.z)<-.17&&v.speed<0)
 const bank=v.z
 step(s,2.4,{gas:-1})
 assert.ok(v.z>bank+10&&v.gear===-1)
 step(s,1.4,{jump:true,sprint:true,gas:1})
 assert.ok(Math.abs(v.speed)<.01)
 assert.equal(v.boosting,false)
 assert.equal(v.nitro,1)
 assert.ok(Math.abs(v.y)<.2)
 const still=v.y
 step(s,.3)
 assert.notEqual(v.y,still)
 finite(v)
})
test('Helicopter spin-up, hover, gentle landing and rotor rundown. A fast dive damages the skids',()=>{
 for(const dive of [false,true]){
   const s=roadTest('heli',{x:2055,z:-62}),v=s.vehicle
   step(s,4,{lift:1})
   assert.equal(v.rotorSpeed,1)
   assert.ok(v.y-v.ground>60)
   step(s,1.7)
   assert.ok(Math.abs(v.vy)<.12)
   step(s,7,{lift:-1,gas:dive?1:0})
   assert.equal(v.y,v.ground)
   assert.equal(v.vy,0)
   assert.equal(v.damage>0,dive)
   if(!dive){
     s.enterExit()
     assert.equal(s.vehicle,null)
     step(s,4.2)
     assert.ok(v.rotorSpeed<.002)
   }
   finite(v)
 }
})
test('The airlift job can be flown and landed on its assigned pad with regular controls',()=>{
 const s=game('story',quiet)
 s.jobs.start('work-3')
 const v=s.vehicle,st=s.jobs.stage
 until(s,s.jobs.task.limit,()=>{
   const d=distance(v,st),error=angle(heading(v,st)-v.dir)
   const height=d>400?176:d*.46
   const dy=height-v.y-v.vy*.23
   return {...restingInput,turn:d<3?0:clamp(error*1.67,-1,1),
     gas:v.y<35&&d>30||Math.abs(error)>.65?0:clamp(d/175),
     lift:Math.abs(dy)<.75?0:Math.sign(dy),jump:d<6}
 },()=>!s.jobs.active)
 assert.ok(!s.jobs.result.failed)
 assert.ok(distance(v,st)<st.radius)
 assert.equal(v.y,v.ground)
 assert.equal(v.damage,0)
})
test('Complete the entire road, trail, water and air race calendar with player controls',async t=>{
 const seed=game('story',quiet)
 const races=seed.jobs.list.filter(job=>job.race)
 assert.ok(races.length>=32)
 for(const job of races){
   await t.test(job.id+' · '+job.title,()=>{
     const s=game('story',quiet)
     assert.equal(s.jobs.start(job.id),true)
     const driver=autoDriver(s)
     until(s,job.limit+5,driver,()=>!s.jobs.active,30)
     const result=s.jobs.result
     assert.ok(!result.failed,result.reason)
     assert.ok(result.time>0&&result.time<=job.limit)
     assert.equal(result.medal,3)
     assert.equal(s.save.stats.races,1)
     assert.ok(s.recoveryTime<0,'The car required recovery')
     finite(s.vehicle)
   })
 }
})
test('Every marked ramp has an open approach and landing area',()=>{
 for(const [x,z,r] of rampSpots){
   const dx=Math.sin(r),dz=Math.cos(r)
   const s=roadTest('dune',{x:x-44*dx,z:z-44*dz,dir:Math.atan2(dx,-dz)})
   until(s,9,forward,()=>s.save.stats.jumps===1)
   const v=s.vehicle
   assert.equal(v.damage,0,[x,z].join(','))
   assert.ok((v.x-x)*dx+(v.z-z)*dz>10)
 }
})
test('Rising under Puente del Sol contacts the underside instead of crossing the road deck',()=>{
 const s=roadTest('heli',{x:-1300,z:153,dir:0,y:6}),v=s.vehicle
 until(s,6,{gas:.25},()=>v.z<124)
 step(s,1.5,{jump:true})
 const ceiling=s.walls.trace([v.x,v.y+2.6,v.z],[v.x,80,v.z],0,true).hit
 assert.equal(ceiling.kind,'deck')
 step(s,1.4,{lift:1})
 assert.ok(v.damage>0)
 assert.ok(v.y+VEHICLES.heli.height<ceiling.bottom)
 assert.ok(Math.abs(v.x+1300)<.1)
 step(s,1,{lift:-1})
 assert.ok(v.vy<0)
})

// Optional long-running test. Timings cover pure Node simulation ticks and
// exclude world generation, loading, shaders and display refresh.
if(process.env.TITAN_DRIVE_STRESS==='1')test('Variable-step storm, upgraded vehicles, dense traffic and impacts',t=>{
 const samples=[]
 let ticks=0,crashes=0,maxTraffic=0,maxPopulation=0
 for(const [index,key] of Object.keys(GARAGE).entries()){
   const s=game('sandbox',PRESETS.Ultra)
   Object.assign(s.rules,{police:false,damage:.65,traffic:1.55,people:1.4,weather:'storm'})
   s.weather.change('storm',true)
   const pos=key==='jet'?{x:0,z:1000,dir:Math.PI/2}:key==='heli'?{x:2055,z:-62,y:22,dir:-Math.PI/2}:
     {x:920,z:index%2===0?120:-240,dir:-Math.PI/2}
   s.moveTo(key,pos)
   for(const field of ['engine','boost','grip'])upgrade(s,field)
   const rng=random(index*.041+1.5)
   let turn=0
   for(let f=0;f<1350;f++){
     const dt=1/[10,15,20,30,60,15,15,10,12,10][f%10]
     if(f%30===0)turn=f<180?0:rng(-1,1)
     const u={...restingInput,gas:f%180<144?1:-1,turn,jump:f%115<25&&f>60,sprint:f%82<50,lift:f%300<140?1:-1}
     const start=performance.now()
     s.update(u,dt)
     const elapsed=performance.now()-start
     if(f>60)samples.push(elapsed)
     const v=s.vehicle
     finite(v)
     assert.ok(Math.abs(v.x)<MAX+.1&&Math.abs(v.z)<MAX+.1)
     if(f%20===0){
       maxTraffic=Math.max(maxTraffic,s.vehicles.filter(o=>o.owner==='traffic').length)
       maxPopulation=Math.max(maxPopulation,s.people.length)
       for(const o of s.vehicles)assert.ok(Number.isFinite(o.x+o.y+o.z+o.vx+o.vz+o.dir))
     }
     ticks++
   }
   crashes+=s.save.stats.crashes
 }
 samples.sort((a,b)=>a-b)
 const pct=q=>Number(samples[Math.floor(q*samples.length)].toFixed(4))
 t.diagnostic(JSON.stringify({ticks,crashes,maxTraffic,maxPopulation,samples:samples.length,medianMs:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99)}))
})
