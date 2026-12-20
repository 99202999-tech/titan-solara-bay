// Run from the project root with Blender 5.3.1 (set BLENDER for a local path).
// Node supplies the game's own dimensions and mounts. Blender owns the mesh.
import {spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync,readFileSync,copyFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {VEHICLES,doorSpec} from '../../src/assets/vehicles.js'
import {readComet,sedanParts,sedanFormat,sedanAssets} from '../../src/render/comet-pack.js'

const folder='.cache/blender/sedans',output='public/models'
const edited=process.argv[2]==='--edited'
const args=process.argv.slice(edited?3:2)
const keys=args.length?args:Object.keys(sedanAssets)
const fleet={}
for(const key of keys){
  if(!Object.hasOwn(sedanAssets,key))throw Error('Unknown sedan '+key)
  fleet[key]={...VEHICLES[key],key,parts:sedanParts,signature:sedanFormat,
    filename:sedanAssets[key]+'.bin',left:doorSpec(key),right:doorSpec(key,1)}
}
mkdirSync(folder,{recursive:true})
const input=join(folder,'fleet.json')
writeFileSync(input, JSON.stringify(fleet,null,2))
const job=spawnSync(process.env.BLENDER||'blender',['-b','--factory-startup','--threads','1',
  '--python-exit-code','1','-P','tools/sedan/fleet.py','--',input,...(edited?['--edited']:[])],{stdio:'inherit'})
if(job.error)throw job.error
if(job.status!==0)throw Error('Blender could not build fleet')
for(const {filename} of Object.values(fleet)){
  const src=join(folder,filename)
  readComet(Uint8Array.from(gunzipSync(readFileSync(src))).buffer,true)
}
mkdirSync(output,{recursive:true})
for(const {filename} of Object.values(fleet))copyFileSync(join(folder,filename),join(output,filename))
