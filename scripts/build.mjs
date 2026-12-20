import {build} from 'esbuild'
import {readFile,mkdir,cp,copyFile,writeFile,access,rm} from 'node:fs/promises'
import path from 'node:path'

const files = [
 ['barlow',400],['barlow',600],['barlow',700],['barlow',800,'italic'],
 ['barlow-condensed',600],['barlow-condensed',700],['barlow-condensed',800,'italic'],
 ['barlow-condensed',900,'italic'],['yellowtail',400],['teko',600],['orbitron',900],
 ['space-grotesk',600]
]
await mkdir('dist/fonts',{recursive:true})
await rm('dist/studio/runtime',{recursive:true,force:true})
await cp('public','dist',{recursive:true,filter:f=>!f.endsWith('-4096.webp')})
// Keep each Direct Upload request below the connector's 4 MiB JSON limit.
for(const name of ['ground','wall']){
  const file='surfaces/'+name+'-4096.webp'
  const buf=await readFile('public/'+file)
  const half=Math.floor(buf.length/2)
  await Promise.all([buf.subarray(0,half),buf.subarray(half)].map((part,i)=>writeFile('dist/'+file+'.'+i+'.bin',part)))
}
let css=''
for(const [family,w,style='normal'] of files){
  const root='node_modules/@fontsource/'+family
  const name=family+'-latin-'+w+'-'+style+'.woff2'
  await copyFile(root+'/files/'+name,'dist/fonts/'+name)
  await copyFile(root+'/LICENSE','dist/fonts/'+family+'-LICENSE.txt')
  css+="@font-face{font-family:"+family+";font-weight:"+w+";font-style:"+style+";font-display:swap;src:url('./"+name+"') format('woff2')}\n"
}
await writeFile('dist/fonts/local.css',css)
await copyFile('node_modules/gl-matrix/LICENSE.md','dist/gl-matrix-LICENSE.txt')
const source=['src/main.js','src/atelier.js','src/world/worker.js','src/world/performers.js','src/render/maps-worker.js','src/render/photo-worker.js']
const entries=[]
for(const item of source)try{await access(item);entries.push(item)}catch{}
const dev=process.argv.includes('--dev')
if(entries.length) await build({entryPoints:entries,outdir:'dist',entryNames:'[name]',bundle:true,format:'esm',target:'chrome113',minify:!dev,sourcemap:dev?'inline':false,legalComments:'eof',logLevel:'info',define:{__DEV__:String(dev)}})
console.log('TITAN • '+(dev?'Development':'Release')+' · '+new Date().toISOString())
