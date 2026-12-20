// Read unassociated channels in worker space, including WebP images that
// encode 2 or 3 independent monochrome planes one above another.
import {levels} from './textures.js'

const options={premultiplyAlpha:'none',colorSpaceConversion:'none'}
async function read(path,count){
  const res=await fetch(path,{priority:'low'})
  if(!res.ok)throw Error('HTTP '+res.status+' loading '+path)
  const map=await createImageBitmap(await res.blob(),options)
  if(map.height!==map.width*count||map.width>2048){
    map.close()
    throw Error('Invalid surface strip '+path)
  }
  return map
}
async function unpack(size,id){
 const path='./surfaces/photo/'+size+'/'+id+'-'
 const canvas=new OffscreenCanvas(size,size)
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 if(!ctx)throw Error('A worker canvas is unavailable')
 ctx.imageSmoothingQuality='high'
 const square=(bitmap,k)=>{
    const w=bitmap.width
    ctx.drawImage(bitmap,0,k*w,w,w,0,0,size,size)
    return new Uint8Array(ctx.getImageData(0,0,size,size).data.buffer)
 }
 const c=await read(path+'c.webp',1)
 const color=square(c,0)
 c.close()
 const normal=new Uint8Array(color.length)
 const copy=(image,plane,channel,dest=normal)=>{
   const pixels=square(image,plane)
   for(let i=0;i<dest.length;i+=4)dest[i+channel]=pixels[i]
 }
 const n=await read(path+'n.webp',2)
 copy(n,0,0);copy(n,1,1);n.close()
 const p=await read(path+'p.webp',3)
 copy(p,0,3,color);copy(p,1,3);copy(p,2,2);p.close()
 canvas.width=canvas.height=1
 return [levels(color,size),levels(normal,size)]
}
self.onmessage=async({data:{size,index,id}})=>{
 try{
    const pair=await unpack(size,id)
    self.postMessage({size,index,pair},pair.flatMap(mips=>mips.map(l=>l.data.buffer)))
 }catch(err){
    self.postMessage({error:err.message,index,size})
 }
}

