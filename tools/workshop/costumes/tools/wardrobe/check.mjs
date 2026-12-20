// Check a round-trip against the real uncompressed game mesh layout.
// Optional local views use exactly the same mesh bytes as the renderer.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const root=path.resolve(process.env.TITAN_ROOT||'.')
const from=name=>import(pathToFileURL(path.resolve(root,'src',name)).href)
const {Mesh,STRIDE}=await from('core/mesh.js')
const {cinematicCostume}=await from('assets/people-tailored.js')
const {STYLES}=await from('assets/people.js')
const {applyFitting}=await from('assets/people-fitting.js')
const source=path.resolve(process.argv[2]||'.cache/tailor/out')
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const sum=(a,b,c)=>[a[0]+b[0]+c[0],a[1]+b[1]+c[1],a[2]+b[2]+c[2]]
const words=(...items)=>Buffer.from(new Uint32Array(items).buffer)
const styles=process.argv.slice(3).map(Number)
for(const style of styles.length?styles:[0,5,6,7,8,9,10,11,12,14]){
  const parts=[]
  cinematicCostume(id=>{
    const mesh=new Mesh()
    parts.push({id,mesh})
    return mesh
  },STYLES[style],style)
  const data=await fs.readFile(path.join(source,style+'.bin'))
  const serialize=()=>{
    const result=[words(parts.length,STYLES[style].accent,STRIDE)]
    for(const {id,mesh:m} of parts){
      const label=Buffer.alloc(16)
      label.write(id)
      result.push(label,words(m.count,m.length),Buffer.from(m.b.slice(0,m.count*STRIDE)),
        Buffer.from(m.indices.slice(0,m.length).buffer))
    }
    return Buffer.concat(result)
  }
  const initial=serialize()
  const changed=Buffer.from(data)
  changed[73]^=0x40
  for(const sample of [null,undefined,new Uint8Array(0),data.subarray(0,8),
    changed,data.subarray(0,40),data.subarray(0,-1),new Uint8Array(1048577)]){
    assert.equal(applyFitting(parts,style,sample),false)
  }
  assert.equal(applyFitting(parts,255,data),false)
  assert.equal(applyFitting(parts.slice(0,1),style,data),false)
  assert.ok(initial.equals(serialize()),'Partial mutation on a malformed fitting')
  const baseCount=parts[0].mesh.count
  const start=performance.now(),cpu=process.cpuUsage()
  assert.equal(applyFitting(parts,style,data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)),true)
  const stamp=process.cpuUsage(cpu).user/1000,duration=performance.now()-start
  assert.equal(applyFitting(parts,style,data),false,'Double application must be refused')
  const packed=serialize()
  assert.ok(!initial.equals(packed))
  let vertices=0,triangles=0,degenerate=0,inverted=0,facesBack=0
  for(const {id,mesh:m} of parts){
    const p=[],n=[]
    vertices+=m.count
    triangles+=m.length/3
    for(let i=0;i<m.count;i++){
      const point=m.f.subarray(i*7,i*7+3),normal=m.n.subarray(i*28+12,i*28+15)
      assert.ok(point.every(Number.isFinite)&&Math.hypot(...normal)>120,id)
      p.push(point)
      n.push(normal)
    }
    for(let j=0;j<m.length;j+=3){
      const [a,b,c]=m.indices.subarray(j,j+3)
      assert.ok(Math.max(a,b,c)<m.count)
      const normal=cross(sub(p[b],p[a]),sub(p[c],p[a]))
      const average=sum(n[a],n[b],n[c])
      if(dot(normal,normal)<1.e-24)degenerate++
      if(dot(normal,average)<-1.e-10){
        if(inverted<5)console.log(id,'orientation',j/3,a,b,c,'added',a>=baseCount,'mm²',Math.hypot(...normal)*5e5)
        inverted++
        if(Math.hypot(...normal)>1.e-5)facesBack++
      }
    }
  }
  console.log({style,bytes:data.length,vertices,triangles,degenerate,inverted,facesBack,
    elapsedMS:+duration.toFixed(2),cpuMS:+stamp.toFixed(2)})
  if(process.env.MESH_DIR){
    await fs.mkdir(process.env.MESH_DIR,{recursive:true})
    await fs.writeFile(path.resolve(process.env.MESH_DIR,style+'.mesh'),packed)
  }
  assert.equal(degenerate,0)
  assert.equal(inverted,0)
  assert.equal(facesBack,0)
}

