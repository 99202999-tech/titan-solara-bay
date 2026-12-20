import {mat4} from 'gl-matrix'
import {PI,angle,clamp,ease,transform} from '../core/math.js'
import {chunkAt} from '../world/geo.js'
import {piers} from '../world/plan.js'
import {stalls,ladders} from '../game/pier.js'
import {simpleBooth,simpleGate,simpleSteps} from '../assets/pier.js'
import {MAIN,CAST,MIRROR} from './batch.js'

const ivory=0xffffff
const colours=[0xe76622,0x217aad,0xcd565d,0xc86d98,0x028a83,0xc97f23]
const site=piers[0],tileKey=chunkAt(site.x,site.z),shore=site.z-site.d/2
const tracks=new WeakMap()
const deckNames=Array.from({length:5},(_,k)=>['pierTeak'+k,'pierCourse'+k,'pierCalk'+k])
const sides=[-1,1]
const chalk=0xffdf9a

// The approach rests on the actual sand mesh until it meets the raised pier.
// Build once per Terrain. Two affine slopes keep neighbouring sections flush
// at the joints without submitting a new static mesh or sampling every frame.
function walk(terrain){
 if(tracks.has(terrain))return tracks.get(terrain)
 const pieces=[],x=site.x
 const height=(x,z)=>Math.max(terrain.at(x,z),site.y)
 for(let j=0;j<34;j++){
   const z=744.75+1.5*j
   const head=height(x,z-.75),tail=height(x,z+.75)
   const m=transform(x,(head+tail)*.5+.018,z)
   m[1]=(height(x+2.637,z)-height(x-2.637,z))/5.274
   m[9]=(tail-head)/1.5
   pieces.push(m)
 }
 tracks.set(terrain,pieces)
 return pieces
}

function entrance(m,set,flags,close){
 const {r}=m,{batch:b}=r,{x,y}=site,z=799.635
 // Avoid drawing the entire 26 m arch behind a customer at the window.
 // Retain a nearby shadow caster even if only its shadow remains visible.
 const facing=r.visible(x,y+5.624,z,14)&&(r.visible(x,y+7.82,z,3.588)||
     sides.some(s=>r.visible(x+s*6.502,y+7.086,z,3.924)||
                   r.visible(x+s*11.41,y+5.139,z,3.253)))
 const cast=close&&(flags&CAST)&&Math.abs(r.cam.eye[2]-z)<42
 const mask=(facing?MAIN:0)|(cast?CAST:0)|(close?(flags&MIRROR):0)
 if(!mask)return
 if(!set){b.place(m.get('southGate',simpleGate),x,y,z,PI,1,mask);return}
 b.place(set.pierGate,x,y,z,PI,1,mask)
 if(close&&facing){
   for(const s of sides)if(r.visible(x+s*9.456,y+6.318,z,2.184))
      b.place(set.pierShell,x+s*9.456,y+5.827,z-.074,PI,1,MAIN)
   const a=.31*r.atmo.night
   if(a>.015)for(const s of sides)m.glow(x+s*12.951,y+5.37,z-.209,2.882,chalk,a)
 }
}

function flooring(m,set,ex,ey,ez,q){
 const {r}=m,{batch:b}=r,{x,y}=site
 const detail=6.9+5.1*q,bolts=q>=1.14?Math.min(10.9,5.4*q):0
 if(ez<878){
    for(const a of walk(m.world.terrain)){
       if(Math.hypot(a[12]-ex,a[13]-ey,a[14]-ez)<84&&r.visible(a[12],a[13],a[14],2.97))
          b.instance(set.pierApron,a,MAIN)
    }
 }
 for(let i=1;i<26;i++){
   const fz=shore+3+6*i
   const dd=(fz-ez)**2+(y-ey)**2
   if(dd>88*88)continue
   for(let j=0;j<5;j++){
     const fx=x+(j-2)*7.728
     const d2=dd+(fx-ex)**2
     if(d2>88*88||!r.visible(fx,y,fz,5.988))continue
     const reverse=(i+i%3)%2,names=deckNames[reverse?4-j:j]
     b.place(set[names[d2<detail*detail?0:1]],fx,y,fz,reverse*PI,1,MAIN)
     if(d2<bolts*bolts)b.place(set[names[2]],fx,y,fz,reverse*PI,1,MAIN)
   }
 }
}

