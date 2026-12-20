import {decodeFace} from '../assets/face-format.js'
import {RoadNet} from './roads.js'
import {Terrain} from './terrain.js'
import {Plan} from './plan.js'
import {generateChunk,majorFeatures} from './chunk.js'
import {tileID,tilePos} from './geo.js'
import {Mesh} from '../core/mesh.js'

let plan
const buffers=m=>[m.vertices.buffer,m.indices.buffer]
function init(){
 const roads=new RoadNet(),terrain=new Terrain(roads)
 const data=terrain.data.slice()
 self.postMessage({type:'height',data},[data.buffer])
 plan=new Plan(terrain,true)
 const major=majorFeatures(plan)
 const ocean=new Mesh(5800)
 // The far shell ensures that a high speed flight or a fast travel never
 // reveals missing terrain. It is not a GPU-resident copy of the full level.
 const distant=[]
 for(let i=-32;i<32;i++)for(let j=-32;j<32;j++){
    const c=generateChunk(plan,tileID(i,j),2)
    if(c.indices.length===6&&c.vertices[19]===25){
      const x=i*120,z=j*120
      ocean.quad([x,0,z+120],[x+120,0,z+120],[x+120,0,z],[x,0,z],0x219ca8,25,[[24,0],[24,0],[24,0],[24,0]])
    }else distant.push(c)
 }
 // Ocean continues past the navigable rectangle.
 for(const [a,b,c,d] of [[-9100,-9100,9100,-3840],[-9100,3840,9100,9100],[-9100,-3840,-3840,3840],[3840,-3840,9100,3840]]){
   ocean.quad([a,0,d],[c,0,d],[c,0,b],[a,0,b],0x219ca8,25,[[24,0],[24,0],[24,0],[24,0]])
 }
 const water=ocean.freeze()
 self.postMessage({type:'base',major,water,distant},[...buffers(major),...buffers(water),...distant.flatMap(buffers)])
}
const moduleAt=path=>import(path)
self.onmessage=async({data})=>{
 if(data.type==='avatar'){
    const {serial}=data
    try{
       const mesh=await decodeFace(data.source)
       self.postMessage({type:'avatar',serial,mesh},buffers(mesh))
    }catch{self.postMessage({type:'avatar',serial,mesh:null})}
    return
 }
 if(data.type==='cast'){
   const {style,fine,key}=data
   try{
     const {perform}=await moduleAt('./performers.js')
     const parts=perform(style,fine,data.fitting)
     self.postMessage({type:'cast',key,parts},parts.flatMap(p=>buffers(p.mesh)))
   }catch{self.postMessage({type:'cast',key,parts:null})}
   return
 }
 try{
  if(data.type==='init')init()
  if(data.type==='generate'){
    const chunks=data.jobs.map(([key,lod])=>generateChunk(plan,key,lod))
    self.postMessage({type:'chunks',chunks,ticket:data.ticket},chunks.flatMap(buffers))
  }
 }catch(e){self.postMessage({type:'error',message:e.message,stack:e.stack})}
}
