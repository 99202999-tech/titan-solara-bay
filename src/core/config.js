import {clamp} from './math.js'
export const PRESETS={
 Potato: {scale:60,dynamic:true,goal:30,limit:60,draw:650,detail:.5,traffic:9,people:10,shadow:0,reflection:0,probe:0,ao:0,bloom:0,aa:'Off',blur:0,particles:18,textures:0,scans:0,relief:0,clouds:0,ssr:0,shafts:0,dof:0,hdr:false,bounce:0},
 Low: {scale:85,dynamic:true,goal:30,limit:60,draw:1000,detail:.68,traffic:16,people:18,shadow:0,reflection:0,probe:0,ao:0,bloom:0,aa:'Off',blur:0,particles:40,textures:512,scans:0,relief:30,clouds:1,ssr:0,shafts:0,dof:0,hdr:false,bounce:35},
 Medium: {scale:100,dynamic:true,goal:45,limit:60,draw:1500,detail:1,traffic:30,people:32,shadow:1024,reflection:0,probe:0,ao:0,bloom:20,aa:'FXAA',blur:0,particles:75,textures:1024,scans:512,relief:56,clouds:1,ssr:0,shafts:0,dof:0,hdr:false,bounce:54},
 High: {scale:100,dynamic:true,goal:60,limit:120,draw:2100,detail:1.28,traffic:52,people:56,shadow:2048,reflection:.35,probe:128,ao:46,bloom:43,aa:'FXAA',blur:7,particles:100,textures:2048,scans:1024,relief:84,clouds:2,ssr:0,shafts:27,dof:0,hdr:true,bounce:72},
 Ultra: {scale:100,dynamic:true,goal:60,limit:144,draw:2850,detail:1.56,traffic:72,people:80,shadow:3072,reflection:.52,probe:192,ao:62,bloom:50,aa:'FXAA',blur:10,particles:125,textures:2048,scans:1024,relief:100,clouds:2,ssr:40,shafts:44,dof:0,hdr:true,bounce:85},
 Extreme: {scale:100,dynamic:true,goal:60,limit:144,draw:3300,detail:1.82,traffic:92,people:108,shadow:4096,reflection:.67,probe:256,ao:72,bloom:56,aa:'MSAA',blur:13,particles:165,textures:4096,scans:2048,relief:113,clouds:3,ssr:67,shafts:58,dof:9,hdr:true,bounce:95},
 Cinematic: {scale:100,dynamic:false,goal:30,limit:60,draw:3600,detail:2,traffic:104,people:128,shadow:4096,reflection:1,probe:384,ao:79,bloom:62,aa:'MSAA+FXAA',blur:15,particles:200,textures:4096,scans:2048,relief:124,clouds:3,ssr:85,shafts:72,dof:28,hdr:true,bounce:100}
}

