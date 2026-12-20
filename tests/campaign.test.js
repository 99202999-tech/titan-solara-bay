import assert from 'node:assert/strict'
import test from 'node:test'
import {game,step} from './fixture.js'
import {fresh,normalize,loadProfile,storeProfile,storageBase} from '../src/game/profile.js'
import {story} from '../src/game/story.js'
import {AutoScale,PRESETS} from '../src/core/config.js'

test('All 19 story scripts advance, pay out and reload at checkpoints (position fixture, no route driving)',()=>{
 let sim=game('story',{people:0,traffic:0})
 assert.equal(sim.jobs.allowed(sim.jobs.find('story-1')),false)
 for(const j of story){
   assert.equal(sim.save.story,j.index)
   if(j.index)sim.jobs.start(j.id)
   const {jobs}=sim
   const money=sim.save.money
   for(const [i,target] of j.steps.entries()){
     const label=j.title+' / '+target.title
     assert.equal(jobs.stage?.title,target.title,label)
     const type=target.type
     if(type==='evade'){sim.wanted.clear();jobs.live.time+=1.1}
     else {
       const key=['foot','swim','scene','studio','choice'].includes(type)?null:(j.key||null)
       sim.moveTo(key||(['gate','stop'].includes(type)?'comet':null),target,{loan:true})
     }
     if(type==='land')sim.vehicle.ground=sim.vehicle.y
     jobs.update(.02,{})
     if(type==='stop'||type==='land')jobs.update(.84,{})
     if(['tune','photo','scene','studio','choice'].includes(type)){
       assert.equal(jobs.action(),true,label)
       const end=sim.events.at(-1)
       assert.equal(end.type,type==='tune'?'minigame':type)
       if(type==='choice')sim.save.ending='open'
       if(type==='photo'){
          const {x,y,z}=sim.focus
          assert.ok(jobs.photoReady({eye:[x,y+2,z],target:target.subject}))
          assert.equal(jobs.photoReady({eye:[x,y+2,z],target:[x,y+2,z]}),false)
       }
       jobs.next()
     }
     if(i!==j.steps.length-1)assert.equal(jobs.live?.step,i+1,label+' '+jobs.hint)
     else assert.equal(jobs.active,false,label)
   }
   assert.equal(sim.save.story,j.index+1)
   assert.ok(sim.save.money>=money+j.reward)
   if(j.unlock)assert.ok(sim.save.garage[j.unlock])
   sim=game(normalize(JSON.parse(JSON.stringify(sim.snapshot())),'story'),{people:0,traffic:0})
 }
 assert.equal(sim.save.ending,'open')
 assert.equal(sim.save.stats.activities,19)
 assert.equal(sim.save.story,19)
})
test('Automatic progress and backup slot are isolated between sandbox and campaign',()=>{
 const store=new Map()
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
 try{
  const a=game('story')
  a.jobs.next();step(a,.5,{gas:1})
  assert.ok(storeProfile(a.snapshot()))
  const b=game(loadProfile('story'))
  assert.equal(b.jobs.task.id,'story-0')
  assert.equal(b.jobs.live.step,1)
  assert.equal(b.save.money,a.save.money)
  assert.ok(storeProfile(fresh('sandbox')))
  b.save.money+=350
  storeProfile(b.snapshot())
  store.set(storageBase+'story','truncated !')
  assert.equal(loadProfile('story').money,a.save.money)
  assert.equal(loadProfile('sandbox').money,999999)
  assert.throws(()=>normalize(a.save,'sandbox'))
  assert.throws(()=>normalize({version:0},'story'))
 }finally{delete globalThis.localStorage}
})
test('Resolution governor lowers scale under pressure and recovers after headroom',()=>{
 for(const preset of Object.values(PRESETS)){
   const cfg={...preset,dynamic:true}
   const scaling=new AutoScale(cfg),base=scaling.scale
   for(let i=0;i<180;i++)scaling.sample(.06)
   assert.ok(scaling.scale<base&&scaling.scale>=.36)
   for(let i=0;i<12000;i++)scaling.sample(.008)
   assert.equal(scaling.scale,base)
 }
})

test('Changing the dispatch board never changes a fare in progress on reload',()=>{
 const sim=game('sandbox',{people:0,traffic:0})
 const board=sim.jobs.list.filter(j=>j.category==='work')
 assert.ok(board.length>=5)
 const before=sim.jobs.find('work-0').steps
 assert.ok(sim.jobs.start('work-1'))
 sim.jobs.complete()
 const freshOffers=sim.jobs.list.filter(j=>j.category==='work')
 assert.equal(freshOffers.length,board.length)
 assert.notDeepEqual(sim.jobs.find('work-0').steps,before)
 assert.ok(sim.jobs.start('work-0'))
 sim.jobs.next()
 const taken=sim.jobs.stage
 const profile=normalize(JSON.parse(JSON.stringify(sim.snapshot())),'sandbox')
 const restored=game(profile,{people:0,traffic:0})
 assert.equal(restored.jobs.task?.id,'work-0')
 assert.deepEqual(restored.jobs.stage,taken)
 assert.deepEqual(restored.jobs.list.filter(j=>j.category==='work').map(j=>j.steps),freshOffers.map(j=>j.steps))
})

