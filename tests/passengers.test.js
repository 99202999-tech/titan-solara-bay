import test from 'node:test'
import assert from 'node:assert/strict'
import {game,step} from './fixture.js'
import {restingInput} from '../src/game/game.js'
import {tickPassengers} from '../src/game/passengers.js'
import {workSites} from '../src/game/catalog.js'
import {crew} from '../src/game/story.js'
import {normalize} from '../src/game/profile.js'
import {place,spawnVehicle} from '../src/game/vehicles.js'
import {doorSpec,VEHICLES} from '../src/assets/vehicles.js'
import {apply,distance,localPoint,transform} from '../src/core/math.js'
import {Mesh,MAT,STRIDE} from '../src/core/mesh.js'
import {BLEND} from '../src/render/batch.js'
import {drawPassenger,passengerShell} from '../src/render/passengers.js'

const empty={traffic:0,people:0}
function begin(id,options={}){
  const sim=game('sandbox',{...empty,...options})
  assert.ok(sim.jobs.start(id))
  step(sim,.04)
  return sim
}
function park(sim,x=sim.jobs.stage.x,z=sim.jobs.stage.z,dir=Math.PI/2){
  place(sim.vehicle,{x,z,y:sim.floorAt(x,z),dir})
}
function reload(sim){
  return game(normalize(JSON.parse(JSON.stringify(sim.snapshot())),'sandbox'),empty)
}
function onVerge(sim,p){
  const road=sim.roads.nearest(p.x,p.z,24)
  assert.ok(road.dist>road.e.half+.7,'A waiting rider must be off the carriageway')
  assert.ok(p.y>0&&Math.abs(sim.floorAt(p.x,p.z)-p.y)<.03,'Both feet are on dry ground')
  assert.equal(sim.walls.circle(p.x,p.z,p.y,.36,1.72),null)
  assert.ok(sim.plan.signals.every(post=>distance(p,post)>.73),'A rider must clear signal posts')
}
function inSeat(sim,car=sim.vehicle){
  const {actor,mount}=sim.passenger
  assert.equal(actor.action,'sit')
  assert.equal(sim.passenger.car,car)
  assert.equal(sim.passenger.panel,null)
  const root=transform(car.x,car.y+car.bounce,car.z,car.pitch,-car.dir,car.roll)
  const seat=apply(root,doorSpec(car.key,1).seat)
  for(const [i,n] of [actor.x,actor.y,actor.z].entries()){
    assert.ok(Math.abs(seat[i]-n)<.001,'The right seat must follow chassis movement')
    assert.equal(n,mount[i+12])
  }
}

test('Both ends of all sixteen city fares use safe curbs, independent of traffic density',()=>{
  const sim=begin('work-0')
  const template=sim.jobs.live
  for(let i=0;i<workSites.length;i++){
    const steps=[i,(i+1)%workSites.length].map(k=>({type:'stop',x:workSites[k][0],z:workSites[k][1]}))
    sim.jobs.live={...template,job:{...template.job,steps}}
    tickPassengers(sim,0)
    const {from,to,actor}=sim.passenger
    assert.equal(distance(actor,from),0)
    for(const [n,p] of [from,to].entries()){
      onVerge(sim,p)
      assert.ok(distance(p,steps[n])<17,'The curb must belong to this intersection')
    }
  }
})

