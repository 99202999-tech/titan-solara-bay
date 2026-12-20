// Verify packed files and optionally exercise the channel contract inside a
// real Chrome worker. The browser only sees the local WebPs listed below.
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root=path.dirname(fileURLToPath(import.meta.url))
const folder=path.resolve(root,'../../public/surfaces/photo')
const json=async name=>JSON.parse(await readFile(path.join(root,name),'utf8'))
const layers=await json('photo-layers.json'),sources=await json('polyhaven-sources.json')
const limits={512:3000000,1024:9000000,2048:28000000}
const files=new Map()
assert.equal(layers.length,13)
assert.equal(layers.length,sources.length)
for(const [size,budget] of Object.entries(limits)){
  let bytes=0,max=0
  for(const [index,entry] of layers.entries()){
    const source=sources[index]
    assert.equal(entry.id,source.id)
    assert.equal(entry.index,index)
    assert.equal(entry.meters,source.meters)
    for(const [part,n] of [['c',1],['n',2],['p',3]]){
      const key=size+'/'+entry.id+'-'+part+'.webp',file=path.join(folder,key)
      const data=await readFile(file),rec=entry.levels[size][part]
      assert.equal(data.toString('ascii',8,16),'WEBPVP8 ',key+' must be plain VP8 without alpha')
      assert.equal(createHash('sha256').update(data).digest('hex'),rec.sha256,key)
      assert.equal(data.length,rec.bytes)
      assert.equal(data.readUInt16LE(26)&16383,rec.width)
      assert.equal(data.readUInt16LE(28)&16383,rec.height)
      assert.equal(rec.height,n*rec.width)
      assert.deepEqual([rec.width,rec.quality],source.recipes[size][part])
      files.set(key,file)
      bytes+=data.length
      max=Math.max(max,data.length)
    }
  }
  console.log(size,layers.length*3,'WebPs,',bytes,'bytes, largest',max)
  assert.ok(bytes<budget&&max<2730000)
}

// Source image coordinates are top down. Draw one whole square at a time.
// The first layer of each level uses the full worker buffer size. The
// others use smaller readbacks to keep the check inexpensive on mobile.
async function unpack({src,level,side}){
  const base=new Uint8ClampedArray(side*side*4),detail=new Uint8ClampedArray(base.length)
  const canvas=new OffscreenCanvas(side,side),ctx=canvas.getContext('2d',{willReadFrequently:true})
  const channels={c:[[base,0]],n:[[detail,0],[detail,1]],p:[[base,3],[detail,3],[detail,2]]}
  for(const [suffix,planes] of Object.entries(channels)){
    const response=await fetch(src+'-'+suffix+'.webp')
    if(!response.ok)throw Error('Missing local WebP')
    const texture=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
    try{
      const w=texture.width
      if(texture.height!==planes.length*w)throw Error('Unexpected plane count')
      for(const [j,[target,channel]] of planes.entries()){
        ctx.drawImage(texture,0,j*w,w,w,0,0,side,side)
        const data=ctx.getImageData(0,0,side,side).data
        if(suffix==='c')base.set(data)
        else for(let p=0;p<base.length;p+=4)target[p+channel]=data[p]
      }
    }finally{texture.close()}
  }
  const mean=[0,0,0,0,0,0,0,0]
  for(let i=0;i<base.length;i+=4)for(let k=0;k<4;k++){
    mean[k]+=base[i+k]
    mean[k+4]+=detail[i+k]
  }
  return mean.map(v=>v/(side*side*255))
}

if(process.argv.includes('--chrome')){
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,
    args:['--disable-gpu','--num-raster-threads=1','--disable-background-networking']})
  try{
    const page=await browser.newPage()
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),resource=files.get(url.pathname.slice(1))
      if(url.origin!=='https://surfaces.test')return route.abort()
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
      return resource?route.fulfill({path:resource,contentType:'image/webp'}):route.abort()
    })
    await page.goto('https://surfaces.test')
    const code='const unpack='+unpack.toString()+';onmessage=async e=>{try{postMessage(await unpack(e.data))}catch(x){postMessage(String(x))}}'
    await page.evaluate(code=>{
      window.checker=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
    },code)
    let worst=0
    for(const level of Object.keys(limits))for(const entry of layers){
      const src='https://surfaces.test/'+level+'/'+entry.id
      const values=await page.evaluate(opts=>new Promise((resolve,reject)=>{
        checker.onmessage=e=>Array.isArray(e.data)?resolve(e.data):reject(Error(e.data))
        checker.onerror=e=>reject(Error(e.message))
        checker.postMessage(opts)
      }),{src,level,side:entry.index===0?Number(level):160})
      const {srgb,height,nxy,ao,roughness}=entry.mean
      const expected=[...srgb,height,...nxy,ao,roughness]
      const delta=Math.max(...values.map((v,i)=>Math.abs(v-expected[i])))
      worst=Math.max(worst,delta)
      assert.ok(delta<.055,entry.id+' '+level+' unexpected channel means '+values.join(','))
    }
    console.log('Chrome',browser.version(),files.size,'files decoded. Maximum channel mean delta',worst.toFixed(5))
  }finally{await browser.close()}
}
