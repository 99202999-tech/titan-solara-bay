import {PRESETS,probe,preferences,storePreferences,keyLabel,applyPreset} from './core/config.js'
import {clamp} from './core/math.js'
import {Renderer} from './render/renderer.js'
import {Models} from './render/models.js'
import {Effects} from './render/effects.js'
import {Guidance} from './render/guidance.js'
import {Stream} from './world/stream.js'
import {placeName} from './world/geo.js'
import {Camera} from './game/camera.js'
import {Simulation} from './game/game.js'
import {hasSave,loadProfile,storeProfile,fresh} from './game/profile.js'
import {Album} from './game/album.js'
import {Sound,tracks} from './game/audio.js'
import {VEHICLES} from './assets/vehicles.js'
import {Atlas} from './ui/map.js'
import {setupHome} from './ui/home.js'
import {Controls} from './ui/input.js'
import {Hud} from './ui/hud.js'
import {openDeck} from './ui/deck.js'
import {Panels} from './ui/panels.js'
import {Monitor,Run} from './ui/performance.js'
import {by,txt,html,hide,btn,esc,toast,download,prettyClock} from './ui/elements.js'
import {icon} from './ui/icons.js'

const nextFrame=()=>new Promise(ok=>requestAnimationFrame(ok))
const dt=1/60
class Titan {
 constructor(){
   this.hw=probe()
   this.cfg=preferences(this.hw)
   this.hasSave=hasSave
   this.state='home'
   this.sound=new Sound(this.cfg)
   this.camera=new Camera(this.cfg)
   this.time=0;this.savedOnHide=false
   this.controls=new Controls(this)
   this.home=setupHome(this)
   this.panels=new Panels(this)
   this.album=new Album()
   this.hud=new Hud(this)
   this.monitor=new Monitor(this)
   this.modal=null;this.rebind=null
   this.r=null;this.stream=null
   this.sim=null;this.last=null;this.atlas=null
   this.benchmark=null;this.report??=null
   this.rendererReset=false
   this.raf=null;this.frame=t=>this.tick(t)
   this.onEvent=(type,data)=>this.event(type,data)
   this.animate()
   this.reloadPrefs()
 }
 get canDrive(){return this.state==='world'&&!this.modal&&!this.benchmark}
 reloadPrefs(){
   document.documentElement.classList.toggle('reduced',!!this.cfg.reduced)
   this.sound.sync()
   this.hud?.keys()
   this.home?.update()
 }
 saveOptions(){
    storePreferences(this.cfg)
    this.sound.sync()
    document.documentElement.classList.toggle('reduced',!!this.cfg.reduced)
 }
 unlock(){
   if(this.unlocked&&this.sound.ctx?.state!=='suspended')return
   if(!this.unlocked){
     this.unlocked=true
     setTimeout(()=>{if(this.state==='home')this.home.update()},450)
   }
   this.sound.unlock()
 }
 toggleMusic(){
   if(this.cfg.music){this.oldMusic=this.cfg.music;this.cfg.music=0}
   else{this.cfg.music=this.oldMusic||36;this.cfg.mute=false}
   this.saveOptions()
 }
 toggleMute(){this.cfg.mute=!this.cfg.mute;this.saveOptions()}
 fullscreen(){
   const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
   p?.catch(()=>toast({text:'Volledig scherm is niet beschikbaar. Gebruik F11.',icon:'monitor'}))
 }
 key(code,down,e={}){
   if(this.deck)return this.deck.key(code,down,e)
   if(this.rebind){
      if(down&&!e.repeat)this.panels.bindCode(code)
      return true
   }
   if(this.modal){
      if(!down)return true
      if(code==='Escape'){this.closeDialog();return true}
      if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(code)){
        const list=Array.from(by('dialogs').querySelectorAll('button'))
        const i=list.indexOf(document.activeElement)
        list[(i+(['ArrowRight','ArrowDown'].includes(code)?1:-1)+list.length)%list.length].focus()
        return true
      }
      if(code==='Space'||code==='Enter'){
         if(!e.repeat)(by('dialogs').querySelector(':focus')||by('dialogs').querySelector('button')).click()
         return true
      }
      return code!=='Tab'
   }
   if(this.benchmark){
      if(code==='Escape'&&down)this.stopBenchmark(true)
      return true
   }
   if(this.state==='home')return down&&this.home.key(code)
   if(this.state==='panels')return this.panels.key(code,down,e)
   if(!this.canDrive)return false
   if(code==='Escape'&&down){
     if(this.camera.photo)this.togglePhoto()
     else this.menu('pause')
     return true
   }
   return this.controls.press(code,down)
 }
 action(a){
    if(!this.canDrive)return
    const sim=this.sim,v=sim.vehicle
    if(a==='perf'){this.monitor.toggle();return}
    if(this.camera.photo){
        if(a==='jump'||a==='enter')this.shutter()
        if(a==='photo'||a==='pause'||a==='camera')this.togglePhoto()
        return
    }
    if(sim.transfer&&!['pause','reset'].includes(a))return
    switch(a){
      case 'enter':sim.useVehicle();break
      case 'use':if(!sim.inAir||sim.jobs.stage?.type==='photo'&&sim.jobs.live.inside)sim.interact();break
      case 'camera':if(!sim.ride){
          this.camera.toggle(sim);this.r.frames=0;this.sound.ui('tick')
        }break
      case 'reset':sim.recover();break
      case 'radio':this.station((sim.save.radio+2)%6-1);break
      case 'light':if(v){
        v.headlights=(v.headlights+1)%3
        sim.notify('Koplampen · '+['Automatisch','Aan','Uit'][v.headlights],'aqua','sun')
      }break
      case 'photo':this.togglePhoto();break
      case 'map':case 'jobs':case 'pause':case 'garage':this.menu(a);break
      case 'phone':this.menu('quick');break
      case 'sandbox':if(sim.sandbox)this.menu(a);else sim.notify('Sandbox heeft een eigen opslag in het hoofdmenu.','gold','cube');break
      case 'cancel':if(sim.jobs.active)this.stopJob()
        else if(sim.save.waypoint){sim.setWaypoint(null);sim.notify('Bestemming verwijderd','aqua','pin')}
        break
    }
 }
 station(index){
    this.sim.save.radio=index
    this.sound.radio(index)
    const s=tracks[index]
    this.sim.notify(s?s.station+' · '+s.title+' — '+s.artist:'Radio uit','aqua',s?'volume':'muted')
 }
 togglePhoto(aim=false){
   const sim=this.sim,c=this.camera
   if(!c.photo&&sim.ride){sim.notify('Stap uit het reuzenrad voor de fotomodus.');return}
   if(c.photo)c.exitPhoto(sim)
   else c.enterPhoto(sim,aim||sim.jobs.stage?.type==='photo'&&sim.jobs.live?.inside)
   this.sound.pause(c.photo)
   this.controls.clear()
   this.r.frames=0
   this.sound.ui('tick')
 }
 shutter(){
    if(!this.camera.photo||this.taking)return
    this.shoot=true
 }
 takeShot(){
    this.shoot=false
    const sim=this.sim,o=sim.focus,st=sim.jobs.stage
    const valid=sim.jobs.photoReady(this.r.cam)
    const pic={mode:sim.save.mode,id:Date.now(),title:valid?st.title:placeName(o.x,o.z),x:o.x,z:o.z,hour:sim.weather.hour}
    this.taking=true
    this.sound.sfx('shutter')
    if(!this.cfg.reduced&&this.cfg.flashes)by('photo-ui').animate([{opacity:0},{opacity:1}],220)
    this.album.capture(this.r.canvas).then(async blob=>{
       pic.blob=blob
       const stored=await this.album.insert(pic)
       if(!stored)toast({text:'Foto blijft deze sessie in je album.',tone:'gold',icon:'camera'})
       else if(!valid)toast({text:'Foto in album · '+pic.title,tone:'aqua',icon:'camera'})
    }).catch(()=>toast({text:'Foto kon niet worden opgeslagen.',tone:'red',icon:'camera'})).finally(()=>{this.taking=false})
    if(valid){
       this.togglePhoto()
       sim.jobs.next()
    }else if(st?.type==='photo'){
       sim.notify('Breng het onderwerp binnen de fotolocatie in beeld.','gold','camera')
    }else sim.save.stats.photos++
 }
 dialog(title,message,choices){
    this.modal={title,choices}
    this.controls.clear();this.controls.unlockPointer()
    if(this.state==='world')this.sound.pause(true)
    this.sound.ui('tick')
    const host=by('dialogs')
    host.innerHTML=`<div class="confirm" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <h2 id="modal-title">${esc(title)}</h2><p>${esc(message)}</p>
      <div class="p-actions">${choices.map((c,i)=>btn(i,c[0],c[2]||'',c[3]||(i===0?'primary':''))).join('')}</div>
    </div>`
    host.hidden=false
    host.querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
       this.closeDialog(false);choices[i][1]?.()
    })
    host.querySelector('button').focus({preventScroll:true})
 }
 closeDialog(cancel=true){
    if(!this.modal)return
    const old=this.modal
    this.modal=null;by('dialogs').hidden=true
    by('dialogs').replaceChildren()
    if(cancel){this.sound.ui('back');old.cancel?.()}
    if(this.state==='world'&&!this.modal){
      this.sound.pause(this.camera.photo)
      this.controls.clear();this.resetClock()
    }
    this.animate()
 }
 stopJob(){
    const sim=this.sim
    if(!sim.jobs.active)return
    this.dialog('Opdracht stoppen?',sim.jobs.task.title+' verdwijnt uit je navigatie. Je kunt later opnieuw beginnen.',[
      ['Doorgaan',null,'play'],['Opdracht stoppen',()=>{sim.jobs.stop();this.resume()},'close']
    ])
 }
 event(type,data){
   const sim=this.sim
   switch(type){
     case 'save':if(!storeProfile(data.save)){
        if(!this.storageIssue)toast({text:'Lokaal opslaan lukt niet. Exporteer je voortgang via Pauze.',tone:'red',icon:'save'})
        this.storageIssue=true
       }else{
         this.storageIssue=false
         if(this.hud)this.hud.saved=data.manual?2.1:1.04
         if(data.manual)toast({text:'Voortgang opgeslagen',tone:'aqua',icon:'save'})
       }
       break
     case 'toast':toast(data);break
     case 'sfx':this.sound.sfx(data);break
     case 'crash':this.effects?.impact(data);break
     case 'dialogue':this.hud.dialogue(data);break
     case 'open':this.menu(data);break
     case 'board':
       this.camera.intro=0;this.hud.next=0;this.r.frames=0
       break
     case 'boarded':
       this.camera.finishTransfer(sim);this.hud.next=0;this.r.frames=0
       break
     case 'entered':if(sim?.vehicle)sim.notify(VEHICLES[data.key].name,'paper','car');break
     case 'warp':
       if(this.state!=='loading'&&this.stream){
          this.stream.retarget(data.x,data.z)
          this.effects.reset()
       }
       // fall through
     case 'camera':if(sim){
        this.camera.reset(sim);this.r.frames=0;this.hud.next=0
       }break
     case 'job':this.hud.next=0;break
     case 'checkpoint':this.hud.next=0;break
     case 'discovery':this.hud.announce(data.name,'Gebied ontdekt   +$ '+data.reward);break
     case 'photo':this.togglePhoto(true);break
     case 'choice':this.dialog('De laatste uitzending','De hele baai luistert. Wat wil je laten horen?',[
        ['Het originele archief',()=>{sim.save.ending='open';sim.jobs.next()},'book'],
        ['Onze nieuwe plaat',()=>{sim.save.ending='studio';sim.jobs.next()},'volume']])
        break
     case 'studio':openDeck(this,data);break
     case 'minigame':this.menu('tune',data);break
     case 'result':this.menu('result',data);break
   }
 }
 menu(id,args={}){
    if(this.state==='loading'||this.benchmark)return
    if(id==='play'||id==='cube'){
      this.sound.ui('confirm');this.start(id==='cube'?'sandbox':'story');return
    }
    if(id==='startBench'){
       if(!this.sim){this.start('benchmark');return}
       this.startBenchmark()
       return
    }
    if(id==='home'){this.quit();return}
    if(id==='quick'&&this.panels.view==='quick'){this.resume();return}
    if(id!=='result'&&id!=='tune')this.sound.ui('confirm')
    const freshView=this.state!=='panels'
    this.state='panels'
    this.controls.clear();this.controls.unlockPointer()
    this.hud.root.hidden=true;this.monitor.hide()
    this.sound.pause(!!this.sim)
    this.panels.open(id,args,freshView)
 }
 persist(manual=false){
    if(this.benchmark)return
    if(this.sim&&this.state!=='loading')this.sim.saveNow(manual)
 }
 resetClock(){
    this.last=0;this.next=0;this.acc=0
    this.monitor.reset()
 }
 resume(){
   this.panels.hide()
   this.closeDialog(false)
   this.rebind=null
   this.controls.clear()
   this.resetClock()
   if(!this.sim){
      this.state='home'
      this.sound.menu()
      this.home.update()
      by('home').hidden=false
      return
   }
   by('home').hidden=true
   this.hud.root.hidden=false
   this.hud.keys()
   this.hud.next=0;this.hud.mini=0
   this.controls.touchUI(by('touch'))
   this.state='world'
   this.sound.pause(false)
   this.r.canvas.focus({preventScroll:true})
   this.animate()
 }
 quit(){
    this.peers?.close()
    this.persist()
    this.state='home'
    this.controls.clear();this.controls.unlockPointer()
    this.panels.hide()
    this.hud.root.hidden=true;this.monitor.hide()
    this.atlas?.dispose();this.atlas=null
    this.sim=null
    this.camera=new Camera(this.cfg)
    this.sound.menu()
    this.home.update();this.home.select(0,false)
    by('home').hidden=false;by('loading').hidden=true
    by('toasts').replaceChildren()
 }

 load(progress,message){
   txt(by('load-status'),message)
   by('load-fill').style.width=Math.round(progress*100)+'%'
 }
 releaseWorld(){
    if(!this.r)return
    this.stream?.dispose()
    const old=this.r.canvas
    this.r.dispose()
    old.replaceWith(old.cloneNode(false))
    this.r=null;this.stream=null
 }
 async calibrate(cam){
    const {hw,cfg,r}=this
    if(!cfg.autoQuality||hw.calibration?.backend===r.backend.name)return
    this.load(.99,'Beeldkwaliteit meten')
    const {device,gl}=r.backend
    const px=new Uint8Array(4)
    const sync=async()=>{
      if(device)await device.queue.onSubmittedWorkDone()
      else gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    }
    await sync()
    const samples=[],start=performance.now()
    // Submit complete 3D frames using the actual startup scene. Exclude shader warmup.
    do{
       const t=performance.now()
       this.models.draw(this.sim,cam,dt)
       await sync()
       samples.push(performance.now()-t)
    }while(samples.length<12&&performance.now()-start<340)
    const median=samples.slice().sort((x,y)=>x-y)[samples.length>>1]
    hw.calibration={backend:r.backend.name,preset:cfg.preset,ms:median,count:samples.length,size:[r.w,r.h]}
    const names=Object.keys(PRESETS),rank=names.indexOf(cfg.preset)
    const pressure=median*cfg.goal/1000
    if(rank>0&&pressure>1.26){
      hw.preset=names[Math.max(0,rank-(pressure>2.32?2:1))]
      applyPreset(cfg,hw.preset)
      this.sim.population.refresh(true)
      r.auto.reset()
      this.stream.retarget(this.sim.focus.x,this.sim.focus.z)
      this.models.draw(this.sim,cam,dt)
    }
    r.auto.reset()
 }
 async start(mode,override=null){
    if(this.state==='loading')return
    this.peers?.close()
    const bench=mode==='benchmark'
    const save=override||(!bench?loadProfile(mode):fresh('sandbox'))
    const intro=!save.intro
    this.panels.hide()
    this.state='loading'
    this.controls.clear()
    this.closeDialog(false)
    this.monitor.hide()
    this.atlas?.dispose()
    this.atlas=null
    by('home').hidden=true
    by('loading').hidden=false
    this.hud.root.hidden=true
    this.load(.04,'De baai ontwaakt')
    txt(by('load-tip'),bench?'Vijf scènes, metingen van beeldtijd en geometrie. Esc stopt de prestatietest.':
      save.mode==='sandbox'?'Met '+keyLabel(this.cfg.bindings.sandbox)+' bepaal je de tijd, het weer, de zwaartekracht en het verkeer. Je verhaal blijft apart.':
      intro?'Rijd met W A S D naar de pier. Met F stap je uit en weer in. Sleep om rond te kijken.':
      'Open de kaart met '+keyLabel(this.cfg.bindings.map)+' en kies een bestemming. Met '+keyLabel(this.cfg.bindings.phone)+' open je het snelmenu.')
    this.sound.radio(bench?-1:save.radio);this.sound.pause(true)
    this.resetClock()
    try{
       await nextFrame()
       if(this.r&&(this.requestedBackend!==this.cfg.backend||this.rendererReset))this.releaseWorld()
       if(!this.r){
          this.requestedBackend=this.cfg.backend;this.rendererReset=false
          this.load(.14,'Licht en materialen voorbereiden')
          const generation=this.generation=(this.generation||0)+1
          this.r=await Renderer.create(by('scene'),this.cfg,this.hw,error=>{if(generation===this.generation)this.fail(error)})
          this.controls.bind(this.r.canvas)
          if(this.r.warning)toast({text:'WebGPU niet beschikbaar. WebGL 2 is actief.',tone:'gold',icon:'monitor'})
          this.load(.35,'De kustlijn tekenen')
          this.stream=new Stream(this.r)
          await this.stream.boot((f,t)=>this.load(f,t))
          this.models=new Models(this.r,this.stream)
          this.effects=new Effects()
          this.guidance=new Guidance()
       }else{
         this.effects.reset()
         this.r.auto.reset()
         this.load(.68,'Terug naar de stad')
       }
       this.camera=new Camera(this.cfg)
       const initial=[]
       this.sim=new Simulation(this.stream,this.cfg,save,(...ev)=>initial.push(ev))
       // A home-screen benchmark uses a disposable world. No save, including
       // the automatic save on blur or quit, may escape to the sandbox slot.
       this.sim.emit=bench?()=>{}:this.onEvent
       this.sim.drawExtras=(models,cam)=>{
         this.effects.draw(models,this.sim,cam,this.camera.photo?0:this.currentDt)
         if(!this.camera.photo)this.guidance.draw(models,this.sim)
         this.peers?.draw?.(models,this.sim,cam)
       }
       this.camera.reset(this.sim)
       this.hud.reset()
       this.r.frames=0
       if(!bench)for(const e of initial)this.event(...e)
       this.load(.8,'De buurt verkennen')
       const o=this.sim.focus
       await this.stream.warm(o.x,o.z)
       this.load(.91,'Kaart en navigatie laden')
       this.atlas=new Atlas(this.sim)
       this.currentDt=1/60
       if(intro&&!bench&&!this.cfg.reduced)this.camera.intro=2.74
       this.load(.985,'Welkom in Solara Bay')
       await nextFrame()
       const cam=this.camera.calculate(this.sim,0)
       this.models.draw(this.sim,cam,this.currentDt)
       if(!bench)await this.calibrate(cam)
       this.load(1,'Welkom in Solara Bay')
       await nextFrame()
       if(this.state!=='loading')return
       by('loading').hidden=true
       if(bench){this.startBenchmark(true);return}
       this.resume()
       if(intro)this.persist()
       if(this.hw.soft&&intro)toast({text:'Softwareweergave gedetecteerd · profiel Potato aanbevolen',tone:'gold',icon:'monitor'})
    }catch(error){this.fail(error)}
 }
 fail(error){
   if(this.state==='fatal')return
   console.error(error)
   this.persist()
   this.state='fatal';this.rendererReset=true
   this.sound.pause(true);this.controls.clear();this.controls.unlockPointer()
   by('loading').hidden=true;this.hud.root.hidden=true;this.monitor.hide()
   by('home').hidden=false;this.panels.hide()
   const again=()=>{
      applyPreset(this.cfg,'Low')
      this.cfg.backend='WebGL 2';this.cfg.scale=70;this.saveOptions()
      this.start(this.sim?.save.mode||'story')
   }
   this.dialog('Weergave onderbroken','TITAN heeft WebGL 2 of WebGPU nodig. Probeer de lichte weergave of schakel hardwareversnelling in Chrome in. '+String(error?.message||error).slice(0,200),[
     ['Opnieuw op Low',again,'monitor'],['Hoofdmenu',()=>this.quit(),'home']
   ])
   this.modal.cancel=()=>this.quit()
 }
 startBenchmark(fromHome=false){
    if(this.benchmark)return
    this.persist()
    this.panels.hide()
    this.controls.clear()
    this.controls.unlockPointer()
    this.state='world';this.hud.root.hidden=false
    this.sound.pause(true)
    this.baseline={fromHome,sim:this.sim,camera:this.camera}
    this.camera=new Camera(this.cfg)
    this.benchmark=new Run(this)
    this.sim=this.benchmark.sim
    this.sim.drawExtras=(m,c)=>this.effects.draw(m,this.sim,c,this.currentDt)
    this.resetClock();this.animate()
 }
 stopBenchmark(cancelled=false){
    if(!this.benchmark)return
    const {fromHome,sim,camera}=this.baseline
    if(!cancelled){
       this.report=this.benchmark.result(this)
       try{localStorage.setItem('titan.benchmark',JSON.stringify(this.report))}catch{}
    }
    this.sim=sim;this.camera=camera
    this.benchmark=this.baseline=null
    this.effects.reset()
    this.r.frames=0
    this.stream.retarget(sim.focus.x,sim.focus.z)
    this.hud.root.hidden=true
    this.monitor.hide()
    if(fromHome){
       this.sim=null
       this.quit()
    }
    else this.sound.radio(sim.save.radio)
    this.menu('settings',{tab:'test'})
    if(cancelled)toast({text:'Prestatietest gestopt',icon:'monitor'})
 }
 animate(){
    if(!this.raf&&this.state==='world'&&!this.modal)this.raf=requestAnimationFrame(this.frame)
 }
 tick(now){
   this.raf=null
   if(this.state!=='world'||this.modal)return
   const cfg=this.cfg,sim=this.sim
   const interval=1000/(cfg.limit||360)
   if(now+.62<this.next){this.animate();return}
   const previous=this.last
   const elapsed=previous?(now-previous)/1000:dt
   this.last=now
   this.next=Math.max(this.next+interval,now+interval*.18)
   const seconds=this.currentDt=Math.min(.18,Math.max(elapsed,.0001))
   const t=performance.now()
   try{
      const input=this.controls.sample(seconds)
      const photo=this.camera.photo
      let cam
      if(this.benchmark)cam=this.benchmark.frame(this,seconds)
      else{
         if(!photo){
            this.acc+=seconds*(sim.rules.speed||1)
            while(this.acc+1e-8>=dt&&this.canDrive){
               this.acc-=dt;sim.update(input,dt)
            }
         }
         if(!this.canDrive)return
         cam=this.camera.calculate(sim,seconds,input)
         this.peers?.update?.(sim,seconds)
      }
      this.models.draw(sim,cam,elapsed)
      if(this.shoot&&photo)this.takeShot()
      this.hud.draw(seconds)
      if(!this.benchmark&&!photo)this.sound.update(sim,seconds,cam)
      const cpu=performance.now()-t
      if(previous)this.monitor.tick(elapsed,cpu)
      if(this.benchmark?.tick(this,elapsed,cpu)){this.stopBenchmark();return}
   }catch(error){this.fail(error);return}
   this.animate()
 }
}
const app=new Titan()
if(__DEV__)window.titan=app

