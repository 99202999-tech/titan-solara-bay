import {icon} from './icons.js'
import {random,mod} from '../core/math.js'
export function setupHome(app){
 const $=id=>document.getElementById(id)
 let index=0, items=[]
 function select(i, sound=true){
   const next=mod(i,items.length)
   if(next!==index&&sound)app.sound?.ui('tick')
   index=next
   for(const [j,item] of items.entries())item.classList.toggle('selected',j===index)
 }
 function update(){
   const nav=$('main-nav')
   nav.replaceChildren()
   const data=[['play',app.hasSave()?'Doorgaan':'Spelen'],['cube','Sandbox'],['settings','Instellingen'],['credits','Credits']]
   items=data.map(([id,text],i)=>{
     const btn=document.createElement('button')
     btn.innerHTML=icon(id)+'<span>'+text+'</span>';btn.dataset.menu=id
     btn.onpointerenter=()=>select(i);btn.onfocus=()=>select(i)
     btn.onclick=()=>{select(i,false);app.menu(id)}
     nav.append(btn)
     return btn
   })
   select(index,false)
   $('sound').innerHTML=icon(app.cfg.mute?'muted':'volume')
   $('sound').title=app.cfg.mute?'Geluid aan':'Geluid uit'
   $('fullscreen').innerHTML=icon(document.fullscreenElement?'minimize':'fullscreen')
   $('music').classList.toggle('muted',!app.cfg.music||!!app.cfg.mute)
   $('music').classList.toggle('playing',!!app.sound?.playing)
 }
 $('sound').onclick=()=>{app.toggleMute();update()}
 $('music').onclick=()=>{app.toggleMusic();update()}
 $('fullscreen').onclick=()=>app.fullscreen()
 document.addEventListener('fullscreenchange',update)
 const rng=random(.871)
 for(let i=0;i<38;i++){
    const dust=document.createElement('i'),w=rng(1,3)
    dust.style.cssText='left:'+rng(12,95)+'%;top:'+rng(20,105)+'%;width:'+w+'px;height:'+w+'px;animation-duration:'+rng(6,14)+'s;animation-delay:-'+rng(0,12)+'s'
    $('dust').append(dust)
 }
 update()
 return {update,select,key(code){
    if(['ArrowDown','KeyS','ArrowUp','KeyW'].includes(code)){
      document.activeElement?.blur()
      select(index+(['ArrowDown','KeyS'].includes(code)?1:-1));return true
    }
    if(['Enter','Space'].includes(code)){
      if(document.activeElement?.tagName==='BUTTON'&&!items.includes(document.activeElement))return false
      items[index].click();return true
    }
 }}
}