export const wantsMSAA=aa=>aa==='MSAA'||aa==='MSAA+FXAA'
export const wantsFXAA=aa=>aa==='FXAA'||aa==='MSAA+FXAA'
export const DEFAULT_KEYS={
 forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',enter:'KeyF',use:'KeyE',jump:'Space',sprint:'ShiftLeft',
 down:'KeyQ',camera:'KeyC',reset:'KeyR',lookBack:'KeyV',horn:'KeyH',radio:'KeyT',photo:'KeyB',map:'KeyM',
 jobs:'KeyJ',garage:'KeyG',pause:'KeyP',perf:'Backquote',light:'KeyL',cancel:'KeyX',sandbox:'KeyK',phone:'Tab'
}
export const KEY_NAMES={
 forward:'Forward / accelerate',back:'Back / brake',left:'Left',right:'Right',enter:'Enter / exit vehicle',use:'Interact / ascend',
 jump:'Jump / handbrake',sprint:'Sprint / nitro',down:'Walk / descend',camera:'Switch camera',reset:'Recover vehicle',lookBack:'Look back',horn:'Horn',
 radio:'Next station',photo:'Photo mode',map:'Map',jobs:'Missions',garage:'Garage',pause:'Pause',perf:'Performance overlay',light:'Headlights',
 cancel:'Cancel mission',sandbox:'Sandbox settings',phone:'Quick menu'
}
export function keyLabel(code) {
 return ({ShiftLeft:'Shift',ShiftRight:'R Shift',Space:'Space',ControlLeft:'Ctrl',ControlRight:'R Ctrl',Backquote:'`',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/'})[code]||code?.replace(/^Key|^Digit/,'')||'–'
}
// Chrome may mask the adapter in privacy modes. The manual profiles below
// remain available then. The browser never exposes exact available VRAM.
export const isFastRTX=name=>/RTX\s*(?:[4-9]0[789]0)\b/i.test(name)
export const laptopModes={
  'fast':{...PRESETS.Ultra,preset:'Custom',backend:'WebGPU',goal:144,limit:144,dynamic:true,scale:100,
    ssr:28,blur:4,shafts:36,portraits:true,autoQuality:false},
  'half':{...PRESETS.Ultra,preset:'Custom',backend:'WebGPU',goal:72,limit:72,dynamic:true,scale:100,
    ssr:50,blur:4,portraits:true,autoQuality:false},
  'max':{...PRESETS.Cinematic,preset:'Custom',backend:'WebGPU',goal:60,limit:0,dynamic:false,
    scale:100,aa:'MSAA+FXAA',portraits:true,autoQuality:false}
}
export function tuneLaptop(cfg,id){
   if(!Object.hasOwn(laptopModes,id))return false
   Object.assign(cfg,laptopModes[id])
   return true
}
export function recommend(cfg,hw){
   applyPreset(cfg,hw.preset)
   if(hw.fastRTX&&hw.preset==='Ultra')cfg.goal=144
}
export function estimateRefresh(intervals){
   const times=intervals.filter(ms=>ms>2&&ms<45).sort((a,b)=>a-b)
   if(times.length<12)return null
   const typical=times[Math.floor(times.length*.22)]
   if(times.filter(t=>Math.abs(t-typical)<=typical*.075).length<times.length*.44)return null
   const hz=1000/typical
   const closest=[30,48,50,60,72,75,90,100,120,128,144,165,180,200,240,300,360].sort((a,b)=>Math.abs(a-hz)-Math.abs(b-hz))[0]
   return Math.abs(closest-hz)<hz*.035?closest:Math.round(hz)
}
export function probeRefresh(hw){
   if(!hw.webgpu||hw.soft||hw.mobile)return
   const intervals=[]
   let last=null
   const frame=at=>{
      if(document.hidden)return
      if(last!==null)intervals.push(at-last)
      last=at
      if(intervals.length>=36){
         hw.refresh=estimateRefresh(intervals)
         return
      }
      requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
}
export function probe(){
 const ctx=document.createElement('canvas').getContext('webgl2')
 const ext=ctx?.getExtension('WEBGL_debug_renderer_info')
 const gpu=ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unknown'
 const cpu=navigator.hardwareConcurrency||4
 const memory=navigator.deviceMemory||4
 const soft=/swiftshader|llvmpipe|software|basic render/i.test(gpu)
 const mobile=/Android|Mobile|CrOS/i.test(navigator.userAgent)
 const heavy=/RTX (40[7-9]|[5-9][0-9]|309|308)|RX [79][89]|M[345] Max/i.test(gpu)
 const dedicated=/NVIDIA|GeForce|Radeon RX|RTX|Apple M|Arc A/i.test(gpu)
 const preset=soft?'Potato':mobile||cpu<=4||memory<4?'Low':heavy?'Ultra':dedicated?'High':/Intel\(R\) (HD|UHD)|Chrome OS/i.test(gpu)?'Low':'Medium'
 ctx?.getExtension('WEBGL_lose_context')?.loseContext()
 return {preset,cpu,memory,gpu,soft,fastRTX:isFastRTX(gpu)&&!mobile,webgl:!!ctx,webgpu:!!navigator.gpu,mobile}
}
export const configKey='titan.solara.config.v1'
export const subtitleLanguage=value=>value==='nl'?'nl':'en'
export function preferences(hw,defaultsOnly=false){
 const initial={autoQuality:true,preset:hw.preset,...PRESETS[hw.preset],backend:'Auto',meter:0,volume:62,music:36,fx:75,mute:false,
   sensitivity:1,shake:32,invert:false,autoCam:true,fov:66,km:true,hud:true,guide:true,mini:true,subtitles:true,subtitleLanguage:'en',autoDialogue:true,compass:true,
   fineHair:false,portraits:true,brightness:100,saturation:106,contrast:104,vignette:15,flashes:true,units:'km',reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
   bindings:{...DEFAULT_KEYS},autoSave:true,trafficAssist:true,steering:1,gamepad:true,touch:'Auto',mapRotate:true}

 try{
  const c=!defaultsOnly&&JSON.parse(localStorage.getItem(configKey))
  // Earlier profiles predate environment probes and scanned surfaces.
  // Choose new defaults from the saved preset, not the current adapter:
  // a manual Low profile on a fast laptop must stay inexpensive.
  if(c&&typeof c==='object'){
    const previous=Object.hasOwn(PRESETS,c.preset)?PRESETS[c.preset]:null
    for(const k of ['probe','scans']){
      if(!Object.hasOwn(c,k))initial[k]=previous?.[k]??0
    }
  }
  if(c&&typeof c==='object')for(const [k,v] of Object.entries(initial)){
    if(typeof c[k]!==typeof v)continue
    if(k==='subtitleLanguage'){
      initial[k]=subtitleLanguage(c[k])
    }else if(k==='bindings'){
      for(const name in DEFAULT_KEYS)if(typeof c[k]?.[name]==='string')initial.bindings[name]=c[k][name]
    }else if(typeof v!=='number'||Number.isFinite(c[k]))initial[k]=c[k]
  }
 }catch{}
 if(initial.autoQuality&&hw.fastRTX&&initial.preset==='Ultra')initial.goal=144
 return initial
}
export function storePreferences(cfg){
 try{localStorage.setItem(configKey,JSON.stringify({...cfg,subtitleLanguage:subtitleLanguage(cfg.subtitleLanguage)}));return true}catch{return false}
}
export function applyPreset(cfg,preset){
 if(PRESETS[preset])Object.assign(cfg,PRESETS[preset])
 cfg.preset=preset
}
export class AutoScale {
 constructor(cfg,hardware={}){
  this.hardware=hardware
  this.cfg=cfg
  this.reset()
 }
 reset(){
   this.scale=this.cfg.scale*.01
   this.total=0;this.frames=0;this.up=0;this.cool=1;this.slow=0
 }
 sample(dt){
  const max=this.cfg.scale*.01
  if(!this.cfg.dynamic){this.scale=max;return}
  if(!Number.isFinite(dt)||dt<=0||dt>=30){this.slow=0;return}
  // Ignore single shader/streaming stalls. A continuously overloaded
  // graphics driver can take longer than the ordinary sampling window
  // to draw one frame. It still needs to be able to lower the resolution.
  const min=Math.min(max,clamp(max*.55,.36,.67))
  this.slow=dt>.115?this.slow+1:0
  if(this.slow>=4&&this.scale>min){
    this.scale=Math.max(min,this.scale*.76)
    this.up=0;this.frames=0;this.total=0;this.slow=0;this.cool=.4
    return
  }
  if(dt>0.85)return
  this.cool-=dt
  if(this.cool>0)return
  this.frames++;this.total+=dt
  if(this.total>=1.15){
   const ratio=this.frames/(this.total*Math.min(this.cfg.goal,this.cfg.limit||360,this.hardware.refresh||360))
   if(ratio<.87){
    this.scale=clamp(this.scale-(ratio<.65?.1:.05),min,max)
    this.up=0;this.cool=.45
   }else if(ratio>.97){
    if(++this.up>=3){this.scale=clamp(this.scale+.04,min,max);this.up=0}
   }else this.up=0
   this.total=0;this.frames=0
  }
 }
}
