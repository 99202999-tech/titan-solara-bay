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
      let half=e.grid?e.tx?cityWidth(node.x/120,'z'):cityWidth(node.z/120,'x'):node.half
      // A sharp fork can have its stop line right in the through lane.
      // Set the waiting front bumper back far enough for two trucks.
      if(!e.grid)for(const arm of node.links){
        if(arm.e===e)continue
        const c=-(e.tx*arm.e.tx+e.tz*arm.e.tz)*s*arm.sign
        if(c>.56)half=Math.max(half,(node.half+3.45)/Math.sqrt(1-c*c)-5.3)
      }
      const info={node,extra,half,entry:e,sign:s,dx:e.tx*s,dz:e.tz*s}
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
export function crossesRoute(v,route,mark){
  if(Math.abs(route.dx*mark.dx+route.dz*mark.dz)<.84)return true
  return !!(v.passage?v.passageTurn:v.intent?.turn??v.turn)
}
export function mustWait(sim,v,route,gate,protectedRoad){
  const {node,dx,dz,entry}=route
  const turn=v.intent?.turn??v.turn
  if(gate<-.01){
    // A car already beyond the line must finish clearing the crossing,
    // including after recovering from an impact.
    v.passage=route;v.passageTurn=turn;v.waitSince=null
    return false
  }
  const red=node.signal&&sim.roads.isRed(node,entry.dir,sim.time)
  const changing=node.signal&&gate<Math.max(1.3,v.speed*1.35)&&sim.roads.isRed(node,entry.dir,sim.time+.92)
  if(protectedRoad||red||changing){
    v.passage=null;v.waitSince=null
    return true
  }
  if(v.passage?.node===node)return false
  if(gate>Math.max(3,1+v.speed*v.speed/19)&&v.waitSince==null)return false
  for(const p of v.walkers){
    const mark=p.crosswalk
    if(!p.hidden&&mark?.node===node&&(p.crossing||!node.signal&&mark.wait>.75)&&crossesRoute(v,route,mark)){
      v.waitSince=null
      return true
    }
  }
  let yieldToOther=false
  v.waitSince??=sim.time
  for(const other of v.cars){
    if(other.hidden||other===v||other.owner!=='traffic')continue
    const open=other.passage
    if(open?.node===node){
      if(turn||other.passageTurn||Math.abs(dx*open.dx+dz*open.dz)<.95)yieldToOther=true
      continue
    }
    const coming=approachTo(other.e,other.sign)
    if(coming?.node!==node)continue
    // Never let a follower reserve the turn ahead of its own queue.
    const x=other.x-v.x,z=other.z-v.z
    if(coming.entry===entry&&x*dx+z*dz>0&&Math.abs(z*dx-x*dz)<2.2){
      v.waitSince=null
      return true
    }
    // A continuous stream on a main road must eventually give a side
    // street a turn. Only the front driver in each lane joins this queue.
    if(!node.signal&&other.waitSince!=null&&other.waitSince<v.waitSince)yieldToOther=true
    if(node.signal&&turn<0&&other.turn>=0&&other.speed>1.3&&
       dx*coming.dx+dz*coming.dz<-.84){
      const f=(node.x-other.x)*coming.dx+(node.z-other.z)*coming.dz
      if(f<node.half+5.3+other.speed*1.95)yieldToOther=true
    }
  }
  if(yieldToOther)return true
  v.passage=route;v.passageTurn=turn;v.waitSince=null
  return false
}

// Reuse a sparse index for dense traffic and the parked cars across the
// island. The extra search margin covers movement between index rebuilds.
// Short lists stay on the simpler linear path.
export class Neighbours {
  constructor(pad){
    this.pad=pad;this.cells=new Map();this.pool=[];this.until=-1
  }
  rebuild(items,time){
    this.items=items;this.size=items.length;this.until=time+.08
    this.cells.clear()
    let count=0
    for(const o of items){
      if(o.hidden)continue
      const key=Math.floor(o.x/64)*256+Math.floor(o.z/64)
      let cell=this.cells.get(key)
      if(!cell){
        cell=this.pool[count++]??=[]
        cell.length=0
        this.cells.set(key,cell)
      }
      cell.push(o)
    }
    for(let i=count;i<this.pool.length;i++)this.pool[i].length=0
  }
  find(items,time,actor,radius,out,height=4){
    out.length=0
    if(items.length<54){
      collect(items,actor,radius,out,height)
      return
    }
    if(this.items!==items||this.size!==items.length||this.until<=time)this.rebuild(items,time)
    const r=radius+this.pad
    const l=Math.floor((actor.x-r)/64),h=Math.floor((actor.x+r)/64)
    const a=Math.floor((actor.z-r)/64),b=Math.floor((actor.z+r)/64)
    for(let i=l;i<=h;i++)for(let j=a;j<=b;j++){
      const bin=this.cells.get(i*256+j)
      if(bin)collect(bin,actor,radius,out,height)
    }
  }
}
function collect(items,actor,radius,out,height){
  const {x,y,z}=actor
  for(const o of items){
    if(o===actor||o.hidden)continue
    const dx=o.x-x,dz=o.z-z
    if(dx*dx+dz*dz<radius*radius&&Math.abs(o.y-y)<height)out.push(o)
  }
}

// A player impact temporarily takes a car off its rail. Sweep the whole
// chassis in short steps so a heavy side impact cannot tunnel through a
// storefront. Keep tangential velocity when sliding along a wall.
export function slideDriver(sim,v,dt){
  const {length,width,height}=VEHICLES[v.key]
  const radius=width*.49,span=length-width
  const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
  const slices=Math.ceil(span/radius)
  const steps=Math.max(1,Math.ceil(Math.hypot(v.vx,v.vz)*dt/(radius*.68)))
  for(let i=0;i<steps;i++){
    let x=v.x+v.vx*dt/steps,z=v.z+v.vz*dt/steps
    for(let n=0;n<3;n++){
      let hit=null
      for(let j=0;j<=slices;j++){
        const f=(j/slices-.5)*span
        const part=sim.walls.circle(x+dx*f,z+dz*f,v.y,radius,height*.9)
        if(part&&(!hit||part.depth>hit.depth))hit=part
      }
      if(!hit)break
      const closing=v.vx*hit.nx+v.vz*hit.nz
      if(closing<0){
        v.vx-=hit.nx*closing*1.08;v.vz-=hit.nz*closing*1.08
      }
      if(n===2){x=v.x;z=v.z;break}
      x+=hit.nx*(hit.depth+.004);z+=hit.nz*(hit.depth+.004)
    }
    v.x=x;v.z=z
  }
}
