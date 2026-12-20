import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {readComet,cometPath} from '../src/render/comet-pack.js'
import {drawComet,primeComet,cockpitLamps} from '../src/render/comet.js'
import {STRIDE} from '../src/core/mesh.js'
import {transform} from '../src/core/math.js'
import {doorSpec,VEHICLES} from '../src/assets/vehicles.js'

const spec=VEHICLES.comet
const file=readFileSync(new URL('../public/'+cometPath,import.meta.url))
const buffer=Uint8Array.from(gunzipSync(file)).buffer
const parts=readComet(buffer)

// Closest triangle under an axis-aligned probe. The two free coordinates
// are (Y,Z), (X,Z) or (X,Y) depending on the tested axis.
function hit(part,axis,u,v,origin,dir,filter=null){
  const {indices,vertices}=part
  const p=new Float32Array(vertices.buffer,vertices.byteOffset,vertices.length/4)
  const l=axis===0?1:0,r=axis===2?1:2
  let depth=Infinity,slot=-1,role=-1
  for(let i=0;i<indices.length;i+=3){
    const j=indices[i],id=vertices[j*STRIDE+19]
    if(filter&&!filter.includes(id))continue
    const a=7*j,b=7*indices[i+1],c=7*indices[i+2]
    const x=u-p[a+l],y=v-p[a+r]
    const m=p[b+l]-p[a+l],n=p[b+r]-p[a+r]
    const q=p[c+l]-p[a+l],s=p[c+r]-p[a+r]
    const det=m*s-n*q
    if(Math.abs(det)<1e-10)continue
    const h=(x*s-y*q)/det,k=(m*y-n*x)/det
    if(h<0||k<0||h+k>1)continue
    const loc=p[a+axis]*(1-h-k)+p[b+axis]*h+p[c+axis]*k
    const t=(loc-origin)*dir
    if(t>0&&t<depth){
      depth=t
      slot=id
      role=Math.floor((p[a+5]+.5)*.5)
    }
  }
  return {slot,role,at:origin+dir*depth}
}

