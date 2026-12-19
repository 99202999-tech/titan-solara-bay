import {PRESETS,DEFAULT_KEYS,KEY_NAMES,keyLabel,preferences,applyPreset} from '../core/config.js'
import {normalize,loadProfile,storeProfile,fresh,defaultRules,weatherTypes,hasSave} from '../game/profile.js'
import {icon} from './icons.js'
import {by,txt,html,hide,esc,pad,key,btn,metric,row,tab,toggle,range,choose,optionValue,download,playTime,prettyClock,toast} from './elements.js'
import {fmtTime,money} from '../game/catalog.js'
import {placeName} from '../world/geo.js'

const settingsTabs={picture:'Beeld',details:'Details',look:'Camera & HUD',audio:'Geluid',keys:'Besturing',save:'Opslag',test:'Prestaties'}
const deviceDescription=hw=>hw.soft?'Softwareweergave gedetecteerd. Schakel hardwareversnelling in Chrome in voor betere prestaties.':
  hw.preset==='Low'?'Licht profiel voor geïntegreerde graphics. Dynamische resolutie heeft voorrang.':
  hw.preset==='Ultra'?'Uitgebreide belichting, hoge zichtafstand en extra verkeer.':
  hw.preset==='High'?'Gedetailleerde schaduwen, reflecties en extra verkeer.':'Evenwicht tussen beeldkwaliteit en snelheid.'
