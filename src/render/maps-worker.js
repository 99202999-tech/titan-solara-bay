// Load, decode and mip the packed surface maps away from the render thread.
// Only load a 4K texture when a high detail preset requests it.
import {levels} from './textures.js'
self.onmessage=async({data:{size}})=>{
 try{
    for(const [index,name] of ['ground','wall'].entries()){
       const url='./surfaces/'+name+'-'+size+'.webp'
       const urls=size===4096?[url+'.0.bin',url+'.1.bin']:[url]
       const parts=await Promise.all(urls.map(async path=>{
         const res=await fetch(path)
         if(!res.ok)throw Error('HTTP '+res.status+' voor '+path)
         return res.arrayBuffer()
       }))
       const bmp=await createImageBitmap(new Blob(parts,{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
       if(bmp.width!==size||bmp.height!==size)throw Error('Onverwacht formaat')
       const c=new OffscreenCanvas(size,size)
       const g=c.getContext('2d',{willReadFrequently:true})
       g.drawImage(bmp,0,0);bmp.close()
       const bytes=new Uint8Array(g.getImageData(0,0,size,size).data.buffer)
       c.width=c.height=1
       const mips=levels(bytes,size)
       self.postMessage({index,size,mips},mips.map(l=>l.data.buffer))
    }
 }catch(err){
    self.postMessage({error:err.message})
 }
}
