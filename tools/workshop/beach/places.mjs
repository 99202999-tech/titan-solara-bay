import {coast} from './coast.js'
import {beachSeats,beachSpots} from './src/world/beach.js'
import {writeFileSync} from 'node:fs'
const {plan:p,terrain:t}=coast()
const spots=p.decor.filter(o=>o.beach)
const data=spots.map(o=>({x:o.x,y:o.y,z:o.z,kind:o.beach.kind,rot:o.beach.rot,s:o.beach.s,parts:o.beach.parts?.length}))
console.log('counts',spots.length,JSON.stringify(Object.fromEntries(['mat','picnic','shade','folded','lounge','terrace','guard'].map(k=>[k,data.filter(o=>o.kind===k).length]))))
console.log('missing',beachSpots.filter(k=>!spots.some(o=>o.x===k.x&&o.z===k.z)).map(s=>[s.kind,s.x,s.z]))
for(const a of beachSeats){
 const {x,y,z}=a.entry
 if(p.walls.circle(x,z,y,.39,1.81))throw Error('Blocked place')
 console.log(a.id,a.x,a.z,a.dir.toFixed(3),x,z,a.entry.dir.toFixed(3))
}
const empty=[
 [-382,768],[-340,754],[-332,754],[-405.75,778.25],[-375,815],[-326,822],[-339,813],[-803,788],[-267,794],[-318,787],[-244,760],[-245.88,764.81],[-339,735.25],[-311,788]
]
for(const [x,z] of empty){
 const obstacle=p.walls.circle(x,z,t.ground(x,z),.38,1.81)
 if(obstacle)console.log('conflict',x,z,obstacle.hit)
}
for(const spot of spots.filter(o=>o.beach.parts)){
 const {x,z,beach:s}=spot
 const t0=t.at(x,z),gradX=t.at(x+.5,z)-t.at(x-.5,z),gradZ=t.at(x,z+.5)-t.at(x,z-.5)
 let max=0
 for(const a of s.parts){
   if(['shade','folded'].includes(a.type)&&Math.abs(x+360)<65)console.log('shade',x.toFixed(1),z.toFixed(1),s.kind)
   const dx=a.x-x,dz=a.z-z
   max=Math.max(max,Math.abs((a.y-t0)-dx*gradX-dz*gradZ))
 }
 if(max>.03)console.log('needsFit',x.toFixed(1),z.toFixed(1),max.toFixed(3))
}
for(const o of spots.filter(o=>o.beach.kind==='guard')){
 console.log('tower',o.x,o.y.toFixed(3),t.at(o.x-1.55,o.z+4.57)-o.y)
}
writeFileSync('locations.json',JSON.stringify(data))
