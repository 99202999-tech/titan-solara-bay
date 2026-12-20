import {icon} from './icons.js'
import {key,by,esc,pad,fmtDist,speedUnit,speed,prettyClock,hide,txt,html} from './elements.js'
import {angle,TAU,PI,clamp,lerp,heading,mod,distance} from '../core/math.js'
import {money,fmtTime,sections,icons} from '../game/catalog.js'
import {VEHICLES} from '../assets/vehicles.js'
import {sideTitles} from '../game/subtitles.js'
import {pierCast,pierTarget,readyToPose,pierShot,stampCount,pierTitle} from '../game/pier.js'
import {crew} from '../game/story.js'
import {weatherTypes} from '../game/profile.js'
import {placeName} from '../world/geo.js'
import {rankFor} from '../game/explore.js'

const compass=['N','NE','E','SE','S','SW','W','NW']
function ticks(yaw){
 let out=''
 const deg=mod(yaw*180/PI,360)
 const base=Math.round(deg/15)*15
 for(let i=-5;i<=5;i++){
    const d=base+i*15
    const name=mod(d,45)===0?compass[mod(d,360)/45]:''
    out+=`<i style="left:${(d-deg)*.69+50}%">${name}</i>`
 }
 return out
}
function qAction(sim){
 if(sim.transfer||sim.ride||sim.stopping||sim.climbing)return ''
 if(sim.jobs.live?.inside){
    const type=sim.jobs.stage?.type
    if(['tune','choice','studio','scene'].includes(type))return 'use'
    if(type==='photo')return 'photo'
    if(type==='stop'&&Math.abs(sim.focus.speed)>4)return ''
 }
 if(sim.jobs.hint?.startsWith('Get out'))return 'enter'
 if(readyToPose(sim))return 'photo'
 if(sim.explore.prompt)return 'use'
 if(sim.vehicle?.damage>.87)return 'garage'
 return ''
}
function hint(sim,cfg){
 const q=sim.jobs.live,s=sim.jobs.stage,o=sim.focus
 const k=a=>key(a,cfg)
 if(sim.ride)return k('camera')+' Change view  '+k('enter')+' Leave Lucero'
 if(sim.transfer)return ''
 if(sim.stopping)return 'Braking · steer to a safe spot'
 if(q?.inside){
    if(s.type==='tune')return k('use')+' Tune receiver'
    if(s.type==='photo')return k('photo')+' Take photo'
    if(s.type==='scene')return k('use')+' Talk to '+esc(crew[s.who].name)
    if(s.type==='studio')return k('use')+' Use tape deck'
    if(s.type==='choice')return k('use')+' Go live with Mira'
    if(s.type==='stop'&&Math.abs(o.speed)>4)return k('back')+' Brake'
 }
 if(sim.climbing)return 'Climbing onto South Pier'
 if(readyToPose(sim))return k('photo')+' Photograph Hal and the wheel'
 const where=sim.explore.prompt
 if(sim.jobs.hint&&sim.jobs.hint.startsWith('Get out'))return sim.jobs.hint
 if(where)return k('use')+' '+esc(where.label)

 if(sim.vehicle?.damage>.87)return k('garage')+' Repair'
 if(sim.inAir&&o.y-o.ground<4)return k('use')+' Ascend  '+k('down')+' Descend'
 if(sim.inAir)return k('down')+' Descend  '+k('jump')+' Hover'
 if(sim.player.swimming&&!sim.vehicle)return k('sprint')+' Swim faster'
 if(!sim.vehicle&&sim.player.rest<9&&sim.walkGuide>0)return k('forward')+k('left')+k('back')+k('right')+' Walk  '+k('sprint')+' Run  ·  Drag to look around'
 if(sim.tutorial>0){
    if(!sim.vehicle)return k('jump')+' Jump  '+k('sprint')+' Run  '+k('camera')+' Camera'
    if(Math.abs(o.speed)<1.4)return k('forward')+' Accelerate  '+k('left')+k('right')+' Steer  '+k('back')+' Brake'
    if(sim.tutorial>11)return k('sprint')+' Nitro  '+k('camera')+' Camera  '+k('jump')+' Handbrake'
    if(sim.sandbox)return k('sandbox')+' Sandbox  '+k('garage')+' Voertuigen'
    return k('map')+' Map  '+k('jobs')+' Missions  '+k('pause')+' Pause'
 }
 return ''
}
export class Hud {
 constructor(app){
   this.app=app;this.root=by('hud')
   this.root.innerHTML=`<div id="game-overlay">
      <div id="h-shade"></div>
      <button id="objective" data-menu="jobs"></button>
      <div id="compass"><div></div></div>
      <div id="player-state"><div id="funds"></div><div id="heat"></div></div>
      <div id="stopwatch" hidden></div>
      <button id="nav" data-menu="map"><div id="gps-next" hidden></div><div class="nav-frame"><canvas id="minimap" width="380" height="270"></canvas><div class="nav-ref"></div></div>
        <div class="nav-location">${icon('pin')}<span><b id="street"></b><small id="district"></small></span><i id="map-key"></i></div></button>
      <div id="speaker" hidden></div>
      <div id="tach">
        <small id="vehicle-name"></small>
        <div id="tach-row"><em id="gear">N</em><b id="velocity">000</b><i id="units">km/h</i></div>
        <div class="tach-rpm"><i></i></div>
        <div class="tach-stats"><span>${icon('spark')} <i id="nitro"></i></span><span>${icon('tools')} <b id="condition"></b></span></div>
        <div id="altitude"></div>
      </div>
      <div id="stamina"><b></b><small></small></div>
      <button id="vehicle-action" data-world="enter" hidden></button>
      <button id="prompt" type="button" disabled></button>
      <div id="destination" hidden><span></span><i><b></b></i></div>
      <div id="near-tape" hidden></div>
      <div id="announcement" hidden></div>
      <div id="counter" hidden></div>
      <div id="hotkeys"></div>
   </div>
   <div id="photo-ui" hidden>
      <div class="camera-grid"><i></i></div>
      <header><span>${icon('camera')} Photo mode</span><strong id="photo-subject"></strong><button data-photo="close" class="icon-key">${icon('close')}</button></header>
      <footer><span id="photo-info"></span><button class="shutter" data-photo="capture" title="Take photo"></button><span id="photo-help"></span></footer>
   </div>
   <div id="touch" hidden></div>
   <div id="bench" hidden><div id="bench-title"></div><span>Benchmark · Esc to stop</span><div class="bar"><i id="bench-progress"></i></div></div>
   <div id="impact"></div><div id="saving" hidden>${icon('save')} Saved</div>`
   by("minimap").getContext("2d",{alpha:true,willReadFrequently:true})
   this.nodes=Object.fromEntries(Array.from(this.root.querySelectorAll('[id]')).map(el=>[el.id,el]))
   this.root.onclick=e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      if(btn.dataset.world)app.action(btn.dataset.world)
      if(btn.dataset.menu)app.menu(btn.dataset.menu)
      if(btn.dataset.photo==='capture')app.shutter()
      if(btn.dataset.photo==='close')app.togglePhoto()
   }
   this.reset()
 }
 reset(){
   this.voiceTimer=0;this.announcement=0;this.saved=0;this.mini=0;this.next=0;this.radioDelay=0
   for(const id of ['vehicle-action','speaker','announcement','counter','saving','destination'])hide(this.nodes[id],true)
   this.app.controls.touchUI(by('touch'))
   this.keys()
 }
 keys(){
    const cfg=this.app.cfg
    html(by('map-key'),key('map',cfg))
    html(by('hotkeys'),key('phone',cfg)+' Quick menu  '+key('pause',cfg)+' Pause')
    html(by('photo-help'),'Drag to aim<br>Scroll to zoom  '+key('jump',cfg)+' Photo')
 }
 dialogue({voice,text,duration=7,nl=null,clip=null,channel='dialogue'}){
   this.speech={voice,text,nl:nl||sideTitles[text]||text}
   this.app.voice?.speak(clip&&channel+'/'+clip,'radio')
   this.voiceTimer=duration
   this.caption()
 }
 caption(){
   if(!this.speech)return
   const {voice,text,nl}=this.speech
   this.captionLanguage=this.app.cfg.subtitleLanguage
   const c=crew[voice]||pierCast[voice]||crew.mira,el=by('speaker')
   html(el,`<div class="portrait" style="--crew:${c.color}"><img src="art/people/${c.style}.png" alt=""></div><div><b style="color:${c.color}">${c.name}</b> <i> / ${c.role}</i><p>${esc(this.captionLanguage==='nl'?nl:text)}</p></div>`)
 }
 announce(title,small='',seconds=3.6){
    this.announcement=seconds
    const el=by('announcement')
    html(el,'<small>'+esc(small)+'</small><strong>'+esc(title)+'</strong>')
    hide(el,false)
    if(!this.app.cfg.reduced)el.animate([{opacity:0,translate:'0 .7em'},{opacity:1,translate:'0'}],{duration:270})
 }
 indicator(dt,sim,cfg){
    const t=this.nodes
    this.voiceTimer-=dt;this.announcement-=dt;this.saved-=dt
    hide(t.saving,this.saved<=0)
    if(this.captionLanguage!==cfg.subtitleLanguage)this.caption()
    hide(t.speaker,!cfg.subtitles||this.voiceTimer<=0&&this.app.voice?.current?.kind!=='radio')
    hide(t.announcement,this.announcement<=0)
    const q=sim.jobs.live
    hide(t.counter,!q?.countdown)
    if(q?.countdown){
       const mark=q.countdown>3?'Ready':Math.ceil(q.countdown).toString()
       if(t.counter.textContent!==mark){
         txt(t.counter,mark)
         if(!cfg.reduced)t.counter.animate([{scale:'1.46',opacity:0},{scale:'.93',opacity:1,offset:.24},{scale:'1'}],430)
       }
    }
 }
 aim(sim,cfg,r){
    const dest=this.nodes.destination,o=sim.objective,p=sim.focus
    if(!o||!cfg.guide||sim.jobs.live?.inside&&!sim.save.waypoint&&sim.jobs.stage?.type!=='ring'){
      hide(dest,true);return
    }
    const distanceTo=distance(p,o)
    const lift=o.type==='ring'?0:clamp(4+distanceTo*.11,3,55)
    const pt=r.project(o.x,o.y+lift,o.z)
    const w=r.width,h=r.height
    const border=clamp(w*.1,57,116)
    const off=!pt.front||pt.x<border||pt.x>w-border
    const yaw=Math.atan2(r.forward[0],-r.forward[2])
    const dif=angle(heading(p,o)-yaw)
    let x=off?(dif>0?w-border:border):pt.x,y=off?h*.44:clamp(pt.y,h*.236,h*.68)
    hide(dest,false)
    dest.className=(sim.save.waypoint?'waypoint ':'')+(off?'off ':'')+(dif<0?'left':'')
    dest.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)'
    const extra=o.type==='ring'?' · '+Math.round(o.y)+' m':''
    txt(dest.firstChild,fmtDist(o.type==='ring'?Math.hypot(distanceTo,o.y-p.y):distanceTo,cfg)+extra)
 }
 task(sim,cfg){
   const q=sim.jobs.live,job=q?.job,s=sim.jobs.stage,p=this.nodes.objective,c=this.nodes.stopwatch
   if(!job){
     const pier=pierTarget(sim)
     if(pier){
       html(p,`<div class="obj-title">${icon('camera')} ${pierTitle} · ${stampCount(sim.save.pier)}/6</div><div class="obj-main">${esc(pier.title)}</div><small>South Pier  ·  ${fmtDist(distance(sim.player,pier),cfg)}</small>`)
       hide(c,true);return
     }
     const label=sim.sandbox?'Sandbox':'Free roam'
     html(p,`<div class="obj-title">${icon(sim.sandbox?'cube':'sun')} ${label}</div><div class="obj-free">${key(sim.sandbox?'sandbox':'jobs',cfg)} ${sim.sandbox?'Edit world':sim.jobs.currentStory?'Next mission':'Missions'}</div>`)
     hide(c,true);return
   }
   const count=job.steps.length>1?`<span>${q.step+1} / ${job.steps.length}</span>`:''
   const progress=s.target&&s.type!=='evade'&&!Number.isFinite(s.x)?Math.floor(q.progress+(q.drift||0))+' / '+s.target:''
   const place=job.rivals?`<span>Position ${q.place} / 4</span>`:''
   const fragile=job.fragile?'Cargo '+Math.max(0,100-Math.round(100*q.damage/job.fragile))+'%':''
   const hint=sim.jobs.hint||progress||fragile
   html(p,`<div class="obj-title">${icon(icons[job.category])} ${esc(job.title)}${count}${place}</div><div class="obj-main">${esc(s.title)}</div>${hint?'<small>'+esc(hint)+'</small>':''}`)
   hide(c,!job.race&&(!job.limit||['scene','choice','studio'].includes(s.type)))
   if(!c.hidden){
     const time=job.race?q.time:Math.max(0,job.limit-q.time)
     html(c,icon('clock')+fmtTime(time)+(job.race?'<small> / '+fmtTime(job.limit)+'</small>':''))
     c.classList.toggle('urgent',job.limit-q.time<16)
   }
 }
 state(sim,cfg){
    const {hour,type}=sim.weather,w=sim.wanted,s=sim.save
    const emblem=sim.weather.rain>.25?'rain':hour>=19.5||hour<5.7?'moon':'sun'
    const t=this.nodes
    html(t.funds,`<div title="${weatherTypes[type]}">${icon(emblem)} ${prettyClock(hour)}</div><b>${sim.sandbox?'∞':money(s.money)}</b>`)
    hide(t.heat,w.level<=0)
    if(w.level){
       const text=w.capture>.02?'Arrest':w.seen?'In sight':'Lose the patrols'
       const amount=w.capture>.02?w.capture:w.seen?1:w.escape/w.duration
       html(t.heat,`<div>${Array.from({length:5},(_,i)=>icon('star',i<w.level?'lit':'')).join('')}</div>
       <small>${text}</small><div class="heat-bar"><i style="width:${Math.round(100*amount)}%"></i></div>`)
       t.heat.classList.toggle('free',!w.seen&&!w.capture)
    }
    const o=sim.focus,tape=sim.explore.closeTape
    hide(t['near-tape'],!tape||w.level)
    if(tape&&!w.level)html(t['near-tape'],icon('spark')+' Cassette · '+fmtDist(distance(tape,o),cfg))
    const prompt=hint(sim,cfg)
    const act=qAction(sim)
    html(t.prompt,prompt);hide(t.prompt,!prompt)
    t.prompt.disabled=!act;t.prompt.dataset.world=act
    if(!act)t.prompt.removeAttribute('tabindex')
    const door=t['vehicle-action']
    const exit=!!sim.vehicle||!!sim.ride
    const active=(exit||!!sim.closest)&&!sim.transfer&&(!sim.inAir||o.y-o.ground<=.55)
    hide(door,!active)
    if(active){
      const label=sim.stopping?'Cancel':exit?Math.abs(o.speed)>.68?'Stop and exit':'Get out':'Get in'
      const input=this.app.controls.lastDevice==='pad'?'<kbd>B</kbd>':key('enter',cfg)
      html(door,input+'<span>'+label+(!exit?'<small>'+esc(VEHICLES[sim.closest.key].name)+'</small>':'')+'</span>')
      door.classList.toggle('on-foot',!sim.vehicle)
      door.classList.toggle('moving',exit&&Math.abs(o.speed)>3&&!sim.stopping)
      door.classList.toggle('urgent',!!sim.stopping||!!sim.jobs.hint?.startsWith('Get out'))
    }
    hide(t.hotkeys,!!prompt||!!w.level)
 }
 map(sim,cfg,r,dt){
    const t=this.nodes,o=sim.focus
    hide(t.nav,!cfg.mini)
    if(!cfg.mini)return
    this.app.atlas?.mini(t.minimap,Math.atan2(r.forward[0],-r.forward[2]))
    const street=sim.roads.nearest(o.x,o.z,17)
    const chunk=placeName(o.x,o.z)
    const name=sim.inRoom?.label||(!sim.inAir&&!sim.inWater&&street?.e?.name)
    txt(t.street,name||chunk)
    txt(t.district,name?chunk:sim.inAir?'Airspace':sim.inWater?'Open water':'Solara Bay')
    const gps=t['gps-next']
    hide(gps,!sim.route.length||!cfg.guide)
    if(gps.hidden)return
    gps.classList.toggle('marked',!!sim.save.waypoint)
    let rot=0,dist=sim.routeLeft
    for(let i=1;i<sim.route.length;i++){
       const p=sim.route[i]
       if(distance(o,p)<15&&i+1<sim.route.length)continue
       rot=angle(heading(o,p)-o.dir);break
    }
    html(gps,`<b style="transform:rotate(${Math.round(rot*180/PI)}deg)">↑</b> ${fmtDist(dist,cfg)}`)
 }
 drive(sim,cfg){
   const v=sim.vehicle,t=this.nodes
   hide(t.tach,!v);hide(t.stamina,!!v||!!sim.ride)
   if(!v){
      t.stamina.firstChild.style.width=Math.floor(100*sim.player.stamina)+'%'
      txt(t.stamina.lastChild,sim.player.swimming?'Swimming':sim.player.action==='run'?'Sprinting':'On foot')
      return
   }
   const k=speed(Math.abs(v.speed)*3.6,cfg)
   txt(t['vehicle-name'],VEHICLES[v.key].name)
   txt(t.units,speedUnit(cfg))
   html(t.velocity,'<span>'+'0'.repeat(Math.max(0,3-String(k).length))+'</span>'+k)
   const gear=sim.inAir?'H':v.speed<-.5?'R':Math.abs(v.speed)<.48?'N':v.gear
   txt(t.gear,String(gear))
   t.tach.classList.toggle('boost',!!v.boosting)
   const rpm=t.tach.querySelector('.tach-rpm i')
   rpm.style.transform='scaleX('+clamp(sim.inAir?v.rotorSpeed:v.rpm,0,1)+')'
   t.nitro.style.transform='scaleX('+clamp(v.nitro)+')'
   const health=Math.round(100*(1-v.damage))
   txt(t.condition,health+'%');t.condition.style.color=health<30?'var(--red)':''
   hide(t.altitude,!sim.inAir)
   if(sim.inAir)txt(t.altitude,Math.round(v.y)+' m ASL  ·  '+Math.round(v.y-v.ground)+' m above ground')
 }
 draw(dt){
   const {cfg,r,sim,benchmark,camera}=this.app,t=this.nodes
   const photo=camera.photo
   hide(t['game-overlay'],!cfg.hud||photo||benchmark)
   hide(t.bench,!benchmark)
   hide(t.touch,!this.app.controls.touch||!!benchmark)
   hide(t['photo-ui'],!photo)
   t.impact.style.opacity=cfg.flashes&&!cfg.reduced?clamp(sim.impact)*.9:0
   if(benchmark)return
   if(photo){
     const shot=sim.jobs.stage?.type==='photo',hal=readyToPose(sim)&&!sim.jobs.live?.inside,ok=hal?pierShot(sim,r.cam,r.width/r.height):sim.jobs.photoReady(r.cam)
     txt(t['photo-subject'],hal?ok?'In frame · The Seventh Face':'Frame Hal and the Ferris wheel':shot?ok?'In frame · '+sim.jobs.stage.title:sim.jobs.live.inside?'Frame the subject':'Go to the photo spot':'Solara Bay')
     t['photo-subject'].classList.toggle('ready',ok)
     txt(t['photo-info'],Math.round(camera.photoFov)+'°  ·  '+Math.round(camera.zoom*100)+'%  ·  '+r.w+'×'+r.h)
     return
   }
   if(!cfg.hud)return
   this.indicator(dt,sim,cfg)
   this.aim(sim,cfg,r)
   this.drive(sim,cfg)
   if((this.mini-=dt)<=0){this.mini=.05;this.map(sim,cfg,r,dt)}
   if((this.next-=dt)<=0){
      this.next=.085
      this.task(sim,cfg);this.state(sim,cfg)
      hide(t.compass,!cfg.compass||!!sim.jobs.task?.limit)
      if(!t.compass.hidden)html(t.compass.firstChild,ticks(Math.atan2(r.forward[0],-r.forward[2])))
   }
 }
}

