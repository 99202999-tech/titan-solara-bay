import {availableScenes} from '../game/replay.js'
import {scenes,endText} from '../game/cinema.js'
import {crew,chapters,story,routeFor} from '../game/story.js'
import {sections,icons,money,fmtTime,fmtDistance,asPoint} from '../game/catalog.js'
import {awards,radarSites,rankFor,rankName} from '../game/explore.js'
import {medals} from '../game/jobs.js'
import {VEHICLES} from '../assets/vehicles.js'
import {STYLES} from '../assets/people.js'
import {districts,placeName} from '../world/geo.js'
import {distance} from '../core/math.js'
import {icon} from './icons.js'
import {by,txt,html,hide,esc,pad,key,btn,metric,row,tab,toggle,range,choose,optionValue,download,playTime,prettyClock,toast,speed,speedUnit,hex,fmtDist,col} from './elements.js'

const tint=['','#ef9d6c','#c9dded','#ffbd4d']
const medalTag=n=>`<span class="medal" style="--metal:${tint[n]}">${icon('trophy')} ${medals[n]}</span>`
const info=(name,value)=>`<div class="info"><span>${name}</span><b>${value}</b></div>`
function art(j){
 const person=crew[j.voice]
 if(j.key&&j.category!=='story')return `<div class="job-art vehicle-poster"><span>${sections[j.category]}</span><img src="art/vehicles/${j.key}.webp" alt=""></div>`
 return `<div class="job-art character-poster" style="--crew:${person.color}"><b>${person.name}</b><small>${person.role}</small>
   <img src="art/people/${person.style}.png" alt="${person.name}"></div>`
}
export function book(p){
 const app=p.app,sim=app.sim,jobs=sim.jobs,save=sim.save
 const id=p.args.id||jobs.task?.id||jobs.currentStory?.id||'story-0'
 const pick=jobs.find(id)
 const cat=p.args.cat||pick?.category||'story'
 const list=jobs.list.filter(j=>j.category===cat)
 const j=list.includes(pick)?pick:list.find(t=>!save.jobs[t.id]&&jobs.allowed(t))||list[0]
 p.args.id=j.id;p.args.cat=cat
 const tabs=Object.entries(sections).map(([k,name])=>tab('category:'+k,name,k===cat)).join('')
 const chapter=j.category==='story'?'Chapter '+(j.chapter+1)+' · '+chapters[j.chapter]:sections[cat]
 const rank=save.jobs[j.id],completed=!!rank?.count,locked=!jobs.allowed(j),inProgress=jobs.task?.id===j.id
 const left=list.map((job,index)=>{
    const rec=save.jobs[job.id],live=job.id===jobs.task?.id,lock=!jobs.allowed(job)
    let mark=rec?.medal?medalTag(rec.medal):rec?.count?col(icon('check')):lock?'<span class="padlock"></span>':''
    const note=live?'In progress':lock?'Locked':job.category==='story'?crew[job.voice].name:job.race?fmtDist(job.dist,app.cfg)+' · '+VEHICLES[job.key].name:money(job.reward)
    return `<button type="button" class="job-pick ${lock?'locked':''} ${job===j?'selected':''}" data-act="job:${job.id}">
       <i>${pad(index+1)}</i><span><b>${job.title}</b><small>${note}</small></span><strong>${live?icon('play'):mark}</strong></button>`
 }).join('')
 let details=''
 if(locked){
   const prev=jobs.list.find(i=>i.id==='story-'+(j.index-1))
   details=`<div class="job-lock"><span class="padlock"></span><b>Complete ‘${prev.title}’ first.</b></div>`
 }else{
   const price=Math.floor(j.reward*(completed&&j.category!=='work'?.58:1))
   const where=j.at?asPoint(j.at):j.steps[0]
   const loc=Number.isFinite(where.x)?placeName(where.x,where.z):''
   details=`<p>${routeFor(j,save.choices).description}</p>
   <div class="job-stats">${info('Reward',col(money(price),'aqua'))}
    ${j.key?info('Vehicle',VEHICLES[j.key].name):''}
    ${loc?info(j.at?'Starting point':'Destination',loc):''}
    ${j.limit?info('Time limit',fmtTime(j.limit)):''}
    ${j.gold?info('Gold',fmtTime(j.gold)):''}
    ${completed?info('Completed',rank.count+'×'):''}
    ${j.race&&rank?.best?info('Best time',fmtTime(rank.best)):''}
    ${inProgress?info('Objective',jobs.stage.title):''}
   </div>
   ${j.at?'<small>'+icon('pin')+' You’ll travel to the starting point.</small>':''}
   ${completed&&j.category==='story'?'<p class="story-note">'+(j.id==='story-18'?endText(save):j.ending)+'</p>':''}`
 }
 const actions=locked?btn('job:'+jobs.currentStory?.id,'Current chapter','book','primary'):
     (inProgress?btn('resume','Resume','play','primary'):'')+btn('start:'+j.id,inProgress?'Restart':completed&&j.category!=='work'?'Replay':'Start mission',icons[cat],inProgress?'':'primary')+
     (inProgress?btn('stop','Cancel','close','warn'):'')
 const nums=list.filter(v=>save.jobs[v.id]?.count).length
 const inner=`<div class="two-col book-view"><div class="list-side"><div class="p-h"><h3>${icon(icons[cat])} ${sections[cat]}</h3><span>${nums} / ${list.length}</span></div>
   <div class="job-list p-scroll" data-scroll="jobs">${left}</div></div>
   <div class="brief-side p-scroll" data-scroll="brief">${art(j)}
    <div class="brief-txt"><div class="p-sub">${chapter}</div><h2>${j.title}</h2>${details}</div>
    <div class="brief-actions p-actions">${actions}</div></div></div>`
 return p.layout('Missions',tabs,inner,'book',icon('flag')+' '+Object.keys(save.jobs).filter(id=>jobs.find(id)).length+' / '+jobs.list.length+' complete')
}
export function startJob(p,id,force=false){
 const app=p.app,sim=app.sim,jobs=sim.jobs,j=jobs.find(id)
 if(!j||!jobs.allowed(j))return false
 if(sim.wanted.level&&!sim.sandbox&&!jobs.task?.heat&&id!==jobs.task?.id){
    sim.notify('Lose the police first.','red','shield')
    return false
 }
 if(!force&&jobs.active){
    app.dialog('Restart mission?',(j.id===jobs.task.id?'You’ll go back to the start of ‘'+j.title+'’.':'You’ll leave ‘'+jobs.task.title+'’ and start ‘'+j.title+'’.')+' Your other progress will be saved.',[
      ['Cancel'],['Start',()=>startJob(p,id,true),'play']
    ])
    return
 }
 if(sim.save.waypoint)sim.setWaypoint(null)
 if(id==='story-0'&&!sim.sandbox&&sim.save.story===0&&distance(sim.focus,{x:280,z:714})>2000){
    sim.moveTo('comet',{x:280,z:714.4,dir:-Math.PI*.5})
 }
 if(jobs.start(id)){
    app.resume()
    app.hud.next=0
    return true
 }
}
export function result(p){
 const app=p.app,sim=app.sim
 const {job:j,time,medal,record,payout,xp,bonus,place,unlocked,failed,reason}=p.args
 const next=sim.jobs.currentStory
 const finale=j.id==='story-18'
 const st=finale?'Radio Horizonte · Epilogue':record?'New personal best':j.race?'Finish':'Mission complete'
 const ending=finale?endText(sim.save):j.ending
 const detail=failed?reason:ending||[j.rivals?'Position '+place+' of 4':'',medal?medals[medal]:'',fmtTime(time)].filter(Boolean).join('   ·   ')
 const nextButton=!failed&&j.category==='story'&&next&&next.index===j.index+1?btn('start:'+next.id,'Next · '+next.title,'play','primary'):btn('start:'+j.id,failed?'Try again':'Replay','flag',failed?'primary':'')
 return `<div class="result-view ${failed?'loss':''}"><div class="p-window"><div class="award-symbol">${icon(failed?'close':j.race?'trophy':icons[j.category])}</div>
    <small>${failed?'Mission failed':st}</small><h2>${j.title}</h2>
    <p>${esc(detail)}</p>
    ${failed?'':`<div class="p-actions"><strong>${money(payout)}</strong><strong>+${xp} XP</strong>${bonus?'<span>including '+money(bonus)+' bonus</span>':''}</div>`}
    ${unlocked?`<div class="unlock">${icon('garage')} ${unlocked} is now in your garage</div>`:''}
    <div class="p-actions">${nextButton}${btn('resume','Free roam','car',!failed&&!next?'primary':'')}${btn('go:jobs','Missions','book')}</div>
 </div></div>`
}
function statsPage(s,cfg){
 const c=s.stats
 const vals=[
   ['Story',s.story+'/'+story.length],['Missions completed',c.activities],['Play time',playTime(s.seconds)],['Earnings',money(c.earned)],
   ['Driven',fmtDist(c.driven,cfg)],['Flown',fmtDist(c.flown,cfg)],['Sailed',fmtDist(c.sailed,cfg)],['On foot',fmtDist(c.walked,cfg)],
   ['Swum',fmtDist(c.swum,cfg)],['Top speed',speed(c.bestSpeed,cfg)+' '+speedUnit(cfg)],['Drift time',fmtTime(c.drift)],['Races',c.races],
   ['Escapes',c.escapes+'×'],['Arrests',c.caught+'×'],['Highest wanted level',c.maxHeat+'/5'],['Crashes',c.crashes+'×'],
   ['Deliveries',c.deliveries],['Taxi rides',c.taxis],['Jumps',c.jumps],['Longest jump',c.airtime.toFixed(2)+' s'],
   ['Photos',c.photos],['Garage',Object.keys(s.garage).length+'/12'],['Arcade wins',c.arcade+'×'],['Cassettes',s.found.length+'/64']
 ]
 return '<div class="metrics stat-cards">'+vals.map(([name,value])=>metric(name,value)).join('')+'</div>'
}
// The file belongs to this save. Replaying a chapter can change testimony.
function caseFile(save){
 const rows=[]
 for(const j of story){
   const completed=!!save.jobs[j.id]?.count||j.index<save.story
   const reached=j.index===save.story&&j.id===save.trip?.id
   if(!completed&&!reached)continue
   const person=crew[j.voice]
   const evidence=j.steps.map(st=>scenes[st.id]).filter(Boolean).flatMap(scene=>scene.lines.filter(l=>l.key).map(l=>{
      const answer=l.answers.find(([v])=>v===save.choices[l.key])
      return answer?`<div class="case-answer">${icon('check')}<span>${esc(answer[1])}</span></div>`:''
   })).join('')
   const reels=availableScenes(save,j).map(st=>`<button class="case-replay" data-act="rewind:${st.id}"
     title="Try a different reply without changing your story">${icon('play')} Replay scene<span>${esc(scenes[st.id].title)}</span></button>`).join('')
   const memo=completed?j.index===18?endText(save):j.ending:j.brief
   rows.push(`<article class="case-entry" style="--speaker:${person.color}">
     <div><img loading="lazy" src="art/people/${person.style}.png" alt=""><b>${esc(person.name)}</b></div>
     <section><small>${completed?'Filed':'In progress'} &nbsp; / &nbsp; ${pad(j.index+1)}</small><h3>${esc(j.title)}</h3>
     <p>${esc(memo)}</p>${evidence}${reels}</section>
     <button class="icon-key" data-act="jobfile:${j.id}" aria-label="View mission · ${esc(j.title)}">${icon('book')}</button>
   </article>`)
 }
 if(!rows.length)return `<p>Your contacts and decisions will appear here as you investigate the last call from Nine.</p>
    <div class="p-actions">${btn('go:jobs','View missions','book','primary')}</div>`
 return `<div class="case-records">${rows.reverse().join('')}</div>`
}
export function logbook(p){
 const sim=p.app.sim,s=sim.snapshot(),rank=rankFor(s.xp),style=STYLES[s.style],cfg=p.app.cfg
 const which=p.args.tab||'stats'
 const data=[['stats','Overview'],['case','Case file'],['awards','Achievements'],['tapes','Cassettes'],['radar','Speed cameras'],['areas','Districts']]
 const tabs=data.map(([id,n])=>tab('logtab:'+id,n,id===which)).join('')
 const unlocked=s.achievements.length
 const bio=`<div class="player-name"><img src="art/people/${s.style}.png" alt=""><div><h2>${sim.sandbox?style.label:'Alex Marín'}</h2><b>Level ${rank} · ${rankName(rank)}</b><small>${s.xp} XP &nbsp; / &nbsp; ${rank*rank*150} XP</small></div>
    <div class="profile-actions">${btn('go:shop','Outfits','user')}${btn('go:album','Photo album','camera')}</div></div>`
 const title=which==='case'?'Seventeen Seconds  /  Dani Marín':which==='awards'?unlocked+' / '+awards.length+' achievements':which==='tapes'?s.found.length+' / 64 cassettes':
  which==='radar'?radarSites.filter(o=>(s.records[o.id]||0)>=o.goal).length+' / 16 speed targets':
  which==='areas'?s.visited.length+' / '+Object.keys(districts).length+' districts':''
 let list=[]
 if(which==='awards')list=awards.map(o=>{
   const live=s.achievements.includes(o.id)
   return `<article class="award-card ${live?'won':''}">${icon(live?'trophy':'star')}<div><b>${o.title}</b><p>${o.desc}</p><small>${live?'Unlocked':money(o.bonus)}</small></div></article>`
 })
 if(which==='tapes')list=sim.explore.tapes.map(o=>{
    const found=s.found.includes(o.id),track=s.perks.tracker&&!found
    return row(track?'pin:'+o.x+':'+o.z:'',found?'check':'spark',pad(o.index+1)+'  ·  '+o.title,placeName(o.x,o.z),track?icon('pin'):found?'Found':'',found,!track)
 })
 if(which==='radar')list=radarSites.map(o=>{
    const record=s.records[o.id]||0
    return row('pin:'+o.x+':'+o.z,record>=o.goal?'check':'camera',o.name,'Record · '+speed(record,cfg)+' '+speedUnit(cfg),speed(o.goal,cfg)+' '+speedUnit(cfg),record>=o.goal)
 })
 if(which==='areas')list=Object.entries(districts).map(([id,name])=>{
    const found=s.visited.includes(id)
    return row('',found?'check':'pin',name,found?'Discovered':'Unexplored','',found,true)
 })
 const help=which==='tapes'?'Walk or drive through the floating cassettes. Buy a tape tracker at a shop to reveal their locations.':which==='radar'?'Pass a speed camera at the target speed. Select a camera to set a route.':which==='awards'&&sim.sandbox?'You can unlock achievements in Story mode.':''
 const body=`<div class="p-scroll profile" data-scroll="log">${bio}
 ${title?'<h3 class="p-sub">'+title+'</h3>':''}${help?'<p>'+help+'</p>':''}
 ${which==='case'?caseFile(s):which==='stats'?statsPage(s,cfg):'<div class="award-grid">'+list.join('')+'</div>'}</div>`
 return p.layout('Logbook',tabs,body,'logbook',s.mode==='story'?'Story · Day '+s.day:'Sandbox')
}
