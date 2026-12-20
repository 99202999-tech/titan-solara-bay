import test from 'node:test'
import assert from 'node:assert/strict'
import {apply, TAU} from '../src/core/math.js'
import {Mesh, STRIDE} from '../src/core/mesh.js'
import {VEHICLES,doorSpec} from '../src/assets/vehicles.js'
import {boardingPose} from '../src/game/boarding.js'
import {STYLES, person, pose, stride} from '../src/assets/people.js'

const actions=['idle','walk','run','panic','jump','fall','sit','moto','tread','swim',
  'dance','wave','cheer','clap','salute','look','rest','talk','listen','portrait','sitCar']
const levels=[0,1,2]
const assemble=(i,lod)=>person(new Mesh(),i,lod)
const range=items=>Array.from({length:items},(_,i)=>i)

test('Each outfit builds three bounded meshes with valid positions, normals and indices',()=>{
  for(const style of STYLES.keys())for(const lod of levels){
    const parts=assemble(style,lod)
    assert.equal(new Set(parts.map(p=>p.id)).size,parts.length)
    const triangles=parts.reduce((sum,p)=>sum+p.mesh.length/3,0)
    assert.ok(triangles>0&&triangles<[5200,550,140][lod])
    for(const {mesh:m} of parts){
      assert.ok(m.count>0 && m.length%3===0)
      for(let i=0;i<m.count;i++){
        const j=i*STRIDE,k=j/4
        for(const n of [0,1,2,5,6])assert.ok(Number.isFinite(m.f[k+n]))
        const mag=Math.hypot(m.n[j+12],m.n[j+13],m.n[j+14])
        assert.ok(mag>125 && mag<129)
      }
      for(let i=0;i<m.length;i++)assert.ok(m.indices[i]<m.count)
    }
  }
})

function checkRigid(m) {
  assert.ok(m instanceof Float32Array && m.length===16 && m.every(Number.isFinite))
  const det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5])
  assert.ok(Math.abs(det-1)<1e-5)
  for(let i=0;i<=8;i+=4){
    assert.ok(Math.abs(m[i]**2+m[i+1]**2+m[i+2]**2-1)<1e-5)
    assert.equal(m[i+3],0)
  }
  assert.equal(m[15],1)
}

const links=[['arm','fore',.301],['fore','hand',.259],['thigh','shin',.432],['shin','foot',.429]]
function checkLinks(rig){
  for(const side of ['L','R'])for(const [a,b,length] of links){
    if(!rig[b+side])continue
    const end=apply(rig[a+side],[0,-length,0])
    for(let i=0;i<3;i++)assert.ok(Math.abs(end[i]-rig[b+side][12+i])<1e-5)
  }
}

test('Animation poses use the requested bones, close each cycle, keep joints connected and reuse storage',()=>{
  const steps=range(16)
  for(const style of STYLES.keys())for(const lod of levels){
    const ids=assemble(style,lod).map(p=>p.id).sort()
    for(const action of actions){
      const start=pose(style,lod,action,0,3.8)
      const cycle=pose(style,lod,action,TAU,3.8)
      assert.deepEqual(Object.keys(start).sort(),ids)
      for(const id of ids)for(let k=0;k<16;k++)assert.ok(Math.abs(start[id][k]-cycle[id][k])<1e-6)
      const matrices={...cycle}
      for(const i of steps){
        const q=pose(style,lod,action,TAU*i/steps.length,.32+.44*i,cycle)
        assert.equal(q,cycle)
        for(const id of ids){
          assert.equal(matrices[id],q[id])
          checkRigid(q[id])
        }
        checkLinks(q)
      }
    }
  }
})

function lowestPoint(mesh,m){
  let low=Infinity
  for(let k=0;k<mesh.count*7;k+=7){
    const f=mesh.f
    low=Math.min(low,f[k]*m[1]+f[k+1]*m[5]+f[k+2]*m[9]+m[13])
  }
  return low
}
test('At least one foot stays planted during walking, and running has a flight phase',()=>{
  for(const lod of [0,1]){
    const feet=assemble(0,lod).filter(p=>p.id.startsWith('foot'))
    for(const [action,speed] of [['idle',0],['walk',1.4],['walk',3],['run',5.5],['panic',7]]){
      const sprint=speed>=5
      let min=Infinity, max=-Infinity
      const rig={}
      const length=stride(action,speed)
      assert.ok(length>0&&Number.isFinite(length))
      for(let i=0;i<96;i++){
        pose(0,lod,action,TAU*i/96,speed,rig)
        const height=Math.min(...feet.map(p=>lowestPoint(p.mesh,rig[p.id])))
        min=Math.min(min,height)
        max=Math.max(max,height)
      }
      assert.ok(Math.abs(min)<.002)
      assert.ok(sprint ? max>.01 : max<.002)
    }
  }
})

