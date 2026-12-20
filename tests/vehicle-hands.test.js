import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,STRIDE} from '../src/core/mesh.js'
import {apply,transform} from '../src/core/math.js'
import {VEHICLES,steeringRadius} from '../src/assets/vehicles.js'
import {glove,fingers,sleeve,gripFrames,steeringAngles} from '../src/assets/hands.js'
import {STYLES} from '../src/assets/people.js'
import {Models} from '../src/render/models.js'
import {MAIN} from '../src/render/batch.js'

const point=(mesh,i)=>[mesh.f[i*7],mesh.f[i*7+1],mesh.f[i*7+2]]
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const center=m=>m.subarray(12,15)
const make=create=>{
  const m=new Mesh()
  create(m)
  return m
}

test('driving gloves, fingertips and sleeves have finite indexed geometry and instance dye',()=>{
  for(const type of ['rim','moto','heli'])for(const side of [-1,1]){
    const pieces=[
      make(m=>glove(m,type,side)),
      make(m=>fingers(m,type,side)),
      make(m=>sleeve(m,side))
    ]
    assert.ok(pieces.reduce((n,m)=>n+m.length,0)/3<2100,'one hand triangle budget')
    for(const mesh of pieces){
      let dyed=false
      for(let i=0;i<mesh.count;i++){
        const k=i*STRIDE
        assert.ok(point(mesh,i).every(Number.isFinite))
        assert.ok(Math.abs(Math.hypot(mesh.n[k+12],mesh.n[k+13],mesh.n[k+14])-127)<2)
        if(mesh.b[k+19]===12)dyed=true
      }
      assert.ok(dyed)
      for(let i=0;i<mesh.length;i+=3){
        const [a,b,c]=Array.from(mesh.indices.subarray(i,i+3),j=>point(mesh,j))
        const [u,v,w]=b.map((x,j)=>x-a[j]),[x,y,z]=c.map((x,j)=>x-a[j])
        assert.ok(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-8,'degenerate triangle')
      }
    }
  }
})

test('an attached hand travels on the wheel, and one grip is always closed',()=>{
  for(const key of Object.keys(VEHICLES)){
    const radius=steeringRadius(key)
    if(!radius)continue
    for(let i=-100;i<=100;i++){
      const control=steeringAngles(key,i*.01)
      const grips=[-1,1].map(s=>gripFrames(key,s,control))
      assert.ok(grips.some(p=>p.released===0),key+' both hands open')
      for(const grip of grips){
        const hand=center(grip.hand)
        const offset=distance(hand,control)-radius
        if(grip.released===0)assert.ok(Math.abs(offset)<1e-6,key+' lost contact')
        else assert.ok(offset>-.000001&&offset<.026,key+' excessive release')
        assert.ok(distance(hand,center(grip.arm))<.102,key+' wrist disconnected')
      }
    }
  }
})

test('fingers clear the rim throughout release and regrip',()=>{
  const meshes=[make(m=>glove(m,'rim',1)),make(m=>fingers(m,'rim',1))]
  for(const key of ['comet','freight']){
    const radius=steeringRadius(key)
    for(let i=-40;i<=40;i++){
      const control=steeringAngles(key,i*.025)
      const {hand,digits}=gripFrames(key,1,control)
      for(let j=0;j<2;j++){
        const m=meshes[j],pose=j?digits:hand
        for(let v=0;v<m.count;v++){
          const [x,y,z]=apply(pose,point(m,v))
          const radial=Math.hypot(x-control[0],y-control[1])
          const clearance=Math.hypot(radial-radius,z-control[2])
          // Allow a few millimetres for finger pads compressing on leather.
          assert.ok(clearance>.014,key+' finger through rim')
          assert.ok(y<VEHICLES[key].driver[1]-.08,key+' covered horizon')
        }
      }
    }
  }
})

test('wrists remain attached to both motorcycle grips and the cyclic keeps a fixed floor pivot',()=>{
  let base=null
  for(const steer of [-1,-.55,0,.39,1]){
    const bars=steeringAngles('moto',steer)
    for(const s of [-1,1]){
      const target=apply(transform(...bars),[s*.3236,-.0006,-.0042])
      assert.ok(distance(target,center(gripFrames('moto',s,bars).hand))<1e-6)
    }
    const cyclic=steeringAngles('heli',steer)
    const pivot=apply(transform(...cyclic),[0,-.669,.094])
    base??=pivot
    assert.ok(distance(pivot,base)<1e-6)
    assert.ok(distance(center(gripFrames('heli',1,cyclic).hand),cyclic)<.021)
  }
})

test('the first-person renderer reuses mesh buffers and applies the selected courier colours',()=>{
  const calls=[]
  const renderer={
    model:make,cam:{eye:[0,1.3,0]},cfg:{detail:1,shadow:0},atmo:{night:0},
    batch:{instance(mesh,pose,flags,tint,colour){calls.push({mesh,flags,colour})}}
  }
  const models=new Models(renderer,null)
  const car={x:0,y:0,z:0,key:'comet',paint:0xff3120}
  const driver={style:1,accent:0x1747ba}
  models.car(car,true,driver,true)
  const pieces=[...models.cache.entries()].filter(([id])=>id.startsWith('fp:'))
  assert.equal(pieces.length,6)
  for(const [id,piece] of pieces){
    const instance=calls.find(item=>item.mesh===piece)
    assert.equal(instance.flags,MAIN)
    assert.equal(instance.colour,id.includes('sleeve')?driver.accent:STYLES[1].skin)
  }
  const count=models.cache.size
  for(const steer of [-1,-.53,0,.31,1])models.car({...car,steer},true,driver,true)
  assert.equal(models.cache.size,count)
  calls.length=0
  models.car(car,true,null,false)
  assert.ok(calls.every(call=>!pieces.some(([,mesh])=>call.mesh===mesh)),'first-person hands visible from outside')
})
