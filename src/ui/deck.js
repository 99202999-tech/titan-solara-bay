import {clamp} from '../core/math.js'
import {cuts,practice,peaks,nearPeak,inBand,counter} from '../game/tapes.js'
import {keyLabel,subtitleLanguage} from '../core/config.js'
import {by,esc} from './elements.js'
import {icon} from './icons.js'
import {createFaro} from '../render/faro.js'

const origin=location.origin
const at=(r,n)=>r.querySelector('.fd-'+n)
const instructions='Find the three peaks on the tape. Mark each one when the signal turns green.'
const controls=(k,text,btn,klass='')=>`<button type="button" class="fd-${btn} ${klass}" data-faro="${btn}"><kbd>${k}</kbd><span>${text}</span></button>`
const arrows=`<svg width="20" height="15" viewBox="0 0 20 15" fill="currentColor" aria-hidden="true"><path d="M1 0L10 7.5L1 15ZM10 0L19 7.5L10 15Z"/></svg>`
export function openDeck(app,options={}){
  if(app.deck||!app.sim||!app.canDrive)return
  const p=!!options.practice
  const i=clamp(Math.trunc(options.channel||0),0,2)
  const deck=app.deck=new Deck(app,p?practice[i]:cuts[i],p)
  deck.open()
}
class Deck{
 constructor(app,tape,p){
    this.app=app;this.audio=app.sound;this.voice=app.voice;this.tape=tape;this.practice=p
    this.cue=null
    this.keys=app.cfg.bindings;this.peaks=peaks[tape.channel]
    this.cursor=this.strength=this.count=this.moving=0
    this.playing=false;this.ready=false;this.closed=false;this.target=false
    this.abort=new AbortController()
    this.resetView()
 }
 resetView(){this.zoom=.86;this.yaw=0;this.pitch=.107;this.send('reset')}
 get done(){return this.count===3}
 open(){
    const a=this.app,t=this.tape
    a.state='studio';a.controls.clear();a.controls.unlockPointer()
    a.hud.root.hidden=true;a.monitor.hide();a.persist()
    a.sound.pause(false);a.sound.story('studio')
    this.voice?.pause(true)
    // The splice runs through the middle of a sentence. Only the full
    // replay joins the previous reel to the newly discovered fragments.
    if(t.join&&a.sim.save.seen.includes(t.join))this.lead=cuts.find(reel=>reel.id===t.join)
    if(this.voice?.enabled){
       for(const line of t.lines)if(line.clip)this.voice.load('archief/'+line.clip)
       if(this.lead)this.voice.load('archief/'+this.lead.lines.at(-1).clip)
    }
    const r=this.root=document.createElement('section')
    r.className='faro';r.setAttribute('role','dialog');r.setAttribute('aria-modal','true')
    r.setAttribute('aria-label','Radio Horizonte · Reel-to-reel recorder')
    const key=k=>esc(keyLabel(this.keys[k]))
    r.innerHTML=`<header>
         <div class="fd-brand"><i></i><div>Radio <em>Horizonte</em></div></div>
         <p>${this.practice?'Practice reel':'Sound archive'} <i>/</i> ${t.reel}</p>
         <div class="fd-cc" role="group" aria-label="Subtitles">
           <span>Subtitles</span>
           <button type="button" data-faro="cc" data-lang="off" aria-label="Subtitles off">Off</button>
           <button type="button" data-faro="cc" data-lang="en" aria-label="English subtitles">EN</button>
           <button type="button" data-faro="cc" data-lang="nl" aria-label="Dutch subtitles" title="Nederlands">NL</button>
         </div>
         <button class="fd-leave" data-faro="leave"><kbd>Esc</kbd> Back ${icon('close')}</button>
      </header>
      <div class="fd-core">
       <div class="fd-stage">
        <div class="fd-surface"></div>
        <div class="fd-light"></div>
        <div class="fd-intro">
         <h2>FARO <strong>HR-9</strong></h2>
         <p>Setting up the studio</p><div><i></i></div>
         <button data-faro="lite">Use lightweight 3D</button>
        </div>
        <div class="fd-lens"><span>Drag to rotate · Scroll to zoom</span><button data-faro="reset" aria-label="Reset camera">${icon('camera')}</button></div>
        <span class="fd-engine"></span>
        <div class="fd-caption" hidden aria-live="polite" aria-atomic="true"><b></b><span></span></div>
       </div>
       <div class="fd-side">
        <div class="fd-reel"><span>${t.date}</span><b>${t.reel}</b></div>
        <h1>${esc(t.title)}</h1>
        <p class="fd-hint">${instructions}</p>
        <div class="fd-lines" aria-live="polite">${t.lines.map((l,i)=>`<div><b>0${i+1}</b><span>Clip ${i+1}</span></div>`).join('')}</div>
        <div class="fd-status" role="status">Looking for a signal</div>
       </div>
      </div>
      <div class="fd-mixer">
       <div class="fd-bars">
        <div class="fd-timer"><span>Time</span><strong>00.00</strong> <b>/ 17 s</b></div>
        <div class="fd-scope" role="slider" aria-label="Tape position in seconds" aria-valuemin="0" aria-valuemax="17" aria-valuenow="0" tabindex="0">
          <canvas width="1120" height="88"></canvas>
          <div class="fd-needle"></div>
        </div>
        <div class="fd-amplitude"><small>Signal</small><span></span><div><i></i></div></div>
       </div>
       <div class="fd-buttons">
        ${controls(key('left'),arrows+'<em>Rewind</em>','back')}
        ${controls(key('right'),arrows+'<em>Fast-forward</em>','forward')}
        ${controls(key('jump'),icon('play')+' Play','play')}
        ${controls(key('use'),'Mark','mark','hot')}
        ${this.practice?controls('N','Next reel','next',''):''}
        ${controls('Enter','Continue','finish','hot')}
       </div>
      </div>`
    by('game').append(r)
    for(const n of ['stage','surface','intro','engine','lines','status','scope','needle','amplitude','play','mark','back','forward','finish','next','timer','lens','caption','cc'])this[n+'El']=at(r,n)
    for(const button of [this.finishEl,this.nextEl])if(button)button.hidden=true
    this.timeline=this.scopeEl.querySelector('canvas')
    this.amp=this.amplitudeEl.querySelector('i');this.digital=this.timerEl.querySelector('strong')
    this.readout=this.amplitudeEl.querySelector('span')
    this.backEl.setAttribute('aria-label','Rewind')
    this.forwardEl.setAttribute('aria-label','Fast-forward')
    this.captions()
    this.scopeEl.focus({preventScroll:true})
    this.drawWave();this.render(0,0)
    this.bind()
    this.unity()
 }
 bind(){
    const signal=this.abort.signal
    window.addEventListener('message',e=>this.receive(e),{signal})
    const hold=()=>{
       this.idle()
       if(this.cue&&this.voice?.current===this.cue.request)this.pauseClip(true)
    }
    window.addEventListener('blur',hold,{signal})
    document.addEventListener('visibilitychange',()=>{if(document.hidden)hold()},{signal})
    const r=this.root,s=this.stageEl,t=this.scopeEl
    r.onpointerdown=e=>{
       const b=e.target.closest('button')
       if(!b)return
       e.preventDefault()
       if(b===this.backEl||b===this.forwardEl){
         b.setPointerCapture(e.pointerId)
         this.turn(b===this.backEl?-1:1)
       }
    }
    for(const b of [this.backEl,this.forwardEl]){
       b.onlostpointercapture=()=>this.turn(0)
    }
    r.onclick=e=>{
       const b=e.target.closest('button')
       if(!b)return
       switch(b.dataset.faro){
        case 'leave':this.close(this.done);break
        case 'lite':this.light();break
        case 'cc':this.captions(b.dataset.lang);break
        case 'listen':this.listen(Number(b.dataset.clip));break
        case 'mark':this.mark();break
        case 'play':this.toggle();break
        case 'back':case 'forward':
           if(!e.detail)this.seek(this.cursor+(b===this.backEl?-1:1)*.017)
           break
        case 'reset':this.resetView();break
        case 'finish':this.close(true);break
        case 'next':this.nextTape();break
       }
    }
    const seek=e=>{
       const box=t.getBoundingClientRect()
       this.seek(clamp((e.clientX-box.x)/box.width))
    }
    t.onpointerdown=e=>{t.setPointerCapture(e.pointerId);seek(e)}
    t.onpointermove=e=>{if(t.hasPointerCapture(e.pointerId))seek(e)}
    s.onwheel=e=>{
       this.zoom=clamp(this.zoom+clamp(e.deltaY,-150,150)*.0011,.47,1.46)
       this.send('zoom:'+this.zoom);e.preventDefault()
    }
    let drag
    s.onpointerdown=e=>{
       if(e.target.closest('button'))return
       drag={x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch}
       s.setPointerCapture(e.pointerId)
    }
    s.onpointermove=e=>{
       if(!drag||!s.hasPointerCapture(e.pointerId))return
       this.yaw=clamp(drag.yaw-(e.clientX-drag.x)*.006,-1.03,1.03)
       this.pitch=clamp(drag.pitch+(e.clientY-drag.y)*.006,-.07,.79)
       this.send(`pan:${this.yaw}:${this.pitch}`)
    }
 }
 unity(){
    if(!window.WebAssembly||!window.DecompressionStream||typeof WebGL2RenderingContext==='undefined'){
       this.light()
       return
    }
    const frame=this.frame=document.createElement('iframe')
    frame.title='Faro HR-9 · Unity';frame.tabIndex=-1
    frame.src='./studio/player.html'
    this.surfaceEl.append(frame)
    this.timeout=setTimeout(()=>{if(!this.ready&&!this.closed)this.light()},27000)
 }
 send(command){
    if(this.lite)this.redraw=true
    if(this.ready&&this.frame)this.frame.contentWindow.postMessage({target:'faro',command},origin)
 }
 receive(e){
    if(!this.frame||e.source!==this.frame.contentWindow||e.origin!==origin||e.data?.source!=='faro')return
    const {type,value:v,extra:x,kind}=e.data
    if(type==='failed'){this.light();return}
    if(type==='progress'){
       this.introEl.querySelector('i').style.width=Math.round(v*100)+'%'
       return
    }
    if(type==='ready'){
       clearTimeout(this.timeout);this.ready=true;this.introEl.hidden=true
       this.engineEl.textContent='Unity • HR-9'
       this.send('load:'+this.tape.channel)
       this.replayPosition()
       return
    }
    if(!this.ready||type!=='signal'||!Number.isFinite(v+x))return
    if(kind===1)this.render(v,x)
    if(kind===2)this.reveal(v,x)
    if(kind===3)this.miss(x)
    if(kind===4)this.idle()
 }
 replayPosition(){
    this.send(`pan:${this.yaw}:${this.pitch}`)
    this.send('zoom:'+this.zoom)
    if(this.cursor>0)this.send('seek:'+this.cursor)
    if(this.playing)this.send('play:1')
    if(this.moving)this.send('turn:'+this.moving)
 }
 stopFrame(){
    const f=this.frame
    if(!f)return
    this.frame=null
    f.contentWindow?.postMessage({target:'faro',close:true},origin)
    f.style.visibility='hidden'
    // Keep the frame connected during UnityInstance.Quit so it can dispose
    // of its WebGL context cleanly even when the studio is closed repeatedly.
    f.style.cssText='position:fixed;inset:auto 0 0 -3px;width:1px;height:1px;visibility:hidden'
    const stop=e=>{
      if(e&&(e.origin!==origin||e.source!==f.contentWindow||e.data?.source!=='faro'||e.data.type!=='quit'))return
      window.removeEventListener('message',stop)
      clearTimeout(timer);f.remove()
      if(this.closed)this.root.remove()
    }
    const timer=setTimeout(()=>stop(),1800)
    window.addEventListener('message',stop)
 }
 async light(){
    if(this.lite||this.closed)return
    this.lite=true;this.ready=false
    clearTimeout(this.timeout);this.stopFrame()
    this.introEl.querySelector('button').hidden=true
    const canvas=document.createElement('canvas')
    canvas.setAttribute('aria-label','Faro HR-9 · WebGL 2')
    this.surfaceEl.append(canvas)
    try{
       this.model=await createFaro(canvas,this.abort.signal)
       if(this.closed){this.model.dispose();return}
       this.engineEl.textContent='WebGL 2 • HR-9'
       this.introEl.hidden=true
    }catch{
       if(this.closed)return
       this.engineEl.textContent='Audio • HR-9'
       this.introEl.querySelector('p').textContent='Tape controls ready · 3D unavailable'
       this.introEl.querySelector('p+div').hidden=true
       this.lensEl.hidden=true
    }
    this.ready=true
    // At rest only the two VU needles move. Keep the audio and controls
    // responsive without continuously shading a static 3D studio.
    const rest=this.app.cfg.reduced||this.app.hw?.soft?Infinity:this.app.cfg.preset==='Potato'?180:116
    let last=0,painted=-Infinity
    const repaint=()=>{this.redraw=true}
    window.addEventListener('resize',repaint,{signal:this.abort.signal})
    canvas.addEventListener('webglcontextrestored',repaint,{signal:this.abort.signal})
    const update=now=>{
       if(this.closed)return
       this.animation=requestAnimationFrame(update)
       if(now-last<39)return
       const dt=Math.min(.1,(now-last)/1000);last=now
       if(!this.done)this.cursor=clamp(this.cursor+dt*(this.moving*.22+(this.playing?1/17:0)))
       if(this.cursor>=1&&this.playing)this.idle()
       this.render(this.cursor,this.done?0:nearPeak(this.cursor,this.peaks[this.count]))
       if(!this.redraw&&!this.playing&&!this.moving&&now-painted<rest)return
       this.redraw=false;painted=now
       this.model?.draw({cursor:this.cursor,strength:this.strength,playing:this.playing,moving:this.moving,
            yaw:this.yaw,pitch:this.pitch,zoom:this.zoom,done:this.done,time:now/1000})
    }
    this.animation=requestAnimationFrame(update)
 }

