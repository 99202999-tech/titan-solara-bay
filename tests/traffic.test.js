import test from 'node:test'
import assert from 'node:assert/strict'
import {game} from './fixture.js'
import {angle,clamp,distance,random} from '../src/core/math.js'
import {lanePoint} from '../src/game/actors.js'
import {spawnVehicle} from '../src/game/vehicles.js'
import {restingInput} from '../src/game/game.js'
import {VEHICLES} from '../src/assets/vehicles.js'

// Use the normal population, physical streets and colliders. Keep just the
// participants of each encounter instead of replenishing the whole town.
function encounter(x,z){
  const sim=game('sandbox',{traffic:4,people:3})
  const cars=sim.vehicles.filter(v=>v.owner==='traffic')
  const walkers=sim.people.filter(p=>!p.fixed)
  sim.moveTo(null,{x,z})
  sim.vehicles=[];sim.people=[];sim.population.lastSpawn=Infinity
  function driver(key,x,z,sign,speed){
    const {e,t}=sim.roads.nearest(x,z,4)
    const car=cars.shift()
    Object.assign(car,spawnVehicle(key,lanePoint(e,sign,t),'traffic'),{
      e,t,outer:false,sign,speed,pace:1,vx:e.tx*speed*sign,vz:e.tz*speed*sign,sense:0
    })
    sim.vehicles.push(car)
    return car
  }
  function walker(x,z,sign,pace){
    const p=walkers.shift()
    Object.assign(p,{x,z,y:sim.floorAt(x,z),axis:'x',lane:z,low:16,high:104,sign,
      dir:sign*Math.PI/2,pace,speed:pace,holdX:x,holdZ:z,path:null,beach:false,next:99,notice:99,rest:0})
    sim.people.push(p)
    return p
  }
  return {sim,driver,walker}
}

function takeExit(v,heading){
  const node=v.sign>0?v.e.b:v.e.a
  const exit=node.links.find(l=>Math.abs(angle(l.e.dir+(l.sign<0?Math.PI:0)-heading))<.2)
  assert.ok(exit,'The planned exit must be connected')
  const diff=angle(heading-v.dir),turn=Math.round(diff/(Math.PI*.5))
  v.plan={...exit,turn,depth:turn?node.half+1.2:0,diff,node}
  v.turn=turn
  return node
}

function advance(sim,seconds,hz,check){
  for(let i=0;i<seconds*hz;i++){
    sim.time+=1/hz;sim.frame++
    sim.population.update(1/hz)
    check?.()
  }
}

// Distance from a point to the long side or rounded end of a vehicle.
function clearance(p,v){
  const {length,width}=VEHICLES[v.key]
  const x=p.x-v.x,z=p.z-v.z,dx=Math.sin(v.dir),dz=-Math.cos(v.dir),arm=(length-width)*.5
  const f=clamp(x*dx+z*dz,-arm,arm)
  return Math.hypot(x-f*dx,z-f*dz)-width*.5
}

function bumperGap(a,b){
  const {length,width}=VEHICLES[a.key]
  const arm=(length-width)*.5
  const gap=d=>clearance({x:a.x+Math.sin(a.dir)*d,z:a.z-Math.cos(a.dir)*d},b)-width*.5
  return Math.min(gap(-arm),gap(arm))
}

