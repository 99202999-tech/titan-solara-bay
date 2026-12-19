import {VEHICLES} from '../assets/vehicles.js'
import {GARAGE,CATEGORIES,COLORS,UPGRADES,stock,spawnVehicle} from '../game/vehicles.js'
import {PI,TAU,clamp,lerp,transform} from '../core/math.js'
import {MAIN,CAST} from '../render/batch.js'
import {money} from '../game/catalog.js'
import {by,txt,html,hide,esc,pad,key,btn,metric,row,tab,toggle,range,choose,optionValue,download,playTime,prettyClock,toast,speed,speedUnit,hex} from './elements.js'
import {icon} from './icons.js'

function set(m){
   // A circular turntable with different strips of continuous light.
   m.tube([0,-.52,0],[0,-.02,0],4.7,80,0x596373,26)
   m.tube([0,-.22,0],[0,-.165,0],4.72,80,0x49f2f1,4)
   m.box(0,-.57,0,66,.08,66,0x233141,26)
   const pos=(i,y,r)=>[Math.cos(i*TAU/80)*r*(r>10?2.75:1),y,Math.sin(i*TAU/80)*r*(r>10?2.75:1)]
   for(let i=0;i<80;i++){
     m.quad(pos(i,-.01,4.35),pos(i+1,-.01,4.35),pos(i+1,-.01,4.415),pos(i,-.01,4.415),0x6ce1eb,4)
     m.quad(pos(i,-.01,4.57),pos(i+.8,-.01,4.57),pos(i+.8,-.01,4.592),pos(i,-.01,4.592),0xd6e8ed,4)
     m.quad(pos(i,-.62,13),pos(i+1,-.62,13),pos(i+1,19,13),pos(i,19,13),0x10233a)
     for(const y of [.15,5.1])m.quad(pos(i,y,12.92),pos(i+1,y,12.92),pos(i+1,y+.1,12.92),pos(i,y+.1,12.92),y>3?0xff6945:0x50c2ff,4)
     if(i%4===0){
        const c=i%8?0x48f3e5:0x81d0ec
        m.tube(pos(i,-.53,12.88),pos(i,14,12.88),.12,6,0x35485d)
        m.tube(pos(i,.1,12.66),pos(i,9,12.66),.036,5,c,4)
     }
   }
}
const kits=['Standaard','Street','Rally']
const sorted=Object.keys(GARAGE)
const productImg=k=>'<img alt="" src="art/vehicles/'+k+'.webp" draggable="false">'
function palette(options,field){
 return `<div class="palette" data-palette="${field}">${COLORS.map(([n,v])=>`<button aria-label="${n}" title="${n}" style="--swatch:${hex(v)}" data-preview="${field}:${v}" data-act="mod:${field}:${v}" class="swatch ${v===options[field]?'selected':''}">${v===options[field]?icon('check'):''}</button>`).join('')}</div>`
}
export class Garage {
 constructor(p){
   this.p=p;this.app=p.app;this.sim=p.app.sim;this.cfg=this.sim.cfg
   const k=p.args.vehicle||this.sim.vehicle?.key||this.sim.save.active
   this.id=Object.hasOwn(GARAGE,k)?k:'comet'
   this.angle=-.79;this.height=.3;this.zoom=1
   this.picker='tuning'
   this.rotate=false
   this.drag=null;this.preview=null;this.frame=null;this.selected=null
   this.app.r.frames=0
 }
 get owned(){return this.sim.save.garage[this.id]}
 get mods(){return this.owned||stock(this.id)}
 get cost(){return this.sim.sandbox?()=> 'Gratis':money}
 rotateBy(n){
   this.setCar(sorted[(sorted.indexOf(this.id)+n+sorted.length)%sorted.length])
 }
 setCar(k){
    this.id=k;this.preview=null;this.zoom=1
    this.p.args.vehicle=k
    this.render()
 }
 tick(force=false){
   if(this.frame)return
   this.frame=requestAnimationFrame(()=>{
     this.frame=null
     if(this.p.garage===this){
        this.draw()
        if(this.rotate)this.tick()
     }
   })
 }
 draw(){
   const {r,models:m}=this.app,v=this.car,spec=VEHICLES[this.id]
   if(!v)return
   if(this.rotate&&!this.drag)this.angle+=.005
   const large=this.id==='heli'
   const scale=clamp(spec.length/5.15,.62,1.93)*(large?1.32:1)
   const width=innerWidth,height=innerHeight,ratio=width/height
   const portrait=ratio<1.17
   const down=portrait?.0:-.01
   const distance=scale*Math.max(8.15,(portrait?9.8:21.1)/ratio)*this.zoom
   const a=this.angle,c=Math.cos(a),s=Math.sin(a)
   const right=distance*.64*ratio*(portrait?0:.024)
   const aim=spec.height*(large?.48:.45)+(v.kind==='boat'?.73:0)-distance*(portrait?.149:down)
   const eye=[s*distance-right*c,aim+distance*this.height,-c*distance-right*s]
   const target=[-right*c,aim,-right*s]
   r.frames=0
   const saved={...this.mods}
   if(this.preview)saved[this.preview[0]]=this.preview[1]
   Object.assign(v,saved)
   r.begin({eye,target,near:.095,fov:36,ground:0,mirror:false},{hour:13.9,rain:0,cloud:.35,mist:0},0,0)
   const {u,batch}=r
   u.ambient.set([.7,.73,.81,1])
   u.key.set([.66,.645,.6,1])
   u.fog[3]=190
   batch.place(m.get('showroom',set),0,0,0,0,scale,MAIN)
   m.car(v,true)
   for(let i=0;i<10;i++){
     const a=i/10*TAU
     m.glow(34.88*scale*Math.sin(a),1.7*scale,34.88*scale*Math.cos(a),4.3*scale,0x40b5ff,.23,44,3.8)
   }
   m.flat(0,.01,0,spec.width*1.52,spec.length*1.25,40,0x061124,.55)
   r.end()
 }
 stats(){
   const k=this.id,c=GARAGE[k],spec=VEHICLES[k],own=this.mods
   const bars=[['Vermogen',c.accel/13+own.engine*.036],['Wegligging',c.grip*.71+own.grip*.082],['Remkracht',c.brake/17+own.grip*.029]]
   return `<div class="p-sub">${CATEGORIES[spec.kind]}  ·  ${c.mass.toLocaleString('nl-NL')} kg</div><h2>${spec.name}</h2>
   <div class="g-top"><b>${speed(c.kmh*(1+.048*own.engine),this.cfg)}</b> ${speedUnit(this.cfg)} <small>richtsnelheid</small></div>
   <div class="g-bars">${bars.map(([label,score])=>`<div><span>${label==='Wegligging'&&['heli','jet'].includes(k)?'Wendbaarheid':label}</span><div class="bar"><i style="width:${Math.round(100*clamp(score))}%"></i></div></div>`).join('')}</div>`
 }
 tuning(){
    const m=this.mods
    if(!this.owned)return `<p>Voeg dit voertuig toe aan je garage om het op te roepen en aan te passen.</p>
         ${btn('buy',this.cost(GARAGE[this.id].price)+' · Kopen','money','primary block')}`
    const damage=Math.ceil(m.damage*525)
    let tuning=Object.entries(UPGRADES).map(([field,u])=>{
      const level=m[field]
      const text=level===3?'Max.':this.cost((level+1)*u.price)
      const points=[1,2,3].map(i=>'<i class="'+(level>=i?'lit':'')+'"></i>').join('')
      return `<button type="button" class="upgrade" title="${u.text}" data-act="mod:${field}" ${level>=3?'disabled':''}>
        <span>${u.label}<span class="rank3">${points}</span></span><b>${text}</b></button>`
    }).join('')
    if(this.picker==='paint')tuning=`<h4>Lak <span>${this.cost(180)}</span></h4>${palette(m,'paint')}<h4>Accent <span>${this.cost(180)}</span></h4>${palette(m,'accent')}`
    if(this.picker==='kit')tuning=`<p>Bekijk de uitrusting in de showroom. De aanpassing is cosmetisch.</p>
      ${kits.map((name,i)=>`<button class="upgrade" data-preview="kit:${i}" data-act="mod:kit:${i}">${name}<b>${m.kit===i?'Gemonteerd':i?this.cost(680):'Gratis'}</b></button>`).join('')}`
    return `<div class="p-tabs sub-tabs">
      ${[['tuning','Tuning'],['paint','Lak'],['kit','Pakket']].map(([k,label])=>tab('g-tab:'+k,label,k===this.picker)).join('')}</div>
      <div class="g-mods">${tuning}</div>
      ${damage?btn('mod:damage','Reparatie · '+this.cost(damage),'tools','block'):''}
      ${btn('call','Voertuig oproepen','play','primary block')}`
 }
 render(){
    const {p,id:k}=this,save=this.sim.save
    const root=p.root
    const scroll=root.querySelector('.g-list')?.scrollTop||0
    const scrollRight=root.querySelector('.g-info')?.scrollTop||0
    const count=Object.keys(save.garage).length
    const list=sorted.map(k=>`<button class="g-item ${k===this.id?'active':''}" data-act="car:${k}">${productImg(k)}<span>${VEHICLES[k].name}<small>${save.garage[k]?'In bezit':money(GARAGE[k].price)}</small></span></button>`).join('')
    root.className='garage-screen'
    root.innerHTML=`<div class="garage-view">
      <header class="p-h"><div class="garage-brand"><b>CORSA</b> <span>Garage</span> <small>${count} / ${sorted.length}</small></div>${p.balance()}</header>
      <div class="g-list p-scroll">${list}</div>
      <div class="g-info p-scroll">${this.stats()}${this.tuning()}</div>
      <div class="g-stage"></div>
      <div class="g-controls"><button data-act="g-dir:-1" aria-label="Vorig voertuig">‹</button><button data-act="g-spin">${icon(this.rotate?'pause':'camera')} ${this.rotate?'Draaien stoppen':'Slepen om te draaien'}</button><button data-act="g-dir:1" aria-label="Volgend voertuig">›</button></div>
      <footer>${btn('back','Terug','exit','dark')}<span>Scroll om te zoomen</span></footer>
    </div>`
    const stage=root.querySelector('.g-stage')
    stage.onpointerdown=e=>{
       stage.setPointerCapture(e.pointerId)
       this.drag={x:e.clientX,y:e.clientY,a:this.angle,h:this.height}
    }
    stage.onpointermove=e=>{
       if(!this.drag)return
       this.angle=this.drag.a+(e.clientX-this.drag.x)*.011
       this.height=clamp(this.drag.h+(e.clientY-this.drag.y)*.003,.045,.93)
       this.tick()
    }
    stage.onpointerup=stage.onpointercancel=()=>{this.drag=null}
    stage.onwheel=e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(e.deltaY*.001),.64,1.5);this.tick()}
    for(const el of root.querySelectorAll('[data-preview]')){
       el.onpointerenter=()=>{
         const [name,val]=el.dataset.preview.split(':')
         this.preview=[name,Number(val)];this.tick()
       }
       el.onpointerleave=()=>{this.preview=null;this.tick()}
    }
    root.querySelector('.g-list').scrollTop=scroll
    root.querySelector('.g-info').scrollTop=scrollRight
    root.querySelector('.g-item.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
    this.car=spawnVehicle(k,{x:0,z:0,y:k==='jet'?.72:.028},'show',{...this.mods})
    this.car.ground=0
    this.tick()
    this.resize??=()=>this.tick()
    window.addEventListener('resize',this.resize)
 }
 action(a,v,n){
    const s=this.sim
    switch(a){
       case 'car':this.setCar(v);break
       case 'g-tab':this.picker=v;this.preview=null;this.render();break
       case 'g-dir':this.rotateBy(Number(v));break
       case 'g-spin':this.rotate=!this.rotate;this.render();break
       case 'buy':if(s.purchase(this.id))this.render();break
       case 'call':if(s.selectVehicle(this.id))this.app.resume();break
       case 'mod':this.preview=null;if(s.modify(this.id,v,Number(n)))this.render();break
       default:return false
    }
    return true
 }
 close(){
    window.removeEventListener('resize',this.resize)
    if(this.frame)cancelAnimationFrame(this.frame)
    this.app.r.frames=0;this.app.r.auto.reset()
 }
}
