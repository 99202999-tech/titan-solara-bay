import test from 'node:test'
import assert from 'node:assert/strict'
import {apply, TAU} from '../src/core/math.js'
import {Mesh, STRIDE} from '../src/core/mesh.js'
import {VEHICLES,doorSpec} from '../src/assets/vehicles.js'
import {boardingPose} from '../src/game/boarding.js'
import {STYLES, person, pose, stride, aimGaze} from '../src/assets/people.js'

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
  for(const lod of levels){
    const feet=assemble(0,lod).filter(p=>p.id.startsWith(lod===2?'shin':'foot'))
    assert.equal(feet.length,2)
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

test('Changing street detail preserves the head, feet, and direction of the stride',()=>{
  for(const style of [0,1,7,9,10]){
    const middle=assemble(style,1),far=assemble(style,2)
    assert.ok(middle.length<=12&&far.length<=9)
    for(const action of ['walk','run','moto','exitMoto','swim','talk','sitCar']){
      const nearPose=pose(style,0,action,.33,1.44)
      const midPose=pose(style,1,action,.33,1.44)
      for(const {id} of middle)assert.deepEqual(midPose[id],nearPose[id])
    }
    for(const action of ['walk','run','panic']){
      for(const phase of [0,Math.PI]){
        const midPose=pose(style,1,action,phase,1.57)
        const farPose=pose(style,2,action,phase,1.57)
        for(const side of ['L','R']){
          const ankle=midPose['foot'+side][14]
          const boot=apply(farPose['shin'+side],[0,-.43,0])[2]
          assert.ok(Math.abs(boot)>.2&&Math.sign(boot)===Math.sign(ankle))
          assert.deepEqual(farPose['fore'+side],midPose['fore'+side])
        }
      }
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

// Orthographic projection along the character's forward axis. Check real
// coverage of the pupil rather than only testing a change in lid angle.
function localToHead(head,bone,x,y,z){
  const q=apply(bone,[x,y,z])
  const dx=q[0]-head[12],dy=q[1]-head[13],dz=q[2]-head[14]
  const axis=k=>head[k]*dx+head[k+1]*dy+head[k+2]*dz
  return [axis(0),axis(4),axis(8)]
}

function pupilCovered(parts,rig,side){
  const lid='lid'+side,iris='iris'+side
  const p=parts[iris].f,m=parts[lid]
  const [x,y,z]=localToHead(rig.head,rig[iris],p[0],p[1],p[2])
  const vertices=range(m.count).map(i=>localToHead(rig.head,rig[lid],m.f[7*i],m.f[7*i+1],m.f[7*i+2]))
  for(let i=0;i<m.length;i+=3){
    const a=vertices[m.indices[i]],b=vertices[m.indices[i+1]],c=vertices[m.indices[i+2]]
    const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if(Math.abs(d)<1e-12)continue
    const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d
    const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d
    const w=1-u-v
    if(u>=0&&v>=0&&w>=0&&a[2]*u+b[2]*v+c[2]*w<z)return true
  }
  return false
}

test('Dialogue close-ups use bounded meshes and physically occlude both pupils during a blink',()=>{
  for(const style of STYLES.keys()){
    const pieces=assemble(style,-1)
    const parts=Object.fromEntries(pieces.map(p=>[p.id,p.mesh]))
    const triangles=pieces.reduce((total,p)=>total+p.mesh.length/3,0)
    const bytes=pieces.reduce((total,p)=>total+p.mesh.count*STRIDE+p.mesh.length*2,0)
    assert.equal(Object.keys(parts).length,pieces.length)
    assert.ok(triangles<32000&&bytes<900000)
    assert.ok(!assemble(style,0).some(p=>p.id.startsWith('lid')))
    for(const {mesh:m} of pieces){
      assert.ok(m.count>0 && m.count<65536 && m.length%3===0)
      for(let i=0;i<m.count;i++){
        const j=i*STRIDE,k=j/4
        const norm=Math.hypot(m.n[j+12],m.n[j+13],m.n[j+14])
        assert.ok(Number.isFinite(m.f[k]+m.f[k+1]+m.f[k+2])&&norm>125&&norm<129)
      }
      for(let i=0;i<m.length;i++)assert.ok(m.indices[i]<m.count)
    }
    const portrait=pose(style,-1,'portrait',.83)
    assert.deepEqual(Object.keys(portrait).sort(),Object.keys(parts).sort())
    let best=1,phase
    const frames={}
    for(const i of range(96)){
      const t=TAU*i/96
      const {head:h,lidL:l}=pose(style,-1,'listen',t,0,frames)
      const alignment=h[8]*l[8]+h[9]*l[9]+h[10]*l[10]
      if(alignment<best){phase=t;best=alignment}
    }
    assert.ok(best<.8)
    const closed=pose(style,-1,'listen',phase)
    for(const side of ['L','R']){
      assert.ok(!pupilCovered(parts,portrait,side))
      assert.ok(pupilCovered(parts,closed,side))
    }
    for(const target of [[-1.11,1.56,-.92],[.21,1.12,-.83],[1.3,1.87,-1.27]]){
      const shut=aimGaze(style,pose(style,-1,'listen',phase),target)
      const open=aimGaze(style,pose(style,-1,'listen',phase+1.12),target)
      for(const side of ['L','R']){
        assert.ok(pupilCovered(parts,shut,side))
        assert.ok(!pupilCovered(parts,open,side))
      }
    }
  }
})

test('Dialogue adds a cyclic reusable facial rig while preserving the original body poses',()=>{
  const keys=['body','head','pelvis','handL','handR','footL','footR']
  const talking=['jaw','lip','lidL','lidR','browL','browR','irisL','irisR']
  for(const style of [0,1,2,3,6,7,8,9,10,11,12,14]){
    for(const action of ['talk','listen','portrait']){
      const start=pose(style,-1,action,0)
      const frames=pose(style,-1,action,TAU)
      const first={...frames}
      for(const id of talking)for(let k=0;k<16;k++){
        assert.ok(Math.abs(start[id][k]-frames[id][k])<1e-6)
      }
      let gap=0
      for(const i of range(24)){
        const t=TAU*i/24
        pose(style,-1,action,t,0,frames)
        const baseline=pose(style,0,action,t)
        for(const id of keys)assert.deepEqual(frames[id],baseline[id])
        for(const id of talking){
          assert.equal(first[id],frames[id])
          checkRigid(frames[id])
        }
        const {head,jaw,lip}=frames
        const a=localToHead(head,jaw,0,.022,-.104)
        const b=localToHead(head,lip,0,.022,-.104)
        gap=Math.max(gap,b[1]-a[1])
      }
      assert.ok(action==='talk'?gap>.004:gap<1e-6)
    }
  }
})

test('Recorded speech can drive just the dialogue lips with a bounded 0..1 envelope',()=>{
  const rig=(value,action='talk',lod=-1)=>pose(9,lod,action,.18,0,{},undefined,value)
  const closed=rig(0),parted=rig(.5),open=rig(1)
  assert.deepEqual(rig(-.12),closed)
  assert.deepEqual(rig(1.37),open)
  assert.deepEqual(rig(NaN),rig(undefined))
  assert.deepEqual(rig(1,'listen'),rig(0,'listen'))
  assert.deepEqual(rig(1,'talk',0),rig(0,'talk',0))
  for(const key of Object.keys(closed)){
    if(key!=='jaw'&&key!=='lip')assert.deepEqual(closed[key],open[key])
  }
  for(const [part,direction] of [['lip',1],['jaw',-1]]){
    const y=q=>direction*localToHead(q.head,q[part],0,.022,-.104)[1]
    assert.ok(y(open)>y(parted)&&y(parted)>y(closed))
  }
})

test('Character names keep their saved slot numbers and English role labels',()=>{
  assert.deepEqual(STYLES.map(s=>s.label),[
    'Kai','Nova','Rio','Ayla','Patrol officer','Beachgoer','Jogger','Commuter',
    'Dockworker','Surfer','Athlete','Traveler','Walker','Student','Radio pioneer'
  ])
})

test('Mounting and dismounting match the saddle pose and clear the tail in both directions',()=>{
  const car={key:'moto',x:0,y:0,z:0,pitch:0,roll:0,dir:0}
  const spec=VEHICLES.moto
  for(const style of [0,1,2,3])for(const side of [-1,1]){
    const spot={x:side*(spec.width*.5+.91),y:0,z:0,side,ground:0}
    const frame=(outside,leaving)=>boardingPose({car,side,spot,outside,lift:outside,leaving,elapsed:outside},{style})
    const start=frame(0,true)
    assert.equal(start.action,'exitMoto')
    assert.deepEqual([start.x,start.y,start.z],spec.seat)
    const feet=assemble(style,0).filter(p=>p.id.startsWith('foot'))
    for(const lod of [0,1]){
      const seated=pose(style,lod,'moto')
      assert.deepEqual(pose(style,lod,'exitMoto',0,side,{},start.y),seated)
      assert.deepEqual(pose(style,lod,'enterMoto',1,side,{},start.y),seated)
    }
    for(const i of range(64)){
      const t=i/64,leaving=frame(t,true),entering=frame(t,false)
      assert.equal(entering.action,'enterMoto')
      const q=pose(style,0,leaving.action,leaving.phase,side,{},leaving.y)
      const r=pose(style,0,entering.action,entering.phase,side,{},entering.y)
      assert.deepEqual(q,r)
      for(const m of Object.values(q))checkRigid(m)
      checkLinks(q)
      const boots=feet.map(p=>leaving.y+lowestPoint(p.mesh,q[p.id]))
      const floor=Math.min(...boots)
      assert.ok(floor>-.003,'shoe intersects road')
      if(t>=.27)assert.ok(floor<.013,'no support after stepping off peg')
      if(t===.5)assert.ok(Math.max(...boots)>.895,'far boot hits rear saddle')
    }
    assert.equal(frame(1,true).action,'idle')
  }
})

test('The speaker blend keeps arm gestures independent of syllable volume',()=>{
  for(const style of [0,1,3,7,9,12]){
    const sample=(action,value,mouth=0)=>pose(style,-1,action,1.14,0,{},undefined,mouth,value)
    const listen=sample('listen'),talk=sample('talk')
    assert.deepEqual(sample('talk',0),listen)
    assert.deepEqual(sample('listen',1),talk)
    assert.deepEqual(sample('talk',2),talk)
    assert.deepEqual(sample('listen',-1),listen)
    let previous=listen
    for(let i=1;i<=16;i++){
      const t=i/16
      const quiet=sample('listen',t),speaking=sample('talk',t,1)
      for(const id of ['body','head','browL','browR','armL','armR','handL','handR']){
        assert.deepEqual(quiet[id],speaking[id])
        const a=quiet[id],b=previous[id]
        assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<.055)
      }
      checkLinks(quiet)
      previous=quiet
    }
    assert.deepEqual(pose(style,0,'talk',1,0,{},undefined,0,0),pose(style,0,'talk',1))
  }
})

test('Dialogue gaze converges, carries all face hinges, and resets before the next speaker',()=>{
  for(const style of [0,1,2,3,6,9,10,12,14]){
    const next=out=>pose(style,-1,'talk',2.28,0,out,undefined,.8,.58)
    const base=next({}),parts=Object.fromEntries(assemble(style,-1).map(p=>[p.id,p.mesh]))
    const sample=(x,y=1.655,z=-1.52)=>aimGaze(style,next({}),[x,y,z])
    const left=sample(-.31),right=sample(.31),down=sample(0,1.24),up=sample(0,1.91)
    const close=sample(0,1.655,-.47),far=sample(0,1.655,-3.3)
    const wide=sample(1.47,1.16,-.54)
    assert.ok(wide.head[8]<-.48)
    for(const id of Object.keys(wide)){
      checkRigid(wide[id])
      if(id==='body'||id==='handL'||id==='handR')assert.deepEqual(wide[id],base[id])
      if(['browL','browR','jaw','lip','tail'].includes(id)){
        const point=r=>localToHead(r.head,r[id],.01,.023,-.1)
        const q=point(base),p=point(wide)
        assert.ok(Math.hypot(...q.map((x,j)=>x-p[j]))<1e-6)
      }
    }
    for(const side of ['L','R']){
      const id='iris'+side
      const f=parts[id].f
      const eye=r=>localToHead(r.head,r[id],f[0],f[1],f[2])
      assert.ok(eye(right)[0]>eye(left)[0]+.002)
      assert.ok(eye(up)[1]>eye(down)[1]+.002)
      const inward=side==='L'?1:-1
      assert.ok(inward*(eye(close)[0]-eye(far)[0])>.00021)
    }
    assert.deepEqual(next(wide),base)
    assert.deepEqual(aimGaze(style,base,[NaN,0,-1]),next({}))
    assert.deepEqual(aimGaze(style,pose(style,0),[0,1.6,-1.7]),pose(style,0))
  }
})
