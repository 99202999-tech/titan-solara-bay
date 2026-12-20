import assert from 'node:assert/strict'
import {test} from 'node:test'
import {game,step} from './fixture.js'
import {pierShot,readyToPose,cleanPier,photoSpot,halSpot,stalls,stamp,buyPier,pierPrompt,filePierPhoto,pierTick,ladders,wheelStop} from '../src/game/pier.js'
import {Camera} from '../src/game/camera.js'
import {pose} from '../src/assets/people.js'
import {fresh,normalize} from '../src/game/profile.js'
const sim=()=>game({...fresh(),intro:true},{people:0,traffic:0,shake:0,fov:66})
function place(s,x,z){
 s.moveTo(null,{x,z,dir:Math.PI})
 s.explore.next=0;s.explore.update(.25)
}
test('Six walk-up stands, distinct stamps and separate side progress survive loading in any order',()=>{
 const s=sim()
 assert.deepEqual(cleanPier({photo:true,complete:true}),cleanPier(null))
 assert.equal(stamp(s,2),false)
 for(const id of [1,3,2,5,0,4]){
   const k=stalls[id]
   place(s,k.x,k.z)
   assert.equal(s.explore.prompt?.label,k.label)
   assert.equal(pierPrompt(s),k)
   assert.equal(stamp(s,id),true)
   const mask=s.save.pier.stamps
   assert.equal(stamp(s,id),true);assert.equal(s.save.pier.stamps,mask)
   const backup=normalize(s.snapshot(),'story')
   assert.deepEqual(backup.pier,s.save.pier)
   assert.equal(s.save.story,0)
 }
 assert.equal(s.save.pier.stamps,63)
 assert.equal(s.objective.title,photoSpot.title)
 assert.equal(s.jobs.active,false)
 assert.equal(s.events.filter(e=>e.type==='dialogue'&&e.data.channel==='pier').length,12)
})
test('Optional purchases never gate the story, and cannot be made from other stalls',()=>{
 const s=sim(),k=stalls[1]
 place(s,k.x,k.z)
 s.save.money=0
 assert.ok(stamp(s,1))
 assert.equal(buyPier(s,1),false)
 s.save.money=1200
 assert.equal(buyPier(s,4),false)
 assert.ok(buyPier(s,1));assert.equal(s.player.sprintMeal,180)
 assert.equal(s.save.money,1157)
 place(s,stalls[4].x,stalls[4].z)
 assert.ok(buyPier(s,4));assert.equal(s.save.perks.marine,true)
 assert.equal(buyPier(s,4),false);assert.equal(s.save.money,57)
})
test('Actual camera, frame rejection and returning to the wheel, with a single payout across reloads',()=>{
 const s=sim()
 s.save.pier=cleanPier({stamps:63,track:true})
 place(s,photoSpot.x,photoSpot.z)
 assert.ok(readyToPose(s))
 const g=s.floorAt(halSpot.x,halSpot.z)
 assert.ok(g>.1&&!s.walls.circle(halSpot.x,halSpot.z,g,.4,1.9))
 const camera=new Camera(s.cfg)
 camera.enterPhoto(s)
 const shot=camera.follow(s,1/60)
 assert.ok(shot.souvenir)
 for(const aspect of [16/9,16/10,4/3])assert.ok(pierShot(s,shot,aspect),JSON.stringify(shot))
 camera.yaw+=Math.PI
 assert.equal(pierShot(s,camera.follow(s,1/60)),false)
 assert.ok(filePierPhoto(s));assert.equal(filePierPhoto(s),false)
 place(s,wheelStop.x,wheelStop.z)
 assert.equal(s.explore.prompt?.type,'wheel')
 s.interact();assert.ok(s.ride?.dedication)
 const start=s.save.money
 s.time=s.ride.start+7;pierTick(s)
 s.useVehicle();assert.equal(s.save.pier.complete,false)
 s.interact()
 for(const dt of [1.2,10,24,29,30]){s.time=s.ride.start+dt;pierTick(s)}
 assert.equal(s.save.money,start+1250)
 const save=normalize(s.snapshot(),'story')
 assert.ok(save.pier.complete)
 const t=game(save,{people:0,traffic:0})
 place(t,wheelStop.x,wheelStop.z);t.interact()
 assert.equal(t.ride.dedication,false)
 t.time+=30;pierTick(t);assert.equal(t.save.money,s.save.money)
})
test('Ladders bring a swimmer back to both deck edges without entering a vehicle',()=>{
 const s=sim()
 for(const k of ladders){
   const x=k.x-Math.sin(k.dir)*.9
   place(s,x,k.z)
   Object.assign(s.player,{x,y:0,z:k.z,swimming:true})
   s.explore.next=0;s.explore.update(.3)
   assert.equal(s.explore.prompt?.type,'ladder')
   s.interact();assert.ok(s.climbing)
   assert.equal(s.useVehicle(),false)
   step(s,2.4)
   assert.equal(s.climbing,null);assert.ok(!s.vehicle&&!s.player.swimming)
   assert.ok(Math.abs(s.player.x-k.end)<.3&&Math.abs(s.player.y-3.15)<.1,JSON.stringify(s.player))
 }
 for(const action of ['climb','toes'])for(let i=0;i<64;i++){
   for(const m of Object.values(pose(0,0,action,i*.1)))assert.ok(m.every(Number.isFinite))
 }
})


test('The tripod frames the retirement photo from any valid arrival angle, then releases the ordinary camera',()=>{
 const s=sim(),c=new Camera(s.cfg)
 s.save.pier=cleanPier({stamps:63,track:true})
 for(const r of [.22,2.1,3.349])for(let i=0;i<32;i++){
   const yaw=i*Math.PI/16
   place(s,photoSpot.x+r*Math.sin(yaw),photoSpot.z+r*Math.cos(yaw))
   assert.ok(readyToPose(s))
   c.enterPhoto(s)
   for(const aspect of [4/3,16/10,16/9,21/9]){
     const shot=c.follow(s,1/60)
     assert.ok(shot.souvenir)
     assert.ok(pierShot(s,shot,aspect),JSON.stringify(shot))
   }
   c.exitPhoto(s)
   assert.equal(c.tripod,null)
 }
})

