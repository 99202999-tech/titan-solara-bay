// Stage a clean Unity 6.7 project without user-specific settings or credentials.
// The packed vertex buffer is shared with the two outdoor renderers.
import {mkdir,readFile,writeFile,copyFile,cp,readdir,rm} from 'node:fs/promises'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {readGLB} from '../src/core/glb.js'
const root=path.resolve('.cache/UnityStage')
const task=process.argv[2]||'prepare'
function uint(value){const a=Buffer.alloc(4);a.writeUInt32LE(value);return a}
if(task==='prepare'){
 const out=root+'/Assets'
 await Promise.all(['Assets/Editor','Assets/Resources','Assets/Plugins','Packages','ProjectSettings'].map(k=>mkdir(root+'/'+k,{recursive:true})))
 // The editor and Emscripten use CommonJS even with a parent ESM app.
 await writeFile(root+'/package.json','{"type":"commonjs"}\n')
 await copyFile('tools/studio/manifest.json',root+'/Packages/manifest.json')
 await writeFile(root+'/ProjectSettings/ProjectVersion.txt','m_EditorVersion: 6000.7.1f1\n')
 for(const rel of await readdir('tools/studio',{recursive:true})){
   if(/\.(cs|shader|jslib)$/.test(rel))await copyFile('tools/studio/'+rel,out+'/'+rel)
 }
 const parts=readGLB(await readFile('public/models/horizonte.glb'))
 const bytes=[uint(0x485a4e54),uint(parts.size)]
 for(const [name,part] of parts){
   const {vertices,indices}=part.freeze(),n=Buffer.from(name)
   bytes.push(uint(n.length),n,uint(part.count),uint(part.length),Buffer.from(vertices),Buffer.from(new Uint32Array(indices).buffer))
 }
 await writeFile(out+'/Resources/Faro.bytes',Buffer.concat(bytes))
 console.log('Prepared',root)
}else if(task==='publish'){
 // Chunk the generated WebAssembly and data. A normal static file host is
 // sufficient, including ones with no custom Content-Encoding configuration.
 const target='public/studio/runtime',src=root+'/Web/Build'
 const list=await readdir(src)
 const loader=list.find(a=>a.endsWith('loader.js'))
 if(!loader||!list.some(a=>a.endsWith('.wasm')))throw Error('Missing Unity Web build')
 const manifest={version:'6000.7.1f1',files:{}}
 const staged=new Map()
 for(const key of ['wasm','data','framework.js','loader.js']){
    const file=list.find(a=>a.endsWith('.'+key)),data=await readFile(path.join(src,file))
    const digest=createHash('sha256').update(data).digest('hex')
    const compressed=gzipSync(data,{level:9})
    const parts=[]
    for(let i=0;i<compressed.length;i+=2200000){
      const chunk=compressed.subarray(i,i+2200000),name=key.replace('.','-')+'-'+digest.slice(0,12)+'-'+parts.length+'.bin'
      staged.set(name,chunk);parts.push(name)
    }
    manifest.files[key]={raw:data.length,bytes:compressed.length,sha256:digest,parts}
 }
 await mkdir(target,{recursive:true})
 for(const [name,data] of staged)await writeFile(path.join(target,name),data)
 await writeFile(path.join(target,'build.json'),JSON.stringify(manifest,null,2))
 for(const f of await readdir(target))if(f.endsWith('.bin')&&!staged.has(f))await rm(path.join(target,f))
 console.log(manifest)
}else throw Error('Run with prepare or publish')