 // Only one restored take plays at a time. Voice owns decoding and the
 // audio clock. The same 24 Hz signal callback refreshes both renderers.
 captions(mode){
    const cfg=this.app.cfg
    if(mode){
       cfg.subtitles=mode!=='off'
       if(cfg.subtitles)cfg.subtitleLanguage=subtitleLanguage(mode)
       this.app.saveOptions()
       if(this.cue)this.cue.read=false
    }
    const selected=cfg.subtitles?subtitleLanguage(cfg.subtitleLanguage):'off'
    for(const button of this.ccEl.querySelectorAll('button')){
       button.setAttribute('aria-pressed',String(button.dataset.lang===selected))
    }
    for(let i=0;i<this.count;i++)if(!this.tape.lines[i].clip)this.note(i)
    this.caption()
 }
 note(i){
    const cfg=this.app.cfg,txt=this.linesEl.children[i].lastChild
    // Written evidence remains available even when spoken subtitles are off.
    txt.lang=cfg.subtitles?subtitleLanguage(cfg.subtitleLanguage):'en'
    txt.textContent=this.tape.lines[i][txt.lang]
 }
 caption(){
    const cue=this.cue,el=this.captionEl,cfg=this.app.cfg
    const show=!!cue&&cue.mode!=='loading'&&(cfg.subtitles||cue.read)
    el.hidden=!show
    this.stageEl.classList.toggle('has-caption',show)
    if(!show){
       el.firstChild.textContent=el.lastChild.textContent=''
       return
    }
    const line=cue.line
    el.lang=subtitleLanguage(cfg.subtitleLanguage)
    el.firstChild.textContent=el.lang==='nl'&&line.nlSpeaker||line.speaker
    el.lastChild.textContent=line[el.lang]
 }
 stopClip(){
    const cue=this.cue
    if(!cue)return
    if(cue.request&&this.voice?.current===cue.request)this.voice.stop()
    if(cue.mode!=='unavailable')this.clipState('replay')
    this.cue=null
    this.caption()
 }
 pauseClip(paused){
    const cue=this.cue
    if(!cue?.request||this.voice?.current!==cue.request)return
    // Audio can finish before a busy renderer dispatches the ended event.
    // A take paused at its very end must still offer a working Replay.
    if(paused&&this.voice.active&&this.voice.elapsed+.005>=this.voice.duration){
       this.voice.stop()
       this.clipState('replay')
       return
    }
    cue.paused=paused
    this.voice.pause(paused)
    this.updateClip()
 }
 nextClip(from=0){
    return this.tape.lines.findIndex((line,i)=>i>=from&&i<this.count&&line.clip&&
       this.linesEl.children[i].lastChild.dataset.state!=='unavailable')
 }
 restored(){
    const first=this.nextClip(),playable=!this.practice&&first!==-1
    this.playEl.hidden=!playable
    at(this.root,'hint').textContent=this.practice?'Choose another reel to practice, or return to the city.':
       this.lead&&first===0&&this.nextClip(1)===1&&this.nextClip(2)===2?'Replay the call to hear both reels joined together.':
       playable?'Select a clip to hear it again, or replay the restored audio.':
       'Select a clip to read its transcript.'
 }
 listen(i,{chain=false,reveal=false,lead=false}={}){
    const line=lead?this.lead.lines.at(-1):this.tape.lines[i],voice=this.voice
    if(!line?.clip||i>=this.count||this.closed)return
    const previous=this.cue
    if(!chain&&previous?.i===i){
       if(previous.request&&voice?.current===previous.request){
         this.pauseClip(!previous.paused)
         return
       }
       if(previous.mode==='unavailable'&&previous.read){
         previous.read=false
         this.caption()
         return
       }
    }
    this.idle();this.stopClip()
    // Stop the synthesized search tone as soon as the real voice cuts in.
    this.audio.tape('stop')
    const cue=this.cue={i,line,chain,lead,button:this.linesEl.children[i].lastChild,request:null,paused:false,read:false}
    if(voice?.enabled&&cue.button.dataset.state!=='unavailable'){
       voice.speak('archief/'+line.clip,'tape')
       cue.request=voice.current
       voice.pause(false)
    }
    cue.manual=!reveal
    this.updateClip()
 }
 updateClip(){
    const cue=this.cue,voice=this.voice
    if(!cue||cue.mode==='unavailable'||cue.mode==='replay')return
    if(!cue.request||!voice.enabled||voice.current!==cue.request){
       // A failed load never gets a decoded buffer. No need to hold up the
       // mission, even with no AudioContext or with all audio turned off.
       if(cue.request&&voice.current===cue.request)voice.stop()
       if(!cue.request?.data||!voice.enabled){
          if(cue.lead){
             this.lead=null
             this.restored()
             this.listen(cue.i,{chain:true})
             return
          }
          cue.read=cue.manual&&!this.app.cfg.subtitles
          this.clipState('unavailable')
       }else this.clipState('replay')
       if(cue.chain){
          const next=this.nextClip(cue.lead?cue.i:cue.i+1)
          if(next!==-1)this.listen(next,{chain:true})
       }
       return
    }
    this.clipState(cue.paused?'paused':voice.waiting?'loading':'playing')
    if(voice.active&&voice.duration){
       // React to the end of the actual sound instead of waiting for a slow
       // frame. On pause or a new selection, discard the stale notification.
       if(cue.chain&&cue.source!==cue.request.src){
          cue.source=cue.request.src
          cue.source.addEventListener('ended',()=>{
             if(this.cue===cue&&!cue.paused)this.updateClip()
          },{once:true,signal:this.abort.signal})
       }
       cue.button.style.setProperty('--played',(clamp(voice.elapsed/voice.duration)*100).toFixed(1)+'%')
    }
 }
 clipState(mode){
    const cue=this.cue
    if(cue.mode===mode)return
    cue.mode=mode
    const b=cue.button,line=this.tape.lines[cue.i]
    const busy=mode==='playing'||mode==='loading',missing=mode==='unavailable'
    if(missing||mode==='replay')cue.paused=false
    const action=busy?'Pause':missing?'Read transcript':cue.paused?'Resume':'Replay'
    b.dataset.state=mode
    b.setAttribute('aria-label',action+' · '+line.title)
    const info=cue.lead&&busy?this.lead.reel:counter(this.peaks[cue.i])+' s'
    const cfg=this.app.cfg,muted=cfg.mute||!cfg.fx||!cfg.volume
    b.querySelector('small').textContent=missing?(muted?'Sound off':'Audio unavailable')+' · Read transcript':
       line.speaker+' · '+(mode==='loading'?'Loading…':cue.paused?'Paused':info)
    b.lastChild.innerHTML=icon(busy?'pause':missing?'book':'play')
    if(missing||mode==='replay')b.style.removeProperty('--played')
    if(this.done){
       if(missing)this.restored()
       const label=busy?'Pause':cue.paused?'Resume':'Replay'
       this.playEl.lastChild.innerHTML=icon(busy?'pause':'play')+' '+label
    }
    this.caption()
 }


