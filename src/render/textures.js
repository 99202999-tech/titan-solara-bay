import {paintFoliage} from '../assets/flora-shading.js'
import {random,hash,smooth,lerp} from '../core/math.js'
import {LABELS} from '../assets/labels.js'
function flow(x,z,k) {
 const ix=Math.floor(x),iz=Math.floor(z),s=smooth(x-ix),t=smooth(z-iz)
 const a=ix&(k-1),b=iz&(k-1),c=(ix+1)&(k-1),d=(iz+1)&(k-1)
 return lerp(lerp(hash(a,b,k),hash(c,b,k),s),lerp(hash(a,d,k),hash(c,d,k),s),t)
}
function noiseTexture(){
 const size=256,data=new Uint8Array(size*size*4),rng=random(.17)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(x+y*size)
    data[i]=rng()*255
    data[i+1]=Math.min(255,255*(0.62*flow(x/16,y/16,16)+0.26*flow(x/8,y/8,32)+0.12*flow(x/2,y/2,128)))
    data[i+2]=Math.min(255,255*(0.85*flow(x/4,y/4,64)+0.15*rng()))
    data[i+3]=255
 }
 paintFoliage(data,size)
 return levels(data,size)
}
function labels(size) {
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const c=canvas.getContext('2d',{alpha:false})
 const palettes=[['#101834','#ffbd5b'],['#dc3844','#fff6da'],['#102d50','#45faee'],['#fff2dc','#1c3970'],['#057e89','#ffe6ab'],['#351436','#fa6792'],['#0c294d','#fef7cf'],['#ef8a37','#19273e']]
 const w=size/4,h=size/16
 for(let i=0;i<64;i++){
   const x=(i%4)*w,y=(i>>2)*h
   const [bg,ink]=palettes[(i*5+(i>>2))%palettes.length]
   c.fillStyle=bg;c.fillRect(x,y,w,h)
   c.strokeStyle=ink;c.lineWidth=h*.021
   if(i%4===0)c.strokeRect(x+w*.035,y+h*.12,w*.93,h*.76)
   if(i%4===2){c.fillStyle=ink;c.fillRect(x+w*.04,y+h*.85,w*.92,h*.045)}
   c.fillStyle=ink
   c.font=(i===1?h*.86+'px yellowtail':i%3===0?'italic 800 '+h*.72+'px barlow-condensed':i%3===1?'700 '+h*.7+'px barlow-condensed':'900 '+h*.49+'px orbitron')
   c.textAlign='center';c.textBaseline='middle'
   c.fillText(LABELS[i],x+w*.5,y+h*.49,w*.84)
 }
 return levels(new Uint8Array(c.getImageData(0,0,size,size).data.buffer),size)
}
export function levels(bytes,n){
 const result=[{size:n,data:bytes}]
 while(n>1){
   const size=n>>1
   const data=new Uint8Array(size*size*4)
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const off=(x+y*size)*4,i=(x*2+y*2*n)*4
     for(let k=0;k<4;k++)data[off+k]=(bytes[i+k]+bytes[i+k+4]+bytes[i+k+n*4]+bytes[i+k+n*4+4]+2)>>2
   }
   result.push({size,data});bytes=data;n=size
 }
 return result
}
export async function makeTextures(low=false){
 const noise=noiseTexture()
 await Promise.all(['italic 800 24px barlow-condensed','700 24px barlow-condensed','24px yellowtail','900 24px orbitron'].map(f=>document.fonts.load(f).catch(()=>{})))
 return [noise,labels(low?1024:2048)]
}
// Local BC1 encoder for flat, high-contrast two-colour placards. Noise stays
// uncompressed so the independent channels can be used as unrelated data.
export function encodeBC1({data,size}){
 const step=Math.ceil(size/4),dst=new Uint8Array(step*step*8)
 const pack=i=>((data[i]&248)<<8)|((data[i+1]&252)<<3)|(data[i+2]>>3)
 const colors=new Int32Array(16)
 let p=0
 for(let y=0;y<size;y+=4)for(let x=0;x<size;x+=4){
   let lo=65536,hi=-1,a=0,b=0
   for(let z=0;z<16;z++){
     const i=4*(Math.min(size-1,x+(z&3))+size*Math.min(size-1,y+(z>>2)))
     const lum=colors[z]=data[i]*5+data[i+1]*9+data[i+2]*2
     if(lum<lo){lo=lum;a=i}
     if(lum>hi){hi=lum;b=i}
   }
   let c0=pack(a),c1=pack(b),reverse=c0<c1
   if(reverse){const k=c0;c0=c1;c1=k}
   let lookup=0
   if(c0!==c1){
     const dist=hi-lo||1
     for(let z=0;z<16;z++){
       const t=reverse?(hi-colors[z])/dist:(colors[z]-lo)/dist
       lookup|=(t<1/6?0:t<.5?2:t<5/6?3:1)<<(z*2)
     }
   }
   dst[p++]=c0;dst[p++]=c0>>8;dst[p++]=c1;dst[p++]=c1>>8
   dst[p++]=lookup;dst[p++]=lookup>>8;dst[p++]=lookup>>16;dst[p++]=lookup>>24
 }
 return dst
}
export class Surfaces {
 constructor(backend){
   this.backend=backend
   this.current=0
   this.target=null
   this.sizes=[0,0]
   this.bytes=0
   this.pending=null
 }
 update(size){
    if(this.target===size)return
    this.stop()
    this.target=size;this.error=null
    if(!size){
       this.backend.setMaterial(0,null);this.backend.setMaterial(1,null)
       this.sizes.fill(0);this.current=this.bytes=0
       this.ready=Promise.resolve(false)
       return
    }
    const worker=this.worker=new Worker('./maps-worker.js',{type:'module',name:'TITAN • Oppervlakken'})
    this.ready=new Promise(done=>{this.finish=done})
    const fail=msg=>{
       this.error=msg
       console.warn('Materiaalstream',msg)
       this.stop()
    }
    worker.onerror=e=>fail(e.message)
    worker.onmessage=({data})=>{
       if(worker!==this.worker)return
       if(data.error){fail(data.error);return}
       try{
         this.backend.setMaterial(data.index,data.mips)
         this.sizes[data.index]=size
         this.current=Math.min(...this.sizes)
         this.bytes=Math.ceil(this.sizes.reduce((a,s)=>a+s*s*16/3,0))
         if(data.index===1){this.finish(true);this.finish=null;this.stop()}
       }catch(e){fail(e.message)}
    }
    worker.postMessage({size})
 }
 stop(){
   this.worker?.terminate();this.worker=null
   this.finish?.(false);this.finish=null
 }
}
