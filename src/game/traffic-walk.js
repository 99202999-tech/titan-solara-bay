import {clamp} from '../core/math.js'
import {VEHICLES} from '../assets/vehicles.js'
import {cityWidth} from '../world/geo.js'
import {approachTo,crossesRoute} from './traffic.js'

// The approach starts back on the pavement. Occupy the crossing only
// after reaching the curb, looking both ways and checking the walk time.
export function crossAt(p,node,dx,dz,half){
  p.crosswalk={node,dx,dz,half,dir:Math.atan2(dx,-dz),wait:0,check:0,
    pace:Math.max(p.pace,2.1,(half*2+2.8)/6.7)}
  p.crossing=0
}

// A shoulder may join a side road at an angle or end at a bridge. Do not
// route walkers across uncontrolled motorway slip roads or acute forks.
export function shoulderEnd(p,along){
  const route=approachTo(p.path,p.sign)
  if(!route)return false
  const {node,entry,dx,dz}=route
  const remain=(p.sign>0?p.path.len-along:along)+route.extra
  if(remain>route.half+3.1)return false
  let onward=false,half=0
  for(const arm of node.links){
    const e=arm.e
    if(e===entry)continue
    const cos=(dx*e.tx+dz*e.tz)*arm.sign
    if(e.name===entry.name&&!e.bridge&&!e.tunnel&&cos>.7){onward=true;continue}
    const side=(dx*e.tz-dz*e.tx)*arm.sign
    if(side*p.lane*p.sign<=0)continue
    if(Math.abs(side)<.77||e.type==='highway')return true
    half=Math.max(half,e.half/Math.abs(side))
  }
  if(!onward)return true
  if(half>0)crossAt(p,node,dx,dz,half)
  return false
}

function clearToCross(sim,p,m,remain){
  for(const v of sim.vehicles){
    const x=v.x-p.x,z=v.z-p.z
    if(v.hidden||Math.abs(x)>64||Math.abs(z)>64||Math.abs(v.y-p.y)>2.4)continue
    const along=x*m.dx+z*m.dz,side=z*m.dx-x*m.dz
    const spec=VEHICLES[v.key],long=spec.length*.5+.43,wide=spec.width*.5+.54
    // A parked van, or a car still clearing the last phase, can cover a
    // zebra crossing even when its centre is already clear.
    const facing=Math.abs(Math.sin(v.dir)*m.dx-Math.cos(v.dir)*m.dz)
    const radius=wide+(long-wide)*facing
    if(along>=-radius&&along<remain+radius&&Math.abs(side)<long-(long-wide)*facing)return false
    if(v.passage?.node===m.node&&crossesRoute(v,v.passage,m))return false
    const across=v.vz*m.dx-v.vx*m.dz
    if(side*across>=0||Math.abs(across)<.65)continue
    const t=-side/across
    if(t>2.65)continue
    const pass=along+(v.vx*m.dx+v.vz*m.dz)*t
    if(pass> -radius&&pass<remain+radius&&Math.abs(pass-m.pace*t)<radius+2.3)return false
  }
  return true
}

export function crossingSpeed(sim,p,goal,dt){
  const m=p.crosswalk
  const along=(p.x-m.node.x)*m.dx+(p.z-m.node.z)*m.dz
  if(along>m.half+.86){
    p.crossing=0;p.crosswalk=null
    return goal
  }
  if(p.crossing||along>-.05-m.half){
    p.crossing=1
    return Math.max(goal,m.pace)
  }
  if(along< -m.half-1.24)return goal
  m.wait+=dt;m.check-=dt
  if(m.wait>.39&&m.check<=0){
    m.check=.17
    // A narrow street takes less time than the full four-lane boulevard.
    const remain=m.half-along+.65,duration=remain/m.pace+.43
    if((!m.node.signal||!sim.roads.isRed(m.node,m.dir,sim.time)&&
       !sim.roads.isRed(m.node,m.dir,sim.time+duration))&&clearToCross(sim,p,m,remain)){
      p.crossing=1
      return Math.max(goal,m.pace)
    }
  }
  return 0
}

