import {stalls,stamp,buyPier,pierPrompt,pierTitle,stampCount,photoSpot,wheelStop} from '../game/pier.js'
import {btn,key} from './elements.js'
import {money} from '../game/catalog.js'

const images=[
 '<circle cx="23" cy="27" r="13"/><path d="M22 14Q23 3 35 6Q33 14 22 14M23 15Q20 9 14 10M13 25Q15 20 18 20M24 39L23 36"/>',
 '<path d="M4 13L15 21Q30 8 44 24Q30 40 15 27L4 35L7 24Z M34 17Q28 24 34 31M16 21L21 24L16 27"/><circle cx="36" cy="23" r=".8"/>',
 '<rect x="5" y="13" width="38" height="25" rx="4"/><circle cx="24" cy="26" r="9"/><circle cx="24" cy="26" r="5"/><path d="M16 13L19 9H29L32 13M34 18H39M10 18H12"/>',
 '<path d="M11 22Q9 12 19 14Q16 3 26 5Q34 7 30 14Q41 13 37 22H11L24 44L37 22M17 25L27 36M30 25L20 35M17 15L22 19"/>',
 '<path d="M8 40Q8 19 32 7L42 4Q38 27 8 40M9 39L41 5M13 29L21 30M19 36L20 26M28 34Q33 30 37 34T45 34M21 40Q26 36 30 40T38 40"/>',
 '<circle cx="24" cy="21" r="16"/><circle cx="24" cy="21" r="3"/><path d="M13 44L24 21L35 44M10 44H38M8 21H40M24 5V18M12 9L35 32M36 9L13 32M17 34H31"/>'
]
const stampIcons=images.map(paths=>`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`)
function ticket(sim,local){
 const story=sim.save.pier
 const count=stampCount(story)
 const line=story.complete?'The seventh face is in the album.':story.photo?'Your seat is ready on Lucero.':count===6?'Find Hal on Playa Sol.':'Visit the six stalls on South Pier.'
 return `<article class="hal-ticket">
 <header><span>Solara Bay</span><em>South Pier<br>Season ’89</em></header>
 <h2>${pierTitle}</h2><p>${line}</p>
 <div class="hal-marks">${stalls.map(k=>{
    const punched=story.stamps&1<<k.index
    return `<div class="hal-mark ${punched?'inked':''} ${local===k?'nearby':''}" style="--skew:${[6,-7,-3,8,-9,4][k.index]}deg">
     <i>${stampIcons[k.index]}</i><b>${k.label}</b><span>${punched?'Stamped':k.index<3?'West':'East'}</span></div>`
 }).join('')}</div>
 <footer><span>№ 0719 &nbsp; / &nbsp; ${count} of 6</span><span>${story.complete?'Admitted':story.photo?'Photo ✓':'One print'} &nbsp; · &nbsp; One ride</span></footer>
 </article>`
}
export function southPier(p){
 const app=p.app,sim=app.sim,k=pierPrompt(sim),s=sim.save.pier
 const local=k?.type==='pier'?k:null
 const count=stampCount(s)
 let body=''
 if(local){
   const signed=!!(s.stamps&1<<k.index)
   const owned=k.index===4&&sim.save.perks.marine
   const price=k.cost&&!sim.sandbox?' · '+money(k.cost):''
   body=`<div class="hal-counter" style="--stall:${k.color}">
    <div>${stampIcons[k.index]}<span><small>${k.name} &nbsp; / &nbsp; ${k.index<3?'West':'East'} counter</small><h2>${k.label}</h2></span></div>
    <p>${k.benefit}${owned?' · Equipped':''}</p>
    <div class="p-actions">${btn('punch',signed?'Hear the story again':'Ask about Hal · Free',signed?'volume':'book','primary')}
    ${owned?'':btn('pier-buy',k.item+price,k.index===2?'camera':k.index===5?'pin':'money')}</div>
   </div>`
 }
 const next=s.complete?'You gave Liv a photograph of her dad on his last day at work. Look for your print in the photo album.':
   s.photo?'Board the Ferris wheel at the end of the pier. Stay on board until Sal finishes his dedication.':
   count===6?`Walk east to the beach beside the pier. Stand on the photo mark, press ${key('photo',app.cfg)} and frame Hal from head to toe with Lucero behind him.`:
   'Hal is retiring after twenty summers behind the camera. Ask his friends at all six counters about him, then take his portrait. No purchase needed.'
 const buttons=[]
 if(s.complete)buttons.push(btn('go:album','Open album','camera'))
 else{
    buttons.push(btn('pier-pin',count===6?s.photo?'Mark the wheel':'Mark the beach':'Mark next stall','pin'))
    if(count)buttons.push(btn('pier-track',s.track?'Stop tracking':'Track story','flag'))
 }
 return p.layout('South Pier','',`<div class="p-scroll profile"><div class="hal-stand">
   ${ticket(sim,local)}
   <div>${body}<section class="hal-instructions">
     <small>${s.complete?'Completed':'Side story  /  $1,250 + 300 XP'}</small>
     <p>${next}</p><div class="p-actions">${buttons.join('')}</div>
   </section></div></div></div>`,'pier',btn('resume','Resume','play','small'))
}
function pin(app,opt){
  const sim=app.sim
  sim.setWaypoint(opt.x,opt.z)
  if(sim.save.pier.stamps&&!sim.save.pier.complete)sim.save.pier.track=true
  sim.notify((opt.label||opt.title)+' marked','aqua','pin')
  app.resume()
}
export function pierAction(p,action){
 const {app}=p,sim=app.sim,k=pierPrompt(sim),s=sim.save.pier
 if(action==='pier-pin'){
    const next=stalls.find(o=>!(s.stamps&1<<o.index))
    pin(app,next||(s.photo?wheelStop:photoSpot));return
 }
 if(action==='pier-track'){
    s.track=!s.track;sim.saveNow();p.refresh();return
 }
 if(k?.type!=='pier')return
 if(action==='punch'){app.resume();stamp(sim,k.index);return}
 if(action==='pier-buy'){
   if(k.index===2)app.menu('album')
   else if(k.index===5)pin(app,wheelStop)
   else if(buyPier(sim,k.index))p.refresh()
 }
}