for(const [id,hz] of [['work-0',30],['story-4',60],['story-9',30]]){
  test(`${id} has a silent pickup and real drop-off at ${hz} Hz`,()=>{
    const sim=begin(id),r=sim.passenger,v=sim.vehicle,shape=VEHICLES[v.key]
    onVerge(sim,r.from);onVerge(sim,r.to)
    if(id==='story-9')assert.equal(r.actor.style,crew.skye.style)
    if(id==='story-4')assert.ok(r.from.x> -840&&r.from.z<480,'The electrician waits on the Hotel Mirage corner')
    park(sim)
    const seen=new Set()
    const sample=()=>{
      sim.update(restingInput,1/hz)
      const a=r.actor
      seen.add(a.action)
      assert.ok(Number.isFinite(a.x+a.y+a.z+a.phase+a.dir))
      if(r.panel?.open>.87){
        seen.add('open-'+a.action)
        assert.equal(r.panel.side,1)
        assert.equal(r.car,v)
      }
      if(a.action==='run'||a.action==='walk'){
        const cos=Math.cos(v.dir),sin=Math.sin(v.dir),x=a.x-v.x,z=a.z-v.z
        assert.ok(Math.abs(x*cos+z*sin)>shape.width*.5+.2||
          Math.abs(z*cos-x*sin)>shape.length*.5+.2,'Walk around both bumpers')
        assert.equal(sim.walls.circle(a.x,a.z,a.ground,.24,1.65),null)
      }
    }
    for(let i=0;i<10*hz&&!seen.has('sit');i++)sample()
    inSeat(sim)
    assert.ok(seen.has('wave')&&seen.has('open-enterCar'))
    assert.ok(seen.has('walk')||seen.has('run'))
    assert.ok(!sim.events.some(e=>e.type==='board'||e.type==='sfx'&&e.data==='door'))
    while(sim.jobs.stage.type==='gate'){
      park(sim);sample();inSeat(sim)
    }
    park(sim)
    for(let i=0;i<12*hz&&(r.goal!=='drop'||r.move);i++)sample()
    assert.ok(seen.has('open-exitCar'))
    assert.equal(distance(r.actor,r.to),0)
    assert.equal(r.panel,null);assert.equal(r.actor.ground,r.actor.y)
    if(id==='work-0'){
      assert.equal(sim.save.stats.taxis,1)
      assert.ok(sim.jobs.result.payout>0)
      sim.jobs.result=null
      step(sim,.25)
      assert.equal(sim.passenger,r)
      tickPassengers(sim,17);tickPassengers(sim,.03)
      assert.equal(sim.passenger,null)
    }else if(id==='story-9'){
      assert.equal(sim.jobs.stage.type,'tune')
      assert.equal(distance(reload(sim).passenger.actor,r.to),0)
      sim.jobs.next();step(sim,.05)
      assert.equal(sim.jobs.stage.who,'skye')
      assert.equal(sim.passenger,null,'The beacon scene takes over Isa exactly once')
    }else{
      assert.equal(sim.jobs.stage.who,'teo')
      assert.ok(distance(r.to,sim.jobs.stage)>4,'Leave the harbor gate free for Teo')
    }
  })
}

test('A rider waits for crossing traffic and resumes walking without a teleport',()=>{
  const sim=begin('story-9')
  park(sim,3.5,-1530,0)
  const {actor:a}=sim.passenger
  const passing=spawnVehicle('hatch',{x:8.3,y:a.y,z:-1523,dir:0})
  passing.speed=10;passing.vz=-10
  sim.vehicles.push(passing)
  sim.jobs.next()
  let waited=false,entered=false
  for(let i=0;i<180;i++){
    const prev={x:a.x,z:a.z}
    passing.z-=10/30
    sim.time+=1/30
    tickPassengers(sim,1/30)
    if(a.action==='enterCar')entered=true
    if(a.action==='look'&&distance(prev,a)<.01)waited=true
    assert.ok(distance(prev,a)<.29,'The rider should not advance through a passing car')
    if(Math.abs(passing.z-a.z)<VEHICLES.hatch.length*.5){
      assert.ok(Math.abs(passing.x-a.x)>VEHICLES.hatch.width*.5+.2)
    }
  }
  assert.ok(waited&&entered)
  inSeat(sim)
})

test('A loan car and its passenger survive a story checkpoint without unlocking the car',()=>{
  const sim=game('story',empty)
  sim.save.story=4
  assert.ok(sim.jobs.start('story-4'))
  step(sim,.04)
  park(sim,-832.4,471.5,-Math.PI/2)
  step(sim,.76)
  sim.vehicle.damage=.14;sim.jobs.hit(.14)
  const loaded=game(normalize(JSON.parse(JSON.stringify(sim.snapshot())),'story'),empty)
  assert.equal(loaded.vehicle.owner,'loan')
  assert.equal(loaded.vehicle.damage,.14)
  assert.equal(loaded.save.garage.cab,undefined)
  assert.ok(loaded.passenger.electrician)
  inSeat(loaded)
})

