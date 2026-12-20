// Static inspection of the deployable heads. Does not require Blender or the
// uncompressed intermediate, so the same test can also run after --compact.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,readdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {decodeFace} from './src/assets/face-format.js'

const options=process.argv.slice(2)
const root=resolve(process.env.TITAN_FACE_DIR||'studio/public/cast')
const slots=options.filter(value=>value!=='--json')
if(!slots.length){
  for(const entry of await readdir(root,{withFileTypes:true})){
    if(entry.isDirectory()&&/^\d{1,2}$/.test(entry.name))slots.push(entry.name)
  }
}
slots.sort((a,b)=>a-b)
assert.ok(slots.length>0,'Expected at least one compressed cast member')
const hashes=new Set(),recipes=new Set()
const digest=b=>createHash('sha256').update(b).digest('hex')

function atlas(file){
  assert.equal(file.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(file.subarray(12,16).toString('ascii'),'IHDR')
  assert.equal(file[24],8,'Texture channels must have 8-bit precision')
  assert.equal(file[25],6,'Each map stores four channels')
  const width=file.readUInt32BE(16),height=file.readUInt32BE(20)
  assert.ok(width>0&&height===width*2,'Invalid dimensions')
  return [width,height]
}

async function inspect(slot){
  assert.match(slot,/^\d{1,2}$/)
  const [binary,skin,detail]=await Promise.all(
    ['face.bin','skin.png','detail.png'].map(file=>readFile(join(root,slot,file))))
  const [width,height]=atlas(skin)
  assert.deepEqual(atlas(detail),[width,height])
  for(const b of [binary,skin,detail])assert.ok(b.byteLength>0&&b.byteLength<=2730000)
  const sha=digest(binary)
  assert.ok(!hashes.has(sha),'Unexpected duplicate face for '+slot)
  hashes.add(sha)
  const {vertices:v,indices:t,solid}=await decodeFace(
    binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength))
  const count=v.length/40
  const types=new Uint8Array(count),numbers=new Uint32Array(10)
  const expression=new Float32Array(6)
  const identity=createHash('sha256')
  const bytes=Buffer.from(v.buffer,v.byteOffset,v.byteLength)
  let min=Infinity,max=-Infinity,skinNormals=0,left=0,right=0,rough=0,weave=0
  for(let i=0;i<count;i++){
    const j=i*40
    for(let k=j;k<j+40;k++)assert.ok(Number.isFinite(v[k]))
    const kind=v[j+11]
    assert.ok(Number.isInteger(kind)&&kind>=0&&kind<=9)
    types[i]=kind
    numbers[kind]++
    min=Math.min(min,v[j+1])
    max=Math.max(max,v[j+1])
    if(kind===0){
      const size=Math.hypot(v[j+3],v[j+4],v[j+5])
      if(size>.97&&size<1.03)skinNormals++
      identity.update(bytes.subarray(j*4,j*4+12))
      for(let k=0;k<6;k++){
        const d=j+16+3*k
        expression[k]=Math.max(expression[k],Math.hypot(v[d],v[d+1],v[d+2]))
      }
    }
    if(kind===1){
      if(v[j+15]<0)left++
      if(v[j+15]>0)right++
    }
    if(kind===9){
      if(v[j+12]>.0)rough++
      if(v[j+15]>.5)weave++
      for(let k=j+12;k<j+16;k++)assert.ok(v[k]>=0&&v[k]<=1)
    }
  }
  const key=identity.digest('hex')
  assert.ok(!recipes.has(key),'Duplicate head geometry for '+slot)
  recipes.add(key)
  assert.ok(numbers[0]>0&&skinNormals/numbers[0]>.99,'Unexpected skin normals')
  assert.ok(left>0&&left===right,'Eyes do not share the same sampling density')
  assert.ok(min<=-35&&min>=-95&&max>179&&max<256,'Unexpected head bounds')
  assert.equal(numbers[6],0,'Fitting jersey leaked into runtime')
  for(const k of [1,2,3,4,8])assert.ok(numbers[k]>0,'Missing material '+k)
  for(const d of expression)assert.ok(d>.05&&d<45,'Invalid expression excursion')
  for(let i=0;i<t.length;i+=3){
    const type=types[t[i]]
    assert.ok(type===types[t[i+1]]&&type===types[t[i+2]],'Mixed material on a triangle')
    assert.equal(type===7,i>=solid)
  }
  if(numbers[9]){
    assert.equal(rough,numbers[9],'Missing moulded or woven material parameters')
    if(slot==='5'||slot==='6')assert.equal(weave,numbers[9])
    if(slot==='8')assert.equal(weave,0)
  }
  return {
    slot:Number(slot),vertices:count,triangles:t.length/3,draws:solid===t.length?1:2,
    faceBytes:binary.length,skinBytes:skin.length,detailBytes:detail.length,
    rawMeshBytes:v.byteLength+t.byteLength,baseTextureBytes:width*height*8,
    atlas:[width,height],heightRangeMm:[+min.toFixed(2),+max.toFixed(2)],
    maxShapeTravelMm:Array.from(expression,d=>+d.toFixed(3)),surfaceVertices:rough,
    faceSha256:sha,skinSha256:digest(skin),detailSha256:digest(detail)
  }
}
const rows=[]
for(const slot of slots)rows.push(await inspect(slot))
if(options.includes('--json'))console.log(JSON.stringify(rows,null,2))
else{
  console.table(rows.map(({slot,vertices,triangles,faceBytes,skinBytes,detailBytes,surfaceVertices})=>
      ({slot,vertices,triangles,faceBytes,skinBytes,detailBytes,surfaceVertices})))
  console.log('Verified',rows.length,'distinct compressed cast members.')
}
