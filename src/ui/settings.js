import {PRESETS,DEFAULT_KEYS,KEY_NAMES,keyLabel,preferences,subtitleLanguage,applyPreset,recommend,tuneLaptop} from '../core/config.js'
import {normalize,loadProfile,storeProfile,fresh,defaultRules,weatherTypes,hasSave} from '../game/profile.js'
import {icon} from './icons.js'
import {by,txt,html,hide,esc,pad,key,btn,metric,row,tab,toggle,range,choose,optionValue,download,playTime,prettyClock,toast} from './elements.js'
import {money} from '../game/catalog.js'
import {story} from '../game/story.js'
import {placeName} from '../world/geo.js'

const settingsTabs={picture:'Display',details:'Details',look:'Camera & HUD',audio:'Audio',keys:'Controls',save:'Saves',test:'Benchmark'}
const deviceDescription=hw=>hw.soft?'Software rendering detected. Enable graphics acceleration in Chrome for better performance.':
  hw.preset==='Low'?'Optimized for integrated graphics. Dynamic resolution helps maintain frame rate.':
  hw.preset==='Ultra'?'Advanced lighting, longer draw distance and busier streets.':
  hw.preset==='High'?'Detailed shadows, reflections and more traffic.':'Balances image quality and performance.'
const tuneKeys=new Set(Object.keys(PRESETS.Low))
const section=name=>'<h3 class="p-sub">'+name+'</h3>'
function modeLine(kind,s,active,live=false){
 const title=kind==='story'?'Story':'Sandbox'
 return `<article class="save-entry"><div class="p-h"><div>${icon(kind==='story'?'book':'cube')}<b>${title}</b></div>
     ${live?'<em class="fg-aqua">Active</em>':''}</div>
     <p>${!active?'New game':esc(placeName(s.spawn.x,s.spawn.z))+' &nbsp;·&nbsp; '+playTime(s.seconds)+(kind==='story'?' &nbsp;·&nbsp; '+s.story+'/'+story.length+' missions &nbsp;·&nbsp; '+money(s.money):'')}</p>
     <small>${active?'Last saved '+new Date(s.stamp).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'}):'No saved progress yet.'}</small>
     <div class="p-actions">${active?btn('export:'+kind,'Export','save'):''}${btn('import:'+kind,'Import','book')}
     ${btn('restart:'+kind,'New game','play',active?'warn':'primary')}</div></article>`
}
function testReport(app){
 const r=app.report
 const hw=app.hw
 let body=`<div class="lead"><h2>Solara drive test</h2><p>Measure frame times across five scenes in 40 seconds without affecting your save. Your FPS cap and dynamic resolution settings stay active. Close busy tabs for more consistent results.</p>
   <div class="p-actions">${btn('bench','Run benchmark','play','primary')}${r?btn('export-report','Export JSON','save'):''}</div></div>`
 if(r){
   const f=r.all
   body+=`<div class="bench-result"><div class="p-h"><h3>Last run</h3><span>${new Date(r.timestamp).toLocaleString('en-US')}</span></div>
    <p>${esc(r.renderer)} · ${esc(r.device)} · ${esc(r.settings.preset)} · ${esc(r.viewport.join('×'))}</p>
    <div class="metrics">${metric('Average FPS',Number(f.meanFPS).toFixed(1))}${metric('1% low',Number(f.onePercentLow).toFixed(1))}${metric('P95 frame time',Number(f.p95ms).toFixed(1)+' ms')}${metric('Frames',Number(f.frames))}</div>
    <div class="table-wrap"><table><thead><tr><th>Scene</th><th>FPS</th><th>P95</th><th>GPU median</th><th>Render scale</th><th>Triangles¹</th></tr></thead><tbody>
    ${r.scenes.map(s=>`<tr><td>${esc(s.name)}</td><td>${Number(s.meanFPS).toFixed(1)}</td><td>${Number(s.p95ms).toFixed(1)} ms</td><td>${s.gpu?Number(s.gpu.p50ms).toFixed(2)+' ms':'—'}</td><td>${Math.round(s.scaleMin*100)}–${Math.round(s.scaleMax*100)}%</td><td>${Math.round(s.finalFrame.triangles/1000)}k</td></tr>`).join('')}</tbody></table></div>
    <p class="fine">¹ Triangle count for the last main frame of each scene. 95% of frames finished within the P95 time. The 1% low is the frame rate over the slowest 1% of frames. The first 1.4 seconds of each scene are excluded. GPU times are sampled across render passes only when supported. FPS is measured in Chrome and excludes externally generated frames.</p></div>`
 }else body+=`<div class="note">${icon('monitor')}<div><b>No results on this device</b><p>Your results will appear here after the drive. They stay on this device.</p></div></div>`
 return body
}
function settingsBody(p,which){
 const app=p.app,c=app.cfg,hw=app.hw,s=app.sim
 const R=(name,label,min,max,step=1,unit='',note='')=>range(label,name,c[name],min,max,step,unit,note)
 const T=(name,label,note='')=>toggle(label,name,c[name],note)
 const O=(name,label,list,note='')=>choose(label,name,c[name],list,note)
 if(which==='picture'){
   return `<div class="lead device"><div class="p-h"><span>${icon('monitor')} Recommended &nbsp; · &nbsp; <b class="fg-aqua">${hw.preset}</b></span>${btn('recommend','Use recommended','spark','small')}</div>
    <p>${deviceDescription(hw)}</p><small>${esc(app.r?.backend.deviceName||hw.gpu)}${hw.calibration?' · Startup test '+hw.calibration.preset+' · '+hw.calibration.size.join('×')+' · '+hw.calibration.ms.toFixed(1)+' ms ('+hw.calibration.count+' frames)':''}</small></div>
    ${section('Graphics preset')}
    <div id="quality-options" class="quality">${[...Object.keys(PRESETS),'Custom'].map(x=>tab('preset:'+x,x,c.preset===x)).join('')}</div>
    ${!hw.mobile?`<div class="p-actions" id="laptop-modes">${btn('laptop:fast','1080p · 144 Hz','monitor','small') }${btn('laptop:max','Max quality','spark','small')}${btn('laptop:half','72 FPS cap','','small')}</div>
    <p class="fine">High-performance laptop · WebGPU with WebGL 2 fallback. Max quality keeps full scale and uncaps FPS. The 72 FPS cap is optional for external 2× frame generation.${hw.refresh?' Chrome refresh estimate '+hw.refresh+' Hz.':''}</p>`:''}
    ${T('autoQuality','Automatic quality','Runs a quick test at startup and lowers quality if needed. Choosing a preset turns this off.')}
    ${O('backend','Renderer',['Auto','WebGPU','WebGL 2'],app.r?'Active · '+app.r.backend.name+'. Changes apply the next time you start a game.':'Auto selects a renderer for your device.')}
    ${O('limit','FPS cap',[30,45,60,72,75,90,120,144,165,240,[0,'Unlimited']])}
    ${T('dynamic','Dynamic resolution','Adjusts render resolution in demanding scenes.')}
    ${O('goal','Target FPS',[30,45,60,72,75,90,120,144])}
    ${R('scale','Max render scale',40,100,5,'%','Up to 1920 × 1080 with the original aspect ratio.')}
    ${O('aa','Anti-aliasing',[['Off','Off'],['FXAA','FXAA'],['MSAA','MSAA 4×'],['MSAA+FXAA','MSAA 4× + FXAA'],['SSAA','SSAA up to 1.33×']])}
    ${O('meter','Performance overlay',[[0,'Off'],[1,'FPS'],[2,'Detailed']],'Cycle views in game with '+esc(keyLabel(c.bindings.perf))+'.')}
    <div class="p-actions">${btn('fullscreen','Fullscreen','fullscreen')}${btn('s-tab:test','Benchmark','monitor')}</div>`
 }
 if(which==='details')return `${section('World')}
    ${R('draw','Draw distance',600,3600,50,' m')}
    ${R('detail','Model detail',.45,2,.01,'×')}
    ${O('scans','Scanned materials',[[0,'Off'],[512,'512 px · 2.9 MB'],[1024,'1K · 9 MB'],[2048,'2K · 27.7 MB']],'Roads, rock, sand, walls and clothing. Streams one level per selection.')}
    ${O('textures','Texture resolution',[[0,'Off'],[512,'512 px'],[1024,'1K'],[2048,'2K'],[4096,'4K']])}
    ${R('relief','Surface detail',0,140,1,'%')}
    ${R('traffic','Traffic',0,120,1,'')}
    ${R('people','Pedestrians',0,140)}
    ${T('portraits','Detailed faces','Streams new facial animation on High and above. Available for select characters.')}
    ${T('fineHair','Pier close-ups · experimental','Extra strands on classic models when detailed faces are off. Requires High or at least 1.28× model detail.')}
    ${section('Lighting and effects')}
    ${O('shadow','Dynamic shadows',[[0,'Off'],[512,'512 px'],[1024,'1024 px'],[2048,'2048 px'],[3072,'3072 px'],[4096,'4096 px']])}
    ${O('probe','Vehicle reflections',[[0,'Sky only'],[128,'128 px'],[192,'192 px'],[256,'256 px'],[384,'384 px']],'Captures the street and traffic for bodywork, glass and mirrors while driving.')}
    ${O('reflection','Water reflections',[[0,'Environment'],[.25,'Low'],[.35,'High'],[.52,'Ultra'],[.67,'Extreme'],[1,'Cinematic']])}
    ${R('ssr','Rain reflections (SSR)',0,100,1,'%')}
    ${R('bounce','Indirect lighting',0,100,1,'%')}
    ${O('clouds','Clouds',[[0,'Simple'],[1,'Dynamic'],[2,'Volumetric'],[3,'Volumetric +']])}
    ${R('shafts','Sun shafts',0,100,1,'%')}
    ${R('dof','Depth of field',0,100,1,'%')}
    ${T('hdr','HDR and tone mapping','Calculates lighting in HDR and displays it in SDR.')}
    ${R('ao','Ambient occlusion',0,100,1,'%')}
    ${R('bloom','Bloom',0,100,1,'%')}
    ${R('blur','Motion blur',0,80,1,'%')}
    ${R('particles','Particles',0,200,1,'%')}
    ${section('Color')}
    ${R('brightness','Brightness',60,145,1,'%')}
    ${R('contrast','Contrast',70,130,1,'%')}
    ${R('saturation','Saturation',0,155,1,'%')}
    ${R('vignette','Vignette',0,55,1,'%')}`
 if(which==='look')return `${section('Camera')}
    ${R('fov','Field of view',48,100,1,'°')}
    ${R('sensitivity','Look sensitivity',.15,3,.05,'×')}
    ${T('invert','Invert vertical look')}
    ${T('autoCam','Follow vehicle')}
    ${R('shake','Camera shake',0,100,1,'%')}
    ${T('reduced','Reduce motion','Reduces camera shake, sudden movements and menu animations.')}
    ${T('flashes','Flashes','Enables lightning and screen flashes.')}
    ${section('HUD')}
    ${T('hud','Instruments and navigation')}
    ${T('guide','Show route on roads')}
    ${T('mini','Minimap')}
    ${T('mapRotate','Rotate minimap')}
    ${T('compass','Compass')}
    ${T('km','Metric units','Turn off to show miles and feet.')}`
 if(which==='audio')return `${section('Dialogue')}
    ${T('subtitles','Subtitles',c.subtitles?'On':'Off')}
    ${T('autoDialogue','Advance dialogue',c.autoDialogue?'Automatic':'Manual')}
    ${O('subtitleLanguage','Subtitle language',[['en','English'],['nl','Nederlands']])}
    <div class="lead"><h2>Solara FM</h2><p>Five original tracks. Change stations with ${key('radio',c)}. You can also turn the radio off in the quick menu.</p></div>
    ${T('mute','Mute all audio')}
    ${R('volume','Master volume',0,100,1,'%')}
    ${R('music','Radio and music',0,100,1,'%')}
    ${R('fx','Effects and ambience',0,100,1,'%')}
    <div class="p-actions">${btn('check-sound','Test sound','volume')}${s?btn('go:radio','Choose station','volume'):''}</div>`
 if(which==='keys')return `${section('Driving aids and input')}
    ${R('steering','Steering sensitivity',.55,1.65,.05,'×')}
    ${T('trafficAssist','Brake assist at stops','Hold the accelerator to brake automatically at marked stops. Nitro or the handbrake temporarily overrides this.')}
    ${T('gamepad','Enable gamepad','Standard layout with two sticks and triggers.')}
    ${O('touch','Touch controls',['Auto',['Aan','On'],['Uit','Off']])}
    <div class="p-actions">${btn('go:help','Controls guide','help')}${btn('keys-reset','Reset keys','keyboard')}</div>
    ${section('Key bindings')}
    <div class="bind-grid">${Object.keys(KEY_NAMES).map(k=>`<button class="bind" data-act="bind:${k}"><span>${KEY_NAMES[k]}</span>${key(k,c)}</button>`).join('')}</div>
    <p class="fine">Select an action and press a key. Assigning a key already in use swaps the bindings. Esc is always available.</p>`
 if(which==='save')return `${T('autoSave','Autosave','Saves in this browser every 16 seconds and at key moments.')}
    <p class="fine">Export a save to continue on another device. Each file includes one mode, your records and your garage. Photos and settings stay on this device.</p>
    ${['story','sandbox'].map(mode=>{
       const live=s?.save.mode===mode
       return modeLine(mode,live?s.snapshot():loadProfile(mode),live||hasSave(mode),live)
    }).join('')}
    ${s?btn('save','Save now','save','primary'):''}`
 if(which==='test')return testReport(app)
 return ''
}
export function settings(p){
 const which=p.args.tab||'picture'
 return p.layout('Settings',Object.keys(settingsTabs).map(k=>tab('s-tab:'+k,settingsTabs[k],k===which)).join(''),
    `<div class="options-scroll p-scroll" data-scroll="settings"><div class="options-col">${settingsBody(p,which)}</div></div>`,
    'settings',btn('back','Done','check','primary')+btn('all-reset','Restore defaults','settings'))
}
function binding(p,k){
 const el=p.root.querySelector('[data-act="bind:'+k+'"]')
 p.app.rebind=k
 if(el){el.classList.add('listen');el.lastChild.textContent='Press a key…'}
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
 if(k==='subtitleLanguage'){
    c[k]=subtitleLanguage(c[k])
    if(el.value!==c[k])el.value=c[k]
 }
 if(k==='subtitles'||k==='autoDialogue'){
    const state=el.closest('.p-setting')?.querySelector('small')
    if(state)state.textContent=k==='autoDialogue'?c[k]?'Automatic':'Manual':c[k]?'On':'Off'
 }
 if(tuneKeys.has(k)){
    c.preset='Custom';c.autoQuality=false
    const auto=p.root.querySelector('[data-opt=autoQuality]');if(auto)auto.checked=false
    for(const button of p.root.querySelectorAll('#quality-options button')){
       const active=button.dataset.act==='preset:Custom'
       button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))
    }
 }
 if(k==='autoQuality'&&c.autoQuality&&commit){
    recommend(c,app.hw);app.hw.calibration=null
    if(app.sim){app.r.auto.reset();app.stream.retarget(app.sim.focus.x,app.sim.focus.z);app.sim.population.refresh(true)}
    p.refresh()
 }
 if(k==='scale'||k==='dynamic')app.r?.auto.reset()
 if(commit){
    app.saveOptions()
    if(k==='backend'&&app.r&&app.requestedBackend!==c.backend)toast({text:'The new renderer will be active next time you play.',icon:'monitor'})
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
       if(file.size>5*1024*1024)throw Error('The file is too large.')
       const save=normalize(JSON.parse(await file.text()),mode)
       p.app.dialog('Import this save?',(mode==='story'?'Story':'Sandbox')+' · '+playTime(save.seconds)+' · '+money(save.money)+'. This will replace your current save for this mode.',[
         ['Cancel'],['Import',()=>setSlot(p,save),'save','']
       ])
    }catch{toast({text:'Choose a valid TITAN save for this mode.',tone:'red',icon:'save'})}
 }
 input.click()
}
function setSlot(p,save){
 const app=p.app
 if(app.sim?.save.mode!==save.mode)app.persist()
 if(!storeProfile(save)){toast({text:'Your browser blocked the save.',tone:'red'});return}
 app.start(save.mode,save)
}
export function settingsAction(p,action,v){
 const app=p.app,c=app.cfg,sim=app.sim
 const preset=key=>{
   if(action==='recommend')recommend(c,app.hw)
   else applyPreset(c,key)
   c.autoQuality=action==='recommend';app.saveOptions();app.r?.auto.reset()
   if(sim){app.stream.retarget(sim.focus.x,sim.focus.z);sim.population.refresh(true)}
   p.refresh()
 }
 switch(action){
    case 's-tab':p.replace('settings',{tab:v});break
    case 'laptop':
       if(tuneLaptop(c,v)){
         preset('Custom')
         if(app.r&&app.requestedBackend!==c.backend)toast({text:'WebGPU will be requested next time you play.',icon:'monitor'})
       }
       break
    case 'preset':preset(v);break
    case 'recommend':preset(app.hw.preset);break
    case 'keys-reset':c.bindings={...DEFAULT_KEYS};app.saveOptions();p.refresh();break
    case 'all-reset':app.dialog('Restore default settings?','Restore the recommended settings and default key bindings for this device. Your game progress stays intact.',[
       ['Cancel'],['Restore',()=>{
          Object.assign(c,preferences(app.hw,true));app.reloadPrefs();app.saveOptions();app.r?.auto.reset();p.refresh()
       },'settings']
    ]);break
    case 'check-sound':app.sound.ui('discover');break
    case 'bind':binding(p,v);break
    case 'bench':app.menu('startBench');break
    case 'export-report':download('TITAN-performance.json',app.report);break
    case 'export':download('TITAN-'+v+'.json',sim?.save.mode===v?sim.snapshot():loadProfile(v));break
    case 'import':importFile(p,v);break
    case 'restart':{
      const s=fresh(v)
      if(!hasSave(v)&&sim?.save.mode!==v)setSlot(p,s)
      else app.dialog('Start a new game?','Your '+(v==='story'?'Story':'Sandbox')+' save will be replaced. You can export a copy first.',[
        ['Cancel'],['New game',()=>setSlot(p,s),'play','warn']
      ])
    }break
    default:return false
 }
 return true
}