 drawWave(){
    const c=this.timeline.getContext('2d')
    const {width:w,height:h}=this.timeline
    c.clearRect(0,0,w,h)
    c.fillStyle='#192e3d'
    for(let i=0;i<18;i++)c.fillRect(Math.floor(w*i/17),0,1,h)
    for(let i=0;i<w;i+=4){
       const f=i/w
       const env=this.peaks.reduce((sum,n)=>sum+nearPeak(f,n),0)
       const a=.1+.045*Math.cos(36*f)+.86*env
       const k=(Math.sin(54*i)*1543.58)%1
       const v=Math.floor((.45+Math.abs(k)*.55)*a*h*.48)+1
       c.fillStyle=this.peaks.slice(0,this.count).some(n=>Math.abs(n-f)<.031)?'#43f7cd':env>.71?'#ffc169':'#9daeb4'
       c.fillRect(i,h*.5-v,2,v*2)
    }
 }
 render(v,s){
    this.updateClip()
    this.cursor=v;this.strength=s
    this.needleEl.style.left=v*100+'%'
    this.scopeEl.setAttribute('aria-valuenow',(v*17).toFixed(2))
    this.digital.textContent=counter(v)
    this.amp.style.width=Math.round(s*100)+'%'
    this.readout.textContent=this.done?'3 / 3':Math.round(s*100)+'%'
    if(this.done)return
    const strong=inBand(v,this.peaks[this.count])
    const changed=this.target!==strong
    if(changed){
       this.target=strong
       this.root.classList.toggle('on-signal',strong)
       if(strong&&performance.now()>(this.beepTime||0)){
         this.beepTime=performance.now()+850
         this.audio.tape('signal')
       }
    }
    const now=performance.now()
    const active=this.linesEl.children[this.count]
    if(!active.classList.contains('seeking')){
       active.classList.add('seeking')
       active.lastChild.textContent='Find clip '+(this.count+1)
    }
    if(this.lastMiss!=null){
       if(!strong&&Math.abs(v-this.lastMiss)<.003)return
       this.lastMiss=null
    }
    if(!strong&&this.messageTime>now)return
    if(this.cue&&!this.moving&&!this.playing&&['loading','playing','paused'].includes(this.cue.mode)){
       const hint=this.cue.paused?'Clip paused · Select it to resume':'Clip '+(this.cue.i+1)+' found · Keep going'
       if(this.statusEl.textContent!==hint)this.statusEl.textContent=hint
       return
    }
    const label=strong?'Strong signal · Mark now':v>=.998?'End of tape · Rewind':
            v>this.peaks[this.count]?'Past the signal · Rewind':'Press Play or drag along the tape'
    if(this.statusEl.textContent!==label)this.statusEl.textContent=label
 }
 setPlay(state){
    if(this.playing===state)return
    this.playing=state
    this.audio.tape(state?'play':'stop')
    this.playEl.lastChild.innerHTML=icon(state?'pause':'play')+(state?' Pause':' Play')
 }
 idle(){
    if(!this.playing&&!this.moving)return
    this.turn(0);this.setPlay(false);this.send('play:0')
 }
 toggle(){
    if(!this.ready)return
    if(this.done){
      if(this.playEl.hidden)return
      if(this.cue?.request&&this.voice?.current===this.cue.request)this.pauseClip(!this.cue.paused)
      else{
         const first=this.nextClip()
         this.listen(first,{chain:true,lead:!!this.lead&&first===0})
      }
      return
    }
    this.stopClip()
    if(this.moving)this.turn(0)
    if(this.cursor>=.998)this.seek(0)
    this.setPlay(!this.playing);this.send('play:'+Number(this.playing))
 }
 turn(n){
    if(!this.ready||this.done||this.moving===n)return
    if(n)this.stopClip()
    this.moving=n
    this.backEl.classList.toggle('active',n<0);this.forwardEl.classList.toggle('active',n>0)
    this.setPlay(false);this.send('turn:'+n)
    this.audio.tape(n?'rewind':'stop')
 }
 seek(n){
    if(!this.ready||this.done)return
    this.idle();this.stopClip()
    this.cursor=clamp(n)
    this.send('seek:'+this.cursor)
    if(!this.frame)this.render(this.cursor,nearPeak(this.cursor,this.peaks[this.count]))
 }
 mark(){
    if(this.done){this.close(true);return}
    if(!this.ready)return
    // Freeze first to ensure the visual cue remains usable on a slow GPU.
    this.idle()
    if(this.frame){this.send('mark');return}
    const goal=this.peaks[this.count]
    if(inBand(this.cursor,goal))this.reveal(this.count+1,goal)
    else this.miss(this.cursor>goal?-1:1)
 }
 miss(d){
    this.audio.tape('cut')
    this.statusEl.textContent=d<0?'Too far · Rewind a little':'Too early · Move forward a little'
    this.lastMiss=this.cursor
 }
 reveal(n,v){
    if(n!==this.count+1||n>3)return
    this.idle();this.stopClip()
    this.count=n;this.lastMiss=null;this.messageTime=performance.now()+1800
    this.target=false;this.redraw=true
    this.root.classList.remove('on-signal')
    const line=this.tape.lines[n-1],row=this.linesEl.children[n-1]
    row.className='found'
    row.firstChild.innerHTML=icon('check')
    if(line.clip){
       row.lastChild.remove()
       row.insertAdjacentHTML('beforeend',`<button type="button" class="fd-listen" data-faro="listen" data-clip="${n-1}">
          <span>${esc(line.title)}<small></small></span><i></i></button>`)
       this.listen(n-1,{reveal:true})
    }else{
       this.note(n-1)
       this.audio.tape(n===3?'onair':'cut')
    }
    this.drawWave();this.render(v,0)
    this.statusEl.textContent=this.done?'Reel restored · All three clips found':'Clip '+n+' found · Keep going'
    if(this.done){
       this.root.classList.add('complete')
       for(const el of [this.backEl,this.forwardEl,this.markEl])el.hidden=true
       this.restored()
       for(const el of [this.nextEl,this.finishEl])if(el)el.hidden=false
       this.finishEl.focus({preventScroll:true})
       const s=this.app.sim.save
       if(!s.seen.includes(this.tape.id)){
         s.seen.push(this.tape.id)
         if(this.practice){
           this.app.sim.earn(175,35,false)
           this.statusEl.textContent='Reel restored · +$175 and 35 XP'
         }
       }
       this.app.persist()
    }
    this.linesEl.scrollTop=Math.max(0,row.offsetTop+row.offsetHeight-this.linesEl.clientHeight)
 }
 nextTape(){
    if(!this.practice||!this.done)return
    this.stopClip()
    const i=(this.tape.channel+1)%3
    this.tape=practice[i];this.peaks=peaks[i]
    this.count=0;this.messageTime=0;this.root.classList.remove('complete')
    for(const el of [this.backEl,this.forwardEl,this.playEl,this.markEl])el.hidden=false
    for(const el of [this.nextEl,this.finishEl])el.hidden=true
    at(this.root,'reel').firstChild.textContent=this.tape.date
    at(this.root,'reel').lastChild.textContent=this.tape.reel
    this.root.querySelector('header p').lastChild.textContent=' '+this.tape.reel
    this.root.querySelector('h1').textContent=this.tape.title
    at(this.root,'hint').textContent=instructions
    Array.from(this.linesEl.children).forEach((l,i)=>{
       l.className='';l.firstChild.textContent='0'+(i+1)
       l.lastChild.removeAttribute('lang')
       l.lastChild.textContent='Clip '+(i+1)
    })
    this.linesEl.scrollTop=0;this.send('load:'+i);this.render(0,0);this.drawWave()
    this.scopeEl.focus({preventScroll:true})
 }
 key(code,down,e={}){
    if(code==='Tab')return false
    if(e.repeat)return true
    if(code==='Escape'){if(down)this.close(this.done);return true}
    if((code==='Enter'||code==='Space')&&e.target?.matches?.('button')&&e.target!==this.finishEl&&e.target.closest('.faro'))return false
    const k=this.keys
    const d=code==='ArrowLeft'||code===k.left?-1:code==='ArrowRight'||code===k.right?1:0
    if(d){
       if(down||this.moving===d)this.turn(down?d:0)
    }else if(down){
       if(code==='KeyN'&&this.practice&&this.done)this.nextTape()
       else if(code==='Enter'||code===k.use)this.mark()
       else if(code==='Space'||code===k.jump||code==='ArrowUp')this.toggle()
       else if(code==='Home')this.seek(0)
       else if(code===k.reset)this.resetView()
    }
    return true
 }
 close(success){
    if(this.closed)return
    this.closed=true;this.abort.abort();this.idle();this.stopClip()
    clearTimeout(this.timeout);cancelAnimationFrame(this.animation)
    this.model?.dispose()
    const a=this.app,j=a.sim.jobs
    if(this.frame){
       this.root.hidden=true;this.root.inert=true
       this.stopFrame()
    }else this.root.remove()
    a.deck=null;a.sound.story(null)
    a.resume()
    if(!this.practice&&success&&this.done&&j.stage?.type==='studio')j.next()
    a.persist()
 }
}

