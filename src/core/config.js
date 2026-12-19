import {clamp} from './math.js'
export const PRESETS={
 Low:   {scale:85,dynamic:true,goal:30,limit:60,draw:1000,detail:0.68,traffic:16,people:18,shadow:0,reflection:0,ao:0,bloom:0,aa:'Off',blur:0,particles:40},
 Medium:{scale:100,dynamic:true,goal:45,limit:60,draw:1500,detail:1,traffic:30,people:32,shadow:1024,reflection:0,ao:0,bloom:0,aa:'FXAA',blur:0,particles:75},
 High:  {scale:100,dynamic:true,goal:60,limit:120,draw:2100,detail:1.28,traffic:52,people:56,shadow:2048,reflection:0.35,ao:45,bloom:45,aa:'FXAA',blur:9,particles:100},
 Ultra: {scale:100,dynamic:true,goal:60,limit:144,draw:3150,detail:1.65,traffic:80,people:96,shadow:3072,reflection:0.52,ao:70,bloom:58,aa:'FXAA',blur:15,particles:145}
}
export const DEFAULT_KEYS={
 forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',enter:'KeyF',use:'KeyE',jump:'Space',sprint:'ShiftLeft',
 down:'KeyQ',camera:'KeyC',reset:'KeyR',lookBack:'KeyV',horn:'KeyH',radio:'KeyT',photo:'KeyB',map:'KeyM',
 jobs:'KeyJ',garage:'KeyG',pause:'KeyP',perf:'Backquote',light:'KeyL',cancel:'KeyX',sandbox:'KeyK',phone:'Tab'
}
export const KEY_NAMES={
 forward:'Vooruit / gas',back:'Achteruit / remmen',left:'Links',right:'Rechts',enter:'In- en uitstappen',use:'Gebruiken / opstijgen',
 jump:'Springen / handrem',sprint:'Rennen / nitro',down:'Dalen',camera:'Camera wisselen',reset:'Terug op de weg',lookBack:'Achterom kijken',horn:'Claxon',
 radio:'Andere zender',photo:'Fotomodus',map:'Kaart',jobs:'Opdrachten',garage:'Garage',pause:'Pauzeren',perf:'Prestatiemeter',light:'Koplampen',
 cancel:'Opdracht stoppen',sandbox:'Sandboxopties',phone:'Snelmenu'
}
export function keyLabel(code) {
 return ({ShiftLeft:'Shift',ShiftRight:'R Shift',Space:'Spatie',ControlLeft:'Ctrl',ControlRight:'R Ctrl',Backquote:'`',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/'})[code]||code?.replace(/^Key|^Digit/,'')||'–'
}
export function probe(){
 const ctx=document.createElement('canvas').getContext('webgl2')
 const ext=ctx?.getExtension('WEBGL_debug_renderer_info')
 const gpu=ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Onbekend'
 const cpu=navigator.hardwareConcurrency||4
 const memory=navigator.deviceMemory||4
 const soft=/swiftshader|llvmpipe|software|basic render/i.test(gpu)
 const mobile=/Android|Mobile|CrOS/i.test(navigator.userAgent)
 const heavy=/RTX (40[7-9]|[5-9][0-9]|309|308)|RX [79][89]|M[345] Max/i.test(gpu)
 const dedicated=/NVIDIA|GeForce|Radeon RX|RTX|Apple M|Arc A/i.test(gpu)
 const preset=soft||mobile||cpu<=4||memory<4?'Low':heavy?'Ultra':dedicated?'High':/Intel\(R\) (HD|UHD)|Chrome OS/i.test(gpu)?'Low':'Medium'
 ctx?.getExtension('WEBGL_lose_context')?.loseContext()
 return {preset,cpu,memory,gpu,soft,webgl:!!ctx,webgpu:!!navigator.gpu,mobile}
}
export const configKey='titan.solara.config.v1'
export function preferences(hw,defaultsOnly=false){
 const initial={preset:hw.preset,...PRESETS[hw.preset],backend:'Auto',meter:0,volume:62,music:36,fx:75,mute:false,
   sensitivity:1,shake:32,invert:false,autoCam:true,fov:66,km:true,hud:true,guide:true,mini:true,subtitles:true,compass:true,
   brightness:100,saturation:106,contrast:104,vignette:15,flashes:true,units:'km',reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
   bindings:{...DEFAULT_KEYS},autoSave:true,trafficAssist:true,steering:1,gamepad:true,touch:'Auto',mapRotate:true}
 if(hw.soft)Object.assign(initial,{scale:65,goal:30})
 try{
  const c=!defaultsOnly&&JSON.parse(localStorage.getItem(configKey))
  if(c&&typeof c==='object')for(const [k,v] of Object.entries(initial)){
    if(typeof c[k]!==typeof v)continue
    if(k==='bindings'){
      for(const name in DEFAULT_KEYS)if(typeof c[k]?.[name]==='string')initial.bindings[name]=c[k][name]
    }else if(typeof v!=='number'||Number.isFinite(c[k]))initial[k]=c[k]
  }
 }catch{}
 return initial
}
export function storePreferences(cfg){
 try{localStorage.setItem(configKey,JSON.stringify(cfg));return true}catch{return false}
}
export function applyPreset(cfg,preset){
 if(PRESETS[preset])Object.assign(cfg,PRESETS[preset])
 cfg.preset=preset
}
export class AutoScale {
 constructor(cfg){
  this.cfg=cfg
  this.reset()
 }
 reset(){
   this.scale=this.cfg.scale*.01
   this.total=0;this.frames=0;this.up=0;this.cool=1
 }
 sample(dt){
  const max=this.cfg.scale*.01
  if(!this.cfg.dynamic){this.scale=max;return}
  if(dt>0.85||dt<=0)return
  this.cool-=dt
  if(this.cool>0)return
  this.frames++;this.total+=dt
  if(this.total>=1.15){
   const ratio=this.frames/(this.total*Math.min(this.cfg.goal,this.cfg.limit||144))
   const min=clamp(max*.55,.36,.67)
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
