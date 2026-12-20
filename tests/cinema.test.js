import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {story,routeFor,crew} from '../src/game/story.js'
import {scenes,applies,decisionKeys,cleanChoices,clipFor,endText} from '../src/game/cinema.js'
import {ShotList} from '../src/game/shots.js'
import {fresh,normalize} from '../src/game/profile.js'
import {Mesh} from '../src/core/mesh.js'
import {equipment} from '../src/assets/evidence.js'
import {readGLB} from '../src/core/glb.js'
import {game} from './fixture.js'

const stages=story.flatMap(j=>j.steps.filter(s=>s.type==='scene'||s.type==='choice'))
const choices=Object.entries(decisionKeys).reduce((a,[k,v])=>a.flatMap(c=>v.map(m=>({...c,[k]:m}))),[{}])
const lines=Object.values(scenes).flatMap(s=>s.lines)
test('Every cutscene has a reachable stage and bilingual captions for each line',()=>{
  assert.equal(story.length,19)
  assert.equal(stages.length,12)
  assert.deepEqual(stages.map(s=>s.id),Object.keys(scenes))
  const ids=new Set()
  for(const l of lines){
    assert.ok(!ids.has(l.id));ids.add(l.id)
    if(l.who){
      assert.ok(l.en&&l.nl&&l.en!==l.nl,l.id)
      assert.ok(crew[l.who]||['alex','dani'].includes(l.who))
    }else if(l.key){
      assert.equal(l.answers.length,2)
      for(const row of l.answers)assert.ok(row.length===3&&row.every(String))
    }else assert.ok(l.seconds>0&&l.seconds<=5)
  }
  for(const j of story){
    assert.ok(j.brief&&j.nl&&j.brief!==j.nl)
    for(const s of j.steps)if(s.line)assert.ok(s.nl)
  }
})
test('All 64 narrative paths reach six decisions, respect consent and resolve the final recording',()=>{
  assert.equal(choices.length,64)
  const visited=new Set()
  for(const c of choices){
    const made={}
    const open=[]
    for(const l of lines)if(applies(l,made)){
       visited.add(l.id)
       if(l.key)made[l.key]=c[l.key]
       if(l.id.startsWith('live-'))open.push(l)
    }
    assert.deepEqual(made,c)
    assert.equal(open.filter(l=>l.clip).length,c.ending==='open'?4:0)
    assert.equal(open.some(l=>l.who==='skye'),c.isa==='witness')
    assert.equal(open.some(l=>l.who==='ines'),c.chair==='invite')
    assert.equal(open.filter(l=>l.fx==='answer').length,1)
    assert.equal(open.filter(l=>l.en==='I’m here, Dad.').length,1)
    const s=normalize({...fresh(),choices:c,ending:c.ending},'story')
    assert.deepEqual(s.choices,c)
    assert.match(endText(s),c.ending==='open'?/archive/:/goes home/)
    assert.equal(routeFor(story[3],c).steps[1].x===958,c.lead==='teo')
  }
  assert.equal(visited.size,lines.length)
  assert.deepEqual(cleanChoices({trust:'bad',ending:'evil',lead:'luz',evil:true}),{lead:'luz'})
})
test('Conversation variants and radio calls resolve to the checked-in Ogg files',()=>{
   const cast=JSON.parse(readFileSync('tools/voice/cast.json','utf8'))
   const used=new Set()
   const file=name=>{
     if(used.has(name))return
     used.add(name)
     const path='public/cues/'+name+'.ogg'
     assert.ok(statSync(path).size>5000,path)
     assert.equal(readFileSync(path).subarray(0,4).toString(),'OggS',name)
   }
   for(const l of lines)if(l.who)for(let style=0;style<4;style++){
     const path=clipFor(l,style)
     file(path)
     if(!l.clip&&path!=='dialogue/pier-answer')assert.equal(cast.find(row=>'dialogue/'+row.id===path)?.text,l.en,l.id)
   }
   assert.equal(cast.some(row=>row.id==='pier-answer'),false)
   assert.equal(lines.filter(l=>l.performance).length,1)
   const guest=lines.find(l=>l.performance)
   assert.deepEqual([0,1,2,3].map(i=>clipFor(guest,i)==='dialogue/pier-answer'),[true,false,true,false])
   for(const j of story){
     file('dialogue/call-'+j.index)
     j.steps.forEach((s,i)=>{if(s.line)file('dialogue/call-'+j.index+'-'+i)})
   }
   const count=[...used].filter(n=>n.startsWith('dialogue/')).length
   assert.equal(count,cast.length+1)
   assert.equal(count,readdirSync('public/cues/dialogue').filter(n=>n.endsWith('.ogg')).length)
})
test('Every actor and camera mark stays finite with reduced motion and changing aspect ratios',()=>{
   const sim=game()
   sim.save.choices={chair:'invite',isa:'witness'}
   for(const stage of stages)for(const reduced of [false,true]){
      sim.cfg.reduced=reduced
      const film=new ShotList(sim,stage)
      assert.ok(film.actors.length>=2)
      for(const l of film.scene.lines){
         film.cut(l)
         for(const aspect of [16/9,16/10,4/3,9/16]){
            const cam=film.sample(.481,.51,aspect)
            assert.ok([...cam.eye,...cam.target,cam.near,cam.focus,cam.fov].every(Number.isFinite),l.id)
            assert.ok(cam.focus>.15&&cam.focus<150&&cam.fov>=22&&cam.fov<115,l.id)
            assert.ok(cam.eye[1]>cam.ground+.5,l.id)
            assert.ok(film.actors.every(a=>a.y>-2&&Number.isFinite(a.dir)&&Number.isFinite(a.phase)))
            assert.ok(film.actors.filter(a=>a.action==='talk').length<=1)
         }
      }
   }
})
test('Existing v3 trips preserve their destination when new scenes are inserted',()=>{
  for(const [id,before,after] of [['story-0',0,0],['story-0',1,2],['story-0',2,3],['story-1',0,0],['story-1',1,3],['story-1',2,4]]){
    const old=normalize({...fresh(),trip:{id,step:before}},'story')
    assert.equal(old.trip.step,after)
    assert.equal(normalize(old,'story').trip.step,after)
  }
})
test('Local Blender files keep all required separately animated parts',()=>{
 const models={studio:['studio','studioBin','studioBoom','studioBulletin','studioChannel','studioCovers','studioHour','studioLibrary',
     'studioLounge','studioMinute','studioMixer','studioMonitor','studioNeedle','studioPendant','studioPlayer','studioRecord','studioShade','studioTools'],
   stage:['stage','stageDistant','stageYoke','stageSpot','stageKeys','stageGuitar'],horizonte:['recorder','mic','vu','spool'],radio:['radio','radioDial','radioNeedle','cassette','cassetteSpool'],
   rescue:['bollard','divemask','lantern','lifering'],camera:['camera','flash','roll','lens'],arcade:['arcade','arcadeStick']}
 for(const [name,nodes] of Object.entries(models)){
    const bytes=readFileSync('public/models/'+name+'.glb')
    assert.ok(bytes.length<2600000)
    const model=readGLB(bytes)
    for(const n of nodes)assert.ok(model.get(n)?.length>9,n)
 }
})