const tuneKeys=new Set(Object.keys(PRESETS.Low))
const section=name=>'<h3 class="p-sub">'+name+'</h3>'
function modeLine(kind,s,active,live=false){
 const title=kind==='story'?'Verhaal':'Sandbox'
 return `<article class="save-entry"><div class="p-h"><div>${icon(kind==='story'?'book':'cube')}<b>${title}</b></div>
     ${live?'<em class="fg-aqua">Actief</em>':''}</div>
     <p>${!active?'Nieuw spel':esc(placeName(s.spawn.x,s.spawn.z))+' &nbsp;·&nbsp; '+playTime(s.seconds)+(kind==='story'?' &nbsp;·&nbsp; '+s.story+'/19 opdrachten &nbsp;·&nbsp; '+money(s.money):'')}</p>
     <small>${active?'Laatste opslag op '+new Date(s.stamp).toLocaleString('nl-NL',{dateStyle:'medium',timeStyle:'short'}):'Er is nog geen voortgang bewaard.'}</small>
     <div class="p-actions">${active?btn('export:'+kind,'Exporteren','save'):''}${btn('import:'+kind,'Importeren','book')}
     ${btn('restart:'+kind,'Nieuw spel','play',active?'warn':'primary')}</div></article>`
}
function testReport(app){
 const r=app.report
 const hw=app.hw
 let body=`<div class="lead"><h2>Rondrit door Solara</h2><p>Meet 40 seconden lang de beeldtijd in vijf scènes. De rit loopt apart van je voortgang. De gekozen FPS-limiet en dynamische resolutie blijven actief. Sluit andere zware tabbladen voor een betere vergelijking.</p>
   <div class="p-actions">${btn('bench','Start prestatietest','play','primary')}${r?btn('export-report','Resultaten als JSON','save'):''}</div></div>`
 if(r){
   const f=r.all
   body+=`<div class="bench-result"><div class="p-h"><h3>Laatste meting</h3><span>${new Date(r.timestamp).toLocaleString('nl-NL')}</span></div>
    <p>${esc(r.renderer)} · ${esc(r.device)} · ${esc(r.settings.preset)} · ${esc(r.viewport.join('×'))}</p>
    <div class="metrics">${metric('Gem. FPS',Number(f.meanFPS).toFixed(1))}${metric('1% laag',Number(f.onePercentLow).toFixed(1))}${metric('P95 beeldtijd',Number(f.p95ms).toFixed(1)+' ms')}${metric('Frames',Number(f.frames))}</div>
    <div class="table-wrap"><table><thead><tr><th>Scène</th><th>FPS</th><th>P95</th><th>Schaling</th><th>Driehoeken¹</th></tr></thead><tbody>
    ${r.scenes.map(s=>`<tr><td>${esc(s.name)}</td><td>${Number(s.meanFPS).toFixed(1)}</td><td>${Number(s.p95ms).toFixed(1)} ms</td><td>${Math.round(s.scaleMin*100)}–${Math.round(s.scaleMax*100)}%</td><td>${Math.round(s.finalFrame.triangles/1000)}k</td></tr>`).join('')}</tbody></table></div>
    <p class="fine">¹ Geometrie in het laatste hoofdbeeld per scène. P95 geeft de beeldtijd aan waar 95% van de frames onder of op zat. De traagste 1% bepaalt de waarde voor 1% laag. De eerste 1,4 seconde per scène telt niet mee.</p></div>`
 }else body+=`<div class="note">${icon('monitor')}<div><b>Nog geen lokale meting</b><p>Je resultaten verschijnen hier na afloop van de rit. Er worden geen gegevens verstuurd.</p></div></div>`
 return body
}
function settingsBody(p,which){
 const app=p.app,c=app.cfg,hw=app.hw,s=app.sim
 const R=(name,label,min,max,step=1,unit='',note='')=>range(label,name,c[name],min,max,step,unit,note)
 const T=(name,label,note='')=>toggle(label,name,c[name],note)
 const O=(name,label,list,note='')=>choose(label,name,c[name],list,note)
 if(which==='picture'){
   return `<div class="lead device"><div class="p-h"><span>${icon('monitor')} Aanbevolen &nbsp; · &nbsp; <b class="fg-aqua">${hw.preset}</b></span>${btn('recommend','Advies toepassen','spark','small')}</div>
    <p>${deviceDescription(hw)}</p><small>${esc(app.r?.backend.deviceName||hw.gpu)}${hw.calibration?' · Startmeting '+hw.calibration.preset+' · '+hw.calibration.size.join('×')+' · '+hw.calibration.ms.toFixed(1)+' ms ('+hw.calibration.count+' beelden)':''}</small></div>
    ${section('Kwaliteitsprofiel')}
    <div id="quality-options" class="quality">${[...Object.keys(PRESETS),'Custom'].map(x=>tab('preset:'+x,x,c.preset===x)).join('')}</div>
    ${T('autoQuality','Automatisch profiel','Voert bij het laden een korte test uit en verlaagt zo nodig de kwaliteit. Een handmatig profiel schakelt dit uit.')}
    ${O('backend','Renderengine',['Auto','WebGPU','WebGL 2'],app.r?'Actief · '+app.r.backend.name+'. Wijziging na terugkeer naar het hoofdmenu.':'Auto kiest de beschikbare engine voor je apparaat.')}
    ${O('limit','FPS-limiet',[30,45,60,75,90,120,144,165,240,[0,'Onbeperkt']])}
    ${T('dynamic','Dynamische resolutie','Past de interne resolutie aan bij zware scènes.')}
    ${O('goal','Gewenste FPS',[30,45,60,75,90,120,144])}
    ${R('scale','Maximale resolutieschaal',40,100,5,'%','Tot 1920 × 1080, met behoud van de beeldverhouding.')}
    ${O('aa','Anti-aliasing',[['Off','Uit'],['FXAA','FXAA'],['SSAA','SSAA tot 1,33×']])}
    ${O('meter','Prestatiemeter',[[0,'Uit'],[1,'FPS'],[2,'Uitgebreid']],'Wissel tijdens het spelen met '+esc(keyLabel(c.bindings.perf))+'.')}
    <div class="p-actions">${btn('fullscreen','Volledig scherm','fullscreen')}${btn('s-tab:test','Prestatietest','monitor')}</div>`
 }
 if(which==='details')return `${section('Wereld')}
    ${R('draw','Zichtafstand',600,3600,50,' m')}
    ${R('detail','Modeldetail',.45,2,.01,'×')}
    ${O('textures','Materiaaltexturen',[[0,'Uit'],[512,'512 px'],[1024,'1K'],[2048,'2K'],[4096,'4K']])}
    ${R('relief','Oppervlaktereliëf',0,140,1,'%')}
    ${R('traffic','Verkeer',0,120,1,'')}
    ${R('people','Voetgangers',0,140)}
    ${section('Licht en effecten')}
    ${O('shadow','Dynamische schaduwen',[[0,'Uit'],[512,'512 px'],[1024,'1024 px'],[2048,'2048 px'],[3072,'3072 px'],[4096,'4096 px']])}
    ${O('reflection','Waterreflecties',[[0,'Omgeving'],[.25,'Laag'],[.35,'Hoog'],[.52,'Ultra'],[.67,'Extreme'],[1,'Cinematic']])}
    ${R('ssr','Schermreflecties bij regen',0,100,1,'%')}
    ${R('bounce','Indirect licht',0,100,1,'%')}
    ${O('clouds','Wolken',[[0,'Lichtgewicht'],[1,'Dynamisch'],[2,'Volumetrisch'],[3,'Volumetrisch +']])}
    ${R('shafts','Zonnestralen',0,100,1,'%')}
    ${R('dof','Scherptediepte',0,100,1,'%')}
    ${T('hdr','HDR en tonemapping','Hoger kleurbereik bij de lichtberekening. Uitvoer in SDR.')}
    ${R('ao','Omgevingsocclusie',0,100,1,'%')}
    ${R('bloom','Lichtgloed',0,100,1,'%')}
    ${R('blur','Bewegingsonscherpte',0,80,1,'%')}
    ${R('particles','Deeltjes',0,200,1,'%')}
    ${section('Kleur')}
    ${R('brightness','Helderheid',60,145,1,'%')}
    ${R('contrast','Contrast',70,130,1,'%')}
    ${R('saturation','Kleurverzadiging',0,155,1,'%')}
    ${R('vignette','Vignet',0,55,1,'%')}`
 if(which==='look')return `${section('Camera')}
    ${R('fov','Beeldhoek',48,100,1,'°')}
    ${R('sensitivity','Kijkgevoeligheid',.15,3,.05,'×')}
    ${T('invert','Verticaal kijken omkeren')}
    ${T('autoCam','Camera volgt voertuig')}
    ${R('shake','Cameratrilling',0,100,1,'%')}
    ${T('reduced','Minder beweging','Beperkt trillingen, beeldsprongen en menuanimaties.')}
    ${T('flashes','Lichtflitsen','Schakelt bliksemflitsen en schermflitsen in.')}
    ${section('In beeld')}
    ${T('hud','Instrumenten en navigatie')}
    ${T('guide','Route op de weg')}
    ${T('mini','Minikaart')}
    ${T('mapRotate','Kaart meedraaien')}
    ${T('compass','Kompas')}
    ${T('subtitles','Radioberichten tonen')}
    ${T('km','Kilometers gebruiken','Uit voor mijlen en voeten in de instrumenten.')}`
 if(which==='audio')return `<div class="lead"><h2>Solara FM</h2><p>Vijf originele radiotracks. Wissel van zender met ${key('radio',c)}. Je kunt de radio ook uitzetten in het snelmenu.</p></div>
    ${T('mute','Alle geluid dempen')}
    ${R('volume','Hoofdvolume',0,100,1,'%')}
    ${R('music','Radio en muziek',0,100,1,'%')}
    ${R('fx','Effecten en omgeving',0,100,1,'%')}
    <div class="p-actions">${btn('check-sound','Voorbeeld','volume')}${s?btn('go:radio','Radio kiezen','volume'):''}</div>`
 if(which==='keys')return `${section('Rijhulpen en invoer')}
    ${R('steering','Stuurgevoeligheid',.55,1.65,.05,'×')}
    ${T('trafficAssist','Remhulp bij stopdoelen','Met gas ingedrukt rem je vanzelf af bij een gemarkeerd stopdoel. Nitro of de handrem heft de hulp tijdelijk op.')}
    ${T('gamepad','Gamepad gebruiken','Standaardindeling met twee sticks en trekkers.')}
    ${O('touch','Aanraaktoetsen',['Auto','Aan','Uit'])}
    <div class="p-actions">${btn('go:help','Uitleg en gamepad','help')}${btn('keys-reset','Standaardtoetsen','keyboard')}</div>
    ${section('Toetsen wijzigen')}
    <div class="bind-grid">${Object.keys(KEY_NAMES).map(k=>`<button class="bind" data-act="bind:${k}"><span>${KEY_NAMES[k]}</span>${key(k,c)}</button>`).join('')}</div>
    <p class="fine">Kies een actie en druk op een toets. Bij een dubbele toewijzing wisselen beide acties van toets. Esc blijft altijd beschikbaar.</p>`
 if(which==='save')return `${T('autoSave','Automatisch opslaan','Om de 16 seconden en bij belangrijke momenten. Alleen in deze browser.')}
    <p class="fine">Exporteer je voortgang om op een ander apparaat verder te spelen. Elk bestand bevat één modus, inclusief records en garage. Je fotoalbum en apparaatinstellingen blijven lokaal.</p>
    ${['story','sandbox'].map(mode=>{
       const live=s?.save.mode===mode
       return modeLine(mode,live?s.snapshot():loadProfile(mode),live||hasSave(mode),live)
    }).join('')}
    ${s?btn('save','Nu opslaan','save','primary'):''}`
 if(which==='test')return testReport(app)
 return ''
}
export function settings(p){
 const which=p.args.tab||'picture'
 return p.layout('Instellingen',Object.keys(settingsTabs).map(k=>tab('s-tab:'+k,settingsTabs[k],k===which)).join(''),
    `<div class="options-scroll p-scroll" data-scroll="settings"><div class="options-col">${settingsBody(p,which)}</div></div>`,
    'settings',btn('back','Gereed','check','primary')+btn('all-reset','Standaardinstellingen','settings'))
}
function binding(p,k){
 const el=p.root.querySelector('[data-act="bind:'+k+'"]')
 p.app.rebind=k
 if(el){el.classList.add('listen');el.lastChild.textContent='Druk op toets…'}
}
export function bindCode(p,code){
 const app=p.app,keys=app.cfg.bindings,k=app.rebind
 if(!k)return
 if(code!=='Escape'&&!/^F\d+$/.test(code)){
    const match=Object.keys(keys).find(action=>keys[action]===code)
    if(match)keys[match]=keys[k]
    keys[k]=code
    app.saveOptions()
 }
 app.rebind=null;p.refresh()
}
export function settingInput(p,el,commit){
 const app=p.app,c=app.cfg,k=el.dataset.opt
 if(!Object.hasOwn(c,k))return
 c[k]=optionValue(el,c[k])
 if(tuneKeys.has(k)){
    c.preset='Custom';c.autoQuality=false
    const auto=p.root.querySelector('[data-opt=autoQuality]');if(auto)auto.checked=false
    for(const button of p.root.querySelectorAll('#quality-options button')){
       const active=button.dataset.act==='preset:Custom'
       button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))
    }
 }
 if(k==='autoQuality'&&c.autoQuality&&commit){
    applyPreset(c,app.hw.preset);app.hw.calibration=null
    if(app.sim){app.r.auto.reset();app.stream.retarget(app.sim.focus.x,app.sim.focus.z);app.sim.population.refresh(true)}
    p.refresh()
 }
 if(k==='scale'||k==='dynamic')app.r?.auto.reset()
 if(commit){
    app.saveOptions()
    if(k==='backend'&&app.r&&app.requestedBackend!==c.backend)toast({text:'Nieuwe engine actief bij de volgende spelstart.',icon:'monitor'})
    if(k==='detail'&&app.sim)app.stream.retarget(app.sim.focus.x,app.sim.focus.z)
    if(k==='traffic'||k==='people')app.sim?.population.refresh(true)
    if(k==='mute'||k==='fx')app.sound.ui('tick')
 }else if(['volume','music','fx'].includes(k))app.sound.sync()
}
async function importFile(p,mode){
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json'
 input.onchange=async()=>{
    const file=input.files[0]
    if(!file)return
    try{
       if(file.size>5*1024*1024)throw Error('Het bestand is te groot.')
       const save=normalize(JSON.parse(await file.text()),mode)
       p.app.dialog('Voortgang importeren?',(mode==='story'?'Verhaal':'Sandbox')+' · '+playTime(save.seconds)+' · '+money(save.money)+'. De huidige voortgang in deze modus wordt vervangen.',[
         ['Annuleren'],['Importeren',()=>setSlot(p,save),'save','']
       ])
    }catch{toast({text:'Kies een geldig TITAN-bestand voor deze modus.',tone:'red',icon:'save'})}
 }
 input.click()
}
function setSlot(p,save){
 const app=p.app
 if(app.sim?.save.mode!==save.mode)app.persist()
 if(!storeProfile(save)){toast({text:'Opslaan is geblokkeerd door de browser.',tone:'red'});return}
 app.start(save.mode,save)
}
export function settingsAction(p,action,v){
 const app=p.app,c=app.cfg,sim=app.sim
 const preset=key=>{
   applyPreset(c,key);c.autoQuality=action==='recommend';app.saveOptions();app.r?.auto.reset()
   if(sim){app.stream.retarget(sim.focus.x,sim.focus.z);sim.population.refresh(true)}
   p.refresh()
 }
 switch(action){
    case 's-tab':p.replace('settings',{tab:v});break
    case 'preset':preset(v);break
    case 'recommend':preset(app.hw.preset);break
    case 'keys-reset':c.bindings={...DEFAULT_KEYS};app.saveOptions();p.refresh();break
    case 'all-reset':app.dialog('Instellingen herstellen?','Alle opties en toetsen worden teruggezet naar het advies voor dit apparaat. Je spelvoortgang blijft bewaard.',[
       ['Annuleren'],['Herstellen',()=>{
          Object.assign(c,preferences(app.hw,true));app.reloadPrefs();app.saveOptions();app.r?.auto.reset();p.refresh()
       },'settings']
    ]);break
    case 'check-sound':app.sound.ui('discover');break
    case 'bind':binding(p,v);break
    case 'bench':app.menu('startBench');break
    case 'export-report':download('TITAN-prestaties.json',app.report);break
    case 'export':download('TITAN-'+v+'.json',sim?.save.mode===v?sim.snapshot():loadProfile(v));break
    case 'import':importFile(p,v);break
    case 'restart':{
      const s=fresh(v)
      if(!hasSave(v)&&sim?.save.mode!==v)setSlot(p,s)
      else app.dialog('Opnieuw beginnen?','Je voortgang in '+(v==='story'?'het verhaal':'de sandbox')+' wordt vervangen. Je kunt eerst een kopie exporteren.',[
        ['Annuleren'],['Nieuw spel',()=>setSlot(p,s),'play','warn']
      ])
    }break
    default:return false
 }
 return true
}

