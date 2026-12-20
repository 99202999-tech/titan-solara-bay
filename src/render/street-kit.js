// La Avenida. Blender parts are in metres, with each signal facing +Z.
// Keep the original plans as the single source of positions and phases.
import {MAIN,CAST,MIRROR} from './batch.js'
import {chunkAt} from '../world/geo.js'
import {signalPole} from '../world/road-detail-city.js'

const base={x:0,y:0,z:0,rot:0,extra:{tx:0,tz:1}}
const y=5.08,centre=7.65,radius=3.12
// The two integrated presets reserve the polished fittings for closeups.
const close=q=>q<1?q*q:q
export class StreetKit {
 constructor(models){
   this.m=models
   this.groups=new WeakMap()
   const {plan}=models.world
   for(const post of plan.signals){
     const tile=plan.tiles.get(chunkAt(post.x,post.z))
     let list=this.groups.get(tile)
     if(!list){list=[];this.groups.set(tile,list)}
     list.push(post)
   }
 }
 parts(){
   return this.set??=this.m.props.request('avenida')
 }
 lamp(distance,quality,main=true){
   const set=this.parts()
   if(!set)return null
   if(main&&distance<29*close(quality))return set.lamp
   return distance<92*quality?set.lampMid:set.lampFar
 }
 body(set,level){
   const body=level===0?set?.signal:level===1?set?.signalMid:set?.signalFar
   // First frame, offline or failed fetch: share procedurally generated
   // stand-ins instead of baking 466 separate poles into the tile meshes.
   return body||this.m.get(level?'signalSimple':'signalPost',m=>signalPole(m,base,level?1:0))
 }
 lens(set,red,full,color){
   const glass=red?(full?set?.signalRed:set?.signalRedFar):(full?set?.signalGreen:set?.signalGreenFar)
   return glass||this.m.get('lamp'+color,m=>m.tube([0,0,-.038],[0,0,.038],.23,9,color,4))
 }
 signals(tile,t,night,quality){
   const list=this.groups.get(tile)
   if(!list)return
   const m=this.m,r=m.r,b=r.batch,[ex,ey,ez]=r.cam.eye
   const limit=Math.min(425,239*quality+101),shadow=r.shadowRange*1.3+radius
   for(const {node,dir,x,z,tx,tz} of list){
     const dx=ex-x,dz=ez-z,dy=ey-centre
     const d2=dx*dx+dz*dz+dy*dy
     if(d2>limit*limit)continue
     const main=tile.flags&MAIN&&r.visible(x,centre,z,radius)
     const cast=tile.flags&CAST&&Math.abs(r.shadowFocus[0]-x)<shadow&&Math.abs(r.shadowFocus[2]-z)<shadow
     const mirror=tile.flags&MIRROR&&r.visible(x,-centre,z,radius)
     const probe=tile.flags>15&&d2<169*169&&r.probe?.visible(x,centre,z,radius)
     if(!main&&!cast&&!mirror&&!probe)continue
     const flags=(main?MAIN:0)|(cast?CAST:0)|(mirror?MIRROR:0)
     const set=this.parts(),rot=Math.PI-dir
     const d=Math.sqrt(d2)
     const level=main&&d<23*close(quality)?0:d<88*quality?1:2
     if(flags)b.place(this.body(set,level),x,y,z,rot,1,flags)
     if(probe)b.place(this.body(set,2),x,y,z,rot,1,probe)
     if(!(main||mirror||probe)||Math.abs(dx)>151||Math.abs(dz)>151)continue
     const red=m.world.roads.isRed(node,dir,t)
     const color=red?0xff2518:0x24ff99
     const h=red?10.06:8.93,fx=x+tx*.246,fz=z+tz*.246
     // A distant refractor is only a few pixels wide. Use the smooth
     // glass there to avoid undersampling its rings at driving speeds.
     const facing=dx*tx+dz*tz>.246
     const full=main&&facing&&d<14*close(quality)
     if(main||mirror)b.place(this.lens(set,red,full,color),fx,h,fz,rot,1,flags&~CAST)
     if(probe)b.place(this.lens(set,red,false,color),fx,h,fz,rot,1,probe)
     // Do not leak the halo through the opaque back of the head.
     if(main&&night>.18&&facing)m.glow(x+tx*.37,h,z+tz*.37,2.78,color,night*.78)
   }
 }
}
