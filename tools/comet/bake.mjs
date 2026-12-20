// Regenerate the original 1989 Comet with Node, no DCC or asset download.
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {writeFile} from 'node:fs/promises'
import {buildComet} from './comet.js'
import {cometParts,cometPath,cometFormat,readComet} from '../../src/render/comet-pack.js'
import {STRIDE} from '../../src/core/mesh.js'

// Weld only byte-identical attributes. Material boundaries, hard normals,
// transmission grades and texture seams are intentionally preserved.
function compact(m){
  const map=new Map(),vertices=new Uint8Array(m.count*STRIDE),indices=[]
  const vertex=i=>{
    const v=m.b.subarray(i*STRIDE,(i+1)*STRIDE)
    const key=String.fromCharCode(...v)
    let id=map.get(key)
    if(id===undefined){
      id=map.size
      map.set(key,id)
      vertices.set(v,id*STRIDE)
    }
    return id
  }
  for(let i=0;i<m.length;i+=3){
    const j=m.indices[i]*7,k=m.indices[i+1]*7,l=m.indices[i+2]*7,f=m.f
    const x=f[k]-f[j],y=f[k+1]-f[j+1],z=f[k+2]-f[j+2]
    const u=f[l]-f[j],v=f[l+1]-f[j+1],w=f[l+2]-f[j+2]
    const a=y*w-z*v,b=z*u-x*w,c=x*v-y*u
    if(a*a+b*b+c*c<1e-16)continue
    for(let q=0;q<3;q++)indices.push(vertex(m.indices[i+q]))
  }
  if(map.size>65535)throw Error('Split oversized C12 mesh')
  return {vertices:vertices.slice(0,map.size*STRIDE),indices:Uint16Array.from(indices)}
}
export function packComet(){
  const parts=buildComet()
  const streams=cometParts.map(key=>compact(parts[key]))
  const dir=new Uint32Array(4+cometParts.length*2)
  let length=dir.byteLength
  for(const [i,p] of streams.entries()){
    dir[4+i*2]=p.vertices.length/STRIDE
    dir[5+i*2]=p.indices.length
    length+=p.vertices.byteLength+((p.indices.byteLength+3)&~3)
  }
  dir.set([cometFormat,cometParts.length,length,STRIDE])
  const file=new Uint8Array(length)
  file.set(new Uint8Array(dir.buffer))
  let pos=dir.byteLength
  for(const {vertices,indices} of streams){
    // Lossless byte-plane shuffle puts each attribute's like bytes together
    // for gzip. The index deltas repeat along strips, unlike absolute indices.
    for(let b=0;b<STRIDE;b++)for(let j=b;j<vertices.length;j+=STRIDE)file[pos++]=vertices[j]
    let prev=0
    for(let j=0;j<indices.length;j++){
      const delta=indices[j]-prev
      file[pos+j]=delta&255
      file[pos+j+indices.length]=delta>>>8
      prev=indices[j]
    }
    pos=(pos+indices.byteLength+3)&~3
  }
  return file.buffer
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const buffer=packComet()
  const parts=readComet(buffer)
  const result=Object.fromEntries(Object.entries(parts).map(([id,p])=>[id,{
    vertices:p.vertices.length/STRIDE,triangles:p.indices.length/3,bytes:p.vertices.byteLength+p.indices.byteLength
  }]))
  const file=gzipSync(new Uint8Array(buffer),{level:9})
  const url=new URL('../../public/'+cometPath,import.meta.url)
  await writeFile(url,file)
  console.table(result)
  console.log({file:file.byteLength,decoded:buffer.byteLength})
}
