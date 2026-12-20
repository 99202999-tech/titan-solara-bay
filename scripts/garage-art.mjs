/**
 * Regenerate the garage cutouts directly from the game models.
 * Usage: node scripts/garage-art.mjs [comet cab ...]
 * Requires Node 22+ and Blender 4.3 or 5.3 with Cycles available on PATH.
 * Optional: BLENDER, ART_OUTPUT, ART_THREADS, ART_SAMPLES.
 */
import { mkdtemp, mkdir, writeFile, unlink, rmdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
const root=path.resolve(import.meta.dirname,'..')
const source=path.resolve(process.env.TITAN_INPUT || root)
const modulePath=path.resolve(process.env.TITAN_VEHICLES || path.join(source,'src/assets/vehicles.js'))
const { Mesh, STRIDE } = await import(pathToFileURL(path.join(source,'src/core/mesh.js')))
const { VEHICLES, vehicle, wheel, rotor } = await import(pathToFileURL(modulePath))
const output=path.resolve(process.env.ART_OUTPUT || path.join(root,'public/art/vehicles'))
const names=process.argv.slice(2)
const palette={
  comet:[0xff311f,0xffd76c],
  cab:[0xffbd18,0x151b26],
  patrol:[0x1b3562,0xffcb35],
  hatch:[0x14cbc0,0xffe235],
  saloon:[0x91aace,0xcacdd6],
  dune:[0xff8317,0x1c4b66],
  volt:[0x8760fb,0xffdb40],
  van:[0x2398b7,0xff9d3e],
  freight:[0x235fcb,0xe66b24],
  moto:[0xf94c1e,0xffdd85],
  jet:[0xf83e22,0xffb837],
  heli:[0xff8330,0xffd950]
}
function build(key) {
  const shape=VEHICLES[key]
  if(!Object.hasOwn(VEHICLES,key)||!Object.hasOwn(palette,key))
    throw new Error('Unknown vehicle '+key)
  const m=new Mesh()
  vehicle(m,key)
  for(const [i,[x,y,z]] of shape.wheels.entries()){
    const k=m.child()
    wheel(k,key,i)
    m.add(k,[x,y,z])
  }
  if(key==='heli'){
    const a=m.child(),b=m.child()
    rotor(a)
    rotor(b,true)
    m.add(a,shape.rotor,[0,.134,0])
    m.add(b,shape.tail,[.396,0,0])
  }
  const {vertices,indices}=m.freeze()
  const bytes=new DataView(vertices.buffer,vertices.byteOffset,vertices.byteLength)
  const positions=[],normals=[],faces=[],materials=[],labels=[],lookup=new Map()
  // +Y up, -Z forward in game, +Z up and +Y forward for the studio.
  const length=shape.length
  for(let i=0;i<vertices.byteLength;i+=STRIDE) {
    normals.push([bytes.getInt8(i+12)/127,-bytes.getInt8(i+14)/127,bytes.getInt8(i+13)/127])
    positions.push([bytes.getFloat32(i,true),-bytes.getFloat32(i+8,true),bytes.getFloat32(i+4,true)])
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    faces.push([a,b,c])
    const offset=a*STRIDE+16
    const code=bytes.getUint32(offset,false)
    if(!lookup.has(code)){
      lookup.set(code,materials.length)
      materials.push([bytes.getUint8(offset),bytes.getUint8(offset+1),bytes.getUint8(offset+2),bytes.getUint8(offset+3)])
    }
    labels.push(lookup.get(code))
  }
  return {key,length,colors:palette[key],positions,normals,faces,materials,labels}
}
await mkdir(output,{recursive:true})
const folder=await mkdtemp(path.join(root,'.garage-'))
const input=path.join(folder,'meshes.json')
try {
  const scene=(names.length?names:Object.keys(VEHICLES)).map(build)
  await writeFile(input,JSON.stringify(scene))
  const result=spawnSync(process.env.BLENDER||'blender',[
    '--background','--factory-startup','--threads',process.env.ART_THREADS||'2',
    '--python-exit-code','1','--python',path.join(import.meta.dirname,'garage-art.py'),
    '--',input,output,process.env.ART_SAMPLES||'144'
  ],{stdio:'inherit'})
  if(result.error)throw result.error
  if(result.status!==0)throw new Error('Blender stopped with code '+result.status)
} finally {
  await unlink(input).catch(()=>{})
  await rmdir(folder).catch(()=>{})
}
