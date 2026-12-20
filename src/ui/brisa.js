import {tracks} from '../game/audio.js'
import {clamp,damp,mod} from '../core/math.js'
import {createBrisa,homeLens} from '../render/brisa.js'
import {key,txt,pad} from './elements.js'
import {icon} from './icons.js'

// The ids index the existing streams and saves. Presets are arranged in
// ascending frequency so a sweep across the dial visits them in order.
const frequency=[89.2,101.5,94.3,96.8,98.1]
const presets=tracks.map((_,i)=>i).sort((a,b)=>frequency[a]-frequency[b])
const closest=f=>presets.reduce((a,b)=>Math.abs(f-frequency[b])<Math.abs(f-frequency[a])?b:a)
const clock=t=>Math.floor(t/60)+':'+pad(t%60)
const transport=['band','prev','play','next','pause','load','loud']
const draw=(paths,view='24')=>`<svg class="icon" aria-hidden="true" viewBox="0 0 ${view} ${view}" fill="currentColor">${paths}</svg>`
const cassette=draw('<g stroke="currentColor" stroke-width="1.7" fill="none"><rect x="1.5" y="4.5" width="21" height="15" rx="2"/><rect x="5" y="8" width="14" height="4.5" rx="2.25"/><path d="M6 19l1.5-3h9l1.5 3"/></g>')
const skip=draw('<path d="M4 5v14l12-7zM17.5 5h2.5v14h-2.5z"/>')
const power=draw('<path d="M12 2v10M7 5a8.8 8.8 0 1 0 10 0" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>')
const bandMarks=[
  '<path d="M5 22a15 15 0 1 1 30 0zM4 24h32v2H4zm2 4h28v2H6zm4 4h20v2H10z"/>',
  '<path d="M4 32 16 8h7L11 32zm10 0L26 8h11L25 32zm10-13 3-6h5l-3 6z" fill-rule="evenodd"/>',
  '<path d="M33 25A15 15 0 1 1 17 5a14 14 0 0 0 16 20ZM27 4l1.6 6 6 1.6-6 1.6-1.6 6-1.6-6-6-1.6 6-1.6z"/>',
  '<g fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round"><path d="M4 17q4-6 11-2t11 2 10-5M4 24q4-6 11-2t11 2 10-5M4 31q4-6 11-2t11 2 10-5"/></g>',
  '<g fill="none" stroke="currentColor" stroke-width="3.2" transform="rotate(-32 20 20)"><ellipse cx="20" cy="20" rx="17" ry="10"/><ellipse cx="20" cy="20" rx="10" ry="5"/></g>'
]
function markup(cfg){
 const rows=presets.map((id,i)=>{
   const {artist,title,station,duration}=tracks[id]
   return `<button class="br-preset c${id}" data-act="station:${id}" aria-keyshortcuts="${i+1}" title="${i+1} · ${station} · ${title} by ${artist} · ${clock(duration)}">
     <i>${draw(bandMarks[id],40)}</i><span><strong>${station}</strong><small>${title} · ${artist}</small></span>
     <b>${frequency[id].toFixed(1)}</b></button>`
 }).join('')
 return `<section class="brisa view-radio" aria-label="Radio">
   <header><h1><i></i>Radio <em>Solara</em></h1><p>BRISA 87 <span>/</span> <b>FM Stereo</b></p>
   <button data-act="audio" aria-label="Audio settings">${icon('settings')}<span>Audio settings</span></button>
   <button data-act="back"><kbd>Esc</kbd> Back ${icon('close')}</button></header>
   <div class="br-core">
     <div class="br-booth">
       <canvas aria-label="BRISA 87 receiver. Drag the dials to change music volume and tune stations. Click the cassette to play the mixtape."></canvas>
       <div class="br-wait" role="status">Connecting to Solara FM…</div>
       <div class="br-help"><span>Drag the dials to tune</span><small>On the road &nbsp; ${key('radio',cfg)} &nbsp; Next station</small><small><kbd>A</kbd> &nbsp;<kbd>D</kbd> &nbsp; Seek 10 seconds</small></div>
       <button data-act="brisa:reset" title="Reset view" aria-label="Reset view" hidden>${icon('camera')}</button>
     </div>
     <aside>
       <div class="br-bank"><h2>FM presets</h2><span><kbd>1</kbd> – <kbd>5</kbd></span></div>
       <nav class="br-presets p-scroll" aria-label="FM stations">${rows}</nav>
       <div class="br-options"><button data-act="station:-1">${power}<span>Radio off</span></button>
       <button data-act="studio">${icon('radio')} Tape deck</button></div>
     </aside>
   </div>
   <footer>
     <div class="br-track" aria-live="polite">
       <div><i></i><b></b><small></small></div>
       <strong></strong><span></span>
     </div>
     <div class="br-seek"><time>0:00</time><input type="range" min="0" max="1" step=".1" value="0" aria-label="Track position"><time></time></div>
     <div class="br-controls">
       <button data-act="brisa:prev" title="Previous" aria-label="Previous station">${skip}</button>
       <button data-act="brisa:toggle" class="br-toggle"><i>${icon('pause')}</i><span>Pause</span></button>
       <button data-act="brisa:next" title="Next" aria-label="Next station">${skip}</button>
       <button data-act="brisa:load" aria-keyshortcuts="I">${cassette}<span>Insert tape</span></button>
     </div>
     <div class="br-volume"><button data-act="brisa:mute" aria-label="Mute music">${icon('volume')}</button>
       <input type="range" aria-label="Music volume" min="0" max="100" step="1" value="${cfg.music}"><output></output>
     </div>
     <button class="br-resume" data-act="resume">${icon('play')} Resume</button>
   </footer>
 </section>`
}

