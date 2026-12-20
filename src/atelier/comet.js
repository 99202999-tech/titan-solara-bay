// The same compressed Blender panels, light pivots, tyres, body kit and
// articulated window frames as the driver's car on La Avenida.
import {mat4} from 'gl-matrix'
import {transform} from '../core/math.js'
import {VEHICLES,doorSpec} from '../assets/vehicles.js'
import {headPivot} from '../render/comet-pack.js'

function swing(point,rx,ry){
   const m=transform(...point,rx,ry,0)
   mat4.translate(m,m,point.map(n=>-n))
   return m
}
export const carStudy={
  id:'comet',file:'comet-v1',packed:true,name:'Comet C12',label:'Grand tourer',tag:'The long way home',
  text:'A low roof, two pop-up headlights and a stack of cassettes for the coast road. Open the doors, switch on the lights and pick a finish for the body.',
  size:4.6,center:[0,.54,0],yaw:-.717,pitch:.176,fill:.798,color:'#ff9667',
  pose(add,t,e,amp,state){
     const paint=state.paint??0xec2821,pack=state.kit||0
     const panel=(name,m)=>add(name,0,0,0,0,0,0,m,paint)
     panel('body')
     const left=swing(doorSpec('comet',-1).pivot,0,doorSpec('comet',-1).angle*e)
     const right=swing(doorSpec('comet',1).pivot,0,doorSpec('comet',1).angle*e)
     panel('left',left);panel('right',right)
     const lift=state.mood*state.mood*(3-2*state.mood)
     panel('lamps',swing(headPivot,.433*lift,0))
     if(pack===1)panel('street')
     if(pack===2){panel('rally');panel('rallyLeft',left);panel('rallyRight',right)}
     for(const [i,[ox,oy,oz,radius,width,steer]] of VEHICLES.comet.wheels.entries()){
        const rx=0,ry=steer?.158*e:0,sign=Math.sign(ox)
        const tire=transform(ox,oy,oz,rx,ry,0,sign,1,1)
        add(i<2?'frontRim':'rearRim',0,0,0,0,0,0,tire)
        const brake=transform(ox,oy,oz,0,ry,0,sign,1,1)
        brake[12]+=brake[0]*width*.183
        brake[14]+=brake[2]*width*.183
        add('caliper',0,0,0,0,0,0,brake)
     }
     add('glass')
     panel('leftGlass',left);panel('rightGlass',right)
  }
}

