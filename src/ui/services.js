import {defaultRules,weatherTypes,fresh} from '../game/profile.js'
import {VEHICLES} from '../assets/vehicles.js'
import {STYLES} from '../assets/people.js'
import {GARAGE,COLORS} from '../game/vehicles.js'
import {perks,rankFor} from '../game/explore.js'
import {tracks} from '../game/audio.js'
import {money,fmtTime} from '../game/catalog.js'
import {serviceAreas,landings,placeName} from '../world/geo.js'
import {by,txt,html,hide,esc,pad,key,btn,metric,row,tab,toggle,range,choose,optionValue,download,playTime,prettyClock,toast,speed,speedUnit,hex} from './elements.js'
import {icon} from './icons.js'

function sandbox(p){
 const app=p.app,sim=app.sim,r=sim.rules,w=sim.weather
 const R=(k,n,min=0,max=2,step=.1)=>range(n,k,r[k],min,max,step,'×')
 const T=(k,n,note)=>toggle(n,k,r[k],note)
 const tabs=[['world','World'],['driving','Vehicles'],['chaos','Police'],['travel','Fast travel']]
 const page=p.args.tab||'world'
 let body=''
 if(page==='world')body=`<div class="sand-cols"><div>
   <h3 class="p-sub">Time and weather</h3>
   ${range('Time of day','hour',Math.round(w.hour*20)/20,0,23.95,.05,' h')}
   <div class="sand-times">${[6.1,13,17.4,22.3].map((n,i)=>btn('tod:'+n,['Morning','Afternoon','Evening','Night'][i],i===3?'moon':'sun','small')).join('')}</div>
   ${choose('Weather','weather',r.weather,[['auto','Dynamic'],...Object.entries(weatherTypes)])}
   ${T('freeze','Freeze time')}
   ${R('daySpeed','Day cycle speed',0,24,.25)}
   ${R('speed','Game speed',.25,2,.05)}
   </div><div>
   <h3 class="p-sub">Simulation</h3>
   ${R('damage','Damage')}
   ${R('gravity','Gravity',.25,2,.05)}
   ${R('traffic','Traffic density')}
   ${R('flow','Traffic speed')}
   ${R('people','Pedestrians')}
   ${T('unlimited','Unlimited nitro and stamina')}
   ${T('fastTravel','All fast travel locations')}
   ${T('police','Police')}
   </div></div>`
 if(page==='driving')body=`<div class="vehicle-shelf">${Object.keys(GARAGE).map(k=>`<button data-act="deliver:${k}"><img src="art/vehicles/${k}.webp" alt=""><b>${VEHICLES[k].name}</b></button>`).join('')}</div>`
 if(page==='chaos')body=`<div class="lead"><h2>Police pursuit</h2><p>Choose a wanted level. Use buildings to break line of sight, then change direction. If the police box you in, they’ll pull you over.</p>
     <div class="p-actions">${Array.from({length:5},(_,i)=>btn('pursuit:'+(i+1),'Level '+(i+1),'star',sim.wanted.level===i+1?'primary':'')).join('')}</div>
     ${btn('pursuit:0','End pursuit','shield')}</div>`
 if(page==='travel')body=`<div class="award-grid">${landings.map(k=>row('travel:'+k.id,'pin',k.name,placeName(k.x,k.z),'',false,!r.fastTravel&&!sim.save.unlockedFast.includes(k.id))).join('')}</div>`
 return p.layout('Sandbox',tabs.map(([k,label])=>tab('san:'+k,label,k===page)).join(''),
    `<div class="p-scroll profile" data-scroll="sandbox">${body}</div>`,'sandbox',btn('resume','Resume','play','primary')+btn('sandbox-default','Reset','settings'))
}
function shop(p){
 const s=p.app.sim.save,free=p.app.sim.sandbox,cost=n=>free?'Free':money(n)
 const current=STYLES[s.style],color=s.styleColors[s.style]||current.accent
 const services=Object.entries(perks).map(([id,k])=>row('perk:'+id,s.perks[id]?'check':({boots:'user',tracker:'map',marine:'sun',shield:'tools'})[id],k.label,k.note,s.perks[id]?'Owned':cost(k.price),s.perks[id])).join('')
 const body=`<div class="sand-cols"><div><h3 class="p-sub">Gear</h3><div class="p-list">${services}</div></div>
  <div><h3 class="p-sub">Your character</h3><div class="characters">${STYLES.slice(0,4).map((st,i)=>`<button data-act="dress:${i}" style="--crew:${hex(st.accent)}" class="${i===s.style?'active':''}"><img src="art/people/${i}.png" alt=""><b>${st.label}</b><small>${i===s.style?'Active':s.wardrobe.includes(i)?'Select':cost(830)}</small></button>`).join('')}</div>
    <div class="p-h"><h3 class="p-sub">Outfit color</h3><span>${cost(135)}</span></div>
    <div class="palette">${COLORS.map(([name,v])=>`<button data-act="recolour:${v}" title="${name}" aria-label="${name}" style="--swatch:${hex(v)}" class="swatch">${v===color?icon('check'):''}</button>`).join('')}</div>
    <p class="fine">Your new color appears on your character in the world. Portraits keep their original colors.</p>
   </div></div>`
 return p.layout('Shop','',`<div class="p-scroll profile" data-scroll="shop">${body}</div>`,'shop',btn('resume','Resume','play','primary'))
}
function radio(p){
 const sim=p.app.sim,s=sim.save
 return p.layout('Radio','',`<div class="p-scroll profile">
   <div class="stations">${tracks.map(({artist,station,title,bpm,duration},i)=>`<button data-act="station:${i}" class="station c${i} ${s.radio===i?'on':''}">
      <div class="label">${s.radio===i?icon('volume'):'FM'} ${[89.2,101.5,94.3,96.8,98.1][i]}</div><div class="vinyl"></div><strong>${station}</strong><b>${title}</b><small>${artist} · ${fmtTime(duration)}</small></button>`).join('')}</div>
   <div class="p-actions">${btn('station:-1','Radio off','muted',s.radio<0?'primary':'')}${btn('audio','Audio settings','settings')}${btn('studio','Tape deck','radio','primary')}</div>
   <p class="fine">Every track was written for Solara Bay. Press ${key('radio',sim.cfg)} to switch stations on the road.</p></div>`,
   'radio',btn('resume','Resume','play','primary'))
}
function cafe(p){
 const sim=p.app.sim,n=sim.explore.prompt?.label||'Café Mar'
 return p.layout(n,'',`<div class="p-scroll profile"><div class="lead"><h2>A table by the sea</h2><p>Order something to restore stamina. You can pass the time between missions. It’s ${prettyClock(sim.weather.hour)} now.</p>
   <div class="p-actions">${btn('meal:15','Espresso · $15','spark')}${btn('meal:45','Lunch · $45','sun')}</div>
   <div class="p-actions">${[6,12,17.5,22].map((n,i)=>btn('wait:'+n,'Wait until '+prettyClock(n),i===3?'moon':'clock')).join('')}</div></div></div>`,
   'cafe',btn('resume','Resume','play','primary'))
}
function bank(p){
 const s=p.app.sim.save
 const body=`<div class="p-scroll profile"><div class="lead"><h2>Banco Sol</h2><p>Track your earnings and find jobs.</p></div>
 <div class="metrics">${metric('Balance',money(s.money))}${metric('Total earned',money(s.stats.earned))}${metric('Spent',money(Math.max(0,(s.mode==='story'?1800:999999)+s.stats.earned-s.money)))}${metric('Level',rankFor(s.xp))}</div>
 <div class="p-actions">${btn('category:work','Paid jobs','case','primary')}${btn('go:log','Logbook','book')}</div></div>`
 return p.layout('Banco Sol','',body,'bank',btn('resume','Resume','play','primary'))
}
function album(p){
   p.loadAlbum=true
   return p.layout('Photo album','',`<div id="gallery" class="p-scroll profile" data-scroll="photos"><p>Loading photos…</p></div>`,'album',btn('photo','Camera','camera','primary'))
}
export async function albumView(p){
   const store=p.app.album,sim=p.app.sim
   const target=by('gallery')
   if(!target)return
   const pics=await store.list(sim.save.mode)
   if(!target.isConnected)return
   p.photoList=pics
   if(!pics.length){
     target.innerHTML=`<div class="lead"><h2>Your first photo</h2><p>Press ${key('photo',sim.cfg)} to open the camera. Aim with the mouse and press ${key('jump',sim.cfg)} to take a photo. Each game mode keeps your latest 48 photos.</p>
       <div class="p-actions">${btn('photo','Open camera','camera','primary')}${btn('category:photo','Photo tours','pin')}</div></div>`
     return
   }
   const urls=p.urls=pics.map(item=>URL.createObjectURL(item.blob))
   const index=Math.min(p.args.index||0,pics.length-1)
   const pic=pics[index]
   target.innerHTML=`<div class="gallery-main"><img src="${urls[index]}" alt="${esc(pic.title)}"><div><div class="p-sub">Photo ${index+1} / ${pics.length}</div><h2>${esc(pic.title)}</h2><p>${prettyClock(pic.hour)} · ${placeName(pic.x,pic.z)}</p>
     <div class="p-actions">${btn('download:'+index,'Save photo','save')}${btn('pin:'+pic.x+':'+pic.z,'GPS','pin')}${btn('delete:'+index,'Delete','close','warn')}</div></div></div>
     <div class="filmstrip">${pics.map((o,i)=>`<button class="${index===i?'selected':''}" data-act="frame:${i}"><img loading="lazy" alt="${esc(o.title)}" src="${urls[i]}"></button>`).join('')}</div>
     <p class="fine">This device keeps your latest 48 photos for this mode.</p>`
   target.querySelector('.filmstrip .selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
export function serviceView(p){
   return ({sandbox,shop,radio,stage:radio,cafe,bank,album})[p.view]?.(p)
}
export function serviceInput(p,el,commit){
 const sim=p.app.sim,r=sim.rules
 const name=el.dataset.opt
 if(name==='hour'){
    sim.weather.hour=Number(el.value);el.nextElementSibling.textContent=prettyClock(sim.weather.hour)
 }else if(name==='weather'){
    r.weather=el.value
    if(r.weather!=='auto')sim.weather.change(r.weather,true)
 }else{
    r[name]=optionValue(el,r[name])
    if(name==='police'&&!r.police)sim.wanted.clear()
    if(commit&&['traffic','people','flow'].includes(name)){
       sim.clearTraffic();sim.population.refresh(true)
    }
 }
 if(commit)sim.saveNow()
}
export function serviceAction(p,a,v,n){
 const app=p.app,sim=app.sim
 if(!sim)return false
 switch(a){
   case 'san':p.replace('sandbox',{tab:v});break
   case 'tod':sim.weather.hour=Number(v);sim.saveNow();p.refresh();break
   case 'pursuit':sim.wanted.clear()
      if(Number(v)){sim.rules.police=true;sim.wanted.add(Number(v),'Police pursuit',true)}
      app.resume();break
   case 'sandbox-default':Object.assign(sim.rules,fresh('sandbox').params);sim.weather.change('clear',true);sim.weather.hour=17.4;sim.clearTraffic();sim.population.refresh(true);sim.saveNow();p.refresh();break
   case 'travel':if(sim.travel(landings.find(place=>place.id===v)))app.resume();break
   case 'deliver':if(sim.selectVehicle(v))app.resume();break
   case 'studio':app.resume();app.event('studio',{practice:true});break
   case 'station':app.station(Number(v));sim.saveNow();p.refresh();break
   case 'meal':if(sim.pay(Number(v))){
      sim.player.stamina=1;sim.player.tired=false
      if(v==='45')sim.player.sprintMeal=180
      sim.notify(v==='45'?'Stamina boost for 3 minutes':'Stamina restored','aqua','spark');p.refresh()
   }break
   case 'wait':if(!sim.canTravel){sim.notify('Finish the mission or lose the police before resting.','gold','clock');break}
     if(sim.weather.hour>Number(v))sim.save.day++
     sim.weather.hour=Number(v);sim.saveNow();p.refresh();break
   case 'perk':if(sim.buyPerk(v)){sim.notify(perks[v].label+' purchased','aqua','check');p.refresh()}break
   case 'dress':if(sim.dress(Number(v)))p.refresh();break
   case 'recolour':if(sim.dress(sim.save.style,Number(v)))p.refresh();break
   case 'frame':p.args.index=Number(v);p.refresh();break
   case 'download':{
      const item=p.photoList[Number(v)]
      download('TITAN-'+item.id+'.webp',item.blob,'image/webp')
   }break
   case 'delete':{
      const item=p.photoList[Number(v)]
      app.dialog('Delete photo?',item.title+' will be removed from this album.',[
        ['Cancel'],['Delete',async()=>{await app.album.remove(item.id);p.refresh()},'close','warn']
      ])
   }break
   default:return false
 }
 return true
}
