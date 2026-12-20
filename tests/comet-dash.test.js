import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readGLB} from '../src/core/glb.js'
import {Mesh,STRIDE} from '../src/core/mesh.js'
import {VEHICLES,cockpit,steeringRadius} from '../src/assets/vehicles.js'
import {steeringAngles} from '../src/assets/hands.js'
import {Models} from '../src/render/models.js'
import {transform} from '../src/core/math.js'

const src=readFileSync(new URL('../public/models/comet-dash.glb',import.meta.url))
const parts=Object.fromEntries(readGLB(src))
const {dash,wheel,needle,clockHand}=parts
const spec=VEHICLES.comet

// Probe along the positive Z axis through a chosen interval. Surfaces on
// either side of the interval are irrelevant to the mechanical clearance.
function intersects(mesh,x,y,z0,z1){
  const {f,indices,length}=mesh
  for(let i=0;i<length;i+=3){
    const a=indices[i]*7,b=indices[i+1]*7,c=indices[i+2]*7
    const px=x-f[a],py=y-f[a+1]
    const bx=f[b]-f[a],by=f[b+1]-f[a+1]
    const cx=f[c]-f[a],cy=f[c+1]-f[a+1]
    const det=bx*cy-cx*by
    if(Math.abs(det)<1e-12)continue
    const u=(px*cy-py*cx)/det,v=(py*bx-px*by)/det
    if(u<0||v<0||u+v>1)continue
    const z=(1-u-v)*f[a+2]+u*f[b+2]+v*f[c+2]
    if(z>z0&&z<z1)return true
  }
  return false
}

test('C12 cockpit fits the GLB and vertex budgets',()=>{
  assert.deepEqual(Object.keys(parts).sort(),['clockHand','dash','needle','wheel'])
  assert.ok(src.length<1000000)
  let bytes=0
  for(const p of Object.values(parts)){
    bytes+=p.count*STRIDE+p.length*2
    assert.ok(p.count<65536)
  }
  assert.ok(bytes<1100000)
  const ids=new Set()
  for(let i=0;i<dash.count;i++)ids.add(dash.b[i*STRIDE+19])
  for(const id of [2,4,6,10,11,13,14,15])assert.ok(ids.has(id))
})

test('C12 gauge pointers and the physical BRISA radio retain clearance',()=>{
  for(const [x,y,z] of [spec.gauge,spec.tach]){
    for(let i=0;i<=24;i++){
      const a=2.28-i*4.56/24
      const u=x-.062*Math.sin(a),v=y+.062*Math.cos(a)
      assert.equal(intersects(dash,u,v,z-.001,z+.023),false)
      assert.equal(intersects(dash,u,v,z-.021,z-.002),true)
    }
  }
  assert.equal(intersects(needle,0,.059,0,.004),true)
  for(const x of [-.14,0,.14])for(const y of [-.035,0,.035]){
    assert.equal(intersects(dash,.019+x,spec.driver[1]-.446+y,-.852,-.674),false)
  }
})

test('C12 clock stays clear of the console around the complete minute track',()=>{
  for(let i=0;i<60;i++){
    const a=2*Math.PI*i/60
    assert.equal(intersects(dash,.019+.023*Math.sin(a),.775+.023*Math.cos(a),-.7365,-.621),false)
  }
})

test('C12 rim matches both gloves and all three spokes have real apertures',()=>{
  const r=steeringRadius('comet')
  for(let j=0;j<32;j++){
    const a=(j+.37)*Math.PI/16
    assert.equal(intersects(wheel,r*Math.cos(a),r*Math.sin(a),-.023,.023),true)
  }
  for(const a of [-.244,Math.PI+.244,-Math.PI/2]){
    const sample=t=>intersects(wheel,.102*Math.cos(a)-t*Math.sin(a),.102*Math.sin(a)+t*Math.cos(a),-.02,.02)
    assert.equal(sample(0),false)
    for(const t of [-.012,.012])assert.equal(sample(t),true)
  }
})

test('C12 external dashboard leaves the stock mirror geometry and UVs intact',()=>{
  function panels(separate){
    const m=new Mesh()
    cockpit(m,'comet',separate)
    const mirrors=[]
    for(let i=0;i<m.count;i++){
      const slot=m.b[i*STRIDE+19]
      if(slot>=37&&slot<=39)mirrors.push([slot,...m.f.slice(i*7,i*7+3),...m.f.slice(i*7+5,i*7+7)])
    }
    for(let i=-8;i<=8;i++){
      assert.ok(intersects(m,i*.106,.758,-1.088,-1.053),'cowl gap under the wipers')
    }
    return mirrors
  }
  const upgraded=panels(true)
  assert.deepEqual([...new Set(upgraded.map(x=>x[0]))].sort(),[37,38,39])
  assert.deepEqual(upgraded,panels(false))
})

test('C12 hands, wheel, needles, lights and fallback survive dashboard loading',()=>{
  const calls=[],requests=[]
  const models=Object.create(Models.prototype)
  const ready={'comet-dash':parts,radio:{}}
  Object.assign(models,{
    get(id){return id},temp:transform(),child:transform(),time:0,clockHour:18.25,
    props:{loaded:new Map(),request(name){requests.push(name);return ready[name]},cockpit(){}},
    r:{cam:{eye:spec.driver},cfg:{detail:1},atmo:{night:0},batch:{instance(mesh,frame,flags,paint,accent,damage,brake,alpha,turn){
      calls.push({mesh,frame:Array.from(frame),brake,turn})
    }}}
  })
  const run=()=>{
    calls.length=0;requests.length=0
    models.car({key:'comet',x:0,y:0,z:0,speed:30,rpm:.68,steer:.6,brake:true,turn:-1},true,{style:0},true)
  }
  const find=name=>calls.find(x=>x.mesh===name)
  const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-6)
  run()
  assert.equal(find(dash).brake,1)
  assert.equal(find(dash).turn,-1)
  assert.ok(find('fp:hand:rim-1')&&find('fp:hand:rim1'))
  assert.ok(close(find(wheel).frame,transform(...steeringAngles('comet',.6))))
  const pointers=calls.filter(c=>c.mesh===needle)
  assert.equal(pointers.length,2)
  const hands=calls.filter(c=>c.mesh===clockHand)
  assert.equal(hands.length,2)
  assert.ok(close(hands[0].frame,transform(.019,.775,-.736,0,0,-18.25*Math.PI/6,.67)))
  assert.ok(close(hands[1].frame,transform(.019,.775,-.734,0,0,-Math.PI/2)))
  models.clockHour=.75
  run()
  assert.ok(close(calls.filter(c=>c.mesh===clockHand)[1].frame,transform(.019,.775,-.734,0,0,-1.5*Math.PI)))
  assert.ok(close(pointers[0].frame,transform(...spec.gauge,0,0,2.28-108/270*4.56)))
  assert.ok(close(pointers[1].frame,transform(...spec.tach,0,0,2.28-.68*4.56)))
  for(const name of ['comet-dash','radio']){
    const part=ready[name];delete ready[name]
    run()
    assert.ok(find('intcomet')&&find('steercomet')&&find('speed'))
    assert.equal(find(dash),undefined)
    ready[name]=part
  }
  models.r.cfg.detail=.68
  run()
  assert.ok(find('intcomet'))
  assert.ok(!requests.includes('comet-dash'))
})