test('All playable outfits reach the motorcycle grips, foot pegs and camera from the same seat',()=>{
  const anchor=[0,.87,.22]
  const at=(matrix,local,target,tolerance)=>{
    const point=apply(matrix,local)
    const error=Math.hypot(...point.map((v,i)=>v+anchor[i]-target[i]))
    assert.ok(error<tolerance)
  }
  for(const id of STYLES.keys())if(STYLES[id].hero){
    const rig=pose(id,0,'moto')
    at(rig.head,[0,.091,-.102],[0,1.50,-.19],.015)
    for(const [side,d] of [['L',-1],['R',1]]){
      at(rig['hand'+side],[-.012*d,-.093,0],[d*.325,1.015,-.36],.005)
      at(rig['foot'+side],[0,-.081,0],[d*.25,.378,.271],.005)
    }
  }
})

test('The speech, blink and ponytail transforms move independently and remain attached',()=>{
  const rig={}
  let opening=0,blink=0,swing=0,recovery=0
  for(const i of range(96)){
    const phase=i/96*TAU
    const {head,gaze,jaw,tail}=pose(1,0,'talk',phase,0,rig)
    const gap=(a,b)=>Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])
    opening=Math.max(opening,gap(head,jaw))
    blink=Math.max(blink,gap(head,gaze))
    const anchor=[.001,.178,.132]
    const root=apply(head,anchor),end=apply(tail,anchor)
    assert.ok(Math.hypot(...root.map((v,j)=>v-end[j]))<1e-6)
    swing=Math.max(swing,gap(head,tail))
    const quiet=pose(1,0,'listen',phase,0,rig)
    assert.equal(gap(quiet.head,quiet.jaw),0)
    const swim=pose(1,0,'swim',phase,0,rig)
    assert.ok(Math.abs(swim.head[12])<.045)
    recovery=Math.max(recovery,swim.foreR[13]-swim.handR[13])
  }
  assert.ok(opening>.003&&opening<.006&&blink>.007&&swing>.007&&recovery>.14)
})

test('Enter and exit mirror one another on both sides, with no dislocated shoulders or knees',()=>{
  for(const style of STYLES.keys())if(STYLES[style].hero)for(const side of [-1,1]){
    for(const i of range(33)){
      const q=pose(style,0,'exitCar',i/32,side)
      const r=pose(style,0,'enterCar',1-i/32,side)
      for(const id of Object.keys(q)){
        checkRigid(q[id])
        for(let k=0;k<16;k++)assert.ok(Math.abs(q[id][k]-r[id][k])<1e-6)
      }
      checkLinks(q)
      checkLinks(pose(style,0,'reach',i/32,side))
    }
    const seated=pose(style,0,'sitCar',0,side)
    const start=pose(style,0,'exitCar',0,side)
    for(const id of Object.keys(start))assert.deepEqual(seated[id],start[id])
    const stance=pose(style,0,'exitCar',1,side)
    for(const foot of assemble(style,0).filter(p=>p.id.startsWith('foot'))){
      assert.ok(Math.abs(lowestPoint(foot.mesh,stance[foot.id])+.93)<.001)
    }
  }
})

test('Boarding follows the actual pavement height from the low roadsters to the truck cab',()=>{
  const parts=assemble(1,0),feet=parts.filter(p=>p.id.startsWith('foot'))
  for(const key of Object.keys(VEHICLES))for(const side of [-1,1]){
    const door=doorSpec(key,side)
    if(!door)continue
    const car={x:0,y:0,z:0,pitch:0,roll:0,dir:0,key}
    const spot={x:door.stand[0],y:0,z:door.stand[2],ground:0}
    let previous
    for(const i of range(64)){
      const lift=i/64
      const actor=boardingPose({car,side,door,spot,lift,outside:lift,leaving:true},{style:1})
      const {y,action,phase,speed}=actor
      const q=pose(1,0,action,phase,speed,{},y-actor.ground)
      const bottom=Math.min(...feet.map(p=>lowestPoint(p.mesh,q[p.id])))
      assert.ok(y+bottom>-.001,key+' pavement')
      if(i===0&&door.seat[1]<.3)assert.ok(bottom>-.13,key+' footwell')
      if(previous){
        for(const id of ['foreL','foreR','shinL','shinR']){
          const a=previous[id],b=q[id]
          assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<.09,key+' '+id)
        }
      }
      previous=q
    }
  }
})
