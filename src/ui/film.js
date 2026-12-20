import {playback} from '../game/replay.js'
import {by,esc} from './elements.js'
import {icon} from './icons.js'
import {crew} from '../game/story.js'
import {scenes,clipFor,applies,dialogueStart} from '../game/cinema.js'
import {ShotList} from '../game/shots.js'

const speakers={alex:{name:'Alex Marín',color:'#ffca70'},dani:{name:'Dani Marín  /  1969',color:'#a7eceb'},...crew}
const cc=(a)=>!a.cfg.subtitles?'Off':a.cfg.subtitleLanguage==='nl'?'NL':'EN'
const readable=l=>l.seconds||Math.min(11,Math.max(2.62,l.en?.length*.051+1.4||0))

export function primeFilm(app){
 const st=app.sim.jobs.stage
 const {x,z}=app.sim.focus
 const id=st?.who&&(st.x-x)**2+(st.z-z)**2<72*72?st.id:null
 if(app.primed===id)return
 app.primed=id
 const scene=scenes[id]
 app.sound.primeStory(scene?.score||null)
 if(scene){
   app.voice.load(clipFor(scene.lines.find(l=>l.who&&applies(l,app.sim.save.choices)),app.sim.player.style))
   if(app.cfg.detail>=1.28)app.models.prepareCast(new ShotList(app.sim,st).actors,st)
 }
}
export function openFilm(a,stage,replay=false){
 if(a.film||!scenes[stage.id])return
 const {voice,sound,controls,cfg}=a
 const sim=replay?playback(a.sim,stage):a.sim
 const origin=document.activeElement
 if(replay)a.panels.root.hidden=true
 const frame=new ShotList(sim,stage),scene=frame.scene
 const cast=a.models.prepareCast(frame.actors,stage)
 a.state='film'
 controls.clear();controls.unlockPointer()
 a.hud.root.hidden=true;a.monitor.hide()
 a.hud.voiceTimer=0
 voice.stop();voice.pause(false);sound.pause(false)
 sound.scene?.reset()
 sound.story(scene.score)
 a.primed=null
 const root=document.createElement('section')
 root.id='film';root.tabIndex=-1
 if(replay)root.className='is-replay'
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true')
 root.setAttribute('aria-label',scene.title)
 root.innerHTML=`<header><div><i></i><b>${esc(scene.title)}</b><span>${esc(scene.place)}</span></div>
    ${replay?' <button class="film-leave" title="Exit replay · Q">Exit replay</button>':''}
    <button class="film-cc" title="Subtitles · C"></button><button class="film-hold" title="Pause · Esc">${icon('pause')}<span>Pause</span></button></header>
   <div class="film-card" hidden><label>${esc(scene.place)}</label><strong>${esc(scene.title)}</strong></div>
   <div class="film-captions" role="status" aria-live="polite" hidden></div>
   <div class="film-pick" hidden></div>
   <div class="film-pause" hidden><button>${icon('play')} Resume</button></div>
   <footer><span class="film-index">${replay?'Replay <em>/</em> Your choices won’t be saved':'SOLARA BAY <em>/</em> 1989'}</span>
      <span class="film-progress" aria-hidden="true"><i></i></span>
      <button class="film-auto" title="Auto-advance · A"></button>
      <button class="film-repeat" title="Replay line · R">Replay</button>
      <button class="film-skip" title="Skip to decision or end · X">Skip</button>
      <button class="film-next" title="Next line · Space">Next ${icon('play')}</button>
   </footer>`
 by('game').appendChild(root)
 root.focus({preventScroll:true})
 const el=k=>root.querySelector('.film-'+k)
 const sub=el('captions'),choice=el('pick'),card=el('card'),hold=el('hold'),ccBtn=el('cc'),pause=el('pause')
 let index=-1,line,paused=false,prev=0,raf=0,nextFrame=0,spoken=false,hasVoice=false,age=0,endAt=0,focused=-1,ready=false
 let loading=replay||Boolean(cfg.portraits&&cfg.detail>=1.28)
 const ctl=a.film={frame,replay,get line(){return line},get paused(){return paused},key,toggle,close}
 function captions(){
   el('auto').innerText=cfg.autoDialogue?'Auto':'Manual'
   el('auto').setAttribute('aria-pressed',String(cfg.autoDialogue))
   ccBtn.innerHTML=`<b>CC</b> ${cc(a)}`
   ccBtn.setAttribute('aria-label','Subtitles · '+cc(a))
   sub.hidden=!cfg.subtitles||!line.en
   sub.lang=cfg.subtitleLanguage
   if(!sub.hidden){
      const s=speakers[line.who]||speakers.alex
      sub.innerHTML=`<b style="color:${s.color}">${esc(s.name)}</b><span>${esc(cfg.subtitleLanguage==='nl'?line.nl:line.en)}</span>`
   }else sub.replaceChildren()
 }
 function toggleAuto(){
   cfg.autoDialogue=!cfg.autoDialogue
   a.saveOptions();captions()
   root.focus({preventScroll:true})
 }
 function toggleCC(){
   const state=cc(a)
   cfg.subtitles=state!=='NL'
   if(cfg.subtitles)cfg.subtitleLanguage=state==='EN'?'nl':'en'
   a.saveOptions();captions()
 }
 function toggle(stop=!paused){
   if(paused===stop)return
   paused=stop;prev=0
   voice.pause(stop);sound.pause(stop)
   pause.hidden=!stop
   root.classList.toggle('is-paused',paused)
   hold.innerHTML=icon(stop?'play':'pause')+(stop?'<span>Resume</span>':'<span>Pause</span>')
   hold.title=(stop?'Resume':'Pause')+' · Esc'
   if(stop){
      cancelAnimationFrame(raf)
      pause.querySelector('button').focus({preventScroll:true})
   }else{
      root.focus({preventScroll:true})
      nextFrame=0;if(!loading)raf=requestAnimationFrame(run)
   }
 }
 function close(advance=true){
   if(a.film!==ctl)return
   cancelAnimationFrame(raf)
   voice.stop();sound.story(null)
   root.remove()
   a.film=null
   if(replay){
      sound.pause(true);voice.pause(true)
      a.r.frames=0;a.state='panels'
      a.panels.root.hidden=false
      origin?.focus?.({preventScroll:true})
      const {x,z}=a.sim.focus
      a.stream.warm(x,z).then(()=>{
        if(a.state==='panels'&&a.sim&&!a.film&&a.r){
           a.models.draw(a.sim,a.camera.calculate(a.sim,0),0)
           a.r.frames=0
        }
      }).catch(e=>{if(a.state==='panels')a.fail(e)})
      return
   }
   a.camera.reset(sim);a.r.frames=0
   a.resume()
   if(advance&&sim.jobs.stage===stage)sim.jobs.next()
 }
 function jump(){
   if(paused||line?.key)return
   select(index+1,true)
 }
 function pick(i){
    const value=line.answers?.[i]?.[0]
    if(paused||!value)return
    sim.save.choices[line.key]=value
    if(line.key==='ending')sim.save.ending=value
    if(!replay){sim.jobs.live.reply=line.key;sim.saveNow()}
    sound.ui('confirm')
    select(index+1)
 }
 function select(i,skip=false){
   const lines=scene.lines
   while(i<lines.length&&(!applies(lines[i],sim.save.choices)||skip&&!lines[i].key))i++
   if(i>=lines.length){close();return}
   voice.stop()
   index=i;line=lines[i]
   spoken=hasVoice=false;ready=false
   age=0;endAt=readable(line)
   frame.cut(line)
   a.r.frames=0
   choice.hidden=!line.key
   card.hidden=i!==0||!!line.en
   el('progress').firstElementChild.style.width=(100*(i+1)/lines.length)+'%'
   el('next').disabled=el('skip').disabled=!!line.key
   el('repeat').disabled=!line.who
   el('skip').textContent=lines.slice(i+1).some(l=>l.key)?'To choice':'Skip'
   root.focus({preventScroll:true})
   if(line.key){
      choice.innerHTML=`<h2>${esc(line.title)}</h2><div>${line.answers.map(([,label,note],n)=>`<button data-index="${n}">
        <kbd>${n+1}</kbd><span><b>${esc(label)}</b><small>${esc(note)}</small></span></button>`).join('')}</div>`
      choice.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>pick(j))
      focused=-1
   }else choice.replaceChildren()
   captions()
   const current=clipFor(line,sim.player.style)
   if(current)voice.load(current)
   for(const l of lines.slice(i+1,i+5)){
     if(applies(l,sim.save.choices)&&l.who)voice.load(clipFor(l,sim.player.style))
   }
 }
 function next(){
   if(paused)toggle(false)
   else if(!line.key)select(index+1)
 }
 function key(code,down,e={}){
    if(code==='Tab')return false
    if(!down||e.repeat)return true
    if(replay&&(code==='KeyQ'||loading&&code==='Escape')){close(false);return true}
    if(loading)return true
    if(code==='KeyA'){toggleAuto();return true}
    if(code==='KeyC'){toggleCC();return true}
    if(code==='Escape'||code==='KeyP'){toggle();return true}
    if(paused){
       if(['Space','Enter','KeyE'].includes(code))toggle(false)
       return true
    }
    const enter=['Enter','NumpadEnter','Space','KeyE'].includes(code)
    if(enter&&document.activeElement?.matches?.('#film button:focus-visible')&&!choice.contains(document.activeElement)){
       document.activeElement.click()
       return true
    }
    if(line.key){
       if(['ArrowRight','ArrowDown','ArrowUp','ArrowLeft'].includes(code)){
         const n=line.answers.length,inc=['ArrowRight','ArrowDown'].includes(code)?1:-1
         focused=focused<0?inc>0?0:n-1:(focused+inc+n)%n
         choice.querySelectorAll('button')[focused].focus({preventScroll:true})
       }else if(/^Digit[12]$|^Numpad[12]$/.test(code))pick(+code.at(-1)-1)
       else if(enter){
         const btn=choice.querySelector('button:focus')
         if(btn)btn.click()
         else if(focused<0){focused=0;choice.querySelector('button').focus({preventScroll:true})}
       }
    }else if(code==='KeyX')jump()
    else if(code==='KeyR'&&line.who)select(index)
    else if(enter||code==='ArrowRight')next()
    return true
 }
 function run(now){
    if(a.film!==ctl||paused)return
    if(now<nextFrame){raf=requestAnimationFrame(run);return}
    const dt=prev?Math.min(.45,Math.max(0,(now-prev)*.001)):0
    prev=now;nextFrame=now+1000/Math.min(120,cfg.limit||120)-1.4
    try{
       if(ready){
          if(!voice.waiting)age+=dt
          if(voice.active){
             hasVoice=true
             endAt=Math.max(age+.31,voice.duration+.36)
          }else if(!voice.waiting&&hasVoice&&!spoken){
             spoken=true;endAt=age+.42
          }
          if(cfg.autoDialogue&&!line.key&&!voice.active&&!voice.waiting&&age>=endAt){
             select(index+1)
             if(a.film!==ctl)return
          }
       }
       a.currentDt=dt
       const mouth=line.who?voice.active?voice.mouth:spoken||voice.waiting?0:undefined:0
       const cam=frame.sample(dt,mouth,innerWidth/innerHeight)
       // Pedestrians, traffic and the wheel keep moving. Freeze the player,
       // pursuit and mission timers until control returns.
       let remaining=dt
       while(remaining>1e-6){
          const substep=Math.min(remaining,1/30)
          sim.time+=substep;sim.frame++
          if(!replay)sim.population.update(substep)
          sim.weather.flash=Math.max(0,sim.weather.flash-substep*3)
          remaining-=substep
       }
       a.models.draw(sim,cam,dt||1/60)
       if(!ready){
          ready=true
          if(line.fx==='two'||line.fx==='answer')voice.answer(line.fx==='answer')
          else if(line.fx)sound.tape(line.fx)
          if(line.who)voice.speak(clipFor(line,sim.player.style))
       }
    }catch(error){close(false);a.fail(error);return}
    raf=requestAnimationFrame(run)
 }
 el('auto').onclick=toggleAuto
 ccBtn.onclick=()=>{toggleCC();root.focus({preventScroll:true})}
 pause.querySelector('button').onclick=()=>toggle(false)
 hold.onclick=()=>toggle()
 el('skip').onclick=jump
 el('next').onclick=next
 el('repeat').onclick=()=>{if(!paused&&line.who)select(index)}
 function begin(){
    if(a.film!==ctl)return
    loading=false
    root.classList.remove('is-loading')
    select(replay?0:dialogueStart(scene,sim.jobs.live,sim.save.choices))
    if(!paused)raf=requestAnimationFrame(run)
 }
 if(replay){
    el('leave').onclick=()=>close(false)
    root.classList.add('is-loading')
    Promise.all([a.stream.warm(stage.x,stage.z),a.models.props.loadScene(stage),cast])
      .then(begin).catch(e=>{if(a.film===ctl){close(false);a.fail(e)}})
 }else if(loading){
    root.classList.add('is-loading')
    Promise.race([cast,new Promise(ok=>setTimeout(ok,2450))]).then(begin)
 }else begin()
}
