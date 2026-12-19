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
  ['car','Onderweg',`Rijd met ${K('forward')} ${K('left')} ${K('back')} ${K('right')} of de pijltjestoetsen. Rem tot stilstand en houd de rem vast om achteruit te rijden. Gebruik ${K('jump')} voor een handrembocht en ${K('sprint')} voor nitro. Bij een stopdoel helpt de remhulp zolang je gas geeft.`],
  ['user','Te voet',`Ga langzaam rijden en stap uit met ${K('enter')}. Met dezelfde toets stap je weer in. Je loopt in de richting van de camera. Houd ${K('sprint')} vast om te rennen en druk op ${K('jump')} om te springen. In diep water zwem je vanzelf. Loop door een open deur en gebruik ${K('use')} in het gebouw.`],
  ['camera','Camera en foto’s',`Sleep met de linkermuisknop of klik rechts om de muis aan de camera te koppelen. Esc maakt de muis vrij. Scroll om te zoomen. Met ${K('camera')} wissel je tussen eerste en derde persoon. Gebruik ${K('photo')} voor de fotomodus. Beweeg de camera met de muis of je stuurtoetsen en maak een foto met ${K('jump')}.`],
  ['spark','Helikopter en boot',`Houd ${K('use')} vast om op te stijgen en gebruik ${K('down')} om te dalen. Stuur met de gewone rijtoetsen. Rem met ${K('jump')} om stabiel boven een landingsplaats te hangen. Voor boten gebruik je de rijtoetsen. Je vindt ze bij de steigers. Vanuit de garage wordt een boot bij de dichtstbijzijnde aanlegplaats bezorgd.`],
  ['flag','Opdrachten en routes',`Gebruik ${K('jobs')} voor het verhaal, races en klussen. Volg de gouden route. Een eigen bestemming op de kaart heeft voorrang en is turquoise. Verwijder haar via ${K('map')}. Stop je opdracht met ${K('cancel')}. Met ${K('reset')} herstel je een vastgelopen voertuig. In een race krijg je vier strafseconden.`],
  ['shield','Politie',`Een verkeersvoertuig meenemen, een ernstige aanrijding of een snelheidscontrole kan een achtervolging starten. Blijf uit het zicht totdat de zoekbalk vol is. Agenten kijken bij je laatst bekende positie. Sta je omsingeld te lang stil, dan krijg je een boete.`],
  ['money','Verdienen en ontdekken',`Ontdek wijken om snelreizen vrij te spelen. Voltooi opdrachten, zoek naar 64 cassettes en verbeter records. Roep een voertuig op of pas het aan via ${K('garage')}. In het snelmenu ${K('phone')} vind je onder meer kleding, prestaties, de speelhal en je fotoalbum. In de sandbox is alles gratis.`],
  ['cube','Sandbox',`Start Sandbox in het hoofdmenu en druk op ${K('sandbox')}. Verander het weer, de tijd en het verkeer. Je hebt een aparte opslag en toegang tot alle voertuigen. Je voortgang in het verhaal blijft bewaard.`],
  ['keyboard','Gamepad',`Gebruik een gamepad met de standaardindeling. De linker stick stuurt en de rechter stick kijkt rond. RT en LT geven gas en remmen. A springt of remt met de handrem, B stapt in en uit, X gebruikt en stijgt, LB daalt, RB sprint of geeft nitro. Y wisselt camera. De vierpuntsknop opent bovenaan opdrachten, rechts de garage, links de radio en onderaan het snelmenu.`]
 ]
 const content=blocks.map(([i,title,note])=>`<article class="guide"><h3>${icon(i)} ${title}</h3><p>${note}</p></article>`).join('')
 return p.layout('Handleiding','',`<div class="p-scroll profile"><div class="guides">${content}</div></div>`,'help',btn('keys','Toetsen aanpassen','keyboard'))
}
function credits(p){
 const body=`<div class="p-scroll profile credits"><div class="credits-head">${badge}<span>Solara Bay</span></div>
 <div class="credits-grid"><section><h3>De wereld</h3><p>Solara Bay, zomer van 1989. Rijd van Playa Sol naar de radiotorens van Sierra Cobalto en ontdek wat er van de eerste piratenzender is overgebleven.</p>
 <h3>Productie</h3><p>TITAN is een originele browsergame, gemaakt met Codex. De wereld, personages, voertuigen, muziek en spelregels zijn voor dit project ontworpen. De illustratie van het hoofdmenu is met beeldgeneratie gemaakt.</p></section>
 <section><h3>Techniek</h3><p>WebGPU, WebGL 2, Web Audio en een afzonderlijke worker voor de wereld. Matrixberekeningen met gl-matrix. Lettertypen via Fontsource.</p>
 <h3>Licenties</h3><p><a target="_blank" rel="noopener" href="./gl-matrix-LICENSE.txt">gl-matrix</a> · ${['Barlow','Barlow Condensed','Yellowtail','Teko','Orbitron','Space Grotesk'].map(f=>`<a target="_blank" rel="noopener" href="./fonts/${f.toLowerCase().replaceAll(' ','-')}-LICENSE.txt">${f}</a>`).join(' · ')}</p>
 </section></div>
 <div class="p-actions"><a class="btn" href="./rapport/" target="_blank" rel="noopener">${icon('monitor')} Testverslag</a><a class="btn" href="./downloads/" target="_blank" rel="noopener">${icon('save')} Broncode</a>${btn('go:help','Handleiding','help')}</div>
 </div>`
 return p.layout('Credits','',body,'credits','TITAN · Solara Bay')
}
function pause(p){
 const {sim,cfg}=p.app,s=sim.save,o=sim.focus
 const rank=rankFor(s.xp),q=sim.jobs.live
 const area=placeName(o.x,o.z)
 const list=[
   ['resume','play','Verder spelen'],['go:map','map','Kaart','map'],['go:jobs','flag','Opdrachten','jobs'],
   ['go:garage','garage','Garage','garage'],['go:log','book','Logboek'],['go:quick','cube','Snelmenu','phone'],
   ...(sim.sandbox?[['go:sandbox','sun','Sandbox','sandbox'],['go:convoy','user','Samen rijden']]:[]),
   ['go:settings','settings','Instellingen'],['go:help','help','Handleiding'],['home','home','Hoofdmenu']
 ]
 const nav=list.map(([act,i,label,k],index)=>`<button class="pause-item ${index===0?'resume':''}" data-act="${act}">${icon(i)}<span>${label}</span>${k?key(k,cfg):''}</button>`).join('')
 const body=`<div class="pause-layout"><div class="pause-nav p-scroll">${nav}</div>
   <div class="pause-right p-scroll"><div class="pause-zone"><div class="p-sub">${sim.sandbox?'Sandbox':'Verhaal'} &nbsp; / &nbsp; Dag ${s.day} &nbsp; / &nbsp; ${prettyClock(sim.weather.hour)}</div>
       <h2>${area}</h2><p>${sim.vehicle?VEHICLES[sim.vehicle.key].name:sim.player.swimming?'Zwemmen':'Te voet'} · ${playTime(sim.time)} gespeeld</p></div>
     <div class="pause-box"><div class="p-h"><b>Niveau ${rank} &nbsp;·&nbsp; ${rankName(rank)}</b><span>${s.xp} / ${rank*rank*150} XP</span></div>
       <div class="bar"><i style="width:${(s.xp-(rank-1)**2*150)/((rank*2-1)*150)*100}%"></i></div></div>
     <div class="pause-box"><div class="p-sub">${q?sections[q.job.category]:sim.sandbox?'Vrij rijden':'Radio Horizonte'}</div>
       <h3>${q?q.job.title:(sim.sandbox?'Solara Bay':sim.jobs.currentStory?.title||'Verhaal voltooid')}</h3>
       <p>${q?sim.jobs.stage.title:sim.sandbox?'Bepaal zelf het tijdstip, weer en de spelregels.':'Ontdek nieuwe opdrachten en kies je route.'}</p>
       <div class="p-actions">${q?btn('stop','Opdracht stoppen','close','small'):btn('go:jobs','Kies een opdracht','flag','small')}</div></div>
     <div class="p-actions">${btn('save','Opslaan','save','small')}${btn('storage','Opslag beheren','settings','small')}</div>
   </div></div>`
 return p.layout('Pauze','',body,'pause',btn('fullscreen','Volledig scherm','fullscreen','small'))
}
function quick(p){
 const s=p.app.sim,c=p.app.cfg
 const items=[['go:map','map','Kaart','map'],['go:jobs','flag','Opdrachten','jobs'],['go:garage','garage','Garage','garage'],
  ['go:shop','user','Winkel',''],['go:arcade','spark','Speelhal',''],['go:radio','volume','Radio','radio'],
  ['go:log','trophy','Logboek',''],['go:album','camera','Fotoalbum',''],['photo','sun','Fotomodus','photo'],
  ['go:help','help','Uitleg',''],['go:settings','settings','Instellingen',''],s.sandbox?['go:sandbox','cube','Sandbox','sandbox']:['go:bank','money','Banco Sol','']]
 const content=`<div class="p-scroll profile"><div class="quick-grid">${items.map(([a,i,n,k])=>`<button data-act="${a}">${icon(i)}<b>${n}</b>${k?key(k,c):''}</button>`).join('')}</div></div>`
 return p.layout('Snelmenu','',content,'quick',btn('save','Opslaan','save','small')+btn('unstuck','Terug op de weg','car','small'))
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
   return `<div class="panel-balance">${s?`<span>${s.mode==='sandbox'?'Sandbox':money(s.money)}</span>`:''}<button aria-label="Terug" data-act="back" class="icon-key">${icon('close')}</button></div>`
 }
 layout(title,tabs,inner,view,footer=''){
    return `<div class="p-wrap view-${view}"><header class="p-header"><div class="panel-name"><i></i><h1>${title}</h1></div>${this.balance()}</header>
      ${tabs?'<nav class="p-tabs p-scroll">'+tabs+'</nav>':''}
      <div class="p-body">${inner}</div>
      <footer class="p-foot"><button data-act="back"><kbd>Esc</kbd> Terug</button><div class="foot-actions">${footer}</div></footer></div>`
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
           app.dialog('Terug naar het hoofdmenu?','Automatisch opslaan is uitgeschakeld. Kies of je de huidige voortgang wilt bewaren.',[
             ['Opslaan en afsluiten',()=>{app.persist(true);app.quit()},'save'],['Zonder opslaan',()=>app.quit(),'exit','warn'],['Terug']])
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
