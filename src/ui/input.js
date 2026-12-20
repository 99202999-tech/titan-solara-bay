import {clamp,angle} from '../core/math.js'
import {icon} from './icons.js'
import {keyLabel} from '../core/config.js'

const directions={ArrowUp:'forward',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right'}
const padActions={0:'jump',1:'enter',2:'use',3:'camera',4:'down',5:'sprint',8:'map',9:'pause',10:'horn',11:'lookBack',12:'jobs',13:'phone',14:'radio',15:'garage'}
const axis=n=>Math.abs(n)<.13?0:Math.sign(n)*(Math.abs(n)-.13)/.87
const gamepadKey={0:'Enter',1:'Escape',9:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
export class Controls {
 constructor(app){
   this.app=app;this.cfg=app.cfg;this.keys=new Set();this.buttons=new Map()
   this.lastPad=[];this.axisX=this.axisY=0
   this.pad=null;this.touch=false;this.drag=null;this.left=null
   this.lastDevice='keyboard'
   this.connection=()=>this.pollPad()
   this.key=e=>this.keyboard(e)
   window.addEventListener('keydown',this.key)
   window.addEventListener('keyup',this.key)
   window.addEventListener('gamepadconnected',this.connection)
   window.addEventListener('gamepaddisconnected',()=>{this.pad=null;this.lastPad=[]})
   window.addEventListener('pointerdown',()=>this.app.unlock(),{capture:true})
   window.addEventListener('pointermove',e=>this.pointer(e))
   window.addEventListener('pointercancel',e=>this.release(e.pointerId))
   window.addEventListener('pointerup',e=>this.release(e.pointerId))
   document.addEventListener('pointerlockchange',()=>{
      if(!document.pointerLockElement&&this.wasLocked&&this.app.canDrive)this.app.menu('pause')
      this.wasLocked=!!document.pointerLockElement
   })
   document.addEventListener('visibilitychange',()=>{
     const hide=document.hidden
     if(hide)this.blurred()
     app.sound.hidden(hide)
     app.voice?.hidden(hide)
   })
   window.addEventListener('blur',()=>this.blurred())
   window.addEventListener('pagehide',()=>app.persist())
   this.padLoop()
 }
 async padLoop(){
   let prev=performance.now()
   const loop=time=>{
      if(!document.hidden&&this.cfg.gamepad)this.pollPad(Math.min(.08,(time-prev)/1000))
      prev=time
      requestAnimationFrame(loop)
   }
   requestAnimationFrame(loop)
 }
 pollPad(dt=.017){
    if(!navigator.getGamepads)return
    let gamepad
    try{gamepad=Array.from(navigator.getGamepads()).find(p=>p&&p.connected)}catch{return}
    if(!gamepad){this.pad=null;return}
    const buttons=gamepad.buttons,app=this.app
    this.pad=gamepad
    const thumb=gamepad.axes
    const x=axis(thumb[2]||0),y=axis(thumb[3]||0)
    if((x||y)&&app.canDrive)app.camera.look(x*930*dt,y*680*dt)
    for(let i=0;i<buttons.length;i++){
      const now=buttons[i].pressed,before=this.lastPad[i];this.lastPad[i]=now
      if(!now&&!before||now===before)continue
      this.lastDevice='pad'
      if(now)app.unlock()
      if(!app.canDrive){
        const code=gamepadKey[i]
        if(code)app.key(code,now)
      }else if(now&&padActions[i])app.action(padActions[i])
    }
 }
 blurred(){
    this.clear()
    this.app.film?.toggle(true)
    if(this.app.canDrive&&!this.app.benchmark)this.app.menu('pause')
    if(this.app.benchmark&&document.hidden)this.app.stopBenchmark(true)
    this.app.persist()
 }
 clear(){
   this.keys.clear();this.buttons.clear()
   this.drag=null;this.lastPad=[];this.release(this.left)
   this.axisX=this.axisY=0
   this.touchEl?.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))
 }
 unlockPointer(){
    this.wasLocked=false
    if(document.pointerLockElement)document.exitPointerLock()
 }
 keyboard(e){
   if(e.isComposing)return
   const down=e.type==='keydown'
   if(!down)this.keys.delete(e.code)
   if(e.ctrlKey||e.altKey||e.metaKey||e.code==='F11'||e.code==='F12')return
   if(down){this.lastDevice='keyboard';this.app.unlock()}
   const target=e.target
   if(e.code!=='Escape'&&!this.app.rebind&&(target?.matches?.('input,select,textarea,[contenteditable=true]'))){
     if(e.code==='Enter'&&down)target.blur()
     return
   }
   if(e.repeat&&down&&this.app.canDrive){
     if(this.keys.has(e.code))e.preventDefault()
     return
   }
   if(this.app.key(e.code,down,e))e.preventDefault()
 }
 actionFor(code){
    if(code==='ShiftRight'&&this.cfg.bindings.sprint==='ShiftLeft')return 'sprint'
    return Object.keys(this.cfg.bindings).find(k=>this.cfg.bindings[k]===code)||directions[code]
 }
 press(code,down){
   const action=this.actionFor(code)
   if(!action)return false
   if(down&&!this.keys.has(code)){
     this.keys.add(code)
     this.app.action(action)
   }
   return true
 }
 held(action){
   const b=this.cfg.bindings
   if(this.keys.has(b[action])||action==='sprint'&&b[action]==='ShiftLeft'&&this.keys.has('ShiftRight'))return true
   for(const c of this.keys)if(directions[c]===action&&!Object.values(b).includes(c))return true
   for(const a of this.buttons.values())if(action===a)return true
   return false
 }
 sample(dt){
    const pad=this.pad&&this.cfg.gamepad?this.pad:null
    const button=i=>pad?.buttons[i]?.value||0
    const p=(a,i)=>this.held(a)||button(i)>.25
    const gas=clamp(Number(this.held('forward'))-Number(this.held('back'))+button(7)-button(6)-axis(pad?.axes[1]||0)+this.axisY,-1,1)
    let turn=clamp(Number(this.held('right'))-Number(this.held('left'))+axis(pad?.axes[0]||0)+this.axisX,-1,1)
    const use=p('use',2),down=p('down',4)
    if(this.app.camera?.photo){
       this.app.camera.look(turn*750*dt,gas*(-640)*dt)
       this.app.camera.photoHeight=clamp(this.app.camera.photoHeight+(use-down)*dt*5,-.4,18)
    }
    else if(!this.app.sim?.vehicle&&!this.app.sim?.transfer){
       // WASD walks relative to the camera. The unbound arrow keys also
       // allow a keyboard-only player to turn and look around on foot.
       const yawKeys=Number(this.keys.has('ArrowRight'))-Number(this.keys.has('ArrowLeft'))
       if(yawKeys&&!Object.values(this.cfg.bindings).includes(yawKeys>0?'ArrowRight':'ArrowLeft')){
         turn=clamp(turn-yawKeys,-1,1)
         this.app.camera.look(yawKeys*820*dt,0)
       }
    }
    return {gas,turn,lift:Number(use)-Number(down),use,down,jump:p('jump',0),sprint:p('sprint',5),horn:p('horn',10),lookBack:p('lookBack',11),yaw:this.app.camera.yaw}
 }
 bind(canvas){
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onpointerdown=e=>{
      if(!this.app.canDrive)return
      if(this.lastDevice!=='pad')this.lastDevice=e.pointerType
      if(e.button===2&&e.pointerType==='mouse'&&document.pointerLockElement!==canvas){
         if(canvas.requestPointerLock)canvas.requestPointerLock()?.catch?.(()=>{})
         return
      }
      if(document.pointerLockElement&&e.button===0&&this.app.camera.photo){
        this.app.shutter();return
      }
      if(this.drag==null){
        this.drag={id:e.pointerId,x:e.clientX,y:e.clientY}
        canvas.setPointerCapture?.(e.pointerId)
      }
    }
    canvas.onwheel=e=>{
       if(!this.app.canDrive)return
       e.preventDefault()
       this.app.camera.wheel(clamp(e.deltaY,-150,150))
    }
 }
 pointer(e){
   if(!this.app.canDrive)return
   if(document.pointerLockElement){this.app.camera.look(e.movementX,e.movementY);return}
   if(this.left===e.pointerId){
      const size=this.stick.w*.38
      let x=(e.clientX-this.stick.x)/size,y=(e.clientY-this.stick.y)/size
      const length=Math.max(1,Math.hypot(x,y))
      this.axisX=clamp(x*1.35/length,-1,1);this.axisY=clamp(-y*1.35/length,-1,1)
      this.stick.knob.style.transform='translate('+x*size/length+'px,'+y*size/length+'px)'
      return
   }
   if(this.drag?.id!==e.pointerId)return
   const factor=e.pointerType==='touch'?1.93:1.28
   this.app.camera.look((e.clientX-this.drag.x)*factor,(e.clientY-this.drag.y)*factor)
   this.drag.x=e.clientX;this.drag.y=e.clientY
 }
 release(id){
   if(this.left===id&&this.left!=null){
      this.left=null;this.axisX=this.axisY=0;this.stick.knob.style.transform=''
   }
   if(this.drag?.id===id)this.drag=null
   this.buttons.delete(id)
 }
 touchUI(host){
   const touch=this.cfg.touch==='Aan'||this.cfg.touch==='Auto'&&navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches
   this.touch=touch
   this.touchEl=host
   document.getElementById('hud').classList.toggle('has-touch',touch)
   if(!touch){host.hidden=true;return}
   host.hidden=false
   host.innerHTML=`<div class="stick"><i></i></div><div class="touch-utilities">
     ${[['map','map'],['phone','cube'],['camera','camera'],['pause','pause']].map(([id,i])=>'<button data-ctrl="'+id+'">'+icon(i)+'</button>').join('')}</div>
     <div class="touch-buttons">${[['down','↓'],['enter','F'],['use','E'],['jump','⬥'],['sprint','»']].map(([id,t])=>'<button data-ctrl="'+id+'">'+t+'</button>').join('')}</div>`
   const stick=host.querySelector('.stick')
   stick.onpointerdown=e=>{
     this.left=e.pointerId
     const r=stick.getBoundingClientRect()
     this.stick={w:r.width,x:r.left+r.width/2,y:r.top+r.height/2,knob:stick.firstChild}
     stick.setPointerCapture(e.pointerId);this.pointer(e);e.preventDefault()
   }
   for(const btn of host.querySelectorAll('button')){
      btn.onpointerdown=e=>{
        e.preventDefault();e.stopPropagation()
        const action=btn.dataset.ctrl
        btn.setPointerCapture(e.pointerId);btn.classList.add('held')
        this.buttons.set(e.pointerId,action);this.app.action(action)
      }
      btn.onpointerup=btn.onpointercancel=()=>btn.classList.remove('held')
   }
 }
}

