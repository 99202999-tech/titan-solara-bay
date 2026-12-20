// Optional offline measurement of the actual streamed game geometry.
// Build the accompanying contact.cpp once with a C++17 compiler.
import fs from 'node:fs/promises'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const root=path.resolve(process.env.TITAN_ROOT||'.')
const from=name=>import(pathToFileURL(path.resolve(root,'src',name)).href)
const {Mesh}=await from('core/mesh.js')
const {pose,aimGaze,STYLES}=await from('assets/people.js')
const {cinematicCostume,costumePose}=await from('assets/people-tailored.js')
const {applyFitting}=await from('assets/people-fitting.js')
const {decodeFace}=await from('assets/face-format.js')
const binary=path.resolve(process.argv[2]||'.cache/tailor/contact')
const heads=path.resolve(process.env.TITAN_HEADS||'public/cast')
const garments=path.resolve(process.env.TITAN_WARDROBE||'public/wardrobe')
const styles=process.argv.slice(3).map(Number)
if(!styles.length)styles.push(0,12,9)

function* rehearsal(style){
  const frames={}
  for(const action of ['listen','talk','reach']){
    for(const [name,target] of [['still',[0,1.595,-1]],['sideL',[.88,1.628,-.146]],['sideR',[-.88,1.628,-.146]],
      ['down',[.12,1.02,-.422]],['up',[.32,2.38,-.633]],['reach',[.164,1.19,-.617]],['lowL',[.62,.45,-.12]],
      ['lowR',[-.62,.45,-.12]],['hiL',[.62,2.95,-.12]],['hiR',[-.62,2.95,-.12]]]){
      for(let i=0;i<11;i++){
        const phase=(action==='reach'?1:Math.PI*2)*i/10,speed=i%2?1:-1
        pose(style,-1,action,phase,speed,frames,undefined,.31,action==='talk'?1:0)
        aimGaze(style,frames,target)
        costumePose(frames,action,phase,speed,action==='talk'?1:0)
        yield {frames,description:action+'/'+name+'/'+i}
      }
    }
  }
}

function local(a,b){
  const m=[]
  for(let j=0;j<16;j+=4){
    const x=b[j]-(j===12?a[12]:0),y=b[j+1]-(j===12?a[13]:0),z=b[j+2]-(j===12?a[14]:0)
    for(let i=0;i<12;i+=4)m.push((j===12?1000:1)*(x*a[i]+y*a[i+1]+z*a[i+2]))
  }
  return m
}

function boundary(v,t){
  // Join coincident UV-seam positions in quantised head-local space and
  // retain only the single-use skin edges below the jaw.
  const key=new Map(),edges=new Map(),ids=new Map(),out=new Set(),n=v.length/40
  for(let i=0;i<n;i++){
    const p=i*40
    if(v[p+11]!==0||v[p+1]>4)continue
    const name=v[p]+','+v[p+1]+','+v[p+2]
    if(!key.has(name))key.set(name,i)
    ids.set(i,key.get(name))
  }
  for(let j=0;j<t.length;j+=3)for(let k=0;k<3;k++){
    const a=ids.get(t[j+k]),b=ids.get(t[j+(k+1)%3])
    if(a==null||b==null||a===b)continue
    const tag=Math.min(a,b)*n+Math.max(a,b)
    edges.set(tag,(edges.get(tag)||0)+1)
  }
  for(const [tag,count] of edges)if(count===1){
    for(const i of [Math.floor(tag/n),tag%n])if(v[40*i+1]<-21)out.add(i)
  }
  assert.ok(out.size>=40,'No open throat found')
  return Uint32Array.from(out)
}

const view=data=>Buffer.from(data.buffer,data.byteOffset,data.byteLength)
for(const style of styles){
  const face=await fs.readFile(path.join(heads,String(style),'face.bin'))
  const {vertices:v,indices:t}=await decodeFace(Uint8Array.from(face).buffer)
  const parts=[],meshes={}
  cinematicCostume(id=>{
    const mesh=meshes[id]=new Mesh()
    parts.push({id,mesh})
    return mesh
  },STYLES[style],style)
  if(!process.env.TITAN_BASIC){
    const update=await fs.readFile(path.join(garments,style+'.bin'))
    assert.ok(applyFitting(parts,style,update),'Fitting rejected for '+style)
  }
  const descriptions=[],matrices=[]
  for(const {frames,description} of rehearsal(style)){
    descriptions.push(description)
    matrices.push(...local(frames.body,frames.head),...local(frames.nape,frames.head))
  }
  const {body,nape}=meshes
  const tris=[],neck=[]
  for(let j=0;j<body.length;j+=3){
    const ids=body.indices.subarray(j,j+3)
    if(ids.every(i=>body.f[7*i+1]<.465))continue
    for(const i of ids)for(let k=0;k<3;k++)tris.push(body.f[7*i+k]*1000)
  }
  assert.equal(nape.count,44*49)
  for(let i=0;i<nape.count;i++)for(let k=0;k<3;k++)neck.push(nape.f[7*i+k]*1000)
  const rim=boundary(v,t)
  const header=new Uint32Array([v.length/40,t.length/3,descriptions.length,tris.length/9,rim.length])
  const data=Buffer.concat([header,v,t,new Float32Array(matrices),new Float32Array(tris),new Float32Array(neck),rim].map(view))
  const run=spawnSync(binary,[],{input:data,encoding:'utf8'})
  if(run.error)throw run.error
  if(run.status!==0)throw Error(run.stderr||'Measurement failed')
  assert.ok(run.stdout.includes('overlap-3 ')&&run.stdout.includes('jaw-3 '),'Incomplete pose sweep')
  console.log('Wardrobe slot',style,'with',rim.length,'boundary samples per pose')
  for(const line of run.stdout.trim().split('\n')){
    const [part,mm,idx,n,total,point]=line.split(' ')
    const label=part.startsWith('overlap-')?'outside':'contacts'
    assert.ok(Number.isFinite(Number(mm))&&descriptions[Number(idx)]&&Number(total)>0,part)
    console.log(part,mm,'mm',descriptions[Number(idx)],n+'/'+total,label,point)
    if(Number(n)>0)process.exitCode=1
  }
}

