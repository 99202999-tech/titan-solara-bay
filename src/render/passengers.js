import {mat4} from 'gl-matrix'
import {vehicle,doorSpec} from '../assets/vehicles.js'
import {loft} from '../assets/people-form.js'
import {clamp,packColor,transform} from '../core/math.js'
import {STRIDE,MAT} from '../core/mesh.js'
import {BLEND,MAIN} from './batch.js'

// Reuse the curved window panes, including the seals and pillars at their
// edges. Keep silvered mirrors on the opaque mesh. One extra transparent
// draw per occupied vehicle, with the same damage deformation as the shell.
function glazing(shell,glass,key){
  const {indices,b,n,f}=shell,remap=new Map()
  const pane=i=>{
    if(remap.has(i))return remap.get(i)
    const p=i*7,j=i*STRIDE,y=f[p+1],x=f[p]
    const height=clamp(key==='cab'?(y-.95)/.54:(y-1.16)/.68)
    // The upper tint and the swept highlight follow the glass, not the view.
    const edge=Math.abs(x)>.675?.11:0
    const u=.49+.46*height+edge
    const idx=glass.vert(x,y,f[p+2],n[j+12]/127,n[j+13]/127,n[j+14]/127,
      height>.85?0x8db0d1:0x6889a1,49,0,u)
    remap.set(i,idx)
    return idx
  }
  let end=0
  for(let i=0;i<shell.length;i+=3){
    const j=indices[i]*STRIDE
    if(b[j+19]===MAT.GLASS&&b[j+16]<32){
      glass.index(pane(indices[i]),pane(indices[i+1]),pane(indices[i+2]))
    }else{
      indices[end++]=indices[i];indices[end++]=indices[i+1];indices[end++]=indices[i+2]
    }
  }
  shell.length=end
}

// The stock exterior stops at the backs of the front seats. Looking through
// the quarterlights now reveals the upholstered rear bench and parcel shelf.
function bench(m,key){
  const cab=key==='cab',rim=cab?.961:1.168,h=rim-.378,z=cab?.954:1.264
  const cloth=cab?0x78483b:0x323846,piping=cab?0x985e43:0x545e6d,base=0x20232b
  m.box(0,rim-.068,z+.261,1.596,.088,.546,base,11)
  m.box(0,h-.06,z-.226,1.48,.142,.466,cloth,11)
  m.box(0,h+.205,z,1.478,.508,.144,base,11,.166)
  for(const s of [-1,1]){
    m.box(s*.808,h+.069,z-.18,.119,.586,z-.06,base,11)
    m.box(s*.749,h+.228,z-.207,.073,.064,.454,cloth,11)
    for(const k of [.056,.245,.482,.638]){
      const x=s*k
      m.ellipsoid([x,h+.214,z-.052],[.132,.217,.092],8,5,cloth,11,.166)
      m.tube([x,h+.018,z-.177],[x,h+.401,z-.103],.006,5,piping,11)
    }
    const x=s*.417
    m.ellipsoid([x,h+.468,z+.006],[.163,.095,.089],9,5,cloth,11)
    m.tube([x,rim-.022,z+.271],[x,rim-.012,z+.271],.092,12,0x151723,10)
  }
}

export function passengerShell(models,car,root,opening,windowSide){
  const {key}=car,l=models.r.atmo
  const id='fare:'+key+':'+opening+':'+windowSide
  const mesh=models.get(id,m=>{
    vehicle(m,key,0,opening,windowSide)
    bench(m,key)
    models.get(id+':glass',glass=>glazing(m,glass,key))
  })
  if(models.rider?.driver){
    models.local(models.get('driver-belt',m=>belt(m,-1)),root,...doorSpec(key).seat,.127,0,0,1,MAIN)
  }
  const tint=packColor(l.horizon.map((v,i)=>.17+v*.49+l.zenith[i]*.32))
  models.r.batch.instance(models.cache.get(id+':glass'),root,BLEND,tint,0xffffff,
    clamp(car.damage||0)*.89,0,.94+.15*l.rain)
  return mesh
}

