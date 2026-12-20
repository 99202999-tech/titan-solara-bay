import assert from 'node:assert/strict'
import {test} from 'node:test'
import {outcrop,contactFrame} from '../src/world/grounding.js'
import {plant} from '../src/assets/flora.js'
import {Mesh} from '../src/core/mesh.js'
import {apply} from '../src/core/math.js'
import {fixture} from './fixture.js'

test('Boulder instances follow the local slope at the portal and across the wilderness',()=>{
 const {terrain,plan}=fixture()
 let close=0,count=0
 for(const rock of plan.foliage){
    if(rock.key!=='rock')continue
    count++
    if(Math.abs(rock.x)<105&&Math.abs(rock.z+1530)<96)close++
    const m=outcrop(rock,terrain),s=rock.s
    for(const i of [0,4,8]){
       assert.ok(Math.abs(Math.hypot(m[i],m[i+1],m[i+2])-s)<1e-5)
       const j=(i+4)%12
       assert.ok(Math.abs(m[i]*m[j]+m[i+1]*m[j+1]+m[i+2]*m[j+2])<1e-5)
    }
    const [nx,ny,nz]=terrain.normal(rock.x,rock.z,Math.max(1.33,s*1.17))
    assert.ok((m[4]*nx+m[5]*ny+m[6]*nz)/s>.87)
    const p=apply(m,[0,0,0])
    assert.ok(p[1]<terrain.at(p[0],p[2]))
    const contact=contactFrame(m,s,new Float32Array(16))
    assert.ok(contact.every(Number.isFinite))
    assert.ok(contact[13]>m[13])
 }
 assert.ok(count>1000&&close>2)
})
test('Geology keeps taper, local palette and buried cap at all three LODs',()=>{
 for(const v of [0,1,2])for(const lod of [0,1,2]){
    const rock=plant(new Mesh(),'rock',lod,v)
    const terracotta=plant(new Mesh(),'rock',lod,v,true)
    assert.equal(rock.count,terracotta.count)
    assert.ok(rock.length>60&&rock.length<3600)
    let change=0,lo=0,hi=0
    for(let i=0;i<rock.count;i++){
       const y=rock.f[i*7+1]
       lo=Math.min(lo,y);hi=Math.max(hi,y)
       if(rock.b[i*28+16]!==terracotta.b[i*28+16])change++
    }
    assert.ok(lo<-.9&&hi>1&&change>0)
 }
})

