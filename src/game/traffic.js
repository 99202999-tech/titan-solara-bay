import {cityWidth} from '../world/geo.js'
import {VEHICLES} from '../assets/vehicles.js'

// A short spline chord in the hills or harbour can end inside the junction.
// Read the next real crossing back along its entire approach, in both
// directions, so a change of chord does not move the stop line under a car.
const ahead=[new WeakMap(),new WeakMap()]
export function approachTo(edge,sign){
  const cache=ahead[sign>0?1:0]
  const known=cache.get(edge)
  if(known!==undefined)return known
  let e=edge,s=sign,extra=0
  while(extra<96){
    const node=s>0?e.b:e.a
    if(node.junction){
      // Matches the paint in cityStreet. On a wide avenue the crossing
      // street, not the width of the avenue, sets the distance to the bars.
      const half=e.grid?e.tx?cityWidth(node.x/120,'z'):cityWidth(node.z/120,'x'):node.half
      const info={node,extra,half,entry:e,dx:e.tx*s,dz:e.tz*s}
      cache.set(edge,info)
      return info
    }
    if(node.links.length!==2)break
    const next=node.links[0].e===e?node.links[1]:node.links[0]
    e=next.e;s=next.sign;extra+=e.len
  }
  cache.set(edge,null)
  return null
}

export function stopLine(approach,remain,front){
  return remain+approach.extra-approach.half-5.3-front
}

// Cars carry the right of way until their rear bumper has cleared the
// junction. It follows the driver around a turn and disappears on despawn.
// Through traffic in parallel lanes can cross together.
export function leaveCrossing(v){
  const route=v.passage
  if(!route||v.curve)return
  const n=route.node,x=v.x-n.x,z=v.z-n.z
  const exit=x*v.e.tx*v.sign+z*v.e.tz*v.sign
  if(exit>n.half+VEHICLES[v.key].length*.5+.7)v.passage=null
}
export function mustWait(sim,v,route,gate,protectedRoad){
  const {node,dx,dz,entry}=route
  if(gate<-.01){
    // A car already beyond the line must finish clearing the crossing,
    // including after recovering from an impact.
    v.passage=route
    return false
  }
  const red=node.signal&&sim.roads.isRed(node,entry.dir,sim.time)
  const changing=node.signal&&gate<v.speed*1.35&&sim.roads.isRed(node,entry.dir,sim.time+.92)
  if(protectedRoad||red||changing){
    v.passage=null
    return true
  }
  if(v.passage?.node===node)return false
  if(gate>Math.max(3,1+v.speed*v.speed/19))return false
  for(const other of v.cars){
    if(other.hidden||other===v||other.owner!=='traffic')continue
    const open=other.passage
    if(open?.node===node){
      if(v.turn||other.turn||entry!==v.e||open.entry!==other.e||
        Math.abs(dx*open.dx+dz*open.dz)<.95)return true
      continue
    }
    const coming=approachTo(other.e,other.sign)
    if(coming?.node!==node)continue
    // Never let a follower reserve the turn ahead of its own queue.
    const x=other.x-v.x,z=other.z-v.z
    if(coming.entry===entry&&x*dx+z*dz>0&&Math.abs(z*dx-x*dz)<2.2)return true
    if(node.signal&&v.turn<0&&other.turn>=0&&other.speed>1.3&&
       dx*coming.dx+dz*coming.dz<-.84){
      const f=(node.x-other.x)*coming.dx+(node.z-other.z)*coming.dz
      if(f<node.half+5.3+other.speed*1.95)return true
    }
  }
  v.passage=route
  return false
}
