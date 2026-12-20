import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DisplayMotion} from '../src/game/motion.js'
import {TAU,angle} from '../src/core/math.js'

const make=()=>{
 const player={x:0,y:5,z:0,dir:Math.PI-.02,phase:TAU-.07}
 const car={x:1,y:5,z:0,dir:0,odometer:641,rotor:TAU-.12,owner:'traffic'}
 return {time:0,frame:0,focus:player,player,vehicles:[car],people:[],transfer:null,ride:null}
}
test('144 Hz presentation advances smoothly with a 60 Hz simulation, without changing simulation state',()=>{
 const sim=make(),motion=new DisplayMotion(),dt=1/60
 let acc=0,last
 for(let i=0;i<288;i++){
   acc+=1/144
   while(acc>=dt-1e-10){
     acc-=dt;motion.capture(sim)
     sim.player.x+=15*dt;sim.vehicles[0].x+=20*dt
     sim.time+=dt;sim.frame++
   }
   const root=structuredClone(sim)
   motion.present(sim,acc/dt)
   if(i>3){
     assert.ok(Math.abs((sim.player.x-last)-15/144)<1e-7)
     assert.ok(Math.abs(sim.player.x/15-sim.time)<1e-7)
     assert.ok(Math.abs((sim.vehicles[0].x-1)/20-sim.time)<1e-7)
   }
   last=sim.player.x
   motion.restore()
   assert.deepEqual(sim,root)
 }
 assert.equal(sim.frame,120)
 assert.equal(motion.items.length,2)
})
test('Angular interpolation takes the short way around while warps never slide through terrain',()=>{
 const sim=make(),motion=new DisplayMotion()
 sim.transfer={elapsed:1,progress:.4,open:.1}
 motion.capture(sim)
 sim.frame++;sim.player.dir=-Math.PI+.02;sim.player.phase=.07;sim.vehicles[0].rotor=.12
 sim.transfer.open=.5
 const backup=structuredClone(sim)
 motion.present(sim,.5)
 assert.ok(Math.abs(angle(sim.player.phase))<1e-6&&Math.abs(angle(sim.vehicles[0].rotor))<1e-6)
 assert.ok(Math.abs(Math.cos(sim.player.dir)+1)<1e-6)
 assert.equal(sim.transfer.open,.3)
 motion.restore()
 assert.deepEqual(sim,backup)
 motion.capture(sim)
 sim.frame++;sim.player.x=1554;sim.vehicles[0].z=-80
 motion.present(sim,.5)
 assert.equal(sim.player.x,1554)
 assert.equal(sim.vehicles[0].z,-80)
 motion.restore()
 motion.clear()
 assert.ok(motion.items.every(item=>item.target===null))
})
