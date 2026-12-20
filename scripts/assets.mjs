// Describe static files in a Pages Direct Upload bundle without credentials.
import {readdir,readFile,stat} from 'node:fs/promises'
import path from 'node:path'
import {blake3} from '@noble/hashes/blake3.js'
const mime={glb:'model/gltf-binary',html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',ogg:'audio/ogg',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',png:'image/png',zip:'application/zip',txt:'text/plain; charset=utf-8',md:'text/markdown; charset=utf-8'}
const root=process.argv[2]||'dist',assets=[]
for(const file of (await readdir(root,{recursive:true})).sort()){
 if(file.endsWith('-4096.webp'))continue
 if(file.startsWith('_')||file.startsWith('.')||file.includes('/.'))continue
 const local=path.join(root,file)
 if(!(await stat(local)).isFile())continue
 const buf=await readFile(local),extension=path.extname(file).slice(1)
 if(buf.length>25*1024*1024)throw Error('Asset too large '+file)
 const key=Buffer.from(blake3(Buffer.from(buf.toString('base64')+extension))).toString('hex').slice(0,32)
 assets.push({file:'/'+file,key,metadata:{contentType:mime[extension]||'application/octet-stream'},size:buf.length})
}
console.log(JSON.stringify(assets))
