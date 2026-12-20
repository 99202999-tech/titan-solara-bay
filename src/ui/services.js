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
 const tabs=[['world','Wereld'],['driving','Voertuigen'],['chaos','Politie'],['travel','Snelreis']]
 const page=p.args.tab||'world'
 let body=''
 if(page==='world')body=`<div class="sand-cols"><div>
   <h3 class="p-sub">Tijd en weer</h3>
   ${range('Tijdstip','hour',Math.round(w.hour*20)/20,0,23.95,.05,' u')}
   <div class="sand-times">${[6.1,13,17.4,22.3].map((n,i)=>btn('tod:'+n,['Ochtend','Middag','Avond','Nacht'][i],i===3?'moon':'sun','small')).join('')}</div>
   ${choose('Weer','weather',r.weather,[['auto','Wisselend'],...Object.entries(weatherTypes)])}
   ${T('freeze','Klok stilzetten')}
   ${R('daySpeed','Dagsnelheid',0,24,.25)}
   ${R('speed','Spelsnelheid',.25,2,.05)}
   </div><div>
   <h3 class="p-sub">Simulatie</h3>
   ${R('damage','Schade')}
   ${R('gravity','Zwaartekracht',.25,2,.05)}
   ${R('traffic','Verkeer')}
   ${R('flow','Verkeerssnelheid')}
   ${R('people','Voetgangers')}
   ${T('unlimited','Onbeperkte nitro en conditie')}
   ${T('fastTravel','Alle snelreislocaties')}
   ${T('police','Politie')}
   </div></div>`
 if(page==='driving')body=`<div class="vehicle-shelf">${Object.keys(GARAGE).map(k=>`<button data-act="deliver:${k}"><img src="art/vehicles/${k}.webp" alt=""><b>${VEHICLES[k].name}</b></button>`).join('')}</div>`
 if(page==='chaos')body=`<div class="lead"><h2>De achtervolging</h2><p>Kies een politieniveau. Zoek beschutting achter gebouwen en verander van richting zodra je uit beeld bent. Als je omsingeld raakt, wordt je voertuig aan de kant gezet.</p>
     <div class="p-actions">${Array.from({length:5},(_,i)=>btn('pursuit:'+(i+1),'Niveau '+(i+1),'star',sim.wanted.level===i+1?'primary':'')).join('')}</div>
     ${btn('pursuit:0','Zoekactie stoppen','shield')}</div>`
 if(page==='travel')body=`<div class="award-grid">${landings.map(k=>row('travel:'+k.id,'pin',k.name,placeName(k.x,k.z),'',false,!r.fastTravel&&!sim.save.unlockedFast.includes(k.id))).join('')}</div>`
 return p.layout('Sandbox',tabs.map(([k,label])=>tab('san:'+k,label,k===page)).join(''),
    `<div class="p-scroll profile" data-scroll="sandbox">${body}</div>`,'sandbox',btn('resume','Verder spelen','play','primary')+btn('sandbox-default','Terugzetten','settings'))
}
function shop(p){
 const s=p.app.sim.save,free=p.app.sim.sandbox,cost=n=>free?'Gratis':money(n)
 const current=STYLES[s.style],color=s.styleColors[s.style]||current.accent
 const services=Object.entries(perks).map(([id,k])=>row('perk:'+id,s.perks[id]?'check':({boots:'user',tracker:'map',marine:'sun',shield:'tools'})[id],k.label,k.note,s.perks[id]?'In bezit':cost(k.price),s.perks[id])).join('')
 const body=`<div class="sand-cols"><div><h3 class="p-sub">Uitrusting</h3><div class="p-list">${services}</div></div>
  <div><h3 class="p-sub">Je personage</h3><div class="characters">${STYLES.slice(0,4).map((st,i)=>`<button data-act="dress:${i}" style="--crew:${hex(st.accent)}" class="${i===s.style?'active':''}"><img src="art/people/${i}.png" alt=""><b>${st.label}</b><small>${i===s.style?'Actief':s.wardrobe.includes(i)?'Kiezen':cost(830)}</small></button>`).join('')}</div>
    <div class="p-h"><h3 class="p-sub">Kledingkleur</h3><span>${cost(135)}</span></div>
    <div class="palette">${COLORS.map(([name,v])=>`<button data-act="recolour:${v}" title="${name}" aria-label="${name}" style="--swatch:${hex(v)}" class="swatch">${v===color?icon('check'):''}</button>`).join('')}</div>
    <p class="fine">Je kledingkleur is te zien zodra je uitstapt. Portretten gebruiken de oorspronkelijke kleuren.</p>
   </div></div>`
 return p.layout('Winkel','',`<div class="p-scroll profile" data-scroll="shop">${body}</div>`,'shop',btn('resume','Verder spelen','play','primary'))
}
function radio(p){
 const sim=p.app.sim,s=sim.save
 return p.layout('Radio','',`<div class="p-scroll profile">
   <div class="stations">${tracks.map(({artist,station,title,bpm,duration},i)=>`<button data-act="station:${i}" class="station c${i} ${s.radio===i?'on':''}">
      <div class="label">${s.radio===i?icon('volume'):'FM'} ${[89.2,101.5,94.3,96.8,98.1][i]}</div><div class="vinyl"></div><strong>${station}</strong><b>${title}</b><small>${artist} · ${fmtTime(duration)}</small></button>`).join('')}</div>
   <div class="p-actions">${btn('station:-1','Radio uit','muted',s.radio<0?'primary':'')}${btn('audio','Geluidsinstellingen','settings')}${btn('studio','Bandrecorder','radio','primary')}</div>
   <p class="fine">Alle nummers zijn speciaal voor Solara Bay gemaakt. Met ${key('radio',sim.cfg)} wissel je onderweg van zender.</p></div>`,
   'radio',btn('resume','Verder spelen','play','primary'))
}
function cafe(p){
 const sim=p.app.sim,n=sim.explore.prompt?.label||'Café Mar'
 return p.layout(n,'',`<div class="p-scroll profile"><div class="lead"><h2>Een tafeltje aan zee</h2><p>Bestel iets om je conditie op te laden. Buiten opdrachten kun je de tijd vooruitzetten. De klok staat nu op ${prettyClock(sim.weather.hour)}.</p>
   <div class="p-actions">${btn('meal:15','Espresso · $ 15','spark')}${btn('meal:45','Lunch · $ 45','sun')}</div>
   <div class="p-actions">${[6,12,17.5,22].map((n,i)=>btn('wait:'+n,'Tot '+prettyClock(n),i===3?'moon':'clock')).join('')}</div></div></div>`,
   'cafe',btn('resume','Verder spelen','play','primary'))
}
function bank(p){
 const s=p.app.sim.save
 const body=`<div class="p-scroll profile"><div class="lead"><h2>Banco Sol</h2><p>Houd je inkomsten bij en bekijk welke klussen nu beschikbaar zijn.</p></div>
 <div class="metrics">${metric('Saldo',money(s.money))}${metric('Totaal verdiend',money(s.stats.earned))}${metric('Besteed',money(Math.max(0,(s.mode==='story'?1800:999999)+s.stats.earned-s.money)))}${metric('Niveau',rankFor(s.xp))}</div>
 <div class="p-actions">${btn('category:work','Betaalde klussen','case','primary')}${btn('go:log','Logboek','book')}</div></div>`
 return p.layout('Banco Sol','',body,'bank',btn('resume','Verder spelen','play','primary'))
}
function album(p){
   p.loadAlbum=true
   return p.layout('Fotoalbum','',`<div id="gallery" class="p-scroll profile" data-scroll="photos"><p>Foto’s ophalen…</p></div>`,'album',btn('photo','Camera','camera','primary'))
}
export async function albumView(p){
   const store=p.app.album,sim=p.app.sim
   const target=by('gallery')
   if(!target)return
   const pics=await store.list(sim.save.mode)
   if(!target.isConnected)return
   p.photoList=pics
   if(!pics.length){
     target.innerHTML=`<div class="lead"><h2>Je eerste foto</h2><p>Gebruik ${key('photo',sim.cfg)} tijdens het spelen. Richt met de muis en maak een foto met ${key('jump',sim.cfg)}. Hier worden de laatste 48 foto’s per spelmodus bewaard.</p>
       <div class="p-actions">${btn('photo','Camera openen','camera','primary')}${btn('category:photo','Naar fotoreizen','pin')}</div></div>`
     return
   }
   const urls=p.urls=pics.map(item=>URL.createObjectURL(item.blob))
   const index=Math.min(p.args.index||0,pics.length-1)
   const pic=pics[index]
   target.innerHTML=`<div class="gallery-main"><img src="${urls[index]}" alt="${esc(pic.title)}"><div><div class="p-sub">Foto ${index+1} / ${pics.length}</div><h2>${esc(pic.title)}</h2><p>${prettyClock(pic.hour)} · ${placeName(pic.x,pic.z)}</p>
     <div class="p-actions">${btn('download:'+index,'Bewaar foto','save')}${btn('pin:'+pic.x+':'+pic.z,'GPS','pin')}${btn('delete:'+index,'Verwijderen','close','warn')}</div></div></div>
     <div class="filmstrip">${pics.map((o,i)=>`<button class="${index===i?'selected':''}" data-act="frame:${i}"><img loading="lazy" alt="${esc(o.title)}" src="${urls[i]}"></button>`).join('')}</div>
     <p class="fine">De laatste 48 foto’s van deze modus blijven beschikbaar op dit apparaat.</p>`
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
      if(Number(v)){sim.rules.police=true;sim.wanted.add(Number(v),'Achtervolging',true)}
      app.resume();break
   case 'sandbox-default':Object.assign(sim.rules,fresh('sandbox').params);sim.weather.change('clear',true);sim.weather.hour=17.4;sim.clearTraffic();sim.population.refresh(true);sim.saveNow();p.refresh();break
   case 'travel':if(sim.travel(landings.find(place=>place.id===v)))app.resume();break
   case 'deliver':if(sim.selectVehicle(v))app.resume();break
   case 'studio':app.resume();app.event('studio',{practice:true});break
   case 'station':app.station(Number(v));sim.saveNow();p.refresh();break
   case 'meal':if(sim.pay(Number(v))){
      sim.player.stamina=1;sim.player.tired=false
      if(v==='45')sim.player.sprintMeal=180
      sim.notify(v==='45'?'Drie minuten extra conditie':'Conditie hersteld','aqua','spark');p.refresh()
   }break
   case 'wait':if(!sim.canTravel){sim.notify('Rust uit na de opdracht of achtervolging.','gold','clock');break}
     if(sim.weather.hour>Number(v))sim.save.day++
     sim.weather.hour=Number(v);sim.saveNow();p.refresh();break
   case 'perk':if(sim.buyPerk(v)){sim.notify(perks[v].label+' gekocht','aqua','check');p.refresh()}break
   case 'dress':if(sim.dress(Number(v)))p.refresh();break
   case 'recolour':if(sim.dress(sim.save.style,Number(v)))p.refresh();break
   case 'frame':p.args.index=Number(v);p.refresh();break
   case 'download':{
      const item=p.photoList[Number(v)]
      download('TITAN-'+item.id+'.webp',item.blob,'image/webp')
   }break
   case 'delete':{
      const item=p.photoList[Number(v)]
      app.dialog('Foto verwijderen?',item.title+' wordt uit dit album verwijderd.',[
        ['Annuleren'],['Verwijderen',async()=>{await app.album.remove(item.id);p.refresh()},'close','warn']
      ])
   }break
   default:return false
 }
 return true
}
