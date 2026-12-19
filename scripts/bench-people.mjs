// Run with node scripts/bench-people.mjs in the source checkout.
// Measures CPU pose construction only. It never submits a GPU draw call.
import assert from 'node:assert/strict'
import {Mesh, STRIDE} from '../src/core/mesh.js'
import {TAU, apply} from '../src/core/math.js'
import {STYLES, pose, person} from '../src/assets/people.js'

const actions=['idle','walk','run','panic','jump','fall','sit','moto','tread','swim',
  'dance','wave','cheer','clap','salute','look','rest']
const links=[['arm','fore',.301],['fore','hand',.259],['thigh','shin',.432],['shin','foot',.429]]
const levels=[0,1,2], samples=120
const triangles=levels.map(()=>[])
let bytes=0,poses=0,matrices=0,maxJointGap=0,maxDeterminantError=0
for(const style of STYLES.keys())for(const lod of levels){
  const parts=person(new Mesh(),style,lod)
  triangles[lod].push(parts.reduce((sum,p)=>sum+p.mesh.length/3,0))
  for(const {mesh:m} of parts)bytes+=m.count*STRIDE+m.length*(m.count<65536?2:4)
  const out={}
  for(const action of actions)for(let i=0;i<samples;i++){
    const q=pose(style,lod,action,TAU*i/samples,1+i*.054,out)
    assert.equal(q,out)
    poses++
    for(const {id} of parts){
      const m=q[id]
      matrices++
      assert.ok(m.every(Number.isFinite))
      const det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5])
      maxDeterminantError=Math.max(maxDeterminantError,Math.abs(det-1))
    }
    if(!lod)for(const d of ['R','L'])for(const [a,b,len] of links){
      const end=apply(q[a+d],[0,-len,0])
      const error=Math.hypot(...end.map((v,j)=>v-q[b+d][j+12]))
      maxJointGap=Math.max(maxJointGap,error)
    }
  }
}

assert.ok(maxDeterminantError<1e-5)
assert.ok(maxJointGap<1e-5)
console.log({node:process.version,samples,poses,matrices,maxJointGap,maxDeterminantError,bytes})

const count=30000
const report=levels.map(lod=>{
  const out={}
  function batch(n){
    let checksum=0
    for(let i=0;i<n;i++)checksum+=pose(i%STYLES.length,lod,'walk',i*.018,1.58,out).body[13]
    assert.ok(Number.isFinite(checksum))
  }
  batch(5000)
  const timings=[]
  for(let i=0;i<5;i++){
    const start=performance.now()
    batch(count)
    timings.push((performance.now()-start)*1000/count)
  }
  timings.sort((a,b)=>a-b)
  return {lod,minTriangles:Math.min(...triangles[lod]),maxTriangles:Math.max(...triangles[lod]),
    medianMicrosecondsPerWalkPose:Number(timings[2].toFixed(3))}
})
console.table(report)
