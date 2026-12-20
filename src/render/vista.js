// VISTA Hotel • the arrival court faces +X and the promenade faces +Z.
// Modules mount on the existing lobby and upper cornice.
import {transform,apply,PI,clamp} from '../core/math.js'
import {MAIN,CAST} from './batch.js'

const sides=[-1,1]
const root=transform()
const amber=0xffac54,aqua=0x5bddde

function entrance(m,set,b,flags,side,reach){
  const {r}=m,[ex,ey,ez]=r.cam.eye
  const x=b.x+(side?b.w*.5:0),z=b.z+(side?0:b.d*.5)
  const facing=side?ex-x:ez-z
  if(facing<-.41)return
  const y=b.y,d=Math.hypot(ex-x,ey-y-3.237,ez-z)
  if(d>91*reach||!r.visible(x,y+3.853,z,12.137))return
  const step=side?(b.d-2.12)/7:(b.w-2.15)/5
  const dark=clamp(r.atmo.night,0,1)
  const near=d<42*reach,shade=near&&(flags&CAST)&&d<r.shadowRange?MAIN|CAST:MAIN
  transform(x,y,z,0,side?PI*.5:0,0,1,1,1,root)
  const place=(mesh,u=0,v=0,t=0,yaw=0,size=1,pass=MAIN)=>
    m.local(mesh,root,u,v,t,0,yaw,0,size,pass)
  const halo=(u,v,t,w,col,power,stretch=1)=>{
    if(!dark)return
    m.glow(...apply(root,[u,v,t]),w,col,power*dark,44,stretch)
  }
  if(d<75*reach&&r.visible(x+(side?1.706:0),y+4.076,z+(side?0:1.706),5.981)){
    place(set.vistaMarquee)
    place(side?set.vistaHotel:set.vistaLetters)
    place(set.vistaSeal,0,5.483,2.117,0,.351)
    halo(0,4.132,2.378,7.77,amber,.137,.269)
    if(near)place(set.vistaPortal)
    if(d<54*reach){
      place(set.vistaShell,0,0,0,0,1,shade)
      halo(0,2.971,3.519,7.51,aqua,.124,.144)
      if(dark>.025)m.flat(...apply(root,[0,.037,1.58]),7.019,2.764,41,amber,.137*dark,side?PI*.5:0)
    }
  }
  const blade=(side?-1:1)*1.5*step
  if(d<54*reach&&r.visible(x+(side?1.841:blade),y+3.467,z+(side?-blade:1.841),2.03)){
    place(set.vistaPennant,blade,0,0,PI*.5,1,shade)
  }
  for(const s of sides){
    const u=s*step*.5
    if(near&&r.visible(x+(side?1.158:u),y+1.94,z+(side?-u:1.158),2.082)){
      place(set.vistaLantern,u)
      halo(u,2.586,.921,2.36,amber,.36,1.368)
      if(dark>.025)m.flat(...apply(root,[u,.035,1.21]),2.431,2.28,41,amber,.19*dark)
    }
    const a=step*2*s
    if(!r.visible(x+(side?0:a),y+4.357,z-(side?a:0),2.881))continue
    place(set.vistaAwning,a,0,0,0,1,shade)
  }
}

export function drawVista(m,b,flags){
  const {r}=m,[ex,ey,ez]=r.cam.eye
  if(!(r.cfg.detail>1.08)||!(flags&MAIN))return
  const reach=clamp(r.cfg.detail*.802,.923,1.328)
  const x=b.x+b.w*.5,z=b.z,y=b.y+b.h
  const distance=Math.hypot(Math.max(0,Math.abs(b.x-ex)-b.w*.5),Math.max(0,ey-y),
                            Math.max(0,Math.abs(b.z-ez)-b.d*.5))
  if(distance>114*reach||!m.props)return
  const set=m.props.request('vista')
  if(!set?.vistaMarlin||!set.vistaPortal)return
  if(ex>x-2.74||ey>y-.21){
    const d=Math.hypot(x-ex,y-ey,z-ez)
    if(d<98*reach&&r.visible(x,y-9.314,z,13.119)){
      transform(x,b.y,z,0,PI*.5,0,1,1,1,root)
      m.local(set.vistaSpine,root,0,5.16,0,0,0,0,1,MAIN)
      if(r.visible(x+1.692,y+.873,z,2.761)){
        const mesh=d<56*reach?set.vistaMarlin:set.vistaSeal
        m.local(mesh,root,0,b.h+.873,1.692,0,0,0,1,MAIN)
        if(r.atmo.night)m.glow(x+1.946,y+.873,z,5.3,amber,.22*r.atmo.night)
      }
    }
  }
  entrance(m,set,b,flags,false,reach)
  entrance(m,set,b,flags,true,reach)
}

