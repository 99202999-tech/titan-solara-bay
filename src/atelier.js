import {decodeCometStream} from './render/comet.js'
import {collection} from './atelier/collection.js'
import {PhotoStudio} from './atelier/photo.js'
import {icon} from './ui/icons.js'
import {clamp} from './core/math.js'

const $=q=>document.querySelector(q)
const canvas=$('canvas'),status=$('#state'),track=$('audio'),sub=$('#sub'),voice=$('#voice')
const number=n=>String(n).padStart(2,'0')
const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches
for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon)
const view={t:0,amp:null,mood:0,parts:0,zoom:1,yaw:0,pitch:.2}
let ready=false,current,studio,controller,prev=0,frame=0,dirty=true,stamp=0,spin=false,explode=false,night=false,cc='EN'
try{
 const prefs=JSON.parse(localStorage.getItem('titan.solara.config.v1'))
 cc=prefs?.subtitles===false?'Off':prefs?.subtitleLanguage==='nl'?'NL':'EN'
 if(prefs?.mute)track.muted=true
 track.volume=clamp(Number(prefs?.volume??74)/100)
}catch{}
const previews={faro:'faro-1080p',alba:'alba',nine:'nine',turbo:'turbo89'}
const lines={EN:'Wait. Play that again. That’s my dad.\nI haven’t heard his voice in twenty years.',
 NL:'Wacht. Speel dat nog eens af. Dat is mijn vader.\nIk heb zijn stem al twintig jaar niet gehoord.'}