// Lap-and-shoulder webbing from the outside shoulder to the centre buckle.
// Modelled in the seated rig's frame so the belt follows braking and cornering.
function belt(m,side=1,vest=false){
  const extra=vest?.017:0
  const path=[[.256,.59,.133],[.175,.557,-.046],[.129,.49,-.099-extra],
    [.072,.435,-.131-extra],[.017,.385,-.135-extra],[-.045,.313,-.108-extra],
    [-.088,.26,-.095-extra],[-.132,.21,-.072-extra],[-.168,.135,-.029],[-.209,.067,.017]]
  // Give the webbing actual thickness when seen edge-on from the cockpit.
  const edge=(i,s,back=0)=>{
    const [x,y,z]=path[i]
    return [side*(x+s*.017),y-s*.013,z+x*s*.067+back]
  }
  for(let i=1;i<path.length;i++){
    m.quad(edge(i-1,-1),edge(i-1,1),edge(i,1),edge(i,-1),0x242530,MAT.CLOTH)
    for(const s of [-1,1]){
      m.quad(edge(i-1,s),edge(i,s),edge(i,s,.005),edge(i-1,s,.005),0x141721,MAT.CLOTH)
    }
  }
  m.box(-.209*side,.067,.026,.057,.089,.059,0x151721,MAT.RUBBER)
  m.box(-.209*side,.113,.025,.039,.014,.037,0xb73b29)
}

// Hotel Mirage maintenance uniform. The pass is pinned above the chest
// pocket, with insulated tools tucked inside. Millimetre sections use the
// same pattern helper as the rest of the cast.
function vest(m){
  const navy=0x213748,trim=0xffb647
  loft(m,16,[[72,168,113],[103,169,116],[188,166,115],[211,168,116,0,trim],
    [272,170,119,-3],[364,204,137,-9],[441,210,142,-9],[476,209,139,-7],
    [541,210,116],[573,174,99],[591,126,84]],navy,11)
  const seam=[[.085,-.116],[.272,-.123],[.364,-.147],[.441,-.152],[.476,-.147],[.541,-.117],[.573,-.101]]
  for(let i=1;i<seam.length;i++){
    const [a,b]=seam[i-1],[c,d]=seam[i]
    m.tube([0,a,b],[0,c,d],.004,4,0xab9f87,2)
  }
  for(const s of [-1,1]){
    const x=.099*s
    m.box(x,.409,-.134,.099,.098,.021,0x2e5960,11,0,-s*.346)
    m.box(x,.453,-.146,.102,.016,.009,trim,11,0,-s*.346)
  }
  m.box(-.097,.41,-.154,.078,.045,.009,0xf5edce,11,0,.346)
  m.box(-.097,.41,-.159,.062,.009,.006,navy,11,0,.346)
  for(const s of [-1,1]){
    const x=.096+s*.016
    m.tube([x,.456,-.143+s*.006],[x,.514+s*.009,-.126+s*.006],.011,6,s>0?trim:0xbc3c23,10)
  }
}

export function drawPassenger(models,rider,cam){
  if(rider.hidden||cam.film)return
  const a=rider.actor
  const d=Math.hypot(a.x-cam.eye[0],a.z-cam.eye[2],a.y-cam.eye[1])
  if(d>85||a.action==='sit'&&d>21||!models.r.visible(a.x,a.y+.6,a.z,1.45))return
  if(a.action==='sit'){
    models.person(a,true,rider.mount)
    const strap=models.get(rider.electrician?'vest-belt':'lap-belt',m=>belt(m,1,rider.electrician))
    models.r.batch.instance(strap,rider.mount,MAIN)
    if(cam.first&&rider.driver){
      const car=rider.car
      models.r.batch.instance(models.get('rear:'+car.key,m=>bench(m,car.key)),car.model,MAIN)
    }
  }else models.person(a,d<19)
  if(rider.electrician&&d<19){
    const base=a.action==='sit'?rider.mount:transform(a.x,a.y,a.z,0,-a.dir)
    mat4.multiply(models.temp,base,models.personTmp.body)
    models.r.batch.instance(models.get('mirage-workwear',vest),models.temp,MAIN,0xffffff,0xffffff,0,0,2)
  }
}
