import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {readGLB} from '../src/core/glb.js'
import {Mesh,MAT,STRIDE} from '../src/core/mesh.js'
import {simpleBooth,simpleSteps} from '../src/assets/pier.js'
import {stalls,ladders} from '../src/game/pier.js'
import {drawPierKiosk} from '../src/render/pier.js'
import {MAIN} from '../src/render/batch.js'

async function open(file){
 const bytes=await readFile(new URL('../public/models/'+file+'.glb',import.meta.url))
 assert.ok(bytes.length<2400000,file+' should stay inside the streaming budget')
 return readGLB(bytes)
}
function bounds(mesh,check){
 assert.ok(mesh?.length)
 for(let j=0;j<mesh.count;j++){
   const k=j*7
   const x=mesh.f[k],y=mesh.f[k+1],z=mesh.f[k+2]
   assert.ok(Number.isFinite(x+y+z))
   check(x,y,z)
 }
}
function footprint(x,y,z){
 if(y<2.1)assert.ok(Math.abs(x)<1.9&&Math.abs(z)<1.35&&y>0)
}

test('South Pier shop windows stay inside the old booth colliders, including Low',async()=>{
 const parts=await open('market')
 for(const id of ['stallCabin','stallCashier','stallJoinery'])bounds(parts.get(id),footprint)
 for(const k of stalls){
   for(const id of ['stallSign','stallStock','stallEave'])bounds(parts.get(id+k.index),footprint)
   const fallback=new Mesh()
   simpleBooth(fallback,k.label.toUpperCase())
   bounds(fallback,footprint)
 }
 for(const id of ['stallToken','stallApron'])assert.ok(parts.has(id))
})

test('All six sellers face their own prompt when model loading is disabled',()=>{
 const actors=[],shadows=[],m={time:33,props:{request(){return null}},get:()=>({}),
   flat(...footprint){shadows.push(footprint)},
   person(actor){actors.push(actor)},r:{cam:{},cfg:{},atmo:{night:0},batch:{place(){}}}}
 for(const k of stalls){
   const o={x:k.x+2.25*Math.sin(k.dir),y:k.y,z:k.z,rot:k.dir}
   m.r.cam.eye=[k.x,k.y+1.62,k.z]
   for(const detail of [.5,.68,1.28]){
     m.r.cfg.detail=detail;m.r.cfg.shadow=detail>1?2048:0
     assert.ok(drawPierKiosk(m,o,MAIN,2.77))
     if(detail<1){
        const footprint=shadows.pop()
        assert.deepEqual(footprint.slice(0,3),[o.x,o.y+.025,o.z])
        assert.equal(footprint[5],40)
        assert.ok(footprint[7]>.1&&footprint[7]<.6)
     }
     assert.equal(shadows.length,0)
     const actor=actors.pop()
     assert.equal(actor.style,k.style)
     const forward=(k.x-actor.x)*Math.sin(actor.dir)-(k.z-actor.z)*Math.cos(actor.dir)
     assert.ok(forward>2)
     assert.equal(actors.length,0)
   }
 }
 assert.equal(drawPierKiosk(m,{x:-377,z:748},MAIN,10),false)
})

test('The arch, flags and lookouts clear the walk, with both ladders mounted outside',async()=>{
 const parts=await open('pier')
 bounds(parts.get('pierGate'),(x,y)=>assert.ok(y>3.1&&(Math.abs(x)>8||y>5.6)))
 for(const name of ['pierLookout','pierLamps'])bounds(parts.get(name),(x,y)=>assert.ok(y>2.1))
 const fallback=new Mesh()
 simpleSteps(fallback)
 for(const steps of [fallback,parts.get('pierSteps')]){
   let bottom=0
   bounds(steps,(x,y)=>{bottom=Math.min(bottom,y)})
   assert.ok(bottom< -3.4)
   // Only the rungs span both rails. Mounting flanges run back into
   // the timber fascia, outside the hand and foot positions.
   const levels=new Set()
   for(let j=0;j<steps.length;j+=3){
     const vs=Array.from(steps.indices.subarray(j,j+3),i=>i*7)
     const x=vs.map(i=>steps.f[i])
     if(Math.max(...x)-Math.min(...x)<.61)continue
     for(const i of vs){
       assert.ok(steps.f[i+2]>.277&&steps.f[i+2]<.427)
       levels.add(Math.round((-.086-steps.f[i+1])/.309))
     }
   }
   assert.equal(levels.size,12)
 }
 for(const l of ladders){
   assert.ok(Math.abs(l.x+360)>=20)
   assert.ok(Math.abs(l.end+360)<19)
 }
})

test('Staggered teak sections meet on joists with along-grain UVs in metres',async()=>{
 const parts=await open('pier')
 for(let row=0;row<20;row++){
   const mid=.3*(row-9.5),spans=[]
   for(let j=0;j<5;j++){
     assert.ok(parts.get('pierTeak'+j)?.count)
     assert.ok(parts.get('pierCalk'+j)?.count)
     const far=parts.get('pierCourse'+j)
     for(let i=0;i<far.length;i+=6){
       const ids=Array.from(far.indices.subarray(i,i+6))
       const xs=ids.map(id=>far.f[id*7]),zs=ids.map(id=>far.f[id*7+2])
       if(Math.abs(Math.max(...zs)+Math.min(...zs)-2*mid)>.001)continue
       const u=ids.map(id=>far.f[id*7+5]-far.f[id*7])
       const v=ids.map(id=>far.f[id*7+6]-far.f[id*7+2])
       for(const id of ids)assert.equal(far.b[id*STRIDE+19],MAT.TEAK)
       assert.ok(Math.max(...u)-Math.min(...u)<.00001)
       assert.ok(Math.max(...v)-Math.min(...v)<.00001)
       spans.push([(j-2)*7.728+Math.min(...xs),(j-2)*7.728+Math.max(...xs)])
     }
   }
   let joint=-19.32
   for(const [x0,x1] of spans.sort((a,b)=>a[0]-b[0])){
     assert.ok(Math.abs(x0-joint)<.00001)
     joint=x1
   }
   assert.ok(Math.abs(joint-19.32)<.00001)
 }
})