for(const hz of [30,60]){
  test(`A turning follower cannot lock the intersection ahead of its own queue at ${hz} Hz`,()=>{
    const {sim,driver}=encounter(381,249)
    const rear=driver('saloon',360,219.5,1,0)
    const front=driver('hatch',360,226,1,0)
    const side=driver('moto',374,240,-1,0)
    takeExit(rear,Math.PI/2);takeExit(front,Math.PI);takeExit(side,0)
    advance(sim,12,hz,()=>{
      assert.ok(bumperGap(rear,front)>0&&bumperGap(rear,side)>0&&bumperGap(front,side)>0)
    })
    assert.ok(front.z>265,'The head of the queue should clear the junction')
    assert.ok(side.z<217,'The side street should get a turn')
    assert.ok(rear.x>380,'The follower should finish its left turn')
  })

  test(`An avenue driver stops behind the painted bar, then resumes on green at ${hz} Hz`,()=>{
    const {sim,driver}=encounter(133,13)
    const car=driver('saloon',120,-44,1,14)
    const node=takeExit(car,Math.PI)
    sim.time=(18+10.4-node.phase)%18
    advance(sim,6,hz)
    assert.ok(car.brake&&car.speed<.1)
    const front=car.z+VEHICLES[car.key].length*.5
    assert.ok(front< -10.78&&front> -11.9,'The front bumper should be within a metre of the stop bar')
    advance(sim,6,hz)
    assert.ok(car.z>16,'The car must continue when the light changes')
  })

  test(`A pedestrian waits at the curb and clears both lanes before a van turns at ${hz} Hz`,()=>{
    const {sim,driver,walker}=encounter(133,13)
    const p=walker(104.1,8.2,1,1.4)
    const car=driver('saloon',120,-42,1,14)
    const node=takeExit(car,Math.PI)
    sim.population.foot=random(0) // Take the crossing at this corner.
    sim.time=(18+.5-node.phase)%18
    advance(sim,7,hz)
    assert.ok(p.x>109&&p.x<111&&p.speed<.1,'Wait on the pavement, facing traffic')
    assert.equal(p.action,'look')
    let van,cleared=false
    advance(sim,26,hz,()=>{
      if(p.crossing&&!van){
        assert.ok(!sim.roads.isRed(node,Math.PI/2,sim.time),'Start walking during the walk interval')
        van=driver('van',98,0,1,4)
        takeExit(van,Math.PI)
      }
      if(!van)return
      if(p.x<129){
        assert.ok(!sim.roads.isRed(node,Math.PI/2,sim.time),'Allow time to reach the far curb')
        assert.ok(van.x+VEHICLES.van.length*.5<106,'Hold the right turn behind the crosswalk')
      }else cleared=true
      assert.ok(clearance(p,van)>.3)
    })
    assert.ok(cleared&&van.z>15,'Both the walker and the turning driver must get through')
  })

  test(`A driver anticipates an on-foot player sprinting across the street at ${hz} Hz`,()=>{
    const {sim,driver}=encounter(85,-8)
    const car=driver('comet',61,0,1,15)
    const node=takeExit(car,Math.PI/2)
    sim.time=(18+9.2-node.phase)%18
    const input={...restingInput,gas:1,sprint:true,yaw:Math.PI}
    let slow=car.speed
    for(let i=0;i<3.6*hz;i++){
      sim.update(input,1/hz)
      slow=Math.min(slow,car.speed)
      assert.ok(clearance(sim.player,car)>.6,'The player should clear the bumper without being pushed')
      assert.equal(sim.player.injury,0)
    }
    assert.ok(slow<10&&car.speed>12,'Brake and then recover speed')
    assert.ok(sim.player.z>7&&car.x>94)
  })

  test(`Oncoming joggers choose a side and pass a parked van on the sidewalk at ${hz} Hz`,()=>{
    const {sim,walker}=encounter(82,12)
    const a=walker(36,8.2,1,3.42),b=walker(74,8.2,-1,2.96)
    const van=spawnVehicle('van',{x:55,z:8.2,y:5.21,dir:Math.PI/2})
    sim.vehicles.push(van)
    advance(sim,13,hz,()=>{
      for(const p of [a,b]){
        assert.ok(p.z>5.6&&clearance(p,van)>.32,'Stay on the pavement and outside the vehicle')
        assert.equal(sim.walls.circle(p.x,p.z,p.y,.3,1.62),null)
      }
      assert.ok(distance(a,b)>.6)
    })
    assert.ok(a.x>67&&b.x<44,'Neither runner should get stuck against a bumper')
  })

  test(`A taxi returns to its lane only after its rear clears a parked van at ${hz} Hz`,()=>{
    const {sim,driver}=encounter(82,12)
    const cab=driver('cab',29,0,1,13)
    takeExit(cab,Math.PI/2)
    const van=spawnVehicle('van',{x:55,z:2.46,y:5.1,dir:Math.PI/2})
    sim.vehicles.push(van)
    advance(sim,6,hz,()=>{
      assert.ok(bumperGap(cab,van)>.1,'The taxi must keep its rear corner clear')
    })
    assert.ok(cab.x>75&&Math.abs(cab.z-2.46)<.15)
  })

  test(`A sideways impact cannot push an ambient car through a shop at ${hz} Hz`,()=>{
    const {sim,driver}=encounter(82,12)
    const car=driver('saloon',37,0,1,0)
    const {width,length}=VEHICLES.saloon,arm=(length-width)*.5
    Object.assign(car,{stunned:1.75,vz:69})
    let peak=0
    advance(sim,5,hz,()=>{
      peak=Math.max(peak,car.z)
      for(const f of [-arm,0,arm]){
        const x=car.x+Math.sin(car.dir)*f,z=car.z-Math.cos(car.dir)*f
        assert.equal(sim.walls.circle(x,z,car.y,width*.46,1.58),null,'Keep both bumpers and the cabin outside the facade')
      }
    })
    assert.ok(peak>8&&peak<11,'Slide up to the wall without crossing it')
    assert.ok(car.x>60&&Math.abs(car.z-2.46)<.15,'Recover in the original lane')
  })

  test(`A freight truck can pass the acute Puerto Cobalto fork without clipping the waiting van at ${hz} Hz`,()=>{
    const {sim,driver}=encounter(-860,-1412)
    const node=sim.roads.nodeAt(-855,-1430)
    const main=node.links.find(l=>l.e.name==='Camino de las Nubes'&&l.sign<0)
    const branch=node.links.find(l=>l.e.name==='Puerto Cobalto')
    const approach=branch.to.links.find(l=>l.e!==branch.e)
    const truck=driver('freight',node.x-main.e.tx*13,node.z-main.e.tz*13,1,6)
    const van=driver('van',branch.to.x+approach.e.tx*11,branch.to.z+approach.e.tz*11,-1,2.6)
    takeExit(truck,main.e.dir)
    advance(sim,9,hz,()=>{
      assert.ok(bumperGap(truck,van)>.2&&bumperGap(van,truck)>.2)
    })
    assert.ok(truck.odometer>80&&van.odometer>39,'Both approaches must keep flowing')
  })
}
