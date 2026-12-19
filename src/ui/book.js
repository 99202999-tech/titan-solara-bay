import {crew,chapters,story} from '../game/story.js'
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
 const chapter=j.category==='story'?'Hoofdstuk '+(j.chapter+1)+' · '+chapters[j.chapter]:sections[cat]
 const rank=save.jobs[j.id],completed=!!rank?.count,locked=!jobs.allowed(j),inProgress=jobs.task?.id===j.id
 const left=list.map((job,index)=>{
    const rec=save.jobs[job.id],live=job.id===jobs.task?.id,lock=!jobs.allowed(job)
    let mark=rec?.medal?medalTag(rec.medal):rec?.count?col(icon('check')):lock?'<span class="padlock"></span>':''
    const note=live?'Bezig':lock?'Nog niet beschikbaar':job.category==='story'?crew[job.voice].name:job.race?fmtDist(job.dist,app.cfg)+' · '+VEHICLES[job.key].name:money(job.reward)
    return `<button type="button" class="job-pick ${lock?'locked':''} ${job===j?'selected':''}" data-act="job:${job.id}">
       <i>${pad(index+1)}</i><span><b>${job.title}</b><small>${note}</small></span><strong>${live?icon('play'):mark}</strong></button>`
 }).join('')
 let details=''
 if(locked){
   const prev=jobs.list.find(i=>i.id==='story-'+(j.index-1))
   details=`<div class="job-lock"><span class="padlock"></span><b>Voltooi eerst ‘${prev.title}’.</b></div>`
 }else{
   const price=Math.floor(j.reward*(completed&&j.category!=='work'?.58:1))
   const where=j.at?asPoint(j.at):j.steps[0]
   const loc=Number.isFinite(where.x)?placeName(where.x,where.z):''
   details=`<p>${j.description}</p>
   <div class="job-stats">${info('Beloning',col(money(price),'aqua'))}
    ${j.key?info('Voertuig',VEHICLES[j.key].name):''}
    ${loc?info(j.at?'Vertrek':'Bestemming',loc):''}
    ${j.limit?info('Tijdslimiet',fmtTime(j.limit)):''}
    ${j.gold?info('Goud',fmtTime(j.gold)):''}
    ${completed?info('Voltooid',rank.count+'×'):''}
    ${j.race&&rank?.best?info('Beste tijd',fmtTime(rank.best)):''}
    ${inProgress?info('Huidig doel',jobs.stage.title):''}
   </div>
   ${j.at?'<small>'+icon('pin')+' Bij de start ga je direct naar het vertrekpunt.</small>':''}
   ${completed&&j.category==='story'?'<p class="story-note">'+j.ending+'</p>':''}`
 }
 const actions=locked?btn('job:'+jobs.currentStory?.id,'Naar actieve verhaallijn','book','primary'):
     (inProgress?btn('resume','Doorgaan','play','primary'):'')+btn('start:'+j.id,inProgress?'Herstart':completed&&j.category!=='work'?'Opnieuw spelen':'Start opdracht',icons[cat],inProgress?'':'primary')+
     (inProgress?btn('stop','Stoppen','close','warn'):'')
 const nums=list.filter(v=>save.jobs[v.id]?.count).length
 const inner=`<div class="two-col book-view"><div class="list-side"><div class="p-h"><h3>${icon(icons[cat])} ${sections[cat]}</h3><span>${nums} / ${list.length}</span></div>
   <div class="job-list p-scroll" data-scroll="jobs">${left}</div></div>
   <div class="brief-side p-scroll" data-scroll="brief">${art(j)}
    <div class="brief-txt"><div class="p-sub">${chapter}</div><h2>${j.title}</h2>${details}</div>
    <div class="brief-actions p-actions">${actions}</div></div></div>`
 return p.layout('Opdrachten',tabs,inner,'book',icon('flag')+' '+Object.keys(save.jobs).filter(id=>jobs.find(id)).length+' / '+jobs.list.length+' voltooid')
}
export function startJob(p,id,force=false){
 const app=p.app,sim=app.sim,jobs=sim.jobs,j=jobs.find(id)
 if(!j||!jobs.allowed(j))return false
 if(sim.wanted.level&&!sim.sandbox&&!jobs.task?.heat&&id!==jobs.task?.id){
    sim.notify('Schud eerst de politie af.','red','shield')
    return false
 }
 if(!force&&jobs.active){
    app.dialog('Opdracht opnieuw instellen?',(j.id===jobs.task.id?'Je gaat terug naar de start van ‘'+j.title+'’.':'Je stopt ‘'+jobs.task.title+'’ en begint aan ‘'+j.title+'’.')+' Je andere voortgang blijft bewaard.',[
      ['Annuleren'],['Starten',()=>startJob(p,id,true),'play']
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
 const st=finale?'Slot van Radio Horizonte':record?'Nieuw persoonlijk record':j.race?'Finish':'Opdracht voltooid'
 const ending=finale?(sim.save.ending==='open'?'De oude stemmen klinken weer in de straten. Mira opent het archief voor alle bewoners.':'De crew zet samen de microfoons aan. De nieuwe single wordt het geluid van Solara Bay.'):j.ending
 const detail=failed?reason:ending||[j.rivals?'Plaats '+place+' van 4':'',medal?medals[medal]:'',fmtTime(time)].filter(Boolean).join('   ·   ')
 const nextButton=!failed&&j.category==='story'&&next&&next.index===j.index+1?btn('start:'+next.id,'Volgende · '+next.title,'play','primary'):btn('start:'+j.id,failed?'Nog een poging':'Opnieuw spelen','flag',failed?'primary':'')
 return `<div class="result-view ${failed?'loss':''}"><div class="p-window"><div class="award-symbol">${icon(failed?'close':j.race?'trophy':icons[j.category])}</div>
    <small>${failed?'Opdracht mislukt':st}</small><h2>${j.title}</h2>
    <p>${esc(detail)}</p>
    ${failed?'':`<div class="p-actions"><strong>${money(payout)}</strong><strong>+${xp} XP</strong>${bonus?'<span>incl. '+money(bonus)+' bonus</span>':''}</div>`}
    ${unlocked?`<div class="unlock">${icon('garage')} ${unlocked} staat nu in je garage</div>`:''}
    <div class="p-actions">${nextButton}${btn('resume','Vrij rijden','car',!failed&&!next?'primary':'')}${btn('go:jobs','Opdrachten','book')}</div>
 </div></div>`
}
function statsPage(s,cfg){
 const c=s.stats
 const vals=[
   ['Verhaal',s.story+'/'+story.length],['Opdrachten voltooid',c.activities],['Speeltijd',playTime(s.seconds)],['Verdiend',money(c.earned)],
   ['Gereden',fmtDist(c.driven,cfg)],['Gevlogen',fmtDist(c.flown,cfg)],['Gevaren',fmtDist(c.sailed,cfg)],['Te voet',fmtDist(c.walked,cfg)],
   ['Gezwommen',fmtDist(c.swum,cfg)],['Topsnelheid',speed(c.bestSpeed,cfg)+' '+speedUnit(cfg)],['Drifttijd',fmtTime(c.drift)],['Races',c.races],
   ['Ontsnapt',c.escapes+'×'],['Aangehouden',c.caught+'×'],['Hoogste politieniveau',c.maxHeat+'/5'],['Verkeersschade',c.crashes+'×'],
   ['Bezorgingen',c.deliveries],['Taxiritten',c.taxis],['Sprongen',c.jumps],['Langste zweeftijd',c.airtime.toFixed(2)+' s'],
   ['Foto’s',c.photos],['Garage',Object.keys(s.garage).length+'/12'],['Speelhal gewonnen',c.arcade+'×'],['Cassettes',s.found.length+'/64']
 ]
 return '<div class="metrics stat-cards">'+vals.map(([name,value])=>metric(name,value)).join('')+'</div>'
}
export function logbook(p){
 const sim=p.app.sim,s=sim.snapshot(),rank=rankFor(s.xp),style=STYLES[s.style],cfg=p.app.cfg
 const which=p.args.tab||'stats'
 const data=[['stats','Overzicht'],['awards','Prestaties'],['tapes','Cassettes'],['radar','Flitspalen'],['areas','Gebieden']]
 const tabs=data.map(([id,n])=>tab('logtab:'+id,n,id===which)).join('')
 const unlocked=s.achievements.length
 const bio=`<div class="player-name"><img src="art/people/${s.style}.png" alt=""><div><h2>${style.label}</h2><b>Niveau ${rank} · ${rankName(rank)}</b><small>${s.xp} XP &nbsp; / &nbsp; ${rank*rank*150} XP</small></div>
    <div class="profile-actions">${btn('go:shop','Kleding','user')}${btn('go:album','Fotoalbum','camera')}</div></div>`
 const title=which==='awards'?unlocked+' / '+awards.length+' prestaties':which==='tapes'?s.found.length+' / 64 cassettes':
  which==='radar'?radarSites.filter(o=>(s.records[o.id]||0)>=o.goal).length+' / 16 snelheidsdoelen':
  which==='areas'?s.visited.length+' / '+Object.keys(districts).length+' gebieden':''
 let list=[]
 if(which==='awards')list=awards.map(o=>{
   const live=s.achievements.includes(o.id)
   return `<article class="award-card ${live?'won':''}">${icon(live?'trophy':'star')}<div><b>${o.title}</b><p>${o.desc}</p><small>${live?'Behaald':money(o.bonus)}</small></div></article>`
 })
 if(which==='tapes')list=sim.explore.tapes.map(o=>{
    const found=s.found.includes(o.id),track=s.perks.tracker&&!found
    return row(track?'pin:'+o.x+':'+o.z:'',found?'check':'spark',pad(o.index+1)+'  ·  '+o.title,placeName(o.x,o.z),track?icon('pin'):found?'Gevonden':'',found,!track)
 })
 if(which==='radar')list=radarSites.map(o=>{
    const record=s.records[o.id]||0
    return row('pin:'+o.x+':'+o.z,record>=o.goal?'check':'camera',o.name,'Record · '+speed(record,cfg)+' '+speedUnit(cfg),speed(o.goal,cfg)+' '+speedUnit(cfg),record>=o.goal)
 })
 if(which==='areas')list=Object.entries(districts).map(([id,name])=>{
    const found=s.visited.includes(id)
    return row('',found?'check':'pin',name,found?'Ontdekt':'Te ontdekken','',found,true)
 })
 const help=which==='tapes'?'Rijd of loop door zwevende cassettes. De cassetteradar uit de winkel onthult hun locaties.':which==='radar'?'Rijd door de meetpunten en haal de doelsnelheid. Selecteer een flitspaal voor een route.':which==='awards'&&sim.sandbox?'Prestaties worden alleen in de verhaalmodus vrijgespeeld.':''
 const body=`<div class="p-scroll profile" data-scroll="log">${bio}
 ${title?'<h3 class="p-sub">'+title+'</h3>':''}${help?'<p>'+help+'</p>':''}
 ${which==='stats'?statsPage(s,cfg):'<div class="award-grid">'+list.join('')+'</div>'}</div>`
 return p.layout('Logboek',tabs,body,'logbook',s.mode==='story'?'Verhaal · Dag '+s.day:'Sandbox')
}