function edge(m,set,ex,ey,ez,flags,q){
 const {r}=m,{batch:b}=r,{x,y}=site
 for(const s of sides){
   const fx=x+s*20,post=fx-s*.4,rot=s*PI*.5
   const d2=(fx-ex)**2+(y-ey)**2
   if(d2>93*93)continue
   const visible=(z,h,radius,far)=>d2+(z-ez)**2<far*far&&r.visible(fx,y+h,z,radius)
   for(let j=0;j<5;j++){
     const z=803+26*j
     if(visible(z,2.88,13.07,89))b.place(set.pierLamps,post,y,z,PI*.5,1,MAIN)
   }
   const z=s===1?920:868,hub=post-s*2.67
   if(visible(z,3.64,6.26,79)){
      b.place(set.pierLookout,post,y,z,-rot,1,flags,ivory,s===1?0x1b8c90:0xc55350)
      if(d2+(ez-z)**2<32**2)b.place(set.pierCompass,hub,y,z,0,1,MAIN)
      if(r.atmo.night>.24)m.glow(hub,y+3.546,z,2.1,chalk,.45*r.atmo.night)
   }
   // The deck hides these pieces from an observer on the landward side.
   // Their silhouette and reflections matter most from the water.
   if((ex-fx)*s<-.87&&ey>y+.05&&!r.mirror)continue
   const mask=flags&(MAIN|MIRROR)
   for(let i=1;i<26;i++){
     const pz=shore+3+6*i
     if(visible(pz,-.247,3.129,28*q))b.place(set.pierFascia,fx,y,pz,rot,1,mask)
   }
   for(const pz of [851.72,872.88,897.48,921.46])
      if(visible(pz,-1.021,1.17,35*q))b.place(set.pierFender,fx,y,pz,rot,1,mask)
 }
}

// The gameplay coordinates and rotation come from the same data used for E.
// No added walls. The two climbs end on the original walkable surface.
export function drawPier(m){
 const {r,world:w}=m,[ex,ey,ez]=r.cam.eye
 const dx=Math.abs(ex-site.x),dz=Math.abs(ez-842)
 if(dx>174||dz>248||ey>179)return
 const tile=w.plan.tiles.get(tileKey)
 if(!tile||!(tile.flags&MAIN)||!w.visibleTiles.includes(tile))return
 const flags=tile.flags&(MAIN|CAST|MIRROR),q=r.cfg.detail
 const dist=Math.hypot(Math.max(0,dx-20),Math.max(0,dz-98),ey-site.y)
 if(dist>148)return
 const set=q>=.92&&dist<119?m.props.request('pier'):null
 entrance(m,set,flags,Math.hypot(ex-site.x,ey-site.y,ez-800)<87)
 for(const k of ladders){
   if(Math.hypot(ex-k.x,ey-site.y,ez-k.z)>56||!r.visible(k.x,site.y-1.6,k.z,2.36))continue
   const steps=set?.pierSteps||m.get('southSteps',simpleSteps)
   r.batch.place(steps,k.x,site.y,k.z,-k.dir,1,flags)
 }
 if(!set)return
 if(dist<89)flooring(m,set,ex,ey,ez,q)
 if(dist<93)edge(m,set,ex,ey,ez,flags,q)
}

