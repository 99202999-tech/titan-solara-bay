// Load, decode and mip the packed surface maps away from the render thread.
// Only load a 4K texture when a high detail preset requests it.
import {levels} from './textures.js'
async function tree(name,size){
 const res=await fetch('./surfaces/'+name+'-'+size+'.webp',{signal:AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('HTTP '+res.status+' loading '+name)
 const bitmap=await createImageBitmap(await res.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
 try{
   if(bitmap.width!==size||bitmap.height!==size)throw Error('Bad plant atlas dimensions')
   const cv=new OffscreenCanvas(size,size)
   const ctx=cv.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(bitmap,0,0)
   const bytes=new Uint8Array(ctx.getImageData(0,0,size,size).data.buffer)
   cv.width=cv.height=1
   return levels(bytes,size)
 }finally{bitmap.close()}
}
self.onmessage=async({data:{size,foliage}})=>{
 try{
    if(foliage){
       const maps=[await tree('palm',size)]
       if(size>512)maps.push(await tree('palm-detail',size))
       self.postMessage({size,maps},maps.flatMap(mips=>mips.map(l=>l.data.buffer)))
       return
    }
    for(const [index,name] of ['ground','wall'].entries()){
       const url='./surfaces/'+name+'-'+size+'.webp'
       const urls=size===4096?[url+'.0.bin',url+'.1.bin']:[url]
       const parts=await Promise.all(urls.map(async path=>{
         const res=await fetch(path)
         if(!res.ok)throw Error('HTTP '+res.status+' loading '+path)
         return res.arrayBuffer()
       }))
       const bmp=await createImageBitmap(new Blob(parts,{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
       if(bmp.width!==size||bmp.height!==size)throw Error('Unexpected image dimensions')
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