function space(step,p,x,z,r){
  const dx=step.x-x,dz=step.z-z,len=dx*dx+dz*dz
  if(len>=r*r)return
  const scale=len>1e-8?r/Math.sqrt(len)-1:0
  if(!scale){step.x+=Math.cos(p.dir)*r;step.z+=Math.sin(p.dir)*r}
  else {step.x+=dx*scale;step.z+=dz*scale}
}

// Steering handles ordinary encounters. Resolve the last few centimetres
// at close range, including the side of a long vehicle whose centre is
// already behind the walker. Walls are resolved after this step.
export function pedestrianStep(sim,p,x,z){
  const step=p.step??={}
  step.x=x;step.z=z
  if(!p.path&&!p.beach&&!p.panic){
    const east=p.axis==='x',n=Math.round(p.lane/120),side=Math.sign(p.lane-n*120)
    const line=n*120+side*(cityWidth(n,p.axis)+.46)
    const margin=(line-(east?z:x))*side
    if(margin>0&&margin<.8){
      if(east)step.z=line
      else step.x=line
    }
  }
  for(const q of p.nearby){
    if(q.hidden||q===p||Math.abs(p.y-q.y)>1.65)continue
    space(step,p,q.x,q.z,.62)
  }
  if(!sim.vehicle&&Math.abs(sim.player.y-p.y)<1.7)space(step,p,sim.player.x,sim.player.z,.73)
  const door=sim.transfer?.spot
  if(door&&Math.abs(door.y-p.y)<1.7)space(step,p,door.x,door.z,1)
  for(const v of p.cars){
    if(v.hidden||Math.abs(v.y-p.y)>2||Math.abs(v.x-x)>5.1||Math.abs(v.z-z)>5.1)continue
    const {length,width}=VEHICLES[v.key]
    const dx=Math.sin(v.dir),dz=-Math.cos(v.dir)
    const arm=(length-width)*.5
    const f=clamp((step.x-v.x)*dx+(step.z-v.z)*dz,-arm,arm)
    space(step,p,v.x+dx*f,v.z+dz*f,width*.5+.36)
  }
  return step
}

// Keep the chosen side of a parked vehicle until its rear has been passed.
// Re-evaluating the side in a walker's rotating frame can make a jogger
// oscillate at the bumper instead of walking around it.
export function passParked(sim,p,dir){
  if(p.panic>0||p.crossing||!p.cars.length){
    p.around=null
    return dir
  }
  const dx=p.path?p.sign*p.path.tx:p.axis==='x'?p.sign:0
  const dz=p.path?p.sign*p.path.tz:p.axis==='z'?p.sign:0
  for(const v of p.cars){
    if(v.hidden||Math.abs(v.speed)>.65||Math.abs(v.y-p.y)>2)continue
    const x=v.x-p.x,z=v.z-p.z,forward=x*dx+z*dz,lateral=z*dx-x*dz
    if(forward< -5||forward>8||Math.abs(lateral)>5.5)continue
    const {length,width}=VEHICLES[v.key]
    const tx=Math.sin(v.dir),tz=-Math.cos(v.dir)
    const extent=.5*(width+(length-width)*Math.abs(dx*tx+dz*tz))
    const margin=.5*(width+(length-width)*Math.abs(dx*tz-dz*tx))+.68
    if(forward< -extent-.73||forward>extent+3.2)continue
    if(v!==p.around){
      if(forward<-.4||Math.abs(lateral)>margin-.15)continue
      let side=lateral>.25?-1:1
      const clear=s=>{
        const sx=v.x-dz*margin*s,sz=v.z+dx*margin*s
        if(!p.path&&!p.beach){
          const n=Math.round(p.lane/120),edge=Math.sign(p.lane-n*120)
          if(((p.axis==='x'?sz:sx)-n*120)*edge<cityWidth(n,p.axis)+.51)return false
        }
        for(const t of [-extent,0,extent]){
          if(sim.walls.circle(sx+dx*t,sz+dz*t,p.y,.41,1.7))return false
        }
        return true
      }
      if(!clear(side)&&clear(-side))side=-side
      p.around=v;p.passSide=side
    }
    const slope=clamp((lateral+p.passSide*margin)/Math.max(.7,forward-extent),-1.56,1.56)
    return Math.atan2(dx-dz*slope,-dz-dx*slope)
  }
  p.around=null
  return dir
}