function seller(m,o,stall,d,set){
 const {r}=m,{detail:q}=r.cfg
 if(d>Math.min(23,9+8*q))return
 const [ex,,ez]=r.cam.eye
 const dir=-o.rot,turn=Math.sin(dir)
 if((ex-o.x)*turn<-.974)return
 // Keep the eye line just above the register. A visitor at the counter
 // gets the seller's attention without lifting an arm into the awning.
 const x=o.x+turn*.197,z=o.z-.048*turn,y=o.y+.166
 const phase=m.time*(1.131+.031*stall.index)+stall.index*3.431
 const look=clamp(angle(Math.atan2(ex-x,z-ez)-dir),-.381,.381)
 const greeting=1-ease(2.8,6.1,d)
 const gaze=greeting*look+(1-greeting)*.131*Math.sin(phase*.731)
 const speech=m.pierVoice
 const speaks=speech?.index===stall.index&&m.time>=speech.start&&m.time<speech.end
 const actor={x,y,z,ground:y,style:stall.style,phase,dir:dir+gaze,noShade:true,
    accent:colours[stall.index],action:speaks?'talk':d<4.4?'listen':'idle',speed:0}
 if(speaks){
    actor.mouth=speech.mouth
    actor.speaking=speech.speaking
 }
 if(d<9&&set?.stallApron&&m.personTmp&&r.visible(x,y+1,z,1.732)){
    // Attach the serving apron to the same pose matrices as the torso.
    const root=transform(x,y,z,0,-actor.dir)
    m.person(actor,true,root)
    mat4.multiply(m.temp,root,m.personTmp.body)
    r.batch.instance(set.stallApron,m.temp,MAIN,ivory,actor.accent)
 }else m.person(actor)
}

export function drawPierKiosk(m,o,flags,d){
 const stall=stalls.find(k=>k.z===o.z&&Math.abs(k.x-o.x)===2.25)
 if(!stall)return false
 const {r}=m,{batch:b}=r,q=r.cfg.detail
 const i=stall.index,accent=colours[i],yaw=o.rot+PI
 const set=q>=.92&&d<93?m.props.request('market'):null
 const roof=d<41+15*q
 if(!set||!roof){
   const mesh=m.get('southShop'+i,g=>simpleBooth(g,stall.label.toUpperCase()))
   b.place(mesh,o.x,o.y,o.z,yaw,1,flags,ivory,accent)
 }else{
   const root=transform(o.x,o.y,o.z,0,yaw)
   b.instance(set.stallCabin,root,flags,ivory,accent)
   b.instance(set['stallSign'+i],root,flags)
   if(d<39&&(flags&MAIN)){
      const side=Math.sign((o.z-r.cam.eye[2])*Math.sin(yaw))
      if(side&&Math.abs(o.z-r.cam.eye[2])>2.077)
         m.local(set['stallEave'+i],root,side*2.104,0,0,0,side*PI*.5,0,1,MAIN)
   }
   if(i===5){
      m.local(set.stallToken,root,0,4.197,.999,0,0,r.cfg.reduced?0:m.time*.347,1,flags)
   }
   if(d<15+9*q&&(flags&MAIN))b.instance(set.stallJoinery,root,MAIN,ivory,accent)
   if(d<8+7.6*q&&(flags&MAIN)){
      b.instance(set.stallCashier,root,MAIN,ivory,accent)
      b.instance(set['stallStock'+i],root,MAIN)
   }
 }
 if(flags&MAIN){
    // Share the existing local fill lamp. Windows are 20 m apart, so the
    // fade radius admits just one lamp and no extra lighting pass.
    if(d<9&&!r.cam.film&&r.u?.practical&&r.u.practical[3]===0){
       const warm=(.209+.373*r.atmo.night)*(1-ease(4.767,9,d))
       r.u.practical.set([o.x+1.034*Math.sin(yaw),o.y+2.086,o.z,warm])
       if(r.mirror)r.v?.practical?.set(r.u.practical)
    }
    if(!r.cfg.shadow&&d<29)m.flat(o.x,o.y+.025,o.z,5.92,4.38,40,0x211c29,.37*(1-ease(22,29,d)),o.rot)
    seller(m,o,stall,d,set)
    if(d<23&&r.atmo.night>.24)
       m.glow(o.x+1.238*Math.sin(yaw),o.y+2.151,o.z,1.661,chalk,.246*r.atmo.night)
 }
 return true
}
