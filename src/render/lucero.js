import {MAIN,CAST,MIRROR} from './batch.js'
import {omega,step,spokes} from '../game/lucero.js'
const palette=[0xac4029,0xe9a64e,0x126e72,0x225d85,0x95354a]

export function drawLucero(m,root,flags,dist){
 const r=m.r
 if(r.cfg.detail<1||dist>202*r.cfg.detail)return false
 const set=m.props.request('lucero')
 if(!set?.meridian||!set.seaGate||!set.sunDial||!set.turnstiles||!set.cab||!set.cabFar)return false
 for(const body of [set.seaGate,set.sunDial])r.batch.instance(body,root,flags)
 for(const yaw of [0,Math.PI])m.local(set.turnstiles,root,0,0,0,0,yaw,0,1,flags)
 const eye=r.cam.eye
 for(let i=0;i<spokes;i++){
   const a=m.time*omega+step*i
   const x=23*Math.cos(a),y=27+23*Math.sin(a)
   const range=Math.hypot(root[12]-eye[0],root[13]+y-eye[1],root[14]-x-eye[2])
   const detail=i===m.ride?.index||range<24*r.cfg.detail
   let visible=flags
   if((visible&MAIN)&&!r.visible(root[12],root[13]+y-1.23,root[14]-x,2.38))visible&=~MAIN
   m.local(set.meridian,root,0,27,0,0,0,a,1,flags)
   if(visible&(MAIN|CAST|MIRROR)){
      m.local(detail?set.cab:set.cabFar,root,x,y,0,0,0,0,1,visible,palette[i%5])
   }
 }
 return true
}