test('Evidence furniture is lightweight, has finite vertices and sits around the on-foot marks',()=>{
   for(const stage of stages){
     if(stage.id==='pier')continue
     const m=new Mesh()
     equipment(m,stage.id)
     assert.ok(m.length>300&&m.length<12000,stage.id)
     for(let i=0;i<m.count;i++){
        const [x,y,z]=m.f.subarray(i*7,i*7+3)
        assert.ok(Math.abs(x)<.66&&Math.abs(z)<.55&&y>-.01&&y<1.78,stage.id)
     }
   }
})

import {meeting,avoidEncounter,touchMeeting,evidenceAt,siteFor,tickMeeting} from '../src/game/meeting.js'
import {distance,localPoint} from '../src/core/math.js'

test('After a conversation people and their gear stay in place until the player leaves',()=>{
  const sim=game('story',{people:0,traffic:0})
  const {jobs}=sim
  jobs.next()
  const rafa=jobs.stage
  assert.equal(rafa.who,'rafa')
  const taxi=sim.vehicles.find(v=>v.key==='cab'&&distance(v,rafa)<14)
  assert.ok(taxi&&taxi.owner==='public'&&!taxi.hidden)
  assert.ok(!sim.walls.circle(taxi.x,taxi.z,taxi.y,.88,1.3),'Taxi fits its spot')
  sim.moveTo(null,localPoint(rafa,1.41,.4,rafa.rot))
  jobs.update(.1,{})
  assert.ok(jobs.action())
  jobs.next()
  assert.equal(jobs.stage.type,'gate')
  tickMeeting(sim)
  assert.equal(meeting(sim),rafa)
  assert.ok(touchMeeting(sim,rafa.x,rafa.z,sim.player.y,.28))
  sim.player.x+=86
  tickMeeting(sim)
  assert.equal(meeting(sim),undefined)
  assert.equal(touchMeeting(sim,rafa.x,rafa.z,sim.player.y,.28),null)
})
test('Witness marks, visitors and tables match their collision shapes at every location',()=>{
   const sim=game('sandbox',{people:0,traffic:0})
   sim.save.choices={chair:'invite',isa:'witness'}
   for(const stage of stages){
     sim.goodbye={stage}
     const furniture=evidenceAt(stage),y=sim.floorAt(stage.x,stage.z)
     const visitors=siteFor(sim,stage).visitors
     assert.equal(visitors.length,stage.id==='live'?2:0)
     for(const pos of [stage,furniture,...visitors]){
       assert.ok(touchMeeting(sim,pos.x,pos.z,y,.28),stage.id)
       assert.ok(touchMeeting(sim,pos.x+.29,pos.z,y,.91),stage.id)
       assert.ok(!touchMeeting(sim,pos.x,pos.z,y+5,.9))
       Object.assign(sim.player,{x:pos.x,z:pos.z,y,swimming:false,vx:1,vz:1,speed:Math.SQRT2})
       avoidEncounter(sim)
       assert.ok(distance(sim.player,pos)>.27,stage.id)
       assert.ok(!touchMeeting(sim,sim.player.x,sim.player.z,y,.26),stage.id)
     }
     const spot=localPoint(stage,.42,1.69,stage.rot)
     assert.ok(!touchMeeting(sim,spot.x,spot.z,y,.28),stage.id)
   }
})
test('Speaker posture survives silence between words and gaze follows the actor taking a turn',()=>{
   const sim=game('story',{people:0,traffic:0})
   const stage=stages.find(st=>st.id==='pier')
   const shot=new ShotList(sim,stage)
   shot.cut(shot.scene.lines.find(l=>l.who==='rafa'))
   shot.sample(.36,.8)
   shot.sample(.04,0)
   assert.equal(shot.actors[0].action,'talk')
   assert.equal(shot.actors[0].mouth,0)
   assert.ok(shot.actors[0].speaking>.9)
   for(const actor of shot.actors){
      assert.ok(actor.gaze.every(Number.isFinite))
      assert.ok(actor.gaze[2]<-1.6&&Math.abs(actor.gaze[0])<.3)
   }
   shot.cut(shot.scene.lines.find(l=>l.who==='alex'))
   shot.sample(.31,.6)
   assert.ok(shot.actors[1].speaking>.9)
   assert.ok(shot.actors[0].speaking<.1)
})


