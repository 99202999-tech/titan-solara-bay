import {readFileSync} from 'node:fs'
import {Terrain} from '../src/world/terrain.js'
import {Plan} from '../src/world/plan.js'
import {beachSpots} from '../src/world/beach.js'
const read=name=>{
 const b=readFileSync(name)
 return Object.assign(Object.create(Terrain.prototype),{data:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4),surfaces:new Map()})
}
const current=read('qa/beach.f32'),old=read('qa/original.f32')
const plan=Object.assign(Object.create(Plan.prototype),{worker:true,terrain:current,tiles:new Map(),walls:null,buildings:[],features:[],decor:[],foliage:[],parking:[],signals:[],extras:[],rooms:[],major:[]})
plan.coast()
let c=0,changed=0,worst=0
for(const o of plan.decor.concat(beachSpots)){
 const {x,z}=o
 if(z>890||z<741||(!['kiosk','stage','parasol','court','lifeguard','neon','bench'].includes(o.key)&&!o.kind))continue
 const [a,b]=[current,old].map(t=>{
  const [nx,ny,nz]=t.normal(x,z,1)
  let slope=0,drift=0
  for(let i=0;i<32;i++){
   const angle=i*Math.PI/16,u=Math.sin(angle),v=Math.cos(angle)
   const dy=t.at(x+u,z+v)-t.at(x,z)
   slope=Math.max(Math.abs(dy),slope)
   drift=Math.max(Math.abs(dy+(u*nx+v*nz)/ny),drift)
  }
  return {slope:+slope.toFixed(3),drift:+drift.toFixed(3),h:+t.at(x,z).toFixed(3)}
 })
 if(a.slope>.11||a.drift>.015)console.log(x,z,o.kind||o.key,a,b)
 c++;if(a.h!==b.h)changed++
 worst=Math.max(worst,a.drift)
}
console.log(c,changed,worst)