test('A damaged cab carries the same passenger through a moving save, an F exit, a parked save and re-entry',()=>{
  const sim=begin('work-0')
  const style=sim.passenger.actor.style
  park(sim)
  step(sim,.68)
  assert.ok(sim.passenger.move)
  step(sim,.55,{gas:1})
  assert.ok(sim.vehicle.speed>1,'The rider cannot hold the accelerator')
  inSeat(sim)
  sim.vehicle.damage=.27;sim.jobs.hit(.27)
  Object.assign(sim.vehicle,{pitch:.12,roll:-.08,bounce:.049})
  tickPassengers(sim,1/30)
  assert.ok(sim.passenger.lean>.04,'The rider braces on impact')
  inSeat(sim)
  const loaded=reload(sim)
  assert.equal(loaded.passenger.actor.style,style)
  assert.deepEqual(loaded.jobs.stage,sim.jobs.stage)
  assert.equal(loaded.vehicle.damage,.27)
  assert.equal(loaded.jobs.live.damage,.27)
  inSeat(loaded)
  assert.ok(loaded.useVehicle())
  step(loaded,1.6)
  assert.equal(loaded.vehicle,null)
  inSeat(loaded,loaded.lastRide)
  const parked=reload(loaded)
  inSeat(parked,parked.lastRide)
  assert.equal(parked.lastRide.damage,.27)
  assert.equal(parked.passenger.actor.style,style)
  assert.ok(parked.useVehicle());step(parked,1.7)
  inSeat(parked)
  parked.recover(true);step(parked,.07)
  inSeat(parked)
  parked.jobs.hit(1);step(parked,.1)
  assert.ok(parked.jobs.result.failed)
  assert.equal(parked.passenger,null)
})

test('A blocked door and reduced motion skip boarding without blocking the route',()=>{
  for(const reduced of [true,false]){
    const sim=begin('story-4',{reduced})
    park(sim,-844,468.35,Math.PI)
    if(!reduced){
      const car=sim.vehicle,p=localPoint(car,2.38,0)
      sim.vehicles.push(spawnVehicle('van',{...p,y:car.y,dir:car.dir}))
    }
    step(sim,.8)
    inSeat(sim)
    assert.equal(sim.jobs.stage.type,'gate')
    sim.jobs.stop();step(sim,.05)
    assert.equal(sim.passenger,null)
    assert.ok(sim.jobs.start('work-1'));step(sim,.05)
    assert.equal(sim.passenger,null)
  }
})

test('Only the panes become translucent, with a matching damage pass and cached geometry',()=>{
  for(const key of ['cab','dune']){
    const cache=new Map(),draws=[]
    const models={cache,r:{atmo:{horizon:[1,.8,.65],zenith:[.6,.7,.9],rain:.74},
      batch:{instance(...args){draws.push(args)}}},
      get(id,make){
        if(!cache.has(id)){const m=new Mesh();make(m);cache.set(id,m)}
        return cache.get(id)
      }}
    const v={key,damage:.24},root=transform(),shell=passengerShell(models,v,root,0,-1)
    assert.equal(shell,passengerShell(models,v,root,0,-1))
    assert.equal(cache.size,2)
    const [panes,base,pass,,,damage]=draws[0]
    assert.equal(base,root);assert.equal(pass,BLEND)
    assert.equal(damage,v.damage*.89)
    assert.ok(panes.length>300&&panes.length<3000)
    for(let i=0;i<panes.length;i++)assert.equal(panes.b[panes.indices[i]*STRIDE+19],49)
    let mirrors=0
    for(let i=0;i<shell.length;i++){
      const n=shell.indices[i]*STRIDE
      if(shell.b[n+19]===MAT.GLASS){assert.ok(shell.b[n+16]>64);mirrors++}
    }
    assert.ok(mirrors>0)
    drawPassenger(models,{actor:{x:0,y:0,z:100}},{eye:[0,0,0]})
    drawPassenger(models,{}, {film:{},eye:[0,0,0]})
    assert.equal(draws.length,2,'Skip distant and cinematic duplicates')
  }
})
