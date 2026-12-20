// End-to-end source to native Blender master and C12-v1 game geometry.
import {spawnSync} from 'node:child_process'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {parseArgs} from 'node:util'
import {readComet} from '../../../src/render/comet-pack.js'
const here=path.dirname(fileURLToPath(import.meta.url))
const root=path.resolve(here,'../../..')
const {values}=parseArgs({options:{
  blender:{type:'string',default:process.env.BLENDER||'blender'},
  work:{type:'string',default:path.join(root,'.cache','comet-studio')},
  output:{type:'string'},render:{type:'string'},blend:{type:'string'},
  width:{type:'string',default:'1920'},samples:{type:'string',default:'24'},
  camera:{type:'string',default:'Rear'},frame:{type:'string',default:'1'}
}})
const work=path.resolve(values.work),src=path.join(work,'source'),temp=path.join(work,'tmp')
await mkdir(temp,{recursive:true})
const env={...process.env,TMPDIR:temp,OMP_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1',
  OIDN_NUM_THREADS:'1',BLENDER_USER_CONFIG:path.join(temp,'config'),BLENDER_USER_SCRIPTS:path.join(temp,'scripts'),
  XDG_CACHE_HOME:path.join(temp,'cache')}
function run(cmd,args){
  const child=spawnSync(cmd,args,{stdio:'inherit',env})
  if(child.error)throw child.error
  if(child.status!==0)throw Error('Generation failed in '+cmd)
}
run(process.execPath,[path.join(here,'stage.mjs'),src])
const args=['-b','--factory-startup','--threads','1','--python-exit-code','1',
  '-P',path.join(here,'refine.py'),'--','--source',src,'--packet',work,'--blend',
  path.resolve(values.blend||path.join(work,'Comet-C12.blend'))]
if(values.render)args.push('--render',path.resolve(values.render),'--width',values.width,'--samples',values.samples,
  '--camera',values.camera,'--frame',values.frame)
run(values.blender,args)
const payload=await readFile(path.join(work,'comet-v1.bin'))
const decoded=Uint8Array.from(gunzipSync(payload))
const parts=readComet(decoded.buffer)
const bytes=Object.values(parts).reduce((sum,p)=>sum+p.vertices.byteLength+p.indices.byteLength,0)
console.log({parts:Object.keys(parts).length,compressed:payload.length,decoded:decoded.length,gpuBytes:bytes})
if(values.output){
  await mkdir(path.dirname(path.resolve(values.output)),{recursive:true})
  await writeFile(path.resolve(values.output),payload)
}

