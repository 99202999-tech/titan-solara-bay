// TITAN • compact Blender palm nursery. The asset remains quantized until
// Models.get asks for one species, variant and detail level on this device.
const families=['fan','palm']
const surfaces=[16,34,35]
const limit=2048*1024

function requirePack(condition,label){
  if(!condition)throw Error('Palm nursery · '+label)
}

function writeMesh(dst,view,offset,vertices,triangles){
  dst.leafMask=true
  const base=dst.count
  if(dst.b.length<(base+vertices)*28)dst.grow(base+vertices)
  for(let i=0;i<vertices;i++,offset+=16){
    const x=view.getInt16(offset,true)/4096
    const y=8+view.getInt16(offset+2,true)/2048
    const z=view.getInt16(offset+4,true)/4096
    let a=view.getInt8(offset+6)/127,b=view.getInt8(offset+7)/127
    const c=1-Math.abs(a)-Math.abs(b)
    if(c<0){
      const t=a
      a=(1-Math.abs(b))*(a<0?-1:1)
      b=(1-Math.abs(t))*(b<0?-1:1)
    }
    const scale=1/Math.sqrt(a*a+b*b+c*c)
    const rgb=view.getUint8(offset+8)<<16|view.getUint8(offset+9)<<8|view.getUint8(offset+10)
    const tag=view.getUint8(offset+11),mat=surfaces[tag>>6]
    const u=mat===35?view.getInt16(offset+12,true)/4096:view.getUint16(offset+12,true)/65535
    const v=mat===35?view.getInt16(offset+14,true)/4096:view.getUint16(offset+14,true)/65535
    dst.vert(x,y,z,a*scale,b*scale,c*scale,rgb,mat,u,v,(tag&63)/63)
  }
  for(let i=0;i<triangles;i++,offset+=6){
    dst.index(base+view.getUint16(offset,true),base+view.getUint16(offset+2,true),base+view.getUint16(offset+4,true))
  }
  return dst
}

export function readPalms(buffer){
  const view=buffer instanceof ArrayBuffer?new DataView(buffer):new DataView(buffer.buffer,buffer.byteOffset,buffer.byteLength)
  const size=view.byteLength
  requirePack(size>12&&size<=limit&&view.getUint32(0,true)===0x314d5054,'TPM1 header')
  requirePack(view.getUint16(4,true)===18&&view.getUint16(6,true)===16&&view.getUint32(8,true)===size-12,'layout')
  const entries=[]
  let cursor=12
  for(let index=0;index<18;index++){
    requirePack(cursor+8<=size,'missing record')
    const species=view.getUint8(cursor),lod=view.getUint8(cursor+1),variant=view.getUint8(cursor+2)
    requirePack(species<2&&lod<3&&variant<3&&view.getUint8(cursor+3)===0,'identifier')
    requirePack(index===species*9+lod*3+variant,'record order')
    const vertices=view.getUint16(cursor+4,true),triangles=view.getUint16(cursor+6,true)
    const start=cursor+8,indices=start+vertices*16,end=indices+triangles*6
    requirePack(vertices>0&&triangles>0&&end<=size,'record bounds')
    for(let i=start;i<indices;i+=16){
      const tag=view.getUint8(i+11)>>6
      requirePack(tag<3,'unknown surface')
      if(tag===2)requirePack(view.getInt16(i+12,true)<3*4096,'bark UV')
    }
    for(let i=indices;i<end;i+=2)requirePack(view.getUint16(i,true)<vertices,'triangle bounds')
    const build=m=>writeMesh(m,view,start,vertices,triangles)
    entries.push({build,id:'tree'+families[species]+lod+variant+'@p'})
    cursor=end
  }
  requirePack(cursor===size,'trailing data')
  function part(key,lod,variant){
    const family=key==='fan'?0:key==='palm'?1:-1
    if(family<0)return null
    return entries[family*9+Math.max(0,Math.min(2,lod|0))*3+Math.abs(variant|0)%3]
  }
  return {
    bytes:size,
    append(dst,key,lod,variant){
      return part(key,lod,variant)?.build(dst)
    },
    model(models,key,lod,variant){
      const p=part(key,lod,variant)
      return p&&models.get(p.id,p.build)
    }
  }
}

// Start alongside the texture fetch. A failed, aborted or outdated asset
// leaves the renderer on the existing procedural palm generators.
export async function loadPalms(signal,url='./models/palms.bin'){
  try{
    const response=await fetch(url,{signal})
    if(!response.ok||Number(response.headers.get('Content-Length'))>limit)return null
    return readPalms(await response.arrayBuffer())
  }catch{
    return null
  }
}
