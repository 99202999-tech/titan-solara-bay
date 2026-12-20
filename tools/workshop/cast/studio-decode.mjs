// Feed the same verified game geometry into the standalone Mesa renderer.
import { readFile } from 'node:fs/promises'
import { decodeFace } from './src/assets/face-format.js'
const slot=process.argv[2]
if(!/^\d{1,2}$/.test(slot))throw Error('Use a numeric cast slot')
const prefix=process.env.STUDIO==='1'?'./studio/':'./'
const path=new URL(prefix+'public/cast/'+slot+'/face.bin',import.meta.url)
const mesh=await decodeFace(Uint8Array.from(await readFile(path)).buffer)
const header=new Uint32Array([mesh.vertices.length/40,mesh.indices.length/3,mesh.solid])
for(const part of [header,mesh.vertices,mesh.indices]){
  const block=Buffer.from(part.buffer,part.byteOffset,part.byteLength)
  await new Promise((resolve,reject)=>process.stdout.write(block,err=>err?reject(err):resolve()))
}