import {availableScenes,lookupScene,playback} from '../src/game/replay.js'
test('The case file allows replays without touching the actual line of inquiry',()=>{
 const sim=game('story',{people:0,traffic:0})
 const state=sim.snapshot()
 assert.deepEqual(story.flatMap(j=>availableScenes(state,j)),[])
 assert.equal(lookupScene(state,'pier'),undefined)
 assert.equal(lookupScene({...state,trip:{id:'story-0',step:1}},'pier'),undefined)
 const mark=lookupScene({...state,trip:{id:'story-0',step:2}},'pier')
 assert.equal(mark.id,'pier')
 assert.equal(lookupScene(state,'live'),undefined)
 const complete={...state,story:19}
 assert.deepEqual(story.flatMap(j=>availableScenes(complete,j)),stages)
 for(const st of stages){
    const movie=playback(sim,st),shot=new ShotList(movie,st)
    assert.equal(shot.actors[0].role,st.who)
    movie.save.choices.trust='mira'
    movie.save.ending='open'
    movie.player.style=3
    movie.time+=45
    movie.frame+=2465
    movie.weather.hour=12
    assert.deepEqual(sim.save.choices,{})
    assert.equal(sim.save.ending,'')
    assert.notEqual(sim.player.style,movie.player.style)
    assert.notEqual(sim.time,movie.time)
    assert.equal(movie.saveNow,undefined)
    assert.equal(movie.emit,undefined)
 }
})


import {dialogueStart} from '../src/game/cinema.js'
test('A reply survives a tab closing mid-cut and the scene turns into a single checkpoint on return',()=>{
  const sim=game('story',{people:0,traffic:0})
  sim.jobs.next()
  const stage=sim.jobs.stage
  sim.moveTo(null,localPoint(stage,1.42,.51,stage.rot))
  sim.jobs.live.reply='trust';sim.save.choices.trust='rafa'
  const reopened=game(normalize(structuredClone(sim.snapshot()),'story'))
  const from=dialogueStart(scenes.pier,reopened.jobs.live,reopened.save.choices)
  assert.equal(scenes.pier.lines[from].when,'trust.rafa')
  assert.equal(dialogueStart(scenes.studio,reopened.jobs.live,reopened.save.choices),0)
  assert.equal(dialogueStart(scenes.pier,null,reopened.save.choices),0)
  assert.equal(dialogueStart(scenes.pier,{reply:'trust'},{trust:'not-an-answer'}),0)
  const cash=reopened.save.money,credit=reopened.save.xp
  reopened.jobs.next()
  const final=game(normalize(structuredClone(reopened.snapshot()),'story'))
  assert.equal(final.jobs.live.reply,undefined)
  assert.equal(final.jobs.live.step,2)
  assert.equal(final.save.choices.trust,'rafa')
  assert.equal(final.save.money,cash)
  assert.equal(final.save.xp,credit)
  assert.equal(meeting(final).id,'pier')
  assert.equal(final.jobs.action(),false)
  assert.equal(final.events.filter(e=>e.type==='scene'||e.type==='choice'||e.type==='result').length,0)
})

