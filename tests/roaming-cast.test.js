import test from 'node:test'
import assert from 'node:assert/strict'
import {Models} from '../src/render/models.js'
import {Portraits} from '../src/render/portraits.js'
import {transform} from '../src/core/math.js'
import {PRESETS} from '../src/core/config.js'

function company(preset='High'){
 const cfg={preset,...PRESETS[preset],portraits:true}
 const freed=[],prepared=[]
 const b={ram:0,free(part){freed.push('mesh'+part.name)}}
 const m={walking:{style:0},rigs:new Map(),fitted:new Set(),r:{cfg,cam:{},backend:b,u:{sun:[0,0,0,1]},batch:{triangles:0}},releaseFitting:Models.prototype.releaseFitting}
 const cast=m.portraits=new Portraits(m)
 cast.pipe={free(obj){freed.push(obj.style)},prepare(obj){prepared.push(obj.style)},dispose(){}}
 const add=(...ids)=>{
   for(const style of ids){
      cast.loaded.set(style,{style,bytes:1024,count:30,data:new Float32Array(28)})
      m.rigs.set('cast:'+style,[{mesh:{name:style}}])
      m.fitted.add(style)
      b.ram+=1024
   }
 }
 return {cfg,b,cast,prepared,freed,add,m}
}

test('Walking faces reuse the camera rig and never duplicate their uniform or appear during film shots',()=>{
 const {cast,prepared,m,add}=company()
 add(0)
 const player={action:'walk',style:0,phase:2}
 const a=transform(1,2,-3),h=transform(0,1.53,0)
 cast.begin(null)
 assert.equal(cast.pose(player,a,h),false)
 assert.equal(cast.pose(player,a,h,true),true)
 assert.equal(cast.pose(player,a,h,true),false)
 assert.equal(cast.queue.length,1)
 assert.equal(m.r.batch.triangles,10)
 const frame=m.r.cam.film={actors:[player]}
 cast.begin(frame)
 assert.equal(cast.pose(player,a,h,true),false)
 assert.equal(cast.pose({...player,cinema:true},a,h),true)
 assert.deepEqual(prepared,[0,0])
 assert.ok(cast.loaded.get(0).data.every(Number.isFinite))
})

test('Older digital doubles yield to the new cast and give their GPU allocations back',async()=>{
 const {cast,b,freed,m,add}=company()
 add(0,9,12,8,7,10)
 await cast.prepare([{style:0},{style:9},{style:12}])
 const frame=m.r.cam.film={actors:[{style:0},{style:9},{style:12}]}
 await cast.prepare([{style:10}])
 cast.begin(frame)
 assert.deepEqual([...cast.loaded.keys()],[0,9,12,10])
 assert.deepEqual([...m.fitted],[0,9,12,10])
 assert.equal(b.ram,4096)
 assert.equal(m.rigs.size,4)
 assert.deepEqual(freed,[8,'mesh8',7,'mesh7'])
 m.r.cfg.portraits=false
 m.r.cam.film=null
 cast.begin(null)
 assert.equal(cast.loaded.size,0)
 assert.equal(b.ram,0)
 assert.equal(m.rigs.size,0)
 cast.dispose()
 assert.equal(b.ram,0)
})

test('A nearby actor does not request high-end models on lighter profiles',()=>{
 for(const preset of ['Potato','Low','Medium','High','Ultra','Cinematic']){
    const {cast,m}=company(preset)
    let requested=0
    m.tailoring=new Map()
    m.prepareCast=()=>requested++
    Models.prototype.streamPrincipal.call(m,{style:0})
    assert.equal(requested,Number(m.r.cfg.detail>=1.28))
    m.r.cfg.portraits=false
    Models.prototype.streamPrincipal.call(m,{style:0})
    assert.equal(requested,Number(m.r.cfg.detail>=1.28))
    cast.dispose()
 }
})

