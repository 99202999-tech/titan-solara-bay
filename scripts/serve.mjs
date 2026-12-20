import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
const root=path.resolve('dist')
const types={'.glb':'model/gltf-binary','.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'text/javascript;charset=utf-8','.jpg':'image/jpeg','.json':'application/json','.bin':'application/octet-stream','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.ogg':'audio/ogg','.woff2':'font/woff2','.txt':'text/plain;charset=utf-8','.zip':'application/zip'}
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost')
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname))
    if(!file.startsWith(root+path.sep))throw Error()
    const bytes=await readFile(file)
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Content-Length':bytes.length})
    res.end(bytes)
  }catch{res.writeHead(404);res.end('Niet gevonden')}
}).listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('TITAN ready'))
