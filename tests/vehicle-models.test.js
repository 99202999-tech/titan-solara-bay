import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, STRIDE } from '../src/core/mesh.js'
import {
  VEHICLES, vehicle, wheel, rotor, accessory, cockpit, steering, speedNeedle,
  doorSpec, driverDoor
} from '../src/assets/vehicles.js'

const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// A ray through the road or horizon must pass through an open windshield,
// including when the renderer draws back faces.
function blocked(origin,dir,a,u,v) {
  const p = cross(dir,v)
  const det = dot(u,p)
  if (Math.abs(det) < 1e-10) return false
  const t = sub(origin,a)
  const x = dot(t,p)/det
  if (x<0 || x>1) return false
  const q = cross(t,u)
  const y = dot(dir,q)/det
  return y>=0 && x+y<=1 && dot(v,q)/det>.02
}

function inspect(source, label, view=null) {
  const mesh = new Mesh()
  source(mesh)
  const {vertices, indices} = mesh.freeze()
  const count = vertices.length / STRIDE
  assert.ok(count > 2, label+' should have vertices')
  assert.ok(indices.length > 0 && indices.length % 3 === 0, label+' triangle list')
  const data = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength)
  const points = []
  const slots = new Set()
  for (let i=0; i<vertices.length; i+=STRIDE) {
    const point = [0,4,8].map(j=>data.getFloat32(i+j,true))
    points.push(point)
    assert.ok(point.every(x=>Number.isFinite(x) && Math.abs(x) < 6), label+' position')
    const normal = [12,13,14].map(j=>data.getInt8(i+j)/127)
    assert.ok(Math.abs(Math.hypot(...normal)-1) < .02, label+' normal at '+i/STRIDE)
    slots.add(vertices[i+19])
  }
  for (let i=0; i<indices.length; i+=3) {
    const a=points[indices[i]], b=points[indices[i+1]], c=points[indices[i+2]]
    assert.ok(a && b && c, label+' index range')
    const u=sub(b,a)
    const v=sub(c,a)
    const area2=Math.hypot(...cross(u,v))
    if (view) for (const dir of view.rays)
      assert.ok(!blocked(view.origin,dir,a,u,v),label+' blocked windscreen at '+dir)
    assert.ok(area2>1e-8, label+' degenerate triangle '+i/3)
  }
  assert.ok([...slots].every(id=>id<=15),label+' material slot')
  return {triangles:indices.length/3,slots,lowest:Math.min(...points.map(p=>p[1]))}
}

test('vehicle catalogue includes every transport class',()=>{
  const kinds=Object.values(VEHICLES).map(v=>v.kind)
  assert.deepEqual(new Set(kinds),new Set(['car','truck','moto','boat','heli']))
  assert.ok(kinds.length>=12)
  inspect(speedNeedle,'instrument pointer')
})

function hitsPanel(mesh,origin,dir){
  const {indices,f,length}=mesh
  const point=i=>Array.from(f.subarray(7*indices[i],7*indices[i]+3))
  for(let i=0;i<length;i+=3){
    const a=point(i)
    if(blocked(origin,dir,a,sub(point(i+1),a),sub(point(i+2),a)))return true
  }
  return false
}

test('only four-wheeled vehicles expose the two hinged doors',()=>{
  assert.equal(doorSpec('missing'),null)
  assert.equal(doorSpec('comet',0),null)
  for(const [key,def] of Object.entries(VEHICLES)){
    const left=doorSpec(key),right=doorSpec(key,1)
    if(def.wheels.length!==4){
      assert.equal(left,null)
      assert.equal(right,null)
      continue
    }
    for(const field of ['pivot','seat','stand']){
      const [x,y,z]=left[field]
      assert.deepEqual(right[field],[-x,y,z],key+' mirrored '+field)
      assert.ok(left[field].every(Number.isFinite))
    }
    assert.equal(left.angle,-right.angle)
    assert.ok(left.pivot[2]<left.seat[2]&&left.stand[2]>left.seat[2],key)
    assert.ok(left.stand[0]<-def.width*.5-.6,key)
    assert.ok(left.sill<left.seat[1],key)
  }
})

