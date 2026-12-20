import {openFilm} from './film.js'
import {lookupScene} from '../game/replay.js'
import {by,txt,html,hide,esc,pad,key,btn,metric,row,tab,toggle,range,choose,optionValue,download,playTime,prettyClock,toast} from './elements.js'
import {icon} from './icons.js'
import {settings,settingsAction,settingInput,bindCode} from './settings.js'
import {book,logbook,result,startJob} from './book.js'
import {serviceAction,serviceInput,serviceView,albumView} from './services.js'
import {convoy,connect} from './convoy.js'
import {Garage} from './garage.js'
import {Arcade} from './arcade.js'
import {rankFor,rankName} from '../game/explore.js'
import {story} from '../game/story.js'
import {money,sections} from '../game/catalog.js'
import {placeName} from '../world/geo.js'
import {VEHICLES} from '../assets/vehicles.js'
import {KEY_NAMES,keyLabel} from '../core/config.js'

const badge=`<svg class="word" viewBox="0 0 490 108" aria-hidden="true"><g transform="translate(21,0) skewX(-11) scale(.978,1)"><use href="#wordmark" fill="url(#tint)" clip-path="url(#bands)"/></g></svg>`

function help(p){
 const cfg=p.app.cfg
 const K=a=>key(a,cfg)
 const blocks=[
  ['flag','Your first stop',`In Story, follow the gold route to the pier and stop inside the marker. Press ${K('enter')} to get out, walk up to Rafa and press ${K('use')} to talk. If you see a turquoise route, clear your own pin on the map first.`],
  ['car','Driving',`Use ${K('forward')} ${K('left')} ${K('back')} ${K('right')} or the arrow keys to drive. Hold the brake after stopping to reverse. Use ${K('jump')} for a handbrake turn and ${K('sprint')} for nitro. With brake assist on, hold the accelerator as you approach a marked stop.`],
  ['user','Getting out and walking',`Press ${K('enter')} once to stop and get out. You can steer while braking. Press it again before stopping to cancel. To get back in, stand next to a door and press ${K('enter')}. Hold ${K('sprint')} to run and press ${K('jump')} to jump. You swim automatically in deep water. Walk through open doors and press ${K('use')} to interact.`],
  ['camera','Camera and photos',`Drag to look around or right-click to lock the mouse. Press Esc to release it. Scroll to zoom. Press ${K('camera')} for first- or third-person view. Open photo mode with ${K('photo')}, frame your shot with the mouse or movement keys and press ${K('jump')} to take a picture.`],
  ['spark','Flying and boating',`Hold ${K('use')} to climb and ${K('down')} to descend. Steer with the driving controls. Hold ${K('jump')} to brake and hover. Land before getting out. Boats use the driving controls too. Look for them at the docks or request one from the garage for delivery to the nearest dock.`],
  ['flag','Missions and routes',`Press ${K('jobs')} for story missions, races and jobs. Follow the gold route. Your own turquoise waypoint takes priority. Open ${K('map')} to clear it. Press ${K('cancel')} to cancel a mission. Use ${K('reset')} to recover a stuck vehicle. Recovery adds four seconds to your race time.`],
  ['camera','The Seventh Face',`Walk up to the six stalls on South Pier and press ${K('use')} to ask about Hal. You can collect the stamps in any order, with no purchase required. At the beach tripod, press ${K('photo')} and keep Hal and the wheel in the frame. Take the picture with ${K('jump')}, then head back to Lucero.`],
  ['shield','Police',`Taking a vehicle from traffic, a serious crash or speeding past a camera can trigger a pursuit. The police search your last known location. Stay out of sight until the search bar fills. If you stay still while surrounded, you’ll be fined.`],
  ['money','Money and exploration',`Discover districts to unlock fast travel. Complete missions, find 64 cassettes and beat your records. Use ${K('garage')} to call or customize a vehicle. Press ${K('phone')} for outfits, achievements, the arcade and your photo album. Everything is free in Sandbox.`],
  ['cube','Sandbox',`Select Sandbox from the main menu, then press ${K('sandbox')} to change the weather, time and traffic. Every vehicle is available. Sandbox has its own save, so your story progress stays intact.`],
  ['volume','Subtitles',`Open Settings, then Audio. Turn subtitles on or off and choose English or Dutch. In a scene, press C to cycle subtitles, R to replay, A to switch between manual and automatic timing, and Space for the next line. Press X to skip to the next decision or the end. Use 1 or 2 to answer. Press Esc to pause.`],
  ['keyboard','Gamepad',`Steer with the left stick and look with the right. RT accelerates and LT brakes. Press A to jump or use the handbrake, B to get in or out, X to interact or climb, LB to descend, RB to sprint or boost and Y to change camera. On the D-pad, press up for missions, right for the garage, left for radio and down for the quick menu.`],
  ['cube','Touch controls',`Use the left stick to move and drag the view to look around. Tap F to get in or out and E to interact. Hold E to climb or ↓ to descend. Use ⬥ to jump or brake and » to sprint or boost. The top buttons open the map, quick menu, camera and pause screen.`]
 ]
 const content=blocks.map(([i,title,note])=>`<article class="guide"><h3>${icon(i)} ${title}</h3><p>${note}</p></article>`).join('')
 return p.layout('How to play','',`<div class="p-scroll profile"><div class="guides">${content}</div></div>`,'help',btn('keys','Key bindings','keyboard'))
}
function credits(p){
 const body=`<div class="p-scroll profile credits"><div class="credits-head">${badge}<span>Solara Bay</span></div>
 <div class="credits-grid"><section><h3>The setting</h3><p>Solara Bay, summer 1989. Follow the signal from Playa Sol to the radio towers of Sierra Cobalto and discover what remains of the original pirate station.</p>
 <h3>Production</h3><p>TITAN is an original browser game made with Codex. Its world, characters, vehicles, music and gameplay were created for Solara Bay. The main menu artwork was made with image generation.</p></section>
 <section><h3>Technology</h3><p>WebGPU and WebGL 2 render the world. A dedicated worker builds the scenery. TITAN uses Web Audio, gl-matrix for matrix operations and fonts from Fontsource. The Blender workshop built the cast, the Comet, the wheel, the palms, the boardwalk, lighting, architecture and studio equipment. The FARO studio runs in Unity 6 with an optional lightweight WebGL 2 version.</p>
 <h3>Voices</h3><p>Guest performance as Alex Marín. Other English performances created and edited for TITAN with Piper.
 <a href="https://doi.org/10.7488/ds/2645" target="_blank" rel="noopener">CSTR VCTK 0.92</a> by J. Yamagishi, C. Veaux and K. MacDonald, University of Edinburgh.
 <a href="https://www.openslr.org/109/" target="_blank" rel="noopener">Hi-Fi TTS</a> by E. Bakhturina, V. Lavrukhin, B. Ginsburg and Y. Zhang, NVIDIA. Both <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Kathleen voice data by OHF-Voice and Nabu Casa, CC0.</p>
 <h3>Materials and character references</h3><p>Surface scans from <a href="./surfaces/photo/CREDITS.txt" target="_blank" rel="noopener">Poly Haven</a>. Character proportions and skin references derived from <a target="_blank" rel="noopener" href="https://www.makehumancommunity.org/">MakeHuman</a> and MPFB. These source materials are CC0. The archive includes asset references and build scripts.</p>
 <h3>Licenses</h3><p><a target="_blank" rel="noopener" href="./gl-matrix-LICENSE.txt">gl-matrix</a> · ${['Barlow','Barlow Condensed','Yellowtail','Teko','Orbitron','Space Grotesk'].map(f=>`<a target="_blank" rel="noopener" href="./fonts/${f.toLowerCase().replaceAll(' ','-')}-LICENSE.txt">${f}</a>`).join(' · ')}</p>
 </section></div>
 <div class="p-actions"><a class="btn" href="./atelier/" target="_blank" rel="noopener">${icon('cube')} 3D collection</a><a class="btn" href="./rapport/" target="_blank" rel="noopener">${icon('monitor')} Test report</a><a class="btn" href="./downloads/" target="_blank" rel="noopener">${icon('save')} Source code</a>${btn('go:help','How to play','help')}</div>
 </div>`
 return p.layout('Credits','',body,'credits','TITAN · Solara Bay')
}
function pause(p){
 const {sim,cfg}=p.app,s=sim.save,o=sim.focus
 const rank=rankFor(s.xp),q=sim.jobs.live
 const area=placeName(o.x,o.z)
 const list=[
   ['resume','play','Resume'],['go:map','map','Map','map'],['go:jobs','flag','Missions','jobs'],
   ['go:garage','garage','Garage','garage'],['go:log','book','Logbook'],['go:quick','cube','Quick menu','phone'],
   ...(sim.sandbox?[['go:sandbox','sun','Sandbox','sandbox'],['go:convoy','user','Convoy']]:[]),
   ['go:settings','settings','Settings'],['go:help','help','How to play'],['home','home','Main menu']
 ]
 const nav=list.map(([act,i,label,k],index)=>`<button class="pause-item ${index===0?'resume':''}" data-act="${act}">${icon(i)}<span>${label}</span>${k?key(k,cfg):''}</button>`).join('')
 const body=`<div class="pause-layout"><div class="pause-nav p-scroll">${nav}</div>
   <div class="pause-right p-scroll"><div class="pause-zone"><div class="p-sub">${sim.sandbox?'Sandbox':'Story'} &nbsp; / &nbsp; Day ${s.day} &nbsp; / &nbsp; ${prettyClock(sim.weather.hour)}</div>
       <h2>${area}</h2><p>${sim.vehicle?VEHICLES[sim.vehicle.key].name:sim.player.swimming?'Swimming':'On foot'} · ${playTime(sim.time)} played</p></div>
     <div class="pause-box"><div class="p-h"><b>Level ${rank} &nbsp;·&nbsp; ${rankName(rank)}</b><span>${s.xp} / ${rank*rank*150} XP</span></div>
       <div class="bar"><i style="width:${(s.xp-(rank-1)**2*150)/((rank*2-1)*150)*100}%"></i></div></div>
     <div class="pause-box"><div class="p-sub">${q?sections[q.job.category]:sim.sandbox?'Free roam':'Radio Horizonte'}</div>
       <h3>${q?q.job.title:(sim.sandbox?'Solara Bay':sim.jobs.currentStory?.title||'Story complete')}</h3>
       <p>${q?sim.jobs.stage.title:sim.sandbox?'Choose the time, weather and rules.':'Find your next mission and plan a route.'}</p>
       <div class="p-actions">${q?btn('stop','Cancel mission','close','small'):btn('go:jobs','Choose mission','flag','small')}</div></div>
     <div class="p-actions">${btn('save','Save','save','small')}${btn('storage','Manage saves','settings','small')}</div>
   </div></div>`
 return p.layout('Paused','',body,'pause',btn('fullscreen','Fullscreen','fullscreen','small'))
}
function quick(p){
 const s=p.app.sim,c=p.app.cfg
 const items=[['go:map','map','Map','map'],['go:jobs','flag','Missions','jobs'],['go:garage','garage','Garage','garage'],
  ['go:shop','user','Shop',''],['go:arcade','spark','Arcade',''],['go:radio','volume','Radio','radio'],
  ['go:pier','camera','South Pier',''],['go:log','trophy','Logbook',''],['go:album','camera','Photo album',''],['photo','sun','Photo mode','photo'],
  ['go:help','help','Help',''],['go:settings','settings','Settings',''],s.sandbox?['go:sandbox','cube','Sandbox','sandbox']:['go:bank','money','Banco Sol','']]
 const content=`<div class="p-scroll profile"><div class="quick-grid">${items.map(([a,i,n,k])=>`<button data-act="${a}">${icon(i)}<b>${n}</b>${k?key(k,c):''}</button>`).join('')}</div></div>`
 return p.layout('Quick menu','',content,'quick',btn('save','Save','save','small')+btn('unstuck','Recover vehicle','car','small'))
}
export class Panels {
 constructor(app){
   this.app=app;this.root=by('panel');this.view='';this.args={};this.stack=[]
   this.urls=[]
   this.root.onclick=e=>{
     const target=e.target.closest('[data-act]')
     if(target&&!target.disabled)this.click(target.dataset.act)
   }
   this.root.oninput=e=>this.input(e.target,false)
   this.root.onchange=e=>this.input(e.target,true)
   this.root.addEventListener('pointerover',e=>{
      const target=e.target.closest('[data-act]')
      if(target&&target!==this.hovered&&!target.disabled){
         this.app.sound.ui('tick')
         this.hovered=target
      }
   })
   try{
      const data=JSON.parse(localStorage.getItem('titan.benchmark'))
      if(data?.version===1&&data.scenes?.length===5&&data.all&&data.viewport&&data.settings&&data.scenes.every(s=>s.finalFrame))app.report=data
   }catch{}
 }
 balance(){
   const s=this.app.sim?.save
   return `<div class="panel-balance">${s?`<span>${s.mode==='sandbox'?'Sandbox':money(s.money)}</span>`:''}<button aria-label="Back" data-act="back" class="icon-key">${icon('close')}</button></div>`
 }
 layout(title,tabs,inner,view,footer=''){
    return `<div class="p-wrap view-${view}"><header class="p-header"><div class="panel-name"><i></i><h1>${title}</h1></div>${this.balance()}</header>
      ${tabs?'<nav class="p-tabs p-scroll">'+tabs+'</nav>':''}
      <div class="p-body">${inner}</div>
      <footer class="p-foot"><button data-act="back"><kbd>Esc</kbd> Back</button><div class="foot-actions">${footer}</div></footer></div>`
 }
 hide(){
   this.clean()
   this.view='';this.args={};this.stack=[]
   this.root.hidden=true;this.root.className='';this.root.replaceChildren()
 }
 clean(){
   if(this.view==='map')this.app.atlas?.close()
   this.arcade?.close();this.arcade=null
   this.garage?.close();this.garage=null
   this.brisa?.close();this.brisa=null
   this.urls.forEach(url=>URL.revokeObjectURL(url))
   this.urls.length=0;this.photoList=null;this.loadAlbum=false
   this.app.rebind=null
 }
 open(id,args={},start=false){
   if(start)this.stack=[]
   if(!start&&this.view&&this.view!==id)this.stack.push({view:this.view,args:this.args})
   this.replace(id,args)
 }
 replace(id,args={}){
    this.clean();this.view=id==='dealer'?'garage':id;this.args=args
    this.render()
 }
 refresh(){
   const scroll=Object.fromEntries(Array.from(this.root.querySelectorAll('[data-scroll]')).map(el=>[el.dataset.scroll,el.scrollTop]))
   const tabs=this.root.querySelector('.p-tabs')?.scrollLeft
   this.clean();this.render()
   for(const el of this.root.querySelectorAll('[data-scroll]'))el.scrollTop=scroll[el.dataset.scroll]||0
   if(tabs&&this.root.querySelector('.p-tabs'))this.root.querySelector('.p-tabs').scrollLeft=tabs
   this.ensure()
 }
 back(){
    this.app.sound.ui('back')
    if(!this.stack.length){this.app.resume();return}
    const prior=this.stack.pop()
    this.replace(prior.view,prior.args)
 }
 ensure(){
   const item=this.root.querySelector('.job-pick.selected')
   if(item)item.scrollIntoView({block:'nearest',inline:'nearest'})
   const nav=this.root.querySelector('.p-header+.p-tabs .active')
   nav?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 render(){
    const app=this.app,host=this.root,id=this.view
    this.hovered=null;host.hidden=false;host.className='normal-panel'
    if(id==='garage'){
      this.garage=new Garage(this);this.garage.render()
      return
    }
    const actions={back:()=>this.back(),resume:()=>app.resume(),sound:cue=>app.sound.ui(cue),job:id=>app.menu('jobs',{id}),
      success:()=>{
        const job=this.args.job
        app.resume()
        if(app.sim.jobs.task?.id===job&&app.sim.jobs.stage?.type==='tune')app.sim.jobs.next()
      }}
    if(id==='map'){
       host.className='full-panel'
       host.replaceChildren()
       app.atlas.open(host,actions)
       return
    }
    if(id==='arcade'||id==='tune'){
       host.className='full-panel'
       this.arcade=new Arcade(app.sim)
       this.arcade.open(host,actions,id)
       return
    }
    const fn={pause,convoy,quick,credits,help,settings,jobs:book,log:logbook,result}[id]
    host.innerHTML=fn?fn(this):serviceView(this)||help(this)
    this.brisa?.open()
    if(this.loadAlbum)albumView(this)
    this.ensure()
 }
 bindCode(code){bindCode(this,code)}
 input(target,commit){
    if(!target.dataset.opt)return
    if(this.view==='settings')settingInput(this,target,commit)
    if(this.view==='sandbox')serviceInput(this,target,commit)
 }
 click(act){
    if(!act)return
    const [a,v,n]=act.split(':'),app=this.app,s=app.sim
    if(a!=='back')app.sound.ui('confirm')
    if(a.startsWith('duo-')){connect(this,a);return}
    if(this.garage?.action(a,v,n))return
    switch(a){
      case 'back':this.back();break
      case 'resume':app.resume();break
      case 'home':
        if(!app.cfg.autoSave){
           app.dialog('Return to the main menu?','Autosave is off. Save your progress before leaving?',[
             ['Save and exit',()=>{app.persist(true);app.quit()},'save'],['Exit without saving',()=>app.quit(),'exit','warn'],['Back']])
        }else app.quit()
        break
      case 'go':app.menu(v);break
      case 'stop':app.stopJob();break
      case 'pin':s.setWaypoint(Number(v),Number(n));app.resume();break
      case 'fullscreen':app.fullscreen();break
      case 'save':app.persist(true);if(this.view==='settings')this.refresh();break
      case 'storage':case 'keys':case 'audio':app.menu('settings',{tab:a==='storage'?'save':a});break
      case 'job':this.args={id:v};this.refresh();break
      case 'category':if(this.view==='jobs')this.replace('jobs',{cat:v});else app.menu('jobs',{cat:v});break
      case 'start':startJob(this,v);break
      case 'rewind':{
         const stage=lookupScene(s.snapshot(),v)
         if(stage)openFilm(app,stage,true)
         break
      }
      case 'jobfile':this.open('jobs',{cat:'story',id:v});break
      case 'logtab':this.replace('log',{tab:v});break
      case 'photo':app.resume();app.togglePhoto();break
      case 'unstuck':s.recover();app.resume();break
      default:if(!settingsAction(this,a,v))serviceAction(this,a,v,n)
    }
 }
 key(code,down,e={}){
    if(this.arcade&&this.arcade.key(code,down))return true
    if(!down)return false
    const action=this.app.controls.actionFor(code),id=this.view
    if(id==='map'&&this.app.atlas.key(code))return true
    if(code==='Escape'||action==='pause'&&id==='pause'||action===id&&['garage','jobs','map','sandbox'].includes(id)||id==='quick'&&action==='phone'){
      if(!e.repeat)this.back()
      return true
    }
    if(this.arcade||this.view==='map')return false
    if(this.garage&&['ArrowLeft','ArrowRight'].includes(code)){this.garage.rotateBy(code==='ArrowLeft'?-1:1);return true}
    const list=Array.from(this.root.querySelectorAll('button,a,input,select')).filter(el=>!el.disabled&&el.offsetWidth>0)
    if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(code)){
       if(!list.length)return
       const i=list.indexOf(document.activeElement)
       let next=(i+(['ArrowDown','ArrowRight'].includes(code)?1:-1)+list.length)%list.length
       if(i<0)next=Math.min(1,list.length-1)
       list[next].focus()
       return true
    }
    if(code==='Enter'||code==='Space'){
       if(e.repeat)return true
       const focused=list.find(el=>el===document.activeElement)
       if(focused)focused.click()
       else (this.root.querySelector('.primary,.resume')||list[0])?.click()
       return true
    }
    if(action&&this.app.sim&&['map','garage','jobs'].includes(action)){
       this.app.menu(action);return true
    }
    return false
 }
}
