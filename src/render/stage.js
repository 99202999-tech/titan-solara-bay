// Radio Horizonte • a double-sided stage under an arched canvas canopy.
// The deck and gantries are rigid. Each can pivots in a two-axis yoke, so
// its cone, lens and pool of light stay aligned as it sweeps across the deck.
import {transform,apply,PI} from '../core/math.js'
import {MAIN,BLEND} from './batch.js'

const sides=[-1,1]
const ice=0x44f2ea,rose=0xff4c68,honey=0xffbb5a
const shape=transform(),beam=transform()

function fogCone(m,a,b,width,color,alpha){
 const mesh=m.get('stageHaze',g=>g.quad([-.5,0,0],[.5,0,0],[.09,1,0],[-.09,1,0],
   0xffffff,42,[[0,0],[1,0],[1,1],[0,1]]))
 // A soft tapered sheet parallel to the camera's right vector.
 for(let i=0;i<3;i++){
   beam[i]=m.r.right[i]*width
   beam[4+i]=a[i]-b[i]
   beam[12+i]=b[i]
 }
 m.r.batch.instance(mesh,beam,BLEND,color,0xffffff,0,0,alpha)
}

function lamp(m,set,flags,x,y,z,tx,tz,color,light){
 const dx=tx-x,dz=tz-z,dy=.783-y
 const yaw=Math.atan2(dx,dz),pitch=Math.atan2(-dy,Math.hypot(dx,dz))
 m.local(set.stageYoke,shape,x,y,z,0,yaw,0,1,flags)
 m.local(set.stageSpot,shape,x,y,z,pitch,yaw,0,1,flags,color)
 if(!(flags&MAIN))return
 const k=.439/Math.hypot(dx,dy,dz)
 const lens=apply(shape,[x+dx*k,y+dy*k,z+dz*k])
 const floor=apply(shape,[tx,.783,tz])
 m.glow(...lens,2.4,color,.33+.42*light)
 m.flat(...floor,3.8,2.83,41,color,.19+.35*light)
 fogCone(m,lens,floor,2.42,color,.27*light)
}

export function drawStage(m,set,o,flags,t,d){
 const {r}=m
 transform(o.x,o.y,o.z,0,o.rot,0,o.s,o.s,o.s,shape)
 // Keep the curved skyline in reflections and long shots. At distance all
 // hardware and both faces of the sign use one low-cost static draw.
 const close=d<45,limit=Math.min(88,48+26*r.cfg.detail)
 const distant=d>=limit?flags:close?0:flags&~MAIN
 if(distant){
   r.batch.instance(set.stageDistant,shape,distant)
   flags&=~distant
   if(!flags)return
 }
 const light=.19+.81*r.atmo.night
 const now=r.cfg.reduced?0:t+(r.cam.film?.t||0)
 r.batch.instance(set.stage,shape,flags)
 m.local(set.stageKeys,shape,-3.23,0,.104,0,.39,0,1,flags)
 m.local(set.stageGuitar,shape,3.012,0,1.173,0,-.256,0,1,flags)
 if(close&&flags&MAIN){
   m.flat(...apply(shape,[0,.771,0]),6.37,5.93,40,0x151626,.61)
   m.flat(...apply(shape,[3.012,.771,1.173]),1.51,1.54,40,0x151626,.48)
   m.flat(...apply(shape,[-3.23,.771,.104]),3.179,1.551,40,0x151626,.48)
 }
 for(const s of sides){
   const turn=s<0?PI:0
   m.local(set.stageMonitor,shape,-4.061*s,0,2.919*s,0,turn-s*.021,0,1,flags)
   m.local(set.stageMic,shape,-1.621*s,0,2.407*s,0,turn,0,1,flags)
   m.local(set.stageRack,shape,4.278*s,0,s*1.652,0,turn,0,1,flags)
   if(flags&MAIN){
     m.glow(...apply(shape,[4.593*s,1.958,s*1.884]),1.81,0xff121a,.38+.39*light)
     if(close){
       m.flat(...apply(shape,[-4.061*s,.771,2.919*s]),2.075,1.403,40,0x151626,.6)
       m.flat(...apply(shape,[4.278*s,.771,s*1.652]),2.958,1.878,40,0x151626,.58)
       m.flat(...apply(shape,[-1.621*s,.771,2.407*s]),1.127,1.127,40,0x151626,.39)
     }
   }
   m.local(set.stageBadge,shape,0,0,0,0,turn,0,1,flags)
   if(flags&MAIN)m.glow(...apply(shape,[0,5.75,s*3.86]),9,rose,.17*light,44,.44)
   for(const a of sides){
     const x=a*6.026,z=s*2.519
     m.local(set.stageTower,shape,a*7.36,0,s*3.34,0,turn,0,1,flags)
     m.local(set.stageSpeaker,shape,x,0,z,0,turn+a*s*.14,0,1,flags)
     if(close&&flags&MAIN)m.flat(...apply(shape,[x,.771,z]),2.83,2.47,40,0x151626,.61)
     const w=now*.41+a*1.72+s*2.7
     lamp(m,set,flags,a*5.98,5.36,s*3.278,a*(2.43+1.02*Math.sin(w)),s*(1.79+.31*Math.cos(w)),a*s>0?ice:rose,light)
     lamp(m,set,flags,a*3.41,4.049,s*3.431,a*(.943+.91*Math.cos(w*.65)),s*(2.162+.52*Math.sin(w*.83)),a*s<0?ice:honey,light)
   }
 }
}