function subtitles(){
 $('#cc').innerText='CC · '+cc
 sub.hidden=cc==='Off'||track.paused||current?.id!=='faro'
 sub.lang=cc==='NL'?'nl':'en'
 sub.textContent=lines[cc]||''
}
function excerpt(){
 voice.querySelector('i').innerHTML=icon(track.paused?'play':'pause')
 voice.querySelector('span').textContent=track.paused?'Play Alex’s line':'Pause'
 subtitles()
 if(!track.paused)request()
}
voice.onclick=async()=>{
 if(!track.paused){track.pause();return}
 try{track.muted=false;await track.play()}catch{voice.querySelector('span').textContent='Audio unavailable'}
}
for(const type of ['play','pause','ended'])track.addEventListener(type,excerpt)
track.ontimeupdate=()=>$('.progress').style.transform='scaleX('+(track.currentTime/track.duration||0)+')'
$('#cc').onclick=()=>{cc=cc==='Off'?'EN':cc==='EN'?'NL':'Off';subtitles()}
function error(message){
 ready=false
 status.hidden=false;status.textContent=message+' '
 const b=document.createElement('button')
 b.textContent='Try again';b.onclick=()=>load(current)
 status.append(b)
 if(previews[current.id]){
   const link=document.createElement('a')
   link.href='./'+previews[current.id]+'.png';link.textContent='View the Blender render'
   status.append(document.createElement('br'),link)
 }
}
function mark(){
 for(const [id,on] of [['rotate',spin],['split',explode],['light',night]])$('#'+id).setAttribute('aria-pressed',String(on))
}
const finishes=[['Rosso',0xec2821],['Ivory',0xffeed9],['Pacific',0x11608a],['Carbon',0x29354a],['Gold',0xe8a232]]
const kits=['Factory','Street','Rally']
function repaint(tint,kit){
 view.paint=tint;view.kit=kit;$('#kit').textContent=kits[kit]
 for(const b of document.querySelectorAll('.swatches button'))b.setAttribute('aria-pressed',String(+b.dataset.paint===tint))
 request()
}
for(const [name,col] of finishes){
 const b=document.createElement('button')
 b.setAttribute('aria-label',name);b.title=name
 b.style.setProperty('--paint','#'+col.toString(16).padStart(6,'0'))
 b.dataset.paint=col
 b.onclick=()=>repaint(col,view.kit)
 $('.swatches').append(b)
}
$('#kit').onclick=()=>repaint(view.paint,(view.kit+1)%kits.length)
function reset(){
 if(current.id==='comet')repaint(finishes[0][1],0)
 view.yaw=current.yaw;view.pitch=current.pitch;view.zoom=1;view.parts=view.mood=0
 spin=explode=night=false;mark();request()
}
function request(){
 dirty=true
 if(ready&&!frame&&!document.hidden)frame=requestAnimationFrame(draw)
}
function draw(ms){
 frame=0
 if(!ready||document.hidden)return
 const dt=prev?Math.min(.225,(ms-prev)/1000):0
 prev=ms
 const anim=spin||!track.paused||!quiet||Math.abs(Number(explode)-view.parts)>.001||Math.abs(Number(night)-view.mood)>.001
 if(!studio.available()||!dirty&&ms-stamp<(studio.soft?120:1000/60-1)){
    if(dirty||anim)frame=requestAnimationFrame(draw)
    prev-=dt*1000
    return
 }
 stamp=ms
 if(spin)view.yaw+=dt*.47
 if(!quiet||!track.paused)view.t+=dt
 const f=quiet?1:1-Math.exp(-dt*9.7)
 view.parts+=(+explode-view.parts)*f
 view.mood+=(+night-view.mood)*f
 view.amp=track.paused?null:.28+.35*Math.abs(Math.sin(track.currentTime*14.5))+.16*Math.sin(track.currentTime*26)
 try{
    const tally=studio.render(current,view)
    if(dirty){
       $('#triangles').textContent=tally.triangles.toLocaleString('en-US')
       $('#pieces').textContent=number(tally.parts)
       status.hidden=true;canvas.dataset.model=current.id
       if(studio.gl.getError())throw Error('Graphics error')
    }
    dirty=false
 }catch(err){
   console.warn(err.message)
   return error('Unable to render this model.')
 }
 if(anim)frame=requestAnimationFrame(draw)
}
function turn(delta){load(collection[(collection.indexOf(current)+delta+collection.length)%collection.length])}
const tabs=collection.map((item,i)=>{
 const b=document.createElement('button')
 b.innerHTML=`<b>${number(i+1)}</b> ${item.name}`
 b.onclick=()=>load(item)
 b.dataset.model=item.id
 $('#list').appendChild(b)
 return b
})
async function load(item){
 controller?.abort()
 if(!track.paused)track.pause()
 if(track.currentTime)track.currentTime=0
 current=item;ready=false
 drag.clear()
 const index=collection.indexOf(item)
 const {signal}=controller=new AbortController()
 $('#code').textContent=number(index+1)+' / '+number(collection.length)
 for(const [id,value] of [['label',item.label],['title',item.name],['tag',item.tag],['text',item.text],['pieces','—'],['triangles','—']])$('#'+id).textContent=value
 $('#title').dataset.name=item.id
 document.documentElement.style.setProperty('--accent',item.color)
 document.title=item.name+' · Field collection · TITAN'
 history.replaceState(null,'','#'+item.id)
 for(const [i,t] of tabs.entries())t.setAttribute('aria-current',String(i===index))
 tabs[index].scrollIntoView({block:'nearest',inline:'center'})
 $('.excerpt').hidden=item.id!=='faro'
 $('#coachwork').hidden=item.id!=='comet'
 $('#split span').textContent=item.id==='comet'?'Doors':'Parts'
 $('#split').title=item.id==='comet'?'Open doors · E':'Separate parts · E'
 subtitles()
 status.hidden=false;status.textContent='Loading '+item.name+'…'
 delete canvas.dataset.model
 reset();prev=0;view.t=0
 try{
    studio??=new PhotoStudio(canvas)
    const res=await fetch('../models/'+item.file+(item.packed?'.bin':'.glb'),{signal})
    if(!res.ok)throw Error('Missing model')
    const bytes=item.packed?await decodeCometStream(res.body):await res.arrayBuffer()
    if(signal.aborted)return
    studio.load(bytes,item.packed)
    ready=true
    request()
 }catch(err){
    if(signal.aborted)return
    console.warn(err.message)
    error(studio?'Unable to load this model.':'Enable WebGL 2 to inspect this model.')
 }
}
const drag=new Map()
function pinch(){const [[x,y],[a,b]]=[...drag.values()];return Math.max(12,Math.hypot(x-a,y-b))}
function zoom(ratio){view.zoom=clamp(view.zoom*ratio,.62,2.52);request()}
function orbit(x,y){
 spin=false;mark()
 view.yaw-=x;view.pitch=clamp(view.pitch+y,-.49,1.416)
 request()
}
canvas.onpointerdown=e=>{
 if(e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 drag.set(e.pointerId,[e.clientX,e.clientY])
}
canvas.onpointermove=e=>{
 const [x,y]=drag.get(e.pointerId)||[]
 if(x===undefined)return
 const before=drag.size>=2?pinch():0
 drag.set(e.pointerId,[e.clientX,e.clientY])
 if(before)zoom(pinch()/before)
 else orbit((e.clientX-x)*.008,(e.clientY-y)*.007)
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>drag.delete(e.pointerId)
canvas.ondblclick=reset
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.00167))},{passive:false})
$('#prev').onclick=()=>turn(-1);$('#next').onclick=()=>turn(1)
$('#light').onclick=()=>{night=!night;mark();request()}
$('#split').onclick=()=>{explode=!explode;mark();request()}
$('#rotate').onclick=()=>{spin=!spin;mark();request()}
$('#reset').onclick=reset
window.onkeydown=e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 switch(e.code){
   case 'ArrowRight':turn(1);break
   case 'ArrowLeft':turn(-1);break
   case 'KeyW':orbit(0,.1);break
   case 'KeyS':orbit(0,-.1);break
   case 'KeyD':orbit(.145,0);break
   case 'KeyA':orbit(-.145,0);break
   case 'KeyT':$('#rotate').click();break
   case 'KeyE':$('#split').click();break
   case 'KeyL':$('#light').click();break
   case 'KeyR':reset();break
   case 'Equal':zoom(1.11);break
   case 'Minus':zoom(.9);break
   default:return
 }
 e.preventDefault()
}
new ResizeObserver(request).observe(canvas)
document.onvisibilitychange=()=>{
 if(document.hidden){track.pause();cancelAnimationFrame(frame);frame=0}
 else{prev=0;request()}
}
canvas.onwebglcontextlost=e=>{e.preventDefault();ready=false;status.textContent='Waiting for the graphics device…';status.hidden=false}
canvas.onwebglcontextrestored=()=>{studio=null;load(current)}
window.onpagehide=()=>{controller?.abort();track.pause();cancelAnimationFrame(frame);frame=0;studio?.dispose();studio=null;ready=false}
window.onpageshow=e=>{if(e.persisted)load(current)}
load(collection.find(x=>x.id===location.hash.slice(1))||collection[0])
