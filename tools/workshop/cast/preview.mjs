import {build} from 'esbuild'
import {testBrowser} from './studio-browser.mjs'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {createServer} from 'node:http'
const cfg=process.env
let active=String(Number(cfg.CAST||12))
const width=+cfg.W||448,height=+cfg.H||544, scale=+cfg.SS||1
const {outputFiles}=await build({entryPoints:['portrait.js'],write:false,bundle:true,format:'iife'})
const html='<!doctype html><link rel="icon" href="data:,"><style>*{margin:0}html,body,canvas{width:100%;height:100%;display:block}body{background:radial-gradient(circle at 8% 12%,#668790 4%,#354955 50%,#182534 100%)}</style><canvas></canvas><script src="/portrait.js"></script>'
const server=createServer(async(req,res)=>{
  const f=req.url
  if(f==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return}
  if(f==='/portrait.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(outputFiles[0].text);return}
  if(!/^\/(portrait\.(vert|frag)|out\/(head\.bin|skin\.png|detail\.png))$/.test(f)){res.writeHead(404);res.end();return}
  const contentType=f.endsWith('.png')?'image/png':f.endsWith('.bin')?'application/octet-stream':'text/plain'
  try{
    const stage=cfg.STUDIO==='1'?'/studio/':'/'
    const pathPrefix=Number(cfg.PACKED)?stage+'public/cast/'+active+'/':
       cfg.STUDIO==='1'?'/studio/'+active+'/':active==='12'?'/out/':'/out/'+active+'/'
    let asset=f.replace('/out/',pathPrefix)
    if(Number(cfg.PACKED))asset=asset.replace('head.bin','face.bin')
    const b=await readFile(path.resolve('.'+asset))
    res.writeHead(200,{'Content-Type':contentType,'Content-Length':b.length,'Cache-Control':'no-store'})
    res.end(b)
  }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/'
let cleanup
try{
  const {page,snap,close,errors,warnings}=await testBrowser({width,height,dev:false,url,flags:['--renderer-process-limit=1']})
  cleanup=close
  page.setDefaultTimeout(480000)
  let loaded=null
  const shots=JSON.parse(cfg.SHOTS||'[{"name":"web"}]')
  for(const s of shots){
    active=String(Number(s.style??active))
    if(!/^\d+$/.test(active))throw Error('Invalid character slot')
    if(active!==loaded){
      // A new document retires buffers, shaders and textures from the previous face.
      await page.goto(url)
      const stats=await page.evaluate(opt=>window.start(opt),{width:Math.round(width*scale),height:Math.round(height*scale),opaque:!!Number(cfg.CANVAS||0),early:!!Number(cfg.EARLY||0),fast:!!Number(cfg.FAST||0),packed:!!Number(cfg.PACKED||0)})
      console.log('style',active,stats)
      loaded=active
    }
    await page.evaluate(s=>window.draw(s),s)
    await snap(s.name)
    console.log(s.name)
  }
  console.log('errors',errors.length,'warnings',warnings.length,warnings[0]?.slice(0,200))
  if(errors.length)process.exitCode=1
}finally{if(cleanup)await cleanup(); server.close()}
