import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {readComet,sedanParts,sedanAssets} from '../src/render/comet-pack.js'
import {drawSedan,primeSedan} from '../src/render/comet.js'
import {STRIDE} from '../src/core/mesh.js'
import {transform} from '../src/core/math.js'
import {doorSpec,VEHICLES} from '../src/assets/vehicles.js'
import {BLEND,CAST,MAIN} from '../src/render/batch.js'
import {Models} from '../src/render/models.js'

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

function fixture(detail=1){
  const calls=[]
  const models={
    child:transform(),temp:transform(),time:0,props:{loaded:new Map(),retry:new Map(),pending:new Map(),abort:new AbortController()},
    r:{cfg:{detail},cam:{eye:[0,1.3,6]},atmo:{night:0},backend:{createMesh:p=>p,free(){}},
      batch:{instance(mesh,frame,flags,paint,accent,dmg,state,alpha,turn){calls.push({mesh,frame:[...frame],flags,paint,accent,dmg,alpha,turn,state:Math.round(state*255)})}}},
    glow(){}
  }
  return {models,calls}
}

const files={}
for(const [key,name]of Object.entries(sedanAssets)){
  const spec=VEHICLES[key],file=files[key]=readFileSync(new URL('../public/models/'+name+'.bin',import.meta.url))
  const buffer=Uint8Array.from(gunzipSync(file)).buffer
  const parts=readComet(buffer,true)
  test(key+' validates its own packet type, model and traffic budgets',()=>{
    assert.deepEqual(Object.keys(parts),sedanParts)
    assert.throws(()=>readComet(buffer),/Invalid C12/)
    assert.throws(()=>readComet(buffer.slice(0,-4),true),/Invalid F88/)
    assert.ok(buffer.byteLength<1290000&&file.byteLength<245000)
    assert.ok(parts.traffic.indices.length/3<2200)
    const limit={cab:1.67,patrol:1.61,saloon:1.418}[key]
    for(const id of ['body','traffic']){
      const {vertices}=parts[id]
      const f=new Float32Array(vertices.buffer)
      let top=0
      for(let j=0;j<f.length;j+=7)top=Math.max(top,f[j+1])
      assert.ok(Math.abs(limit-top)<.031,key+' roof '+top)
      const roles=new Set()
      for(let j=0;j<vertices.length;j+=STRIDE)
        if(vertices[j+19]===36)roles.add(Math.floor((f[(j+20)/4]+.5)/2))
      for(const role of [0,1,2,3,6,9])assert.ok(roles.has(role),key+' '+id+' missing optic '+role)
    }
  })
  test(key+' both front occupants can board through clear apertures',()=>{
    for(const side of [-1,1]){
      const {seat:[x,y,z]}=doorSpec(key,side)
      const id=side<0?'left':'right'
      const peek=(part,h)=>hit(parts[part],0,h,z-.089,x,side).slot
      const hip=y+.117,eye=spec.driver[1]-.061
      assert.equal(peek('body',hip),-1)
      assert.equal(peek('body',eye),-1)
      assert.equal(peek('glass',eye),-1)
      assert.notEqual(peek(id,hip),-1)
      assert.equal(peek(id,eye),-1)
      assert.equal(peek(id+'Glass',eye),50)
    }
    for(const x of [-.513,-.209,.156,.512]){
      const h=spec.driver[1]-.053
      assert.equal(hit(parts.glass,2,x,h,-3,1).slot,50)
      assert.ok(hit(parts.body,2,x,h,-3,1).at>-.523)
    }
  })
  test(key+' axles and suspension clear the pressed fenders',()=>{
    for(const [x,y,z,r,w,steer]of spec.wheels){
      const v=parts[steer?'frontRim':'rearRim'].vertices
      const data=new Float32Array(v.buffer)
      let radius=0,width=0
      for(let j=0;j<data.length;j+=7){
        radius=Math.max(radius,Math.hypot(data[j+1],data[j+2]))
        width=Math.max(width,Math.abs(data[j]))
      }
      assert.ok(Math.abs(radius-r)<.002)
      assert.ok(Math.abs(width-w/2)<.005)
      for(const a of [-.24,0,.24])for(let i=-8;i<=8;i++){
        const t=i*.1,tyre=y+.08+r*Math.sqrt(1-t*t)
        // At the trailing edge the wheel sits under the windscreen, or
        // under the rear shelf. Check the actual liner as well as the paint.
        const outer=hit(parts.body,1,x+w*a,z+r*t,y,1,[1]).at
        const liner=hit(parts.body,1,x+w*a,z+r*t,y,1,[10]).at
        if(steer&&t<=.3)assert.ok(Number.isFinite(outer))
        const surface=Math.min(outer,liner)
        assert.ok(Number.isFinite(surface)&&surface>tyre+.005,
          'wheel '+[x,z]+' probe '+[a,t]+' clearance '+(surface-tyre))
      }
    }
  })
  test(key+' lamps face the road and preserve their cell roles',()=>{
    const s=spec.width/1.91
    for(const side of [-1,1]){
      for(const q of ['body','traffic']){
        const front=hit(parts[q],2,s*side*.48,.627,-3,1)
        const rear=hit(parts[q],2,s*side*.542,.677,3,-1)
        const turn=hit(parts[q],2,s*side*.763,.758,3,-1)
        const reverse=hit(parts[q],2,s*side*.352,.641,3,-1)
        assert.deepEqual([front.slot,front.role],[36,6])
        assert.deepEqual([rear.slot,rear.role],[36,0])
        assert.deepEqual([turn.slot,turn.role],[36,side<0?1:2])
        assert.deepEqual([reverse.slot,reverse.role],[36,3])
      }
    }
  })
  test(key+' renderer switches distance, low tier and first-person controls without losing seats',()=>{
    const {models,calls}=fixture()
    Object.setPrototypeOf(models,Models.prototype)
    const car={key,x:0,y:0,z:0,speed:14,dir:0,turn:0,steer:.35}
    const driver={style:0,accent:0xe28343}
    models.world={horizon:{covered:()=>false}}
    models.r.visible=()=>true
    models.get=id=>id
    models.flat=()=>{}
    models.props.loaded.set(name,parts)
    const actors=[]
    models.person=(person,priority,base)=>actors.push({person,base})
    const run=(priority=false,actor=null,fp=false)=>{
      calls.length=0;actors.length=0
      models.car(car,priority,actor,fp)
    }
    const seen=mesh=>calls.some(draw=>draw.mesh===mesh)
    models.r.cam.eye[2]=30
    run()
    assert.equal(calls.length,1)
    assert.ok(seen(parts.traffic))
    models.r.cam.eye[2]=8
    if(key==='cab')models.rider={car,driver:true}
    run(true,driver)
    assert.equal(actors.length,1)
    assert.equal(actors[0].person.action,'sitCar')
    assert.ok(Math.abs(actors[0].base[13]-doorSpec(key).seat[1])<.0001)
    assert.ok(seen(parts.body)&&seen(parts.leftGlass)&&seen(parts.rightGlass))
    if(key==='cab')assert.ok(seen('driver-belt'))
    run(true,driver,true)
    assert.ok(seen('int'+key)&&seen('steer'+key)&&seen('speed'))
    assert.ok(seen('fp:hand:rim-1')&&seen('fp:hand:rim1'))
    assert.ok(!seen(parts.body)&&!seen(parts.traffic))
    models.rider=null
    models.r.cfg.detail=.68
    run(true)
    assert.ok(seen('car'+key+'0:0:0'))
    assert.ok(!seen(parts.body)&&!seen(parts.traffic))
  })
  test(key+' both hinges, glazing, custom paint, kits, lights and one-draw traffic',async()=>{
    const {models,calls}=fixture()
    const original=globalThis.fetch
    let requests=0
    try{
      globalThis.fetch=async url=>{
        requests++
        assert.equal(url,'./models/'+name+'.bin')
        return new Response(file)
      }
      await Promise.all([primeSedan(models,key),primeSedan(models,key)])
      assert.equal(requests,1)
      const data=models.props.loaded.get(name)
      const car={key,speed:-2.3,light:true,brake:true,kit:'rally',turn:-1,damage:.27,
        paint:0x797674,accent:0xbedeec,wheelAngle:.26,odometer:2.41,suspension:[.03,-.01,0,0]}
      const draw=(s,traffic)=>drawSedan(models,car,transform(),MAIN|CAST,s,
        s?{door:doorSpec(key,s),open:1}:null,s,traffic)
      assert.ok(draw(0,true))
      assert.equal(calls.length,1)
      assert.equal(calls[0].mesh,data.traffic)
      assert.equal(calls[0].state,7)
      for(const s of [-1,1]){
        calls.length=0
        assert.ok(draw(s,false))
        const get=k=>calls.find(q=>q.mesh===data[k])
        const panel=get(s<0?'left':'right')
        assert.ok(panel.frame[8]*s>.9)
        assert.deepEqual(get(s<0?'leftGlass':'rightGlass').frame,panel.frame)
        assert.deepEqual(get(s<0?'rallyLeft':'rallyRight').frame,panel.frame)
        assert.equal(get('body').paint,car.paint)
        assert.equal(get('body').turn,-1)
        assert.equal(get('body').state,7)
        assert.equal(get('body').dmg,.27*.89)
        assert.equal(get('glass').flags,BLEND)
        assert.equal(get('glass').paint,0xffffff)
        assert.equal(calls.filter(q=>q.mesh===data.frontRim).length,2)
        assert.equal(calls.filter(q=>q.mesh===data.rearRim).length,2)
        assert.equal(calls.filter(q=>q.mesh===data.caliper).length,4)
        assert.ok(Math.abs(get('frontRim').frame[13]-spec.wheels[0][1]-.03)<.0001)
      }
      assert.equal(requests,1)
    }finally{globalThis.fetch=original}
  })
}
test('Low tiers and non-sedans skip packet loading, damaged downloads retain fallback',async()=>{
  const original=globalThis.fetch
  let requests=0
  try{
    globalThis.fetch=async()=>{requests++;return new Response('broken')}
    for(const key of Object.keys(sedanAssets))
      for(const detail of [.5,.68])await primeSedan(fixture(detail).models,key)
    const {models}=fixture()
    for(const key of ['comet','van','moto','toString','__proto__'])await primeSedan(models,key)
    assert.equal(requests,0)
    await primeSedan(models,'cab')
    assert.equal(drawSedan(models,{key:'cab'},transform(),MAIN,0,null,0,false),false)
    assert.equal(requests,1)
    assert.ok(models.props.retry.has(sedanAssets.cab))
  }finally{globalThis.fetch=original}
})
test('Partially uploaded and cancelled sedan packets release their allocations',async()=>{
  const original=globalThis.fetch
  const {models}=fixture(),used=[],freed=[]
  try{
    globalThis.fetch=async()=>new Response(files.cab)
    models.r.backend.createMesh=part=>{
      if(used.length===5)throw Error('GPU unavailable')
      used.push(part)
      return part
    }
    models.r.backend.free=part=>freed.push(part)
    await primeSedan(models,'cab')
    assert.equal(used.length,5)
    assert.deepEqual(freed,used)
    assert.equal(models.props.loaded.size,0)
    models.props.abort.abort()
    await primeSedan(models,'patrol')
    assert.equal(used.length,5)
    assert.equal(models.props.pending.size,0)
  }finally{globalThis.fetch=original}
})