export function radioView(p){
  p.brisa=new Brisa(p)
  return markup(p.app.cfg)
}

class Brisa{
  constructor(panel){
    this.app=panel.app
    this.args=panel.args
    this.root=panel.root
    this.cfg=panel.app.cfg
    this.sound=panel.app.sound
    this.abort=new AbortController()
    this.lens={...homeLens}
    this.index=this.app.sim.save.radio
    this.channel=this.index>=0?this.index:this.args.channel??Math.max(0,this.sound.loaded)
    this.tape=!!this.args.tape
    this.paused=!!this.args.paused&&this.index<0
    this.light=this.index>=0?1:0
    this.frequency=frequency[this.channel]
    this.volume=this.cfg.music*.01
    this.insert=this.tape?1:0
    this.spin=0
    this.key=-1
    this.down=0
    this.bass=this.treble=0
    this.last=this.meterTime=0
  }
  $(query){return this.root.querySelector(query)}
  open(){
    this.root.className='full-panel'
    const signal=this.abort.signal
    this.stage=this.$('.br-booth')
    this.canvas=this.$('.br-booth canvas')
    this.panel=this.$('.brisa')
    this.help=this.$('.br-help span')
    this.seek=this.$('.br-seek input')
    this.gain=this.$('.br-volume input')
    this.elapsed=this.$('.br-seek time')
    this.seek.addEventListener('input',()=>{
      if(this.sound.loaded===this.channel&&this.sound.stream)this.sound.stream.currentTime=+this.seek.value
      this.progress()
    },{signal})
    this.gain.addEventListener('input',()=>this.level(+this.gain.value),{signal})
    this.gain.addEventListener('change',()=>this.app.saveOptions(),{signal})
    document.addEventListener('keydown',e=>this.keyboard(e),{signal})
    const canvas=this.canvas
    for(const ev of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
      canvas.addEventListener(ev,e=>this.pointer(e),{signal})
    }
    canvas.addEventListener('pointerleave',()=>{if(!this.drag)this.hint()},{signal})
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      this.lens.zoom=clamp(this.lens.zoom*Math.exp(-e.deltaY*.001),.76,1.66)
      this.move()
    },{passive:false,signal})
    this.resize=new ResizeObserver(()=>this.invalidate())
    this.resize.observe(canvas)
    this.refresh()
    this.hint()
    this.invalidate()
    createBrisa(canvas,signal,()=>this.invalidate(),this.app.hw.soft).then(scene=>{
      if(signal.aborted)return
      this.scene=scene
      this.invalidate()
    }).catch(()=>this.fallback())
  }

  close(){
    this.abort.abort()
    this.resize.disconnect()
    cancelAnimationFrame(this.frame)
    clearTimeout(this.timer)
    if(this.media)this.media.loop=this.loop
    if(this.analyser){
      this.sound.media.disconnect(this.analyser)
      this.analyser.disconnect()
    }
    if(this.dirtyVolume)this.app.saveOptions()
  }
  fallback(){
    if(this.abort.signal.aborted)return
    this.scene=null
    this.panel.classList.add('br-unavailable')
    const label=this.$('.br-wait')
    label.hidden=false
    txt(label,'3D receiver unavailable. Use the station and playback controls below.')
  }
  // Reuse the game's one streaming element. The mixtape plays all five
  // tracks in order. FM keeps the selected station's original looping mix.
  connect(){
    const {ctx,media,stream}=this.sound
    if(stream&&!this.media){
      this.media=stream
      this.loop=stream.loop
      stream.addEventListener('ended',()=>{
        if(this.tape&&this.index>=0)this.step(1)
      },{signal:this.abort.signal})
      for(const event of ['timeupdate','durationchange','canplay','error']){
        stream.addEventListener(event,()=>this.progress(),{signal:this.abort.signal})
      }
    }
    if(this.media)this.media.loop=!this.tape&&this.loop
    if(ctx&&media&&!this.analyser&&!this.cfg.reduced){
      this.analyser=ctx.createAnalyser()
      this.analyser.fftSize=512
      this.analyser.smoothingTimeConstant=.59
      this.samples=new Uint8Array(this.analyser.frequencyBinCount)
      media.connect(this.analyser)
    }
  }

  station(index){
    this.tape=false
    this.play(index<0&&this.index<0?this.channel:index)
  }
  play(index,pause=false){
    this.index=index
    this.paused=pause
    if(index>=0)this.channel=index
    this.app.station(index,false)
    this.app.sim.saveNow()
    this.refresh()
    this.invalidate()
  }
  step(direction){
    const id=presets[mod(presets.indexOf(this.channel)+direction,presets.length)]
    this.play(id)
    if(this.tape&&this.sound.loaded===id)this.media.currentTime=0
  }
  wind(direction){
    if(!this.media||this.seek.disabled)return
    this.press(direction<0?1:3)
    this.media.currentTime=clamp(this.media.currentTime+10*direction,0,+this.seek.max)
    this.progress()
  }
  level(value){
    this.cfg.music=Math.round(clamp(value,0,100))
    this.sound.sync()
    this.dirtyVolume=true
    this.refresh()
    this.invalidate()
  }
  action(name){
    if(name==='toggle')name=this.index>=0?'pause':'play'
    this.press(transport.indexOf(name))
    switch(name){
      case 'reset':this.lens={...homeLens};this.move();break
      case 'load':
        this.tape=!this.tape
        if(this.tape&&this.index<0)this.play(this.channel)
        break
      case 'band':
        if(this.tape)this.station(this.channel)
        else this.step(1)
        break
      case 'dial':this.station(presets[mod(presets.indexOf(this.channel)+1,presets.length)]);break
      case 'rewind':this.wind(-1);break
      case 'forward':this.wind(1);break
      case 'prev':this.step(-1);break
      case 'next':this.step(1);break
      case 'play':if(this.index<0||!this.sound.playing)this.play(this.channel);break
      case 'pause':if(this.index>=0)this.play(-1,true);break
      case 'volume':case 'mute':
        if(this.cfg.volume===0){this.app.menu('settings',{tab:'audio'});return}
        if(this.cfg.mute)this.app.toggleMute()
        else this.app.toggleMusic()
        break
      case 'loud':
        if(this.softLevel==null){this.softLevel=this.cfg.music;this.level(100)}
        else{this.level(this.softLevel);this.softLevel=null}
        this.app.saveOptions()
        break
    }
    this.refresh()
    this.invalidate()
  }
  keyboard(e){
    if(this.app.modal||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.matches?.('input,textarea,select'))return
    const n=/^Digit[1-5]$/.test(e.code)?Number(e.code[5])-1:-1
    const action=e.code==='KeyI'?'load':
      this.tape&&e.code==='KeyA'?'rewind':this.tape&&e.code==='KeyD'?'forward':
      e.code===this.cfg.bindings.radio?'next':
      e.code==='Space'&&!e.target.closest?.('button')?'toggle':null
    if(n===-1&&!action)return
    e.preventDefault()
    e.stopPropagation()
    if(e.repeat)return
    this.app.unlock()
    this.app.sound.ui('confirm')
    if(n>=0)this.station(presets[n])
    else this.action(action)
  }
  move(){
    const {pitch,yaw,zoom}=this.lens
    this.$('[data-act="brisa:reset"]').hidden=pitch===homeLens.pitch&&yaw===homeLens.yaw&&zoom===homeLens.zoom
    this.invalidate()
  }
  press(key){
    if(key<0)return
    this.key=key
    this.down=performance.now()+165
    this.invalidate()
  }

  hint(name=''){
    const titles={
      orbit:'Drag to look around · Scroll to zoom',volume:'Drag for volume · Click to mute',
      dial:'Drag to tune · Click for next station',scale:'Click or drag to tune',
      load:this.tape?'Click or pull down to eject':'Play all five tracks in sequence',
      band:this.tape?'Switch to FM':'Next station',prev:this.tape?'Rewind 10 s':'Previous station',play:'Play',pause:'Pause',
      next:this.tape?'Fast-forward 10 s':'Next station',loud:this.softLevel==null?'Full music volume':'Restore volume'
    }
    txt(this.help,titles[name]||'Drag the dials to tune')
    this.canvas.style.cursor=['dial','scale','volume'].includes(name)?'ew-resize':name&&name!=='orbit'?'pointer':'grab'
  }
  pointer(e){
    if(!this.scene||this.drag&&this.drag.id!==e.pointerId)return
    const box=this.canvas.getBoundingClientRect()
    const {action,key,frequency:f}=this.scene.pick((e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height)
    if(e.type==='pointerdown'){
      if(e.button!==0||this.drag)return
      this.canvas.setPointerCapture(e.pointerId)
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,volume:this.cfg.music,
        frequency:this.frequency,lens:{...this.lens},action,insert:this.insert,key}
      if(key!=null)this.press(key)
      this.hint(action)
    }
    const drag=this.drag
    if(!drag){if(e.type==='pointermove')this.hint(action);return}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)>3)drag.moved=true
    const released=e.type==='pointerup',cancelled=e.type==='pointercancel'||e.type==='lostpointercapture'
    const delta=(dx-dy)/Math.min(box.width,box.height*2)
    if(!cancelled)switch(drag.action){
      case 'load':
        if(drag.moved&&drag.key==null){
          this.manual=clamp(drag.insert-dy/(box.height*.32))
          txt(this.help,this.manual<.5?'Release to eject':'Release to play')
          this.invalidate()
        }
        break
      case 'orbit':
        if(drag.moved){
          this.lens.yaw=clamp(drag.lens.yaw-dx/box.width*1.6,-.62,.62)
          this.lens.pitch=clamp(drag.lens.pitch+dy/box.height*.82,.095,.59)
          this.move()
        }
        break
      case 'scale':case 'dial':
        if(drag.action==='scale'||drag.moved){
          this.target=drag.action==='scale'?f??this.target:clamp(drag.frequency+delta*30,88,108)
          txt(this.help,this.target.toFixed(1)+' FM · '+tracks[closest(this.target)].station)
          this.invalidate()
        }
        break
      case 'volume':
        if(drag.moved){
          this.level(drag.volume+delta*211)
          txt(this.help,'Music volume · '+this.cfg.music+'%')
        }
        break
    }
    if(!released&&!cancelled)return
    this.drag=null
    if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId)
    if(drag.action==='volume'&&drag.moved)this.app.saveOptions()
    if(released){
      if(this.manual!=null){
        if(this.tape!==(this.manual>=.5)){
          this.app.sound.ui('confirm')
          this.action('load')
        }
      }else if(this.target!=null){
        this.app.sound.ui('confirm')
        this.station(closest(this.target))
      }else if(!drag.moved&&drag.action!=='orbit'){
        this.app.sound.ui('confirm')
        if(this.tape&&['prev','next'].includes(drag.action))this.wind(drag.action==='prev'?-1:1)
        else this.action(drag.action)
      }
    }
    this.manual=this.target=null
    this.hint(e.pointerType==='mouse'?action:'')
    this.invalidate()
  }
  refresh(){
    this.connect()
    const active=this.index>=0,track=tracks[this.channel]
    const silent=this.cfg.mute||this.cfg.music===0||this.cfg.volume===0
    Object.assign(this.args,{tape:this.tape,channel:this.channel,paused:this.paused})
    this.panel.classList.toggle('br-active',active&&!silent)
    this.panel.classList.toggle('br-loaded',this.tape)
    this.canvas.setAttribute('aria-busy',String(this.insert!==Number(this.tape)))
    for(const id of presets){
      const el=this.$('[data-act="station:'+id+'"]')
      const on=id===this.index
      el.classList.toggle('on',on)
      el.setAttribute('aria-pressed',String(on))
    }
    const status=this.paused?'Paused':!active?'Radio off':silent?'Muted':this.tape?'Mixtape':'On air'
    txt(this.$('.brisa header p b'),this.tape?'Cassette · Side A':'FM Stereo')
    txt(this.$('.br-track b'),status)
    txt(this.$('.br-track small'),this.tape?'A 0'+(presets.indexOf(this.channel)+1):frequency[this.channel].toFixed(1)+' FM')
    txt(this.$('.br-track strong'),track.title)
    txt(this.$('.br-track span'),track.artist)
    txt(this.$('[data-act="station:-1"] span'),active?'Radio off':'Radio on')
    const toggle=this.$('.br-toggle')
    if(toggle.dataset.active!==String(active)){
      toggle.dataset.active=String(active)
      toggle.querySelector('i').innerHTML=icon(active?'pause':'play')
      txt(toggle.querySelector('span'),active?'Pause':'Play')
      toggle.setAttribute('aria-label',active?'Pause':'Play')
    }
    for(const direction of ['prev','next']){
      this.$('[data-act="brisa:'+direction+'"]').setAttribute('aria-label',(direction==='prev'?'Previous':'Next')+(this.tape?' track':' station'))
    }
    const load=this.$('[data-act="brisa:load"]')
    txt(load.querySelector('span'),this.tape?'Eject tape':'Insert tape')
    load.setAttribute('aria-pressed',String(this.tape))
    load.title=this.tape?'Eject tape (I)':'Play all five tracks in sequence (I)'
    const mute=this.$('[data-act="brisa:mute"]')
    if(mute.dataset.silent!==String(silent)){
      mute.dataset.silent=String(silent)
      mute.innerHTML=icon(silent?'muted':'volume')
      mute.setAttribute('aria-label',this.cfg.volume===0?'Adjust master volume':this.cfg.mute?'Unmute sound':silent?'Unmute music':'Mute music')
    }
    this.gain.value=this.cfg.music
    this.gain.style.setProperty('--pos',this.cfg.music+'%')
    txt(this.$('.br-volume output'),this.cfg.music+'%')
    this.progress()
  }
  progress(){
    const a=this.media
    const ready=a&&this.channel===this.sound.loaded&&a.readyState>0&&!a.error
    const duration=ready&&isFinite(a.duration)?a.duration:tracks[this.channel].duration
    const t=ready?clamp(a.currentTime,0,duration):0
    this.seek.disabled=!ready
    this.seek.max=duration
    this.seek.value=t
    this.seek.style.setProperty('--pos',100*(t/duration||0)+'%')
    this.seek.setAttribute('aria-valuetext',clock(t)+' of '+clock(duration))
    txt(this.elapsed,clock(t))
    txt(this.$('.br-seek time:last-child'),clock(duration))
    if(a?.error&&this.index>=0)txt(this.$('.br-track b'),'No signal')
  }
  spectrum(){
    let bass=0,treble=0
    if(this.analyser&&this.sound.playing&&this.index>=0&&!this.cfg.mute){
      const bins=this.samples
      this.analyser.getByteFrequencyData(bins)
      for(let i=1;i<=5;i++)bass+=bins[i]
      for(let i=7;i<=66;i++)treble+=bins[i]
      bass=clamp(bass/1230)
      treble=clamp(treble/9400)
    }
    this.bass=Math.max(bass,this.bass*.76)
    this.treble=Math.max(treble,this.treble*.72)
  }
  meters(){
    if(!this.analyser||this.abort.signal.aborted||this.index<0&&this.bass<=.01&&this.treble<=.01)return
    this.timer=setTimeout(()=>{
      if(!document.hidden){
        this.spectrum()
        this.scene.meter(this.bass,this.treble)
      }
      this.meters()
    },94)
  }
  invalidate(){
    if(this.frame||this.abort.signal.aborted)return
    clearTimeout(this.timer)
    this.frame=requestAnimationFrame(time=>this.update(time))
  }
  update(time){
    this.frame=0
    if(!this.scene||this.abort.signal.aborted)return
    const dt=this.moving?clamp((time-this.last)/1000,.001,.34):.016
    this.last=time
    const active=this.index>=0
    let moving=false
    const ease=(name,to,rate)=>{
      const next=damp(this[name],to,rate,dt)
      if(this.cfg.reduced||Math.abs(next-to)<.001)this[name]=to
      else{this[name]=next;moving=true}
    }
    ease('frequency',this.target??frequency[this.channel],this.target==null?11:35)
    ease('volume',this.cfg.music*.01,14)
    ease('light',active?1:.06,14)
    if(this.manual!=null)this.insert=this.manual
    else if(this.insert!==Number(this.tape)){
      this.insert=this.cfg.reduced?Number(this.tape):clamp(this.insert+(this.tape?1:-1)*dt/1.08)
      moving=true
    }
    // The hubs spin up as the tape leaves the desk, then follow the stream.
    if(this.insert>0&&this.insert<1)this.spin+=dt*8
    if(this.insert===1&&this.media)this.spin=this.media.currentTime*4.7
    this.canvas.setAttribute('aria-busy',String(this.insert!==Number(this.tape)))
    if(this.analyser&&time-this.meterTime>=80){
      this.meterTime=time
      this.spectrum()
    }
    const held=time<this.down
    const key=held?this.key:this.tape?(active?2:4):-1
    try{
      this.scene.draw({lens:this.lens,frequency:this.frequency,volume:this.volume,light:this.light,
        insert:this.insert,spin:this.spin,bass:this.bass,treble:this.treble,key,pressure:held?1:.64,
        dynamic:moving||held||this.manual!=null||!!this.drag})
      this.$('.br-wait').hidden=true
    }catch{this.fallback();return}
    this.moving=moving||held
    if(this.moving)this.invalidate()
    else this.meters()
  }
}
