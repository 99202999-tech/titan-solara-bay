import test from 'node:test'
import assert from 'node:assert/strict'
import {vec4} from 'gl-matrix'
import {LocalProbe,directions,probeSize} from '../src/render/probe.js'
import {PRESETS} from '../src/core/config.js'
import {Mesh,STRIDE} from '../src/core/mesh.js'
import {cockpit,VEHICLES} from '../src/assets/vehicles.js'

const buf=()=>new Float32Array(4)
const block=()=>({vp:new Float32Array(16),data:buf(),params:buf(),misc:buf(),eye:buf(),sun:buf(),rear:buf(),localProbe:buf()})
const v={x:22,z:87,y:5,bounce:.011,dir:Math.PI*.5}

test('Each cube camera targets its own axis in the correct framebuffer half and covers shared edges',()=>{
  const probe=new LocalProbe(block),u=block()
  probe.begin(u,v,128,false)
  assert.equal(probe.faces.length,6)
  assert.equal(probe.visible(v.x,v.y+1.21,v.z,3),1008)
  for(const [i,d] of directions.entries()){
    const origin=Array.from(u.localProbe).slice(0,3)
    const p=d.map((val,k)=>val*10+origin[k])
    const face=probe.faces[i]
    assert.equal(probe.visible(...p,.4),face.flag)
    const q=vec4.transformMat4([],p.concat(1),face.u.vp)
    assert.ok(Math.abs(q[0])<.001&&Math.abs(q[1])<.001&&q[3]>0)
    if(d[1]===0){
       p[1]+=2
       assert.ok(vec4.transformMat4([],p.concat(1),face.u.vp)[1]<0)
    }
  }
  assert.equal(probe.visible(v.x+77,v.y+1.21,v.z-77,.04),16|512)
  assert.equal(probe.visible(v.x+270,v.y,v.z,1),0)
})
test('Lower profiles never request cube passes, cuts fully refresh and moving views reuse face buffers',()=>{
  for(const [name,settings] of Object.entries(PRESETS)){
    const probe=new LocalProbe(block),u=block()
    const size=probeSize(settings.probe)
    assert.equal(Boolean(size),!['Potato','Low','Medium'].includes(name))
    probe.begin(u,v,size,true)
    assert.equal(probe.faces.length,size?6:0)
    const buffers=probe.faces.slice()
    let scheduled=0,back=0
    for(let i=0;i<36;i++){
       probe.begin(u,{...v,x:22+i*.2},size,true)
       assert.equal(probe.faces.length,!size?0:size<256?1:size<384?2:3)
       for(const face of probe.faces)assert.equal(buffers[face.id],face)
       scheduled|=probe.mask
       if(probe.mask&32)back++
    }
    assert.equal(scheduled,size?1008:0)
    if(size)assert.ok(back>=12)
    probe.begin(u,{...v,x:350},size,false)
    assert.equal(probe.faces.length,size?6:0)
    probe.begin(u,null,size,false)
    assert.equal(probe.mask,0)
    assert.equal(u.localProbe[3],0)
  }
  assert.equal(probeSize(8192),0)
})
test('All car and truck cockpits retain three separate mirror UV regions',()=>{
  for(const [key,spec] of Object.entries(VEHICLES)){
    if(!['car','truck'].includes(spec.kind))continue
    const m=new Mesh()
    cockpit(m,key)
    const ids=new Set()
    for(let i=0;i<m.count;i++){
      const mat=m.b[i*STRIDE+19]
      if(mat<37||mat>39)continue
      ids.add(mat)
      for(const uv of [m.f[i*7+5],m.f[i*7+6]])assert.ok(uv>-.001&&uv<1.001)
    }
    assert.deepEqual([...ids].sort(),[37,38,39],key)
  }
})

