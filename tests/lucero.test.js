import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readGLB} from '../src/core/glb.js'
import {wheelPlace} from '../src/world/plan.js'
import {boardWheel,advanceWheel,wheelCamera,spokes,step,omega} from '../src/game/lucero.js'
import {LANDMARKS} from '../src/assets/landmarks.js'
import {STYLES,pose,aimGaze} from '../src/assets/people.js'
import {perform} from '../src/world/performers.js'
import {costumePose} from '../src/assets/people-tailored.js'
import {apply,transform} from '../src/core/math.js'

test('Lucero Blender export preserves all six bind-local assemblies and the upload budget',()=>{
 const bytes=readFileSync('public/models/lucero.glb')
 assert.ok(bytes.byteLength<2_730_000)
 const map=readGLB(bytes)
 assert.deepEqual([...map.keys()].sort(),['cab','cabFar','meridian','seaGate','sunDial','turnstiles'])
 for(const m of map.values()){
   const {indices,vertices}=m.freeze()
   assert.ok(indices.length%3===0&&indices.length>300&&vertices.byteLength>0)
 }
 assert.ok(map.get('cabFar').length*4<map.get('cab').length)
})
test('Seated camera tracks the nearest upright cabin for exactly one turn including saved game clocks',()=>{
 const {x,y,z,rot}=wheelPlace
 const model=transform(x,y,z,0,rot)
 assert.equal(spokes,LANDMARKS.wheel.count)
 const visited=new Set()
 for(const start of [0,.16,.29,5.19,7.77,1000,518391.7,...Array.from({length:spokes*2},(_,i)=>i*step/(2*omega))]){
   const ride=boardWheel(start)
   assert.ok(Number.isInteger(ride.index)&&ride.index>=0&&ride.index<spokes)
   visited.add(ride.index)
   assert.ok(Math.abs(ride.phase+Math.PI*.5)<=step*.501)
   for(let j=0;j<=60;j++){
     const now=start+Math.PI*2/omega*j/60
     const finished=advanceWheel(ride,now)
     if(j<60)assert.equal(finished,false)
     const a=now*omega+ride.index*step
     const p=apply(model,[23*Math.cos(a),27+23*Math.sin(a),0])
     const {eye,target}=wheelCamera(ride,.37,-.42)
     assert.ok(Math.hypot(eye[0]-p[0],eye[2]-p[2])<.27)
     assert.ok(Math.abs(eye[1]+1.152-p[1])<.001)
     assert.ok(target.every(Number.isFinite))
   }
   assert.equal(advanceWheel(ride,start+Math.PI*2/omega+.003),true)
 }
 assert.equal(visited.size,spokes)
})
test('Both new wardrobes are streamable with independent nape, elbow, grip, index and thumb transforms',()=>{
 for(const style of [12,0]){
    assert.ok(STYLES[style])
    const parts=perform(style,'tailored')
    const ids=parts.map(p=>p.id)
    assert.equal(new Set(ids).size,parts.length)
    for(const id of ['body','nape','elbowL','gripR','indexL','thumbR','thighR','footL','pelvis'])assert.ok(ids.includes(id))
    assert.ok(!ids.includes('head')&&!ids.includes('jaw'))
    for(const action of ['listen','reach','talk']){
       for(let i=0;i<11;i++){
         const frames=pose(style,-1,action,i*.63,.11,{},0,.42,.6)
         aimGaze(style,frames,[.18,1.661,-1.11])
         costumePose(frames,action,i*.63,.11,.6)
         for(const id of ids)assert.ok(frames[id].every(Number.isFinite),id)
       }
    }
 }
})

