import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {person,pose,aimGaze} from '../src/assets/people.js'
import {Mesh,STRIDE} from '../src/core/mesh.js'
import {decodeFace} from '../src/assets/face-format.js'
import {wantsStrands} from '../src/assets/people-strands.js'
import {transform} from '../src/core/math.js'
import {PRESETS} from '../src/core/config.js'
import {castEnabled,directExpression} from '../src/render/portraits.js'
import {perform} from '../src/world/performers.js'
import {faceFields} from '../src/render/portrait-shader.js'

test('A hair option is limited to the intended characters, camera cuts and detail settings',()=>{
  const camera={film:{stage:{id:'pier'},shot:'face'}}
  const actor={role:'alex',cinema:true,style:0}
  for(const [preset,values] of Object.entries(PRESETS)){
    const cfg={preset,...values,fineHair:true,portraits:true}
    const high=values.detail>=1.28
    assert.equal(wantsStrands(cfg,actor,camera),high)
    assert.equal(castEnabled(cfg),high)
    assert.equal(wantsStrands({...cfg,fineHair:false},actor,camera),false)
    assert.equal(wantsStrands(cfg,{...actor,cinema:false},camera),false)
    assert.equal(wantsStrands(cfg,{...actor,role:'teo'},camera),false)
    assert.equal(wantsStrands(cfg,actor,{film:{...camera.film,shot:'wide'}}),false)
    assert.equal(wantsStrands(cfg,actor,{film:{...camera.film,stage:{id:'studio'}}}),false)
  }
})
test('The worker variation changes only the head, keeps the jaw, gaze and costume, and is stable between identical loads',()=>{
  for(const slot of [12,0,2]){
    const plain=person(new Mesh(),slot,-1)
    const fine=person(new Mesh(),slot,-1,true)
    const job=perform(slot,true)
    assert.equal(job.length,1)
    assert.equal(job[0].id,'head')
    for(let i=0;i<plain.length;i++){
       const a=plain[i],b=fine[i]
       assert.equal(a.id,b.id)
       if(a.id!=='head'){
         assert.deepEqual(a.mesh.freeze(),b.mesh.freeze())
         continue
       }
       const m=b.mesh
       assert.ok(m.count<65536)
       assert.ok(m.count>a.mesh.count)
       assert.deepEqual(job[0].mesh,m.freeze())
       for(let j=0;j<m.count;j++){
          const v=j*STRIDE,k=v/4
          assert.ok(Math.hypot(m.f[k],m.f[k+1],m.f[k+2])<.36)
          const norm=Math.hypot(m.n[v+12],m.n[v+13],m.n[v+14])
          assert.ok(norm>125&&norm<129)
       }
       for(let j=0;j<m.length;j++)assert.ok(m.indices[j]<m.count)
    }
  }
})
function bodyOf(buffer){return buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength)}
test('GPU portraits contain finite expression channels and valid opaque and lens ranges',async()=>{
   const stride=Object.values(faceFields).reduce((a,b)=>a+b,0)
   assert.equal(stride,40)
   for(const id of [12,0,9]){
     const f=await readFile('public/cast/'+id+'/face.bin')
     assert.ok(f.byteLength<2730000)
     const {vertices:v,indices,solid}=await decodeFace(bodyOf(f))
     const count=v.length/stride
     assert.ok(count>16000&&count<=200000)
     assert.equal(count%1,0)
     assert.ok(solid>20000&&solid<=indices.length)
     assert.ok(v.every(Number.isFinite))
     for(let i=0;i<indices.length;i++){
       const index=indices[i]
       assert.ok(index<count)
       const kind=v[index*stride+11]
       assert.equal(kind===7,i>=solid)
       assert.notEqual(kind,6)
     }
     for(const name of ['skin','detail']){
        const m=await readFile('public/cast/'+id+'/'+name+'.png')
        assert.ok(m.byteLength<2730000)
        assert.equal(m.readUInt32BE(0),0x89504e47)
        assert.ok(m.readUInt32BE(16)>=512&&m.readUInt32BE(20)>=1024)
     }
     await assert.rejects(decodeFace(bodyOf(f.subarray(0,40))))
   }
})
test('Jaw, eyelid and eye target follow a finite continuous head pose',()=>{
   const root=transform(4,5,724,0,.16)
   for(const style of [12,0,9]){
      const data=new Float32Array(28)
      let open=0,blink=0,change=0
      for(let i=0;i<450;i++){
        const phase=i/45,gaze=[.35*Math.cos(phase),1.2+.49*Math.sin(phase),-1.6]
        const mouth=.49+.46*Math.cos(phase*6.28)
        const h=pose(style,-1,'talk',phase,0,{},undefined,mouth,.87)
        aimGaze(style,h,gaze)
        directExpression(data,root,h.head,{phase,style,gaze,action:'talk',mouth,speaking:.87},1)
        assert.ok(data.every(Number.isFinite))
        open=Math.max(open,data[17]);blink=Math.max(blink,data[16]);change=Math.max(change,Math.abs(data[24]))
      }
      assert.ok(open>.8&&blink>.98&&change>.05)
   }
})

