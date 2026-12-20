// This frame exists only while the instrument is in use. No telemetry SDKs,
// cloud projects, remote libraries or local accounts are required to play.
const urls=[],origin=location.origin,canvas=document.querySelector('canvas')
let instance=null,closed=false,ready=false
const controller=new AbortController()
function tell(type,payload={}){
 if(!closed&&parent!==self)parent.postMessage({source:'faro',type,...payload},origin)
}
function release(){
 for(const url of urls.splice(0))URL.revokeObjectURL(url)
}
async function stop(){
 if(closed)return
 closed=true;controller.abort()
 try{if(instance)await instance.Quit()}finally{
   instance=null;release()
   if(parent!==self)parent.postMessage({source:'faro',type:'quit'},origin)
 }
}
function resize(){
 const k=Math.min(devicePixelRatio||1,1920/innerWidth,1080/innerHeight)
 canvas.width=Math.round(k*innerWidth)
 canvas.height=Math.round(k*innerHeight)
}
window.onresize=resize;resize()
window.horizonteSignal=(kind,value,extra)=>{
  if(kind===0){ready=true;return}
  tell('signal',{kind,value,extra})
}
window.addEventListener('message',e=>{
 if(e.origin!==origin||e.source!==parent||e.data?.target!=='faro')return
 if(e.data.close){stop();return}
 if(instance&&typeof e.data.command==='string'&&e.data.command.length<96)
   instance.SendMessage('Horizonte','Control',e.data.command)
})
window.addEventListener('pagehide',stop,{once:true})
async function start(){
 const response=await fetch('./runtime/build.json',{signal:controller.signal})
 if(!response.ok)throw Error('Studio ontbreekt')
 const {files,version}=await response.json()
 const total=Object.values(files).reduce((a,b)=>a+b.bytes,0)
 let n=0
 async function asset(key,type){
   const f=files[key],parts=[]
   for(const name of f.parts){
     if(!/^[a-z0-9-]+\.bin$/.test(name))throw Error('Ongeldige pakketnaam')
     const r=await fetch('./runtime/'+name,{signal:controller.signal})
     if(!r.ok)throw Error('Laden van de studio onderbroken')
     const b=await r.arrayBuffer()
     parts.push(b);n+=b.byteLength;tell('progress',{value:n/total*.64})
   }
   const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))
   const data=await new Response(stream).arrayBuffer()
   if(data.byteLength!==f.raw||f.raw>85000000)throw Error('Onvolledig pakket')
   if(crypto.subtle){
     const hash=await crypto.subtle.digest('SHA-256',data)
     const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
     if(hex!==f.sha256)throw Error('Onverwachte versie van het pakket')
   }
   if(closed)throw Error('Gesloten')
   const url=URL.createObjectURL(new Blob([data],{type}));urls.push(url)
   return url
 }
 const [loader,codeUrl,frameworkUrl,dataUrl]=await Promise.all([
   asset('loader.js','text/javascript'),asset('wasm','application/wasm'),
   asset('framework.js','text/javascript'),asset('data','application/octet-stream')])
 const script=document.createElement('script')
 script.src=loader
 await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;document.head.append(script)})
 if(closed)return
 const config={codeUrl,frameworkUrl,dataUrl,companyName:'Solara Bay',productName:'Radio Horizonte',productVersion:'1.1',
   matchWebGLToCanvasSize:false,webglContextAttributes:{preserveDrawingBuffer:false,powerPreference:'high-performance',antialias:true},
   showBanner:(message,type)=>{if(type==='error')tell('failed')}}
 instance=await window.createUnityInstance(canvas,config,progress=>tell('progress',{value:.64+progress*.35}))
 if(closed){await instance.Quit();return}
 release()
 tell('ready',{version,ready})
}
start().catch(e=>{if(!closed)tell('failed',{reason:String(e).slice(0,83)})})