test('C12 packet validates all buffers before upload',()=>{
  assert.equal(Object.keys(parts).length,14)
  assert.ok(buffer.byteLength<1600000&&file.byteLength<340000)
  const clone=()=>buffer.slice(0)
  const bad=(off,val)=>{
    const copy=clone()
    new DataView(copy).setUint32(off,val,true)
    assert.throws(()=>readComet(copy),/Invalid C12/)
  }
  bad(0,0)
  bad(16,0xffffffff)
  bad(20,0xffffffff)
  const nv=parts.body.vertices.length/STRIDE,head=16+8*14
  const damage=changes=>{
    const packet=clone(),bytes=new Uint8Array(packet)
    for(const [offset,value] of changes)bytes[head+offset]=value
    assert.throws(()=>readComet(packet),/Invalid C12/)
  }
  damage([[3*nv,127],[2*nv,128]])
  damage([[12*nv,0],[13*nv,0],[14*nv,0]])
  const first=parts.body.vertices.length
  damage([[first,255],[first+parts.body.indices.length,255]])
  assert.throws(()=>readComet(buffer.slice(0,-4)),/Invalid C12/)
})
test('C12 movable doors leave a clear hip and eye opening on both sides',()=>{
  for(const s of [-1,1]){
    const {seat:[x,y,z]}=doorSpec('comet',s)
    const panel=s<0?'left':'right'
    const peek=(part,h)=>hit(parts[part],0,h,z-.089,x,s).slot
    const hip=y+.128,eye=spec.driver[1]-.067
    assert.equal(peek('body',hip),-1)
    assert.equal(peek('body',eye),-1)
    assert.equal(peek('glass',eye),-1)
    assert.notEqual(peek(panel,hip),-1)
    assert.equal(peek(panel,eye),-1)
    assert.equal(peek(panel+'Glass',eye),50)
  }
})
test('C12 leaves B pillars attached to the roof, with no dangling frame on either open door',()=>{
  for(const name of ['left','right']){
    const b=parts[name].vertices
    const f=new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
    for(let i=0;i<f.length;i+=7)if(f[i+2]>.153)
      assert.ok(f[i+1]<.824,name+' rear seal moving with door above waistline')
  }
})
test('C12 fitted tyres clear the front wings through full suspension travel',()=>{
  const defects=[]
  for(const [x,y,z,r,w,steer] of spec.wheels)if(steer){
    for(const a of [-.32,0,.32])for(let i=-9;i<=9;i++){
      const t=i*.1,tyre=y+.08+r*Math.sqrt(1-t*t)
      const outer=hit(parts.body,1,x+w*a,z+r*t,y,1,[1]).at
      if(!Number.isFinite(outer)||outer<=tyre+.01)defects.push([x,a,t,outer-tyre])
    }
  }
  assert.deepEqual(defects,[])
})
test('C12 lamps retain separate optical roles along both rear corners',()=>{
  for(const s of [-1,1])for(const [x,y,role] of [[.36,.652,0],[.551,.695,0],[.797,.666,0],[.924,.667,s<0?1:2],[.381,.559,3],[.756,.568,0]]){
    const front=hit(parts.body,2,s*x,y,3,-1)
    assert.equal(front.slot,36,'wrong rear surface '+[s*x,y,front.slot])
    assert.equal(front.role,role,'wrong role '+[s*x,y])
  }
})
test('C12 front screen transmits above the dashboard, A pillars remain solid',()=>{
  for(const x of [-.52,-.264,.17,.535]){
    assert.equal(hit(parts.body,2,x,.928,-2.62,1).at>-.523,true)
    assert.equal(hit(parts.glass,2,x,.928,-2.62,1).slot,50)
  }
})
test('C12 hood covers the stowed lamps and exposes the raised lenses',()=>{
  const rotate=(part,a)=>{
    const vertices=part.vertices.slice()
    const f=new Float32Array(vertices.buffer)
    for(let i=0;i<f.length;i+=7){
      const y=f[i+1]-.715,z=f[i+2]+1.59
      f[i+1]=.715+y*Math.cos(a)-z*Math.sin(a)
      f[i+2]=-1.59+z*Math.cos(a)+y*Math.sin(a)
    }
    return {vertices,indices:part.indices}
  }
  const risen=rotate(parts.lamps,.433)
  // Probe through the clear portions and the centre chrome divider.
  for(const s of [-1,1])assert.equal(hit(risen,2,s*.618,.703,-3,1).slot,2)
  for(const s of [-1,1])for(const x of [.552,.591,.628,.655,.685]){
    const hidden=hit(parts.lamps,2,s*x,.537,-3,1,[36])
    const panel=hit(parts.body,2,s*x,.537,-3,1)
    assert.ok(hidden.at>panel.at)
    const lamp=hit(risen,2,s*x,.703,-3,1)
    const surround=hit(parts.body,2,s*x,.703,-3,1)
    assert.equal(lamp.slot,36)
    assert.equal(lamp.role,6)
    assert.ok(lamp.at<surround.at)
  }
})
test('C12 wheels retain contact radius and original axle placement',()=>{
  for(const [i,name] of ['frontRim','rearRim'].entries()){
    const p=parts[name],data=new Float32Array(p.vertices.buffer,p.vertices.byteOffset,p.vertices.length/4)
    const [,,,r,w]=spec.wheels[2*i]
    let radius=0,width=0
    for(let j=0;j<data.length;j+=7){
      radius=Math.max(radius,Math.hypot(data[j+1],data[j+2]))
      width=Math.max(width,Math.abs(data[j]))
    }
    assert.ok(Math.abs(radius-r)<.002)
    assert.ok(Math.abs(width-w/2)<.004)
  }
})
function fixture(detail=1){
  const calls=[]
  const models={
    child:transform(),temp:transform(),time:0,props:{loaded:new Map(),retry:new Map(),pending:new Map(),abort:new AbortController()},
    r:{cfg:{detail},cam:{eye:[0,1.3,6]},atmo:{night:0},backend:{createMesh:p=>p,free(){}},
      batch:{instance(mesh,frame,flags,paint,accent,dmg,state){calls.push({mesh,frame:[...frame],flags,state:Math.round(state*255)})}}},
    glow(){}
  }
  return {models,calls}
}
test('C12 light and trim geometry is not lost under body panels',()=>{
  for(const s of [-1,1])for(const [part,x] of [['rally',.091],['street',.107]])for(let i=0;i<11;i++){
    const z=-1.928+.083*i
    const stripe=hit(parts[part],1,s*x,z,1.3,-1,[12])
    assert.equal(stripe.slot,12)
    assert.ok(stripe.at>hit(parts.body,1,s*x,z,1.3,-1,[1]).at)
  }
})
test('Low and Potato skip the enhancement, malformed network content falls back safely',async()=>{
  const original=globalThis.fetch
  let n=0
  try{
    globalThis.fetch=async()=>{n++;return new Response('broken')}
    for(const detail of [.5,.68])await primeComet(fixture(detail).models)
    assert.equal(n,0)
    const {models}=fixture()
    await Promise.all([primeComet(models),primeComet(models)])
    assert.equal(n,1)
    assert.equal(drawComet(models,{},transform(),3,0,null,0),false)
    assert.equal(n,1)
  }finally{globalThis.fetch=original}
})
test('C12 activation, shared buffers, door motion, pop-up lamps and reverse',async()=>{
  const original=globalThis.fetch
  const {models,calls}=fixture()
  try{
    globalThis.fetch=async()=>new Response(file)
    await primeComet(models)
    const data=models.props.loaded.get('comet-v1')
    assert.ok(data)
    const car={speed:0,light:false,kit:'rally'}
    cockpitLamps(models,car,transform())
    assert.equal(calls.length,0,'stowed lamps must leave the first-person view clear')
    const draw=side=>drawComet(models,car,transform(),3,side,side?{door:doorSpec('comet',side),open:1}:null,side)
    assert.ok(draw(0))
    assert.equal(calls.find(c=>c.mesh===data.lamps).frame[6],0)
    assert.equal(calls.filter(c=>c.mesh===data.frontRim).length,2)
    assert.equal(calls.filter(c=>c.mesh===data.rearRim).length,2)
    assert.equal(calls.filter(c=>c.mesh===data.caliper).length,4)
    for(const side of [-1,1]){
      calls.length=0
      car.light=true;car.brake=true;car.speed=-2
      models.time+=.45
      assert.ok(draw(side))
      const pick=id=>calls.find(c=>c.mesh===data[id])
      const door=pick(side<0?'left':'right')
      assert.equal(pick('body').state,7)
      assert.ok(pick('lamps').frame[6]>.4)
      assert.deepEqual(pick(side<0?'rallyLeft':'rallyRight').frame,door.frame)
      assert.ok(door.frame[8]*side>.9)
      assert.equal(pick(side<0?'leftGlass':'rightGlass'),undefined)
      calls.length=0
      cockpitLamps(models,car,transform())
      assert.equal(calls.length,1)
      assert.equal(calls[0].mesh,data.lamps)
      assert.equal(calls[0].flags,1)
      assert.equal(calls[0].state,2)
    }
  }finally{globalThis.fetch=original}
})

