import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {decodeFace} from '../../src/assets/face-format.js'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const [id='12',stage='out']=process.argv.slice(2)
const base=process.env.STUDIO==='1'?'./studio':'./'
const bytes=await readFile(base+'/public/cast/'+id+'/face.bin')
const input=await readFile(join(stage,'head.bin'))
const raw=gunzipSync(bytes)
const nv=input.readUInt32LE(0)
const nt=input.readUInt32LE(4)
const src=new Float32Array(input.buffer,input.byteOffset+8,nv*40)
const tri=new Uint32Array(input.buffer,input.byteOffset+8+src.byteLength,nt*3)
const start=performance.now()
const {vertices,indices,solid}=await decodeFace(Uint8Array.from(bytes).buffer)
console.log('TFC1',id,bytes.byteLength,'bytes',vertices.length/40,'vertices',indices.length/3,'triangles',solid,'solid indices',Math.round(performance.now()-start),'ms (single local decode)')
const remap=new Int32Array(nv)
let j=0
for(let i=0;i<tri.length;i++){
  const k=tri[i]
  if(src[k*40+11]===6)continue
  assert.ok(j<indices.length)
  if(!remap[k])remap[k]=indices[j]+1
  assert.equal(remap[k]-1,indices[j])
  assert.equal(vertices[indices[j]*40+11]===7,j>=solid)
  j++
}
assert.equal(j,indices.length)
const errs=new Float64Array(40)
for(let i=0;i<nv;i++)if(remap[i]){
  const offset=(remap[i]-1)*40
  for(let k=0;k<40;k++){
    if((k===6||k===7)&&src[i*40+11]!==0)continue
    const err=Math.abs(vertices[offset+k]-src[i*40+k])
    errs[k]=Math.max(err,errs[k])
  }
}
const max=(i,k)=>+Math.max(...errs.slice(i,k)).toFixed(7)
console.log('worst-case deviations', {posMm:max(0,3),norm:max(3,6),uv:max(6,8),shade:max(8,16),shapeMm:max(16,34),normalShape:max(34,40)})
assert.ok(max(0,3)<.004&&max(3,6)<.004&&max(6,8)<.00001&&max(8,16)<.005&&max(16,34)<.084&&max(34,40)<.009)
const inflated=Uint8Array.from(raw).buffer
const copy=await decodeFace(inflated)
assert.deepEqual(copy.indices,indices)
assert.deepEqual(copy.vertices,vertices)
await assert.rejects(decodeFace(inflated.slice(1)))
await assert.rejects(decodeFace(new ArrayBuffer(16)))
const malicious=new DataView(inflated)
malicious.setUint32(4,0x7fffffff,true)
await assert.rejects(decodeFace(inflated))
console.log('all checks passed')
