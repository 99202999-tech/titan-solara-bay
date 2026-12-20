// TITAN • stand-alone validation of the two Blender vegetation packs.
// From the repository root run node tools/blender/check-forest.mjs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh} from '../../src/core/mesh.js'
import {plant,FLORA} from '../../src/assets/flora.js'
import {readPalms,readForest,nursery} from '../../src/assets/palm-pack.js'

const binary=name=>readFileSync(new URL('../../public/models/'+name+'.bin',import.meta.url))
const coastal=binary('palms'),mountain=binary('forest')
const packs=[readPalms(coastal),readForest(mountain)]
const families=[['fan','palm'],['pine','cypress','oak','bloom']]
const cache=new Map()
const mock={get(id,make){
  if(!cache.has(id)){
    const mesh=new Mesh()
    make(mesh)
    cache.set(id,mesh)
  }
  return cache.get(id)
}}

function leafSlot(u,v){
  assert.ok(u>0&&u<1&&v>0&&v<1,'leaf outside atlas')
  if(u<.5){
    assert.ok(v<.5)
    return v<.25?'fanA':'fanB'
  }
  if(v<.5)return v<.25?'featherA':v<.375?'featherB':'evergreen'
  if(v>=.75)return u<.75?'shrub':'oak'
  assert.ok(u<.75,'leaf on bark tile')
  return u<.625?'skirt':v<.625?'fruit':'flower'
}

function validate(mesh,key,hardwood){
  assert.equal(mesh.leafMask,true)
  const {f,b,n,indices,count,length}=mesh
  const shape=FLORA[key]
  assert.ok(count>0&&count<65536&&length&&length%3===0)
  let min=Infinity,top=-Infinity,radius=0
  const slots=[]
  for(let i=0;i<count;i++){
    const s=i*7,j=i*28
    const x=f[s],y=f[s+1],z=f[s+2],u=f[s+5],v=f[s+6],kind=b[j+19]
    assert.ok([x,y,z,u,v].every(Number.isFinite))
    const normal=Math.hypot(n[j+12],n[j+13],n[j+14])/127
    assert.ok(normal>.96&&normal<1.04,'invalid normal')
    if(kind===34)slots.push(leafSlot(u,v))
    else{
      assert.ok(kind===16||kind===35,'unexpected surface')
      if(kind===35)assert.equal(u>3,hardwood,'wrong bark tile')
      slots.push(kind)
    }
    radius=Math.max(radius,Math.hypot(x,z))
    min=Math.min(min,y)
    top=Math.max(top,y)
  }
  assert.ok(min<0&&top<=shape.height&&radius<=shape.radius,key+' violates world bounds')
  if(key!=='cypress')assert.equal(slots.includes('evergreen'),key==='pine')
  assert.equal(slots.includes('featherB'),key==='palm')
  for(let i=0;i<length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    assert.ok(a<count&&b<count&&c<count)
    assert.equal(slots[a],slots[b],'mixed atlas slots')
    assert.equal(slots[a],slots[c],'mixed atlas slots')
    const edge=(p,offset)=>f[p*7+offset]-f[a*7+offset]
    const x=edge(b,0),y=edge(b,1),z=edge(b,2),u=edge(c,0),v=edge(c,1),w=edge(c,2)
    assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>2e-8,'collapsed triangle')
    if(slots[a]!==16){
      assert.ok(Math.abs(edge(b,5)*edge(c,6)-edge(b,6)*edge(c,5))>1e-9,'collapsed UVs')
    }
  }
}

for(const [group,keys] of families.entries())for(const key of keys){
  for(let variant=0;variant<3;variant++){
    let count=Infinity
    for(let lod=0;lod<3;lod++){
      const args=[mock,key,lod,variant]
      const model=packs[group].model(...args)
      assert.equal(model,packs[group].model(mock,key,lod,variant+3))
      validate(model,key,group===1)
      assert.ok(model.length<count,key+' LOD must reduce triangles')
      count=model.length
      if(key==='palm'){
        const m=plant(new Mesh(),key,lod,variant)
        for(let i=0;i<m.count;i++)if(m.b[i*28+19]===34){
          assert.notEqual(leafSlot(m.f[i*7+5],m.f[i*7+6]),'evergreen','outdated palm fallback')
        }
      }
    }
  }
}
assert.equal(cache.size,54)
assert.throws(()=>readPalms(mountain))
assert.throws(()=>readForest(coastal))
for(const [bytes,reader] of [[coastal,readPalms],[mountain,readForest]]){
  assert.throws(()=>reader(bytes.subarray(0,-1)))
  const overflow=Buffer.from(bytes)
  overflow.writeUInt16LE(65535,bytes.length-2)
  assert.throws(()=>reader(overflow))
}

const original=globalThis.fetch
try{
  for(const first of [0,1])for(const fail of [false,true]){
    const queue=[]
    const ctrl=new AbortController()
    globalThis.fetch=(url,{signal})=>new Promise((resolve,reject)=>{
      assert.equal(signal,ctrl.signal)
      const id=url.endsWith('palms.bin')?0:1
      signal.addEventListener('abort',()=>reject(new Error('aborted')))
      queue[id]=()=>resolve(new Response(id?mountain:coastal))
    })
    const both=nursery(ctrl.signal)
    const ready=[both.palmLoad,both.forestLoad]
    const read=i=>both.model(mock,families[i][0],0,0)
    assert.equal(both.bytes,0)
    queue[first]()
    await ready[first]
    const tree=read(first)
    assert.ok(tree?.leafMask)
    assert.ok(!read(1-first))
    if(fail)ctrl.abort()
    else queue[1-first]()
    await Promise.all(ready)
    assert.equal(tree,read(first))
    assert.equal(Boolean(read(1-first)),!fail)
    assert.equal(both.bytes,fail?packs[first].bytes:coastal.length+mountain.length)
    assert.ok(!both.model(mock,'rock',0,0))
  }
}finally{globalThis.fetch=original}
assert.equal(cache.size,54)
console.log('Validated 54 Blender trees, atlas slots, mask flags, cache reuse and independent loading.')