for(const [key,v] of Object.entries(VEHICLES))if(doorSpec(key)){
  test(key+' · passenger compartment, hinge sweep, opening and glass',()=>{
    for(const side of [-1,1]){
      const spec=doorSpec(key,side)
      const [x,h,z]=spec.seat
      const hip=[x,h+.128,z-.089],eye=[x,v.driver[1]-.067,z-.089]
      const dir=[side,0,0],label=key+' '+side
      const opened=new Mesh(),door=new Mesh(),shut=new Mesh(),down=new Mesh()
      vehicle(opened,key,0,side)
      driverDoor(door,key,side,'rally')
      accessory(opened,key,'rally',side)
      shut.add(door,spec.pivot)
      opened.add(door,spec.pivot,[0,spec.angle,0])
      vehicle(down,key,0,0,side)
      assert.ok(hitsPanel(shut,hip,dir),label+' door panel spans hip')
      assert.ok(hitsPanel(shut,eye,dir),label+' closed glass covers window')
      assert.ok(!hitsPanel(opened,hip,dir),label+' driver can pass through open doorway')
      assert.ok(!hitsPanel(opened,eye,dir),label+' no floating glass')
      assert.ok(hitsPanel(down,hip,dir),label+' lowered window retains the door')
      assert.ok(!hitsPanel(down,eye,dir),label+' lowered window reveals the driver')
      const open=inspect(m=>m.add(opened),label+' open body')
      const panel=inspect(m=>driverDoor(m,key,side,'street',true),label+' detached door')
      assert.ok(open.triangles<12000,label+' close-up triangle budget')
      assert.ok(panel.triangles<1250,label+' moving door budget')
      assert.ok(panel.slots.has(1),label+' body colour stays on hinged panel')
    }
  })
}
for (const [key,v] of Object.entries(VEHICLES)) {
  test(key+' · exterior, moving parts, cockpits, kits and LOD budgets',()=>{
    for(const p of [v.driver,v.steering,v.gauge]){
      assert.equal(p.length,3)
      assert.ok(p.every(Number.isFinite))
    }
    const levels = [0,1,2].map(level=>inspect(m=>vehicle(m,key,level),key+' LOD'+level))
    for (const mesh of levels) {
      assert.ok(mesh.slots.has(1),key+' body paint')
      if (v.wheels.length) {
        assert.ok(mesh.slots.has(6),key+' brake lights')
        assert.ok(mesh.slots.has(7),key+' headlights')
      }
    }
    const [full,medium,far]=levels.map(m=>m.triangles)
    assert.ok(full>medium && medium>far)
    assert.ok(medium<=700, 'medium LOD '+medium)
    assert.ok(far<=150, 'far LOD '+far)
    if(v.wheels.length){
      for(const proxy of levels.slice(1))assert.ok(Math.abs(proxy.lowest)<.015,key+' LOD wheel contact')
    }
    for (const [i,[,height,,radius,width]] of v.wheels.entries()) {
      assert.ok(radius>0 && width>0 && Math.abs(height-radius)<.001)
      const tire=inspect(m=>wheel(m,key,i),key+' wheel '+i)
      assert.ok(Math.abs(height+tire.lowest)<.015,key+' tyre contact')
    }
    if(v.kind==='heli'){
      assert.ok(v.rotor && v.tail)
      inspect(m=>rotor(m),'main rotor')
      inspect(m=>rotor(m,true),'tail rotor')
    }
    const pitch=v.kind==='boat'?-1:-4
    const rays=[-10,0,10].flatMap(a=>[-3,0,3].map(b=>
      [Math.tan(a*Math.PI/180),Math.tan((pitch+b)*Math.PI/180),-1]))
    const inside=inspect(m=>{
      cockpit(m,key)
      const part=m.child()
      steering(part,key)
      m.add(part,v.steering)
      for (const pos of [v.gauge,v.tach]) if (pos) {
        const needle=m.child()
        speedNeedle(needle)
        m.add(needle,pos)
      }
    },key+' cockpit',{origin:v.driver,rays})
    assert.ok(inside.slots.has(4),key+' illuminated instruments')

    inspect(m=>steering(m,key),key+' controls')
    for(const style of ['street','rally'])inspect(m=>accessory(m,key,style),key+' '+style)
  })
}
