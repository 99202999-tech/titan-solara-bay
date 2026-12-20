import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {story,routeFor,crew} from '../src/game/story.js'
import {scenes,applies,decisionKeys,cleanChoices,clipFor,endText} from '../src/game/cinema.js'
import {ShotList} from '../src/game/shots.js'
import {fresh,normalize} from '../src/game/profile.js'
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
 const models={horizonte:['recorder','mic','vu','spool'],radio:['radio','radioDial','radioNeedle','cassette','cassetteSpool'],
   rescue:['bollard','divemask','lantern','lifering'],camera:['camera','flash','roll','lens'],arcade:['arcade','arcadeStick']}
 for(const [name,nodes] of Object.entries(models)){
    const bytes=readFileSync('public/models/'+name+'.glb')
    assert.ok(bytes.length<2600000)
    const model=readGLB(bytes)
    for(const n of nodes)assert.ok(model.get(n)?.length>9,n)
 }
})
