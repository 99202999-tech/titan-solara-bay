import {mat4} from 'gl-matrix'
import {TAU,clamp,lerp,ease,hash,mod,random,transform} from '../core/math.js'
import {MAT} from '../core/mesh.js'
import {VEHICLES} from '../assets/vehicles.js'
import {isTunnel,tunnelY} from '../world/terrain.js'
import {BLEND,MAIN,MIRROR,CAST} from './batch.js'

// All effects have their own visual clock and PRNG. Rendering, including photo
// mode and hardware-dependent quality, must never influence gameplay randomness.
// A fixed-size pool holds the fields that survive from one frame to the next.
// Rain, the flock animations and insect paths are evaluated analytically.
const PUFF=0, DROP=1, SPARK=2, CIRCLE=3, WAKE=4, BOOST=5, PRINT=6, CHIP=7
const LOCAL=0, WEATHER=1, WATER=2
const MAX_PARTICLES=832, MAX_TRACKS=336, MAX_RAIN=2304
const WHITE=0xffffff,STRAND=0
const {sin,cos,sqrt,abs,min,max}=Math
const makeParticle=()=>({
 kind:0,source:0,age:0,life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,grow:0,color:0,alpha:0,extra:0,floor:0
})
const makeTrack=()=>({matrix:transform(),age:0,life:0,color:0,alpha:0})
const coords=()=>({x:0,y:0,z:0})
const tunnel=(x,y,z)=>isTunnel(x,z)&&y<tunnelY(z)+8.8
const underDeck=(road,y)=>road?.e.bridge&&y<road.y-1&&road.dist<road.e.half+.7
const tint=(color,r,g,b)=>clamp((color>>16)*r,0,255)<<16|
 clamp(((color>>8)&255)*g,0,255)<<8|clamp((color&255)*b,0,255)|0

// The pipe sockets follow the dimensions of each original vehicle model.
// Coordinates are local X, height over the road and positive distance aft.
const pipes={
 comet:[[-.737,.236,2.343],[-.611,.236,2.343],[.611,.236,2.343],[.737,.236,2.343]],
 volt:[[-.091,.235,2.47],[.091,.235,2.47]],
 cab:[[-.63,.229,2.547]],saloon:[[-.599,.205,2.469]],hatch:[[-.527,.19,1.96]],
 patrol:[[-.673,.195,2.607],[.673,.195,2.607]],
 dune:[[-.684,.329,1.99]],van:[[-.781,.254,2.721]],freight:[[-.733,.38,3.54]],
 moto:[[-.193,.479,.96],[.193,.479,.96]]
}

// Sidelines and a central tread line. The narrow gaps stay visible close up.
function makeTread(m){
 const uv=[[0,.5],[1,.5],[1,.5],[0,.5]]
 for(const [x0,x1] of [[-.5,-.285],[-.23,.23],[.285,.5]]){
    m.quad([x0,0,0],[x1,0,0],[x1,1,0],[x0,1,0],WHITE,MAT.RAIN,uv)
 }
}
function makeStrand(m){
 // Swap the UV axes to feather the edges along a continuous bolt.
 m.quad([-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0],
        WHITE,MAT.RAIN,[[0,0],[0,1],[1,1],[1,0]])
}
function rotorTrail(m){
 // Exposure streaks behind the four moving blade tips. The empty hub keeps
 // the cockpit and tail readable when viewed from above.
 for(let i=0;i<4;i++){
    const point=(angle,r)=>[cos(angle)*r,-.017*r,sin(angle)*r]
    for(let k=0;k<4;k++){
       const a=i*TAU/4+.14*k,b=a+.14,v=.5+.125*k
       const uv=[[0,v],[1,v],[1,v+.125],[0,v+.125]]
       m.quad(point(a,.49),point(a,4.01),point(b,4.01),point(b,.49),0x202433,MAT.RAIN,uv)
       m.quad(point(a,4.01),point(a,4.24),point(b,4.24),point(b,4.01),0xffcf63,MAT.RAIN,uv)
    }
 }
}
function bowCrest(m){
 // One side of a breaking wave. The leading edge follows the lower chine.
 // As it rolls outwards the crest rises, folds over and merges with the wake.
 const rail=[
    // longitudinal position, hull width, breaking width, height
    [-2.86,.382,.32,.07],[-2.35,.651,.58,.34],[-1.85,.795,.91,.53],
    [-1.16,.896,1.14,.67],[-.44,.975,1.32,.64],[.18,1.046,1.51,.49],
    [.95,1.058,1.52,.32],[1.68,1.004,1.37,.19],[2.43,.97,1.62,.02]
 ]
 const section=[[0,0],[.24,.68],[.49,1],[.67,.88],[1,0]]
 const point=(i,j)=>{
   const [z,w,b,h]=rail[i],[across,lift]=section[j]
   return [w+across*b,.035+h*lift,z+.35*across]
 }
 for(let i=1;i<rail.length;i++){
   const v=i/(rail.length-1),u=(i-1)/(rail.length-1)
   for(let j=1;j<section.length;j++){
     const a=section[j-1][0],b=section[j][0]
     m.quad(point(i-1,j-1),point(i,j-1),point(i,j),point(i-1,j),WHITE,MAT.FOAM,
       [[a,u],[a,v],[b,v],[b,u]])
   }
 }
}
function makeWiper(m){
 // One pivot, sprung arm and rubber blade in windscreen coordinates. Length
 // is normalised and scaled per cabin. The width is the same on every car.
 m.tube([0,0,-.013],[0,0,.011],.019,7,0x1b2029,MAT.RUBBER)
 m.box(.281,0,-.007,.578,.009,.006,0x363c46,MAT.RUBBER)
 m.box(.606,0,.001,.79,.006,.007,0x13181f,MAT.RUBBER)
 m.box(.535,0,-.004,.088,.015,.013,0x1c2028,MAT.RUBBER)
}
function gullBody(m){
 m.ellipsoid([0,0,0],[.09,.076,.25],6,4,0xf4f5f4)
 m.ellipsoid([0,.045,-.192],[.077,.074,.076],6,3,0xfffcf4)
 m.tube([0,.035,-.244],[0,.017,-.36],.033,4,0xffab29,0,.006,false)
 m.quad([-.06,0,.13],[.06,0,.13],[.118,.028,.324],[-.118,.028,.324],0xdbe0e6)
}
function gullWing(m){
 const a=[.028,.034,-.113],b=[.38,.13,-.147],c=[.46,.136,.047],d=[.032,.04,.143]
 const e=[.678,.057,-.02],f=[.683,.045,.089],tip=[.86,-.018,.12]
 m.quad(a,b,c,d,0xcbcfd9)
 m.quad(b,e,f,c,0xbec5ce)
 m.tri(e,tip,f,0x263044)
 m.tri(c,f,[.631,.065,.132],0x445065)
}
// Roosts on the waterfront, over the islands and around the two high lakes.
// Each flock follows its own slowly changing ellipse in real world space.
const roosts=[
 [204,784,20,47,37,5,4.7],[-118,770,29,79,31,5,.3],[-379,896,68,85,69,7,3.1],
 [785,832,26,71,77,6,5.2],[1320,675,51,149,91,5,0],[2278,850,40,130,76,6,2.1],
 [-1363,370,32,161,93,7,0],[-1920,850,36,95,115,8,2],[-2530,1060,25,134,85,6,4],
 [-1089,-240,42,63,149,6,3.3],[-120,-3320,60,95,44,5,2.5],[862,-1501,32,111,132,7,4.9],
 [-892,-1530,267,97,145,5,.8],[-307,-2161,376,111,141,4,.9],
 [209,1350,40,143,162,9,5],[-1620,1170,30,158,124,7,2],[-848,1767,63,94,152,6,3],
 [-60,2580,24,189,90,9,0],[1174,2390,35,142,82,6,1],[2021,1840,53,72,115,6,.45],
 [805,3030,40,142,175,10,1.6],[2489,2120,37,108,136,9,2.4]
]

export class Effects {
 constructor(){
   this.particles=Array.from({length:MAX_PARTICLES},makeParticle)
   this.tracks=Array.from({length:MAX_TRACKS},makeTrack)
   this.hits=Array.from({length:4},()=>({...coords(),force:0}))
   this.left=coords();this.right=coords();this.mark=coords()
   this.matrix=transform();this.root=transform()
   this.wind=0;this.slots=new Float32Array(12)
   this.sunLine=[0,0,0]
   this.shore=new Float32Array(256*7);this.crossings=new Float32Array(8)
   this.drops=new Float32Array(MAX_RAIN*4)
   const rng=random(.5513)
   for(let i=0;i<this.drops.length;i++)this.drops[i]=rng()
   this.reset()
 }
 reset(){
   this.count=this.overwrite=this.trackCount=this.trackHead=this.hitCount=0
   this.slots.fill(0)
   this.skidding=false;this.lastVehicle=null;this.lastFoot=0;this.lastAir=0
   this.boltLife=0;this.lastFlash=0;this.swimming=false
   this.shoreCount=0;this.shoreX=Infinity;this.shoreZ=Infinity
   this.rainOffset=0;this.wiperClock=0;this.beadOffset=0
   this.sunCheck=0;this.sunVisibility=0
   this.sim=null;this.cam=null
   this.enabled=false;this.source=LOCAL;this.enclosed=this.sheltered=false;this.rng=random(.4175)
 }
 impact({force,x,y,z}){
   if(force<2||this.hitCount>=this.hits.length)return
   const h=this.hits[this.hitCount++]
   h.x=x;h.y=y;h.z=z;h.force=force
 }
 // Accumulate fractional emissions so the amount per second is independent
 // of frame rate. Each emitter owns an accumulator.
 emit(index,rate){
   const sum=this.slots[index]+rate*this.dt*this.quality
   const n=Math.floor(sum)
   this.slots[index]=sum-n
   return n
 }
 put(kind,life,x,y,z,vx,vy,vz,size,grow,color,alpha,extra=0,floor=0){
   const i=this.count<MAX_PARTICLES?this.count++:this.overwrite++%MAX_PARTICLES
   const p=this.particles[i]
   p.kind=kind;p.source=this.source;p.life=life;p.age=0
   p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz
   p.size=size;p.grow=grow;p.color=color;p.alpha=alpha;p.extra=extra;p.floor=floor
 }
 // Screen-facing quad in world space with a single persistent model per
 // material. Tints stay in the packed instance data even at sunset.
 puff(x,y,z,w,h,mat,color,alpha){
   if(alpha<.005)return
   const {right:a,up:b}=this.r,t=this.matrix
   t[0]=a[0]*w;t[1]=a[1]*w;t[2]=a[2]*w
   t[4]=b[0]*h;t[5]=b[1]*h;t[6]=b[2]*h
   t[12]=x;t[13]=y;t[14]=z
   this.r.batch.instance(this.quads[mat],t,BLEND,color,WHITE,0,0,alpha)
 }
 flat(x,y,z,w,h,dir,mat,color,alpha){
   if(alpha<.005)return
   const t=this.matrix,a=sin(dir),b=cos(dir)
   t[0]=b*w;t[1]=0;t[2]=a*w
   t[4]=a*h;t[5]=0;t[6]=-b*h
   t[12]=x;t[13]=y;t[14]=z
   this.r.batch.instance(this.quads[mat],t,BLEND,color,WHITE,0,0,alpha,mat===MAT.RING?1:0)
 }
 // Velocity-aligned strip, projected width perpendicular to apparent motion.
 // The length and width are in world metres. This also handles foreshortening.
 streak(x,y,z,dx,dy,dz,w,color,alpha,mat=MAT.RAIN){
   if(alpha<.005)return
   const t=this.matrix,c=this.cam.eye
   const cx=x-c[0],cy=y-c[1],cz=z-c[2]
   const nx=dy*cz-dz*cy,ny=dz*cx-dx*cz,nz=dx*cy-dy*cx
   const size=w/sqrt(nx*nx+ny*ny+nz*nz+.0000001)
   t[0]=nx*size;t[1]=ny*size;t[2]=nz*size
   t[4]=dx;t[5]=dy;t[6]=dz
   t[12]=x;t[13]=y;t[14]=z
   this.r.batch.instance(this.quads[mat],t,BLEND,color,WHITE,0,0,alpha)
 }
 setup(models){
   this.models=models;this.r=models.r
   this.quads=[]
   for(const mat of [MAT.RAIN,MAT.FOAM,MAT.SMOKE,MAT.RING,MAT.BEAM,MAT.FLARE,MAT.SPRITE,MAT.SHADOW]){
     this.quads[mat]=models.square(mat)
   }
   this.tread=models.get('fx-tread',makeTread)
   this.quads[STRAND]=models.get('fx-strand',makeStrand)
   this.blades=models.get('fx-rotor',rotorTrail)
   this.crest=models.get('fx-crest',bowCrest)
   this.wiper=models.get('fx-wiper',makeWiper)
   this.gull=models.get('fx-gull',gullBody)
   this.wing=models.get('fx-wing',gullWing)
 }
 draw(models,sim,cam,dt){
   const quality=clamp((sim.cfg.particles??100)*.01,0,2)
   if(!quality){
     if(this.enabled||this.hitCount)this.reset()
     return
   }
   if(this.models!==models)this.setup(models)
   this.enabled=true;this.quality=quality;this.sim=sim;this.cam=cam
   this.dt=clamp(dt||0,0,.18)
   const light=this.r.atmo,t=sim.time,v=sim.vehicle,p=sim.focus
   this.night=light.night;this.wet=clamp(sim.weather.rain)
   const rr=.25+light.ambient[0]+light.key[0]*.39
   const gg=.25+light.ambient[1]+light.key[1]*.39
   const bb=.25+light.ambient[2]+light.key[2]*.39
   this.foam=tint(0xd0ffff,rr,gg,bb);this.mist=tint(0xd8e6f4,rr,gg,bb)
   this.dust=tint(0xe4c49b,rr,gg,bb);this.soil=tint(0xb7ac84,rr,gg,bb)
   this.wind=1.1+this.wet*3.2+sin(t*.72)*.67
   this.rainOffset=mod(this.rainOffset+this.wind*this.dt,30.8)
   if(this.lastVehicle!==v){
     this.skidding=false;this.lastVehicle=v;this.lastAir=0
     this.lastFoot=0;this.swimming=false
   }
   const {eye}=cam
   const road=sim.roads.nearest(eye[0],eye[2],16)
   const room=!!sim.inRoom
   this.enclosed=room||tunnel(...eye)||tunnel(p.x,p.y,p.z)
   this.sheltered=this.enclosed||!!underDeck(road,eye[1])
   const flashes=!this.sheltered&&sim.cfg.flashes&&!sim.cfg.reduced
   if(!flashes){
     this.boltLife=0;this.lastFlash=sim.weather.flash
   }
   if(room){
     if(this.dt>0)this.evolve()
     this.hitCount=0;this.skidding=false;this.sim=null;this.cam=null
     return
   }
   if(!this.sheltered){
      this.flocks()
      this.haze()
      if(eye[1]<83)this.surf()
      if(quality>=.65&&!sim.cfg.reduced&&this.wet<.18)this.sunlight()
   }
   if(this.dt>0){
     this.evolve()
     this.collisions(p)
     if(!this.sheltered&&this.wet>.12){
       this.source=WEATHER
       this.puddles()
       if(this.wet>.35&&quality>=.55)this.traffic()
     }
     this.source=v?.kind==='boat'||!v&&p.swimming?WATER:LOCAL
     if(v?.kind==='heli')this.downwash(v)
     else if(v?.kind==='boat'){
       if(!this.enclosed)this.wake(v)
     }
     else if(v)this.wheels(v)
     else if(!p.swimming||!this.enclosed)this.steps(p)
     this.source=LOCAL
     if(v&&v.damage>.5)this.engineSmoke(v)
   }
   this.paintTracks()
   if(v?.kind==='boat'&&!this.enclosed&&v.speed>2)this.bowWave(v)
   if(v&&v.kind!=='boat'&&v.kind!=='heli')this.tyreMist(v)
   if(v?.kind==='heli'&&!cam.first&&v.rotorSpeed>.15&&v.model){
     transform(0,2.996,0,0,v.rotor,0,1,1,1,this.root)
     mat4.multiply(this.root,v.model,this.root)
     this.r.batch.instance(this.blades,this.root,BLEND,WHITE,WHITE,0,0,.33*v.rotorSpeed)
   }
   this.paintParticles()
   if(v&&pipes[v.key]&&v.boosting)this.nitro(v)
   if(!this.sheltered){
     if(this.wet>.08){
       this.rain()
       if(cam.first&&v?.model&&(v.kind==='car'||v.kind==='truck')&&!sim.cfg.reduced){
         this.windshield(v)
       }
     }
     if(this.wet<.28&&this.night>.24)this.fireflies()
     if(flashes)this.lightning()
   }
   this.sim=null;this.cam=null
 }

 // Live items are contiguous. Expired ones are swapped with the last live
 // slot and immediately recycled by the next emitter.
 evolve(){
   const dt=this.dt,list=this.particles,drag=Math.exp(-dt*1.6)
   for(let i=this.count-1;i>=0;i--){
      const p=list[i],k=p.kind
      p.age+=dt
      p.x+=p.vx*dt;p.z+=p.vz*dt
      if(k===DROP||k===SPARK||k===CHIP){
        p.y+=dt*(p.vy-5.2*dt)
        p.vy-=10.4*dt
        if(p.y<=p.floor){
          p.y=p.floor
          if(k===DROP){
             if(p.extra&&this.quality>.62){
                p.kind=CIRCLE;p.color=this.foam;p.size=.025;p.grow=.26
                p.age=0;p.life=.24;p.alpha=.42;p.vx=0;p.vz=0
             }else p.life=0
          }else if(p.vy< -2.7){
             p.vy*=-.39;p.vx*=.69;p.vz*=.69
          }else p.life=0
        }
      }else if(k===PUFF){
        p.y+=p.vy*dt
        p.vx=this.wind+(p.vx-this.wind)*drag;p.vz*=drag
        p.vy*=1-.56*dt
      }else if(k===BOOST)p.y+=p.vy*dt
      if(p.age>=p.life){
        list[i]=list[--this.count];list[this.count]=p
      }
   }
   for(let i=this.trackCount-1;i>=0;i--){
     const p=this.tracks[i]
     if((p.age+=dt)>=p.life){
       this.tracks[i]=this.tracks[--this.trackCount];this.tracks[this.trackCount]=p
     }
   }
 }
 paintParticles(){
   const eye=this.cam.eye,r=this.r
   for(let i=0;i<this.count;i++){
     const p=this.particles[i],{x,y,z,kind,size,color}=p
     if(p.source===WEATHER&&this.sheltered||p.source===WATER&&this.enclosed)continue
     const f=p.age/p.life,life=1-f,g=size+p.grow*f
     if(!r.visible(x,y,z,g*1.4))continue
     const range=(x-eye[0])**2+(y-eye[1])**2+(z-eye[2])**2
     let alpha=p.alpha*life
     if(kind===PUFF){
        // Cull a cloud as the camera passes through it. Limits both visual
        // obstruction and overdraw, especially at very low render resolution.
        alpha*=clamp((range-.48)/(1.74*g*g+.07))*clamp(.65+f*2.7)
        this.puff(x,y,z,g,g*p.extra,MAT.SMOKE,color,alpha)
     }else if(kind===DROP){
        if(range<.73)continue
        const boat=p.extra===2&&this.cam.first&&this.sim.vehicle?.kind==='boat'?this.sim.vehicle:null
        const dx=boat?p.vx-boat.vx:p.vx,dz=boat?p.vz-boat.vz:p.vz
        this.streak(x,y,z,dx*.026,p.vy*.026,dz*.026,size,color,p.alpha*(1-f*f))
     }else if(kind===CIRCLE){
        this.flat(x,y,z,g,g,0,MAT.RING,color,alpha)
     }else if(kind===WAKE){
        this.flat(x,y,z,g,g*1.87,p.extra,MAT.FOAM,color,alpha*life)
        if(this.quality>.62&&g>1.3&&f<.74){
           const shift=sin(x*1.47+z*.84)*g*.28
           this.flat(x+cos(p.extra)*shift,y,z+sin(p.extra)*shift,g*.24,g*1.54,
             p.extra+.19*cos(z),MAT.FOAM,color,alpha*.67)
        }
     }else if(kind===PRINT){
        this.flat(x,y,z,g,g*2.05,p.extra,MAT.SHADOW,color,p.alpha*clamp(life*2))
     }else if(kind===BOOST){
        this.puff(x,y,z,g,g,MAT.SPRITE,color,alpha*life)
     }else if(kind===CHIP){
        this.puff(x,y,z,g,g*.92,MAT.SHADOW,color,alpha)
     }else if(kind===SPARK){
        if(range<.74)continue
        const speed=.047*(.36+life*.64)
        this.streak(x,y,z,p.vx*speed,p.vy*speed,p.vz*speed,size,color,p.alpha*(1-f*f))
        if(this.sim.cfg.flashes&&!this.sim.cfg.reduced)this.puff(x,y,z,.32,.32,MAT.FLARE,0xff790e,alpha*.8)
     }
   }
 }
 collisions(o){
   for(let i=0;i<this.hitCount;i++){
     const {x,y,z,force}=this.hits[i],v=this.sim.vehicle,r=this.rng
     const power=clamp(force/24,.16,1),dir=o.dir
     const rightX=cos(dir),rightZ=sin(dir)
     const def=v&&VEHICLES[v.key]
     const rear=(v?.speed||0)<-1
     const fore=(def?.length||.8)*(rear?-.426:.424)
     const body=def?.width||.82
     const water=v?.kind==='boat'||o.swimming
     const count=Math.ceil((7+36*power)*this.quality)
     for(let j=0;j<count;j++){
       const side=body*r(-.64,.64)
       const ax=x+side*rightX+fore*rightZ,az=z+side*rightZ-fore*rightX
       const angle=r(0,TAU),speed=r(2.1,7.2+power*7.7)
       const vx=cos(angle)*speed,vz=sin(angle)*speed,vy=r(1.3,4.4+3.4*power)
       const ay=y+r(.19,.68)
       if(j%8===0){
          this.put(PUFF,r(.43,1.05),ax,ay,az,vx*.36,vy*.26,vz*.36,.64,r(1.4,2.4),water?this.foam:this.soil,.5,.75)
       }else if(water){
          this.put(DROP,.8,ax,ay,az,vx*.56,vy*.8,vz*.56,.038,0,this.foam,.86,1,.022)
       }else if(j%5===0){
          this.put(CHIP,r(.43,.92),ax,ay,az,vx*.62,vy*.97,vz*.62,r(.055,.105),0,j%2?0x202431:0x5c5760,.97,0,y+.021)
       }else{
          this.put(SPARK,r(.19,.69),ax,ay,az,vx,vy,vz,r(.012,.036),0,j%3?0xffdc70:0xff9744,.98,0,y+.02)
       }
     }
   }
   this.hitCount=0
 }
 engineSmoke(v){
    const power=clamp((v.damage-.5)*2),r=this.rng
    const n=this.emit(9,4+10*power)
    const rear=v.kind==='boat'||v.kind==='heli'||v.key==='comet'||v.key==='volt'
    const def=VEHICLES[v.key]
    for(let i=0;i<n;i++){
      const ahead=def.length*(v.kind==='heli'?-.056:rear?-.324:.352)
      const side=r(-.22,.22)+.39
      const x=v.x+sin(v.dir)*ahead+cos(v.dir)*side
      const z=v.z-cos(v.dir)*ahead+sin(v.dir)*side
      this.put(PUFF,r(.82,1.45),x,v.y+def.height*.65,z,v.vx*.16,r(1.33,2.6),v.vz*.16,
        r(.3,.55),r(1.2,2.25),power>.65?0x23212a:this.mist,.21+power*.4,1.14)
    }
 }
 nitro(v){
   // The exhaust moves with the non-linear chassis deformation in the shader.
   // Position the cones at the actual pipe tips, even on a crumpled car.
   const root=v.model||transform(v.x,v.y+(v.bounce||0),v.z,v.pitch,-v.dir,v.roll,1,1,1,this.root)
   const t=this.sim.time,emitters=pipes[v.key],bike=v.kind==='moto'
   const flicker=this.sim.cfg.reduced||!this.sim.cfg.flashes?0:1
   const fx=root[8],fy=root[9]+(bike?.21:.018),fz=root[10]
   for(let i=0;i<emitters.length;i++){
     const q=emitters[i],d=clamp((q[2]-.58)*.63,0,1.5)*v.damage*.89
     const a=q[0]*(1+d*.058),b=q[1]+d*(.11+.067*sin(11*q[0]+7*q[2])),c=q[2]*(1-.18*d)+.029
     const x=root[12]+root[0]*a+root[4]*b+root[8]*c
     const y=root[13]+root[1]*a+root[5]*b+root[9]*c
     const z=root[14]+root[2]*a+root[6]*b+root[10]*c
     const len=(bike?.506:.72)+.32*v.rpm+(.134*sin(51*t+2.7*i)+.092*sin(37*t+i))*flicker
     const dx=fx*len,dy=fy*len,dz=fz*len
     this.streak(x+dx*.5,y+dy*.5,z+dz*.5,dx,dy,dz,.236,0x307bff,.9,MAT.BEAM)
     this.streak(x+dx*.33,y+dy*.33,z+dz*.33,dx*.66,dy*.66,dz*.66,.142,0x46f6ff,1,MAT.BEAM)
     this.puff(x,y,z,.73,.68,MAT.FLARE,0x24adff,.97)
     this.puff(x+dx*.096,y+dy*.096,z+dz*.096,.233,.22,MAT.SPRITE,0xedffff,.98)
     if(this.quality>.65)this.flat(x+dx*.38,v.ground+.114,z+dz*.38,.87,2.85,v.dir,MAT.FLARE,0x249cff,.32)
   }
   const n=this.emit(8,45),r=this.rng
   for(let i=0;i<n;i++){
      const q=emitters[r.int(0,emitters.length-1)]
      const side=q[0],distance=q[2]+r(.29,.96)
      const x=root[12]+root[0]*side+fx*distance
      const z=root[14]+root[2]*side+fz*distance
      const y=root[13]+fy*distance+q[1]
      this.put(BOOST,r(.055,.13),x,y,z,v.vx*.34+r(-.55,.55),r(.09,1.5),v.vz*.34+r(-.55,.55),
        r(.05,.18),.2,r()<.43?0x9fe5ff:0x5979ff,.84)
   }
 }

 // Surface class controls how long a track lasts and what the tyres throw.
 // The packed earth tracks on the north side and the sandy south shore use
 // different dust palettes, matching the world tiles.
 surface(x,y,z,road){
   if(y<.03)return 'water'
   if(road&&road.dist<road.e.half+.8&&abs(road.y-y)<.54)return road.e.type==='gravel'?'gravel':'paved'
   if(x>-975&&x<970&&z>-850&&z<735||
      x>980&&x<1920&&z>-530&&z<682||
      abs(x-2290)<43&&abs(z-38)<593||
      this.sim.terrain.deck(x,z,y)>y-.27)return 'paved'
   if(y<3.8||z>=735&&x>-985&&x<970)return 'sand'
   return x>1200&&z< -600?'gravel':'grass'
 }
 tyreTrail(v,def,power,loose){
    const wheels=def.wheels,axle=wheels[wheels.length-1]
    const tx=sin(v.dir),tz=-cos(v.dir)
    const cx=v.x-tx*axle[2],cz=v.z-tz*axle[2]
    const dist=(cx-this.mark.x)**2+(cz-this.mark.z)**2
    const spacing=clamp(1.05/this.quality,.56,1.66)
    if(this.skidding&&dist<spacing*spacing)return
    const r=this.sim.terrain
    for(let i=0;i<(v.kind==='moto'?1:2);i++){
       const p=i?this.right:this.left
       const side=i?axle[0]:-axle[0]
       const x=cx-tz*side,z=cz+tx*side
       let y=r.ground(x,z,v.y)
       const city=x>=-960&&x<=960&&z>=-840&&z<=720
       const runway=abs(x-2290)<43&&abs(z-38)<593
       y+=loose?.024:city?.051:runway?.157:.096
       const dx=x-p.x,dy=y-p.y,dz=z-p.z,length=sqrt(dx*dx+dz*dz)
       if(this.skidding&&length>.043&&length<10&&abs(dy)<length*.45+.09){
          const index=this.trackCount<MAX_TRACKS?this.trackCount++:this.trackHead++%MAX_TRACKS
          const a=this.tracks[index],t=a.matrix
          const width=axle[4]*(loose?1.12:1)
          t[0]=-dz*width/length;t[1]=0;t[2]=dx*width/length
          t[4]=dx*1.03;t[5]=dy;t[6]=dz*1.03
          t[12]=p.x-dx*.015;t[13]=p.y-dy*.015;t[14]=p.z-dz*.015
          a.age=0;a.life=(loose?6:11)*(1-this.wet*.65)
          a.color=loose?0x593a2b:0x0b0d1a;a.alpha=(loose?.43:.71)*power
       }
       p.x=x;p.y=y;p.z=z
    }
    this.mark.x=cx;this.mark.z=cz;this.skidding=true
 }
 paintTracks(){
   const eye=this.cam.eye
   for(let i=0;i<this.trackCount;i++){
     const a=this.tracks[i],t=a.matrix
     const x=t[12],y=t[13],z=t[14]
     if((x-eye[0])**2+(z-eye[2])**2>104*104||!this.r.visible(x,y,z,5))continue
     this.r.batch.instance(this.tread,t,BLEND,a.color,WHITE,0,0,a.alpha*clamp((1-a.age/a.life)*2.1))
   }
 }
 wheels(v){
   const speed=abs(v.speed),land=this.lastAir>.21&&!v.air
   this.lastAir=v.air
   if((speed<1.6&&!land&&!v.sinking)||v.air>.04){this.skidding=false;return}
   const r=this.rng,def=VEHICLES[v.key],axle=def.wheels[def.wheels.length-1]
   const surface=this.surface(v.x,v.y,v.z,v.road)
   const loose=surface!=='paved'
   const rain=this.sheltered?0:this.wet
   const locked=this.sim.input?.jump&&speed>3.7
   const grip=clamp(max(v.slip*1.35,locked?.75:0,v.brake?clamp((speed-17)/35)*.59:0))
   const speedK=clamp(speed/21)
   const drain=surface==='water'||rain>.24
   const dust=loose&&surface!=='water'
   const power=land?.97:max(grip,speedK*(loose?.87:drain?.59:0))
   if(power>.075&&surface!=='water'&&(loose||grip>.17)){
     this.tyreTrail(v,def,max(grip,loose?.73:0),loose)
   }else this.skidding=false
   if(power<.066)return
   const color=drain?this.mist:dust?surface==='grass'?this.soil:this.dust:this.mist
   const n=this.emit(0,(62+speed*1.35)*power)+(land?Math.ceil(9*this.quality):0)
   const drops=this.emit(1,(drain?72:22)*power)
   const tx=sin(v.dir),tz=-cos(v.dir)
   const len=axle[2]
   for(let i=0;i<n+drops;i++){
     const s=r()<.5?1:-1
     const side=s*(axle[0]+r(-.095,.095)),back=len+r(-.06,.18)
     const rewind=r(0,this.dt)
     const x=v.x-tx*back-tz*side-v.vx*rewind,z=v.z-tz*back+tx*side-v.vz*rewind
     const y=max(.046,v.ground-sin(v.pitch)*back)
     const out=s*r(.27,drain?2.54:1.75)
     if(i<n){
        const scale=drain?.9:1
        const rise=r(.35,1.1+power*.47),life=r(.51,1.27)*scale
        const spread=.39+(dust?.42:drain?.25:.35)*power
        this.put(PUFF,life,x,y+.23,z,v.vx*.17-tz*out,rise,v.vz*.17+tx*out,
           r(.54,.91),r(1.68,3.04)*spread,color,(drain?.215:dust?.42:.43)*power+.072,r(.62,.95))
     }else{
        const kick=r(.95,2.15+power*1.48)
        const vx=-tz*out*1.62+v.vx*.136-tx*2.7
        const vz=tx*out*1.62+v.vz*.136-tz*2.7
        if(drain)this.put(DROP,r(.25,.55),x,y+.063,z,vx,kick,vz,.023,0,this.foam,.7,0,y+.021)
        else if(dust)this.put(CHIP,r(.27,.62),x,y+.019,z,vx,kick,vz,r(.021,.055),0,0x80613c,.77,0,y+.016)
     }
   }
 }
 // Continuous base under the particle plume. Even at high speed, there is
 // always some spray between the tyre contact and the first emitted puff.
 tyreMist(v){
   const speed=abs(v.speed)
   if(v.air>.04||speed<2.8||this.cam.first)return
   const def=VEHICLES[v.key],axle=def.wheels[def.wheels.length-1]
   const surface=this.surface(v.x,v.y,v.z,v.road)
   const wet=surface==='water'?1:this.sheltered?0:this.wet
   const dust=surface!=='paved'&&surface!=='water'
   const power=max(v.slip,clamp(speed/24)*(dust?.83:wet*.84))
   if(power<.09)return
   const color=wet>.34||!dust?this.mist:surface==='grass'?this.soil:this.dust
   const tx=sin(v.dir),tz=-cos(v.dir)
   const rise=.26+power*.54,reach=clamp(speed*.085,1.42,3.37)
   const size=.49+power*.83
   const direction=Math.sign(v.speed)
   const motion=sqrt(v.vx*v.vx+v.vz*v.vz)||1
   for(let i=0;i<(v.kind==='moto'?1:2);i++){
     const s=i?1:-1,lateral=s*axle[0],back=axle[2]
     const x=v.x-tx*back-tz*lateral,z=v.z-tz*back+tx*lateral
     const y=v.ground-sin(v.pitch)*back+.081
     const dx=-v.vx/motion*reach-tz*s*.39,dz=-v.vz/motion*reach+tx*s*.39
     const dy=rise-sin(v.pitch)*direction*reach
     this.streak(x+dx*.5,y+dy*.5,z+dz*.5,dx,dy,dz,size,color,power*.59,MAT.SMOKE)
     this.puff(x+dx*.67,y+dy*.42,z+dz*.67,size*1.2,size*.94,MAT.SMOKE,color,power*.46)
   }
 }
 traffic(){
   const p=this.sim.focus,r=this.rng
   for(const v of this.sim.vehicles){
     if(v===p||v.hidden||v.speed<8||v.kind==='boat'||v.kind==='heli')continue
     const dist=(v.x-p.x)**2+(v.z-p.z)**2
     if(dist>54*54||tunnel(v.x,v.y,v.z)||!this.r.visible(v.x,v.y,v.z,6))continue
     if(r()>this.dt*11*this.quality*this.wet*clamp(v.speed/16))continue
     const side=r()<.5?-1:1,def=VEHICLES[v.key]
     const rear=def.length*.46
     const tx=sin(v.dir),tz=-cos(v.dir),sx=side*def.width*.39
     this.put(PUFF,.77,v.x-tx*rear-tz*sx,v.y+.37,v.z-tz*rear+tx*sx,
       -tz*side,.48,tx*side,1.01,1.36,this.mist,.21,.6)
   }
 }
 steps(p){
   const r=this.rng,foot=sin(p.phase)>0?1:-1
   const step=foot!==this.lastFoot
   this.lastFoot=foot
   const s=clamp(p.speed/5.45)
   const tx=sin(p.dir),tz=-cos(p.dir)
   if(p.swimming){
     const dive=!this.swimming
     this.swimming=true
     const cycle=this.emit(2,1.46+4.1*s)
     if(step||cycle||dive){
       this.put(CIRCLE,1.06,p.x,.03,p.z,0,0,0,.43,1.22+s*.95,this.foam,dive?.71:.31)
       if(s>.18)this.put(WAKE,1.31,p.x-tx*.31,.049,p.z-tz*.31,0,0,0,.56,.67,this.foam,.52,p.dir)
     }
     if(dive||step){
       const n=Math.ceil((dive?15:3+s*7)*this.quality)
       for(let i=0;i<n;i++){
          const side=dive?r(-.54,.54):foot*r(.25,.41)
          const x=p.x-tz*side,z=p.z+tx*side
          this.put(DROP,.61,x,.076,z,r(-1.22,1.22)-tx*s,r(.6,1.5+1.6*s),
             r(-1.22,1.22)-tz*s,r(.014,.028),0,this.foam,.85,1,.026)
       }
     }
     return
   }
   this.swimming=false
   if(!step||p.air>.04||p.speed<.64)return
   const x=p.x-tz*foot*.14,z=p.z+tx*foot*.14
   if(p.y<.03){
     this.put(CIRCLE,.64,x,.03,z,0,0,0,.19,.95,this.foam,.61)
     const n=Math.ceil(6*this.quality)
     for(let i=0;i<n;i++)this.put(DROP,.5,x,.027,z,r(-1,1),r(.98,2.13),r(-1,1),.027,0,this.foam,.92,0,.027)
     return
   }
   const surface=this.surface(x,p.y,z,this.sim.roads.nearest(x,z,16))
   if(surface==='sand'){
     this.put(PRINT,8,x,this.sim.terrain.at(x,z)+.021,z,0,0,0,.15,0,0x745d46,.33,p.dir+foot*.12)
   }
   if(s>.69&&surface!=='paved'&&this.wet<.27){
     this.put(PUFF,.62,x,p.y+.13,z,-tx*.27,.54,-tz*.27,.26,.81,
       surface==='grass'?this.soil:this.dust,.28,.74)
   }
 }

 // The leading crest sits on the chines. Spray from the bow travels with the
 // hull for a moment before peeling away, visible over the rails from the helm.
 bowWave(v){
   const tx=sin(v.dir),tz=-cos(v.dir),t=this.sim.time,r=this.rng
   const speed=ease(2,27,v.speed),roll=clamp(v.roll*2.7,-.51,.51)
   const chop=.76+.13*sin(t*8.14)+.11*sin(t*12.98)
   const n=this.emit(4,82*speed*chop/sqrt(max(1,this.quality)))
   for(let side=-1;side<=1;side+=2){
     const power=clamp(speed*(chop+.14-side*roll))
     const x=v.x+tx*1.95-tz*side*.94,z=v.z+tz*1.95+tx*side*.94
     const crest=transform(v.x,0,v.z,0,-v.dir,0,side,.09+power*.8,1,this.root)
     this.r.batch.instance(this.crest,crest,BLEND,this.foam,WHITE,0,0,power*(this.cam.first?.61:.91))
     this.flat(x-tx*2.33-tz*.65*side,.043,z-tz*2.33+tx*.65*side,
       1.83,6.53,v.dir-side*.286,MAT.FOAM,this.foam,.87*power)
     const dx=-tx*2.75-tz*side*1.16,dz=-tz*2.75+tx*side*1.16
     this.streak(x+dx*.56,.18+power*.27,z+dz*.56,dx,power*.29,dz,.37+power*.97,this.foam,.47*power,MAT.SMOKE)
   }
   for(let i=0;i<n;i++){
     const side=r()<.5?1:-1
     const strength=clamp(chop-.83*side*roll,.53,1.22)
     const reach=r(1.78,2.51),lateral=side*r(.85,1.18)
     const x=v.x+tx*reach-tz*lateral,z=v.z+tz*reach+tx*lateral
     const spray=side*r(1.67,4.2)*speed,jet=v.speed*r(.82,.975)
     const vx=tx*jet-tz*spray,vz=tz*jet+tx*spray
     const lift=r(2.9,5.67)*speed*strength
     if(i%3===0&&r()<.46){
       this.put(PUFF,.24,x,.35,z,vx,lift*.85,vz,.22,.71,this.foam,.3*speed,.73)
     }else{
       this.put(DROP,.53,x,.24,z,vx,lift,vz,r(.012,.029),0,this.foam,.87*speed,2,.028)
     }
   }
 }

 // Two trailing trains of foam move sideways after emission. They remain in
 // the water as the boat turns, building a continuous curved wake. Separate
 // droplets follow ballistic arcs from both chines and the two jet nozzles.
 wake(v){
   const r=this.rng,speed=abs(v.speed)
   const q=clamp(speed/33),churn=clamp((speed-.32)/8)
   const tx=sin(v.dir),tz=-cos(v.dir),turn=v.speed<0?-1:1
   const age=1.5+q*.5
   const n=this.emit(2,(1+churn*5+speed*.45)*clamp(1.05/this.quality,.7,1.76))
   for(let i=0;i<n;i++){
     if(speed<.7){
       this.put(CIRCLE,2,v.x,.029,v.z,0,0,0,1.64,3.8,this.foam,.19)
       continue
     }
     const rewind=this.dt*(i+.33)/n
     const x=v.x-v.vx*rewind,z=v.z-v.vz*rewind
     const run=min(7,speed/(6+speed*.45)/max(.55,this.quality)*1.37)
     for(let side=-1;side<=1;side+=2){
        const lateral=side*r(1.09,1.37),drift=side*(.56+.217*speed)
        this.put(WAKE,age,x-tz*lateral-tx*turn*.93,.033,z+tx*lateral-tz*turn*.93,
           -tz*drift,0,tx*drift,r(1.03,1.32)+run*.34,1.56,this.foam,.67*churn,v.dir-turn*side*.251)
     }
     this.put(WAKE,age*.79,x-tx*3.47*turn,.037,z-tz*3.47*turn,0,0,0,1.25+.34*run,1.14,this.foam,.86*churn,v.dir)
   }
   if(churn<.11)return
   const puffs=this.emit(0,(22+q*59)*churn)
   const droplets=this.emit(1,(43+q*113)*churn)
   for(let i=0;i<puffs+droplets;i++){
      const side=r()<.5?1:-1,stern=r()<.39
      const lateral=side*(stern?.36:1.027)
      const back=turn*(stern?3.47:r(-1.85,.94))
      const trail=r(0,this.dt)
      const x=v.x-tx*back-tz*lateral-v.vx*trail,z=v.z-tz*back+tx*lateral-v.vz*trail
      const spray=side*r(1.43,3.32+q*3.44)*(stern?.49:1)
      const jet=stern?-turn*(v.boosting?9:5):v.speed*.46
      const vx=tx*jet-tz*spray,vz=tz*jet+tx*spray
      if(i<puffs){
        this.put(PUFF,r(.24,.57),x,.18,z,vx,r(.38,1.18+q*.74),vz,r(.26,.65),.9+q*.72,this.foam,.4*churn,r(.42,.91))
      }else{
        this.put(DROP,.8,x,.071,z,vx,r(.79,2.1+q*2.35),vz,r(.013,.04),0,this.foam,.98*churn,1,.028)
      }
   }
 }
 downwash(v){
   const altitude=max(0,v.y-v.ground)
   const power=v.rotorSpeed*ease(18,1.2,altitude)*ease(48,4,abs(v.speed))
   if(power<.06)return
   const r=this.rng,terrain=this.sim.terrain
   const water=v.ground<=.084&&terrain.at(v.x,v.z)<.02
   const n=this.emit(0,(water?116:87)*power)
   const extra=this.emit(1,(water?78:35)*power)
   if(water&&this.emit(2,5.7*power)){
     this.put(CIRCLE,1.31,v.x,.041,v.z,0,0,0,2.9,17*power,this.foam,power*.25)
   }
   for(let i=0;i<n+extra;i++){
      const a=r(0,TAU),ax=cos(a),az=sin(a)
      const dist=r(1.1,3.81)+altitude*.19
      const x=v.x+dist*ax,z=v.z+dist*az
      const h=max(0,terrain.ground(x,z,v.ground))
      if(abs(h-v.ground)>1.77)continue
      const speed=r(5,12)*power
      const vx=(ax+az*.23)*speed,vz=(az-ax*.23)*speed
      const damp=water||!this.sheltered&&this.wet>.24
      const tint=damp?this.mist:this.dust
      if(i<n){
         this.put(PUFF,r(.65,1.26),x,h+.29,z,vx,r(.52,1.83),vz,r(1.94,3.42),r(1.82,4.17),
           tint,(damp?.232:.28)*power,r(.32,.68))
      }else if(damp){
         this.put(DROP,.72,x,h+.13,z,vx,r(1.44,3.47),vz,.032,0,this.foam,.75*power,1,h+.04)
      }else{
         this.put(CHIP,r(.31,.79),x,h+.26,z,vx,r(1.64,3.48),vz,.065,0,0x806344,.6*power,0,h+.08)
      }
   }
 }
 // Falling water occupies a world-space volume. Its toroidal edges follow
 // the viewer with a smooth fade at all six faces. There is no screen layer.
 rain(){
   const eye=this.cam.eye,[x,y,z]=eye
   const {forward:f}=this.r,t=this.sim.time,p=this.sim.focus
   const damp=ease(.08,.72,this.wet)
   const density=min(MAX_RAIN,Math.round(1150*this.quality*(.26+.74*this.wet)))
   const horizon=15.4,halfHeight=9.4,area=horizon*2
   const speedX=this.rainOffset,speedZ=t*1.14
   const cvx=p.vx||0,cvy=p.vy||0,cvz=p.vz||0
   const isReduced=this.sim.cfg.reduced
   const exposure=isReduced?.018:.025
   const dx=(this.wind-cvx*.91)*exposure,dz=(1.14-cvz*.91)*exposure
   const minDist=this.cam.first&&this.sim.vehicle?2.45:1.28
   const opacity=(.23+.24*damp)*(1-this.night*.04)*(isReduced?.64:1)
   const tone=tint(0xd2edff,.95-this.night*.29,.97-this.night*.25,1-this.night*.17)
   const pxScale=1.6/this.r.h
   const drops=this.drops
   const lights=this.sim.vehicle&&(p.light||p.brake)
   const hx=x-p.x,hy=y-p.y-.46,hz=z-p.z
   const tx=sin(p.dir),tz=-cos(p.dir)
   const bumper=lights?VEHICLES[p.key].length*.5:0
   const portal=abs(x)<26&&z< -1551&&z> -2350
   const bridge=x< -924&&x> -2084&&y<35&&(abs(z-120)<35||z< -680&&z> -1027)
   for(let i=0;i<density*4;i+=4){
      const size=drops[i+3]
      const terminal=13.2+6*size
      const ax=mod(drops[i]*area+speedX-x+horizon,area)-horizon
      const az=mod(drops[i+2]*area+speedZ-z+horizon,area)-horizon
      const ay=mod(drops[i+1]*halfHeight*2-terminal*t-y+halfHeight,halfHeight*2)-halfHeight
      const depth=f[0]*ax+f[1]*ay+f[2]*az
      if(depth<minDist||!this.r.visible(x+ax,y+ay,z+az,.62))continue
      if(portal&&tunnel(x+ax,y+ay,z+az)||
         bridge&&underDeck(this.sim.roads.nearest(x+ax,z+az,16),y+ay))continue
      const range=max(abs(ax),abs(az),abs(ay)*1.62)
      let alpha=opacity*clamp((15.37-range)/3.3)*clamp((depth-minDist)*.83)*(.52+.48*size)
      let color=tone
      if(lights&&alpha>.01){
        const ahead=(ax+hx)*tx+(az+hz)*tz
        const side=abs((ax+hx)*tz-(az+hz)*tx)
        const height=abs(ay+hy)
        if(p.light&&ahead>bumper&&height<.57+.14*ahead&&side<.84+.24*ahead){
          color=0xffefb8;alpha*=1.68
        }else if(p.brake&&ahead< -bumper&&ahead> -bumper-2.7&&height<.67&&side<1.46){
          color=0xff6742;alpha*=1.33
        }
      }
      const width=max(.011+size*.009,pxScale*depth*.81)
      this.streak(x+ax,y+ay,z+az,dx,-(terminal+cvy*.92)*exposure,dz,width,color,alpha)
   }
 }
 windshield(v){
   // The pane is defined by the exact cowl and roof-edge coordinates used by
   // carCabin. Mount both pivots on it, so looking around in first person
   // leaves the beads on the glass. The blade angle analytically determines
   // the last sweep for each bead. No screen droplets or extra render target.
   const root=v.model
   const def=VEHICLES[v.key],width=def.width*.482
   const lip=def.driver[1]-.292,end=def.driver[2]-1.024
   const rise=.471,reach=.691,len=sqrt(rise*rise+reach*reach)
   const up=rise/len,back=reach/len
   const rate=.32+.63*this.wet
   const time=this.wiperClock=mod(this.wiperClock+this.dt*rate,1)
   const shift=this.beadOffset=mod(this.beadOffset+this.dt*(clamp(abs(v.speed)/29)*.17-.065),1)
   const travel=clamp(.97*rate,.31,.89)
   const start=.031,range=1.728
   const sweep=start+range*(.5-.5*cos(TAU*clamp(time/travel)))
   const side=cos(sweep),lift=sin(sweep)
   const t=this.root,drops=this.drops
   const left=-width*.568,right=width*.171
   const l=min(width*.91,.768),r=min(width*.698,.733)
   const count=146*this.quality*this.wet
   for(let i=0;i<count*4;i+=4){
      const vertical=mod(drops[i+1]+shift,1)
      const sx=(drops[i]*2-1)*(width-.105)*(1-vertical*.104)
      const sy=vertical*len
      let age=1
      for(let j=0;j<2;j++){
         const x=sx-(j?right:left),radius=j?r:l
         if(x*x+sy*sy>radius*radius)continue
         const position=(Math.atan2(sy,x)-start)/range
         if(position<0||position>1)continue
         const cross=Math.acos(1-2*position)/TAU*travel
         age=min(age,mod(time-cross,1),mod(time+cross-travel,1))
      }
      const alpha=ease(0,.35+(.5*drops[i+2]),age)*ease(.08,.51,this.wet)
      if(alpha<.035)continue
      const by=lip+up*sy,bz=end+back*sy
      const x=root[12]+sx*root[0]+by*root[4]+bz*root[8]
      const y=root[13]+sx*root[1]+by*root[5]+bz*root[9]
      const z=root[14]+sx*root[2]+by*root[6]+bz*root[10]
      if(!this.r.visible(x,y,z,.009))continue
      const size=.0026+.0047*drops[i+3]**2
      this.puff(x,y,z,size,size*1.35,MAT.SHADOW,0x172b3b,.39*alpha)
      this.puff(x,y+size*.19,z,size*.72,size*.81,MAT.SHADOW,0xd7f1ff,.56*alpha)
   }
   for(let i=0;i<2;i++){
      const radius=i?r:l
      t[0]=radius*side;t[1]=radius*lift*up;t[2]=radius*lift*back
      t[4]=-lift;t[5]=side*up;t[6]=side*back
      t[8]=0;t[9]=-back;t[10]=up
      t[12]=i?right:left;t[13]=lip+.012;t[14]=end-.009
      mat4.multiply(t,root,t)
      this.r.batch.instance(this.wiper,t,MAIN)
   }
 }
 puddles(){
   const r=this.rng,sim=this.sim,[ex,ey,ez]=this.cam.eye
   const ax=this.r.forward[0],az=this.r.forward[2]
   const n=this.emit(3,76*this.wet)
   for(let i=0;i<n;i++){
     const along=r(1.3,17),side=r(-1.04,1.04)*along
     const x=ex+ax*along-az*side,z=ez+az*along+ax*side
     const road=sim.roads.nearest(x,z,16)
     const h=max(0,sim.terrain.ground(x,z,ey,road))
     if(abs(h-ey)>13||tunnel(x,h,z)||underDeck(road,h)||!this.r.visible(x,h,z,.56))continue
     const hidden=sim.walls.roof(x,z)
     if(hidden>h+.53)continue
     const water=h<=.02
     const y=h+(road&&road.dist<road.e.half?(road.e.grid?.058:.105):.026)
     if(water||r()<.52)this.put(CIRCLE,r(.21,.41),x,y,z,0,0,0,.064,r(.23,.52),this.foam,water?.61:.33)
     this.put(PUFF,.138,x,y+.027,z,0,.47,0,.085,.12,this.mist,.76,1.27)
   }
 }

 // Cache a short stretch of the actual coast. Marching squares runs only
 // after the camera has moved 20 metres. The depth gradient establishes the
 // wave heading and the width of the breaking zone on steep and gentle shores.
 rebuildShore(x,z){
   this.shoreCount=0;this.shoreX=x;this.shoreZ=z
   const terrain=this.sim.terrain,buffer=this.shore,cut=this.crossings
   const originX=Math.floor(x/10)*10,originZ=Math.floor(z/10)*10
   for(let i=originX-110;i<originX+110;i+=10){
     let a=terrain.at(i,originZ-110)+.18,b=terrain.at(i+10,originZ-110)+.18
     for(let j=originZ-110;j<originZ+110;j+=10){
        const c=terrain.at(i,j+10)+.18,d=terrain.at(i+10,j+10)+.18
        let k=0
        if((a<0)!==(b<0)){cut[k++]=i+a/(a-b)*10;cut[k++]=j}
        if((b<0)!==(d<0)){cut[k++]=i+10;cut[k++]=j+b/(b-d)*10}
        if((d<0)!==(c<0)){cut[k++]=i+c/(c-d)*10;cut[k++]=j+10}
        if((c<0)!==(a<0)){cut[k++]=i;cut[k++]=j+a/(a-c)*10}
        if(k>=4){
           const nx=a+c-b-d,nz=a+b-c-d,g=sqrt(nx*nx+nz*nz)||.01
           for(let n=0;n<k;n+=4){
              const dx=cut[n+2]-cut[n],dz=cut[n+3]-cut[n+1]
              const offset=7*this.shoreCount++
              buffer[offset]=(cut[n]+cut[n+2])*.5;buffer[offset+1]=(cut[n+1]+cut[n+3])*.5
              buffer[offset+2]=nx/g;buffer[offset+3]=nz/g
              buffer[offset+4]=sqrt(dx*dx+dz*dz)
              buffer[offset+5]=Math.atan2(dz,dx)
              buffer[offset+6]=clamp(12/g,1.22,10)
              if(offset+7>=buffer.length)return
           }
        }
        a=c;b=d
     }
   }
 }
 surf(){
   const {eye}=this.cam,b=this.shore,time=this.sim.time*.256
   if(abs(eye[0]-this.shoreX)>20||abs(eye[2]-this.shoreZ)>20)this.rebuildShore(eye[0],eye[2])
   const fade=1-ease(54,83,eye[1])
   for(let j=0;j<this.shoreCount;j++){
     const i=j*7,x=b[i],z=b[i+1],nx=b[i+2],nz=b[i+3],len=b[i+4],angle=b[i+5],span=b[i+6]
     const d2=(x-eye[0])**2+(z-eye[2])**2
     if(len<.32||d2>88*88||!this.r.visible(x,0,z,span+len))continue
     const intensity=fade*ease(88*88,56*56,d2)*clamp(len*.29)
     const wave=time+.064*sin(x*.13)+.084*cos(z*.14)
     const bands=this.quality>.62?2:1
     for(let k=0;k<bands;k++){
       const phase=mod(wave+k*.5,1)
       const crest=span*(1-phase)
       const width=(.59+span*.07)*(1+.63*phase)
       const h=intensity*ease(0,.27,phase)*ease(1,.79,phase)*(.74+this.wet*.26)
       this.flat(x+nx*crest,.019,z+nz*crest,len*1.83,width,angle,MAT.FOAM,this.foam,h)
       if(this.quality>.65){
         const side=sin(x+z+time*3)*.28
         this.flat(x+nx*(crest+.32)+nz*side,.021,z+nz*(crest+.32)-nx*side,
           len*1.44,width*2.7,angle,MAT.FOAM,this.foam,h*.35)
         const spray=h*ease(.24,.56,phase)*ease(.88,.68,phase)*(.16+.27*this.wet)
         if(spray>.035){
           const curl=crest+side*.37
           this.puff(x+nx*curl,.06+spray*.4,z+nz*curl,
             len*.94,width*(.27+spray),MAT.SMOKE,this.mist,spray)
         }
       }
     }
   }
   if(this.wet>.18&&this.quality>.5)this.whitecaps(fade)
 }
 whitecaps(fade){
   // Wind-driven breaking waves only form on exposed water. The crests are
   // world-locked and advect obliquely to the prevailing weather front.
   const {eye}=this.cam,t=this.sim.time,terrain=this.sim.terrain
   const wind=ease(.18,1,this.wet)*fade
   if(wind<.03||terrain.at(eye[0],eye[2])>30)return
   const count=51*this.quality*(.4+wind*.6),range=121
   for(let i=0;i<count;i++){
     const phase=mod(hash(i,18)+t*(.22+.13*hash(i,8)),1)
     const power=wind*ease(0,.27,phase)*ease(1,.39,phase)
     if(power<.045)continue
     const dx=mod(hash(i,9)*242+t*2.7-eye[0]+range,242)-range
     const dz=mod(hash(i,4)*242+t*1.23-eye[2]+range,242)-range
     const x=eye[0]+dx,z=eye[2]+dz,d=dx*dx+dz*dz
     if(d>range*range||!this.r.visible(x,0,z,9)||terrain.at(x,z)>-.69)continue
     const k=power*ease(range*range,6500,d)
     const width=5.1+8.41*hash(i,2),angle=-1.42+.59*hash(i,17)
     this.flat(x,.043,z,width,.61+.83*phase,angle,MAT.FOAM,this.foam,.86*k)
     this.puff(x,.14,z,width*.84,.64+.73*k,MAT.SMOKE,this.mist,k*.33)
   }
 }
 // Warm low-angle glints. The lens ghosts follow the projected light source.
 // Cull the effect behind terrain or buildings, and keep the broad halo in
 // world space so the depth test still obscures it behind nearby scenery.
 sunlight(){
   const {forward,atmo}=this.r,s=atmo.sun,eye=this.cam.eye
   const dot=forward[0]*s[0]+forward[1]*s[1]+forward[2]*s[2]
   if(dot<.55||s[1]>.61||atmo.daylight<.46||atmo.cover>.59)return
   const range=min(this.sim.cfg.draw*.73,695)
   const x=eye[0]+s[0]*range,y=eye[1]+s[1]*range,z=eye[2]+s[2]*range
   if(!this.r.visible(x,y,z,range*.032))return
   this.sunCheck-=this.dt
   if(this.sunCheck<=0){
     const end=this.sunLine
     for(let i=0;i<3;i++)end[i]=eye[i]+s[i]*295
     let clear=!this.sim.walls.trace(eye,end).hit
     for(let i=8;clear&&i<range;i+=max(8,i*.105)){
       if(this.sim.terrain.at(eye[0]+s[0]*i,eye[2]+s[2]*i)>eye[1]+s[1]*i)clear=false
     }
     if(this.sunVisibility===0&&clear)this.sunVisibility=.48
     this.clearSun=clear;this.sunCheck=.096
   }
   this.sunVisibility=lerp(this.sunVisibility,this.clearSun?1:0,clamp(this.dt*13))
   const energy=this.sunVisibility*ease(.46,.93,atmo.daylight)*ease(.61,.19,s[1])*
     ease(.59,.12,atmo.cover)*ease(.55,.79,dot)
   if(energy<.032)return
   this.puff(x,y,z,range*.66,range*.6,MAT.FLARE,0xffbc66,energy*.24)
   this.puff(x,y,z,range*.81,range*.039,MAT.SPRITE,0xffe6aa,energy*.36)
   const dist=2.74
   const px=eye[0]+forward[0]*dist,py=eye[1]+forward[1]*dist,pz=eye[2]+forward[2]*dist
   const dx=(s[0]/dot-forward[0])*dist,dy=(s[1]/dot-forward[1])*dist,dz=(s[2]/dot-forward[2])*dist
   this.puff(px+dx*.5,py+dy*.5,pz+dz*.5,.34,.34,MAT.SPRITE,0xff822e,energy*.12)
   this.puff(px-dx*.68,py-dy*.68,pz-dz*.68,.18,.18,MAT.SHADOW,0x68f9ec,energy*.062)
   this.puff(px-dx*.91,py-dy*.91,pz-dz*.91,.72,.72,MAT.RING,0xff9662,energy*.055)
   this.puff(px-dx*1.6,py-dy*1.6,pz-dz*1.6,1.27,1.27,MAT.SPRITE,0xfc975a,energy*.112)
 }
 haze(){
   const w=this.sim.weather
   const mist=max(w.mist||0,this.wet*.65)
   const height=this.cam.eye[1]
   if(mist>.14)this.fogLayer(mist,false)
   if(height>144&&(w.mist>.26||this.sim.cfg.clouds!==0)){
      const fog=ease(144,278,height)*max(mist,w.cloud*.91)
      if(fog>.12)this.fogLayer(fog,true)
   }
 }
 fogLayer(density,high){
   // Independent stable cells for ground veils and low cloud. Keeping the
   // two periods fixed avoids sliding the field when the aircraft climbs.
   const {eye}=this.cam,t=this.sim.time,range=high?155:69,span=range*2
   const level=high?262:0,detailed=this.quality>.67
   const count=Math.ceil((high?24:21)*max(.4,this.quality)*density)
   const opacity=density*(high?.31:.137)/sqrt(max(1,this.quality))
   const drift=high?2.36:1.04
   for(let i=0;i<count;i++){
      const j=high?i+53:i
      const ax=mod(hash(j,8)*span+t*drift-eye[0]+range,span)-range
      const az=mod(hash(j,9)*span+t*drift*.24-eye[2]+range,span)-range
      const x=eye[0]+ax,z=eye[2]+az
      const distance=sqrt(ax*ax+az*az),d=distance/range
      if(d<.14||d>=1)continue
      const seed=TAU*hash(j,14),phase=t*(.22+.21*hash(j,7))+seed
      const y=high?level+hash(j,10)*105+sin(phase)*5:
        max(0,this.sim.terrain.at(x,z))+hash(j,10)*3.4+sin(phase)*.72
      const size=min(distance*1.08,(.31+hash(j,11)*.4)*range)
      if(!this.r.visible(x,y,z,size*.59))continue
      const h=size*(high?.39:.157)*(.86+.21*cos(phase))
      const amount=opacity*ease(.14,.43,d)*ease(1,.71,d)
      this.puff(x,y,z,size,h,MAT.SMOKE,this.mist,amount)
      if(detailed&&amount>.024){
         const curl=sin(phase),lift=cos(phase)*h*.19
         this.puff(x+size*(.14+.09*curl),y+lift,z+size*.12,
           size*.74,h*1.2,MAT.SMOKE,this.mist,amount*.65)
         if(this.quality>1.17)this.puff(x-size*.17,y+h*.06-lift,z+size*curl*.18,
           size*.58,h*(1.17+curl*.47),MAT.SMOKE,this.foam,amount*.47)
      }
   }
 }
 lightning(){
   const flash=this.sim.weather.flash,t=this.sim.time
   const [ex,ey,ez]=this.cam.eye
   if(flash>this.lastFlash+.042){
      // A forked bolt stays fixed to the ground during the whole flash.
      const forward=this.r.forward
      const aim=Math.atan2(forward[0],-forward[2])+this.rng(-.54,.54)
      const reach=this.rng(226,425)
      this.boltX=ex+sin(aim)*reach;this.boltZ=ez-cos(aim)*reach
      this.boltY=max(0,this.sim.terrain.at(this.boltX,this.boltZ))
      this.seed=Math.floor(t*13)
      this.boltLife=.27
   }
   this.lastFlash=flash
   this.boltLife-=this.dt
   if(this.boltLife<=0||this.wet<.36)return
   const seed=this.seed
   const fade=clamp(this.boltLife/.11)
   let x=this.boltX,z=this.boltZ,y=this.boltY
   for(let i=1;i<=27;i++){
      const a=this.boltX+(hash(i,seed)-.5)*15+sin(i*.79+seed)*7
      const b=y+14+hash(i,seed+1)*7
      const c=this.boltZ+(hash(i,seed+2)-.5)*18
      const mx=(a+x)*.5,my=(b+y)*.5,mz=(c+z)*.5
      if(this.r.visible(mx,my,mz,35)){
         this.streak(mx,my,mz,a-x,b-y,c-z,12,0xa69bff,.41*fade,MAT.SPRITE)
         let px=x,py=y,pz=z
         const parts=this.quality>.75?4:3
         for(let j=1;j<=parts;j++){
           const jitter=j===parts?0:3.43
           const qx=lerp(x,a,j/parts)+(hash(i,j+seed)-.5)*jitter
           const qy=lerp(y,b,j/parts)
           const qz=lerp(z,c,j/parts)+(hash(i,-j+seed)-.5)*jitter
           const lx=(px+qx)*.5,ly=(py+qy)*.5,lz=(pz+qz)*.5
           const dx=(qx-px)*1.12,dy=(qy-py)*1.12,dz=(qz-pz)*1.12
           this.streak(lx,ly,lz,dx,dy,dz,4.27,0xa79dff,.47*fade,STRAND)
           this.streak(lx,ly,lz,dx,dy,dz,1.34,0xf5fbff,.98*fade,STRAND)
           px=qx;py=qy;pz=qz
         }
      }
      if(i%6===4){
         let px=a,py=b,pz=c
         const scale=hash(i+1,seed+2)>.5?1:-1
         for(let j=1;j<=6;j++){
            const qx=px+scale*(5+10*hash(i*j,seed)),qy=py-9+5*hash(i,j+seed)
            const qz=pz+(hash(i,-j+seed)-.5)*27
            this.streak((px+qx)*.5,(py+qy)*.5,(pz+qz)*.5,qx-px,qy-py,qz-pz,.97,
              0xe9f3ff,fade*(1-j/7),STRAND)
            px=qx;py=qy;pz=qz
         }
      }
      x=a;y=b;z=c
      if(y>ey+340&&this.r.forward[1]<.35)break
   }
 }
 flocks(){
   if(this.night>.56||this.wet>.53)return
   const {r}=this,{eye}=this.cam,t=this.sim.time
   const far=164+108*this.quality
   const alpha=ease(.56,.1,this.night)*ease(.53,.19,this.wet)
   const m=this.root
   for(let i=0;i<roosts.length;i++){
      const [cx,cz,cy,rx,rz,n,offset]=roosts[i]
      if(abs(eye[0]-cx)>far+rx+29||abs(eye[2]-cz)>far+rz+29||abs(eye[1]-cy)>far)continue
      const count=Math.ceil(n*clamp(this.quality+.19,.28,1))
      const sign=i%2?-1:1,theta=t*sign*(7.5+.54*sin(offset))/((rx+rz)*.5)+offset
      for(let j=0;j<count;j++){
         const seed=i*7+j,side=j%2?1:-1
         const a=theta-sign*j*3.54/rx+.045*sin(t*.4+seed)
         const x=cx+cos(a)*(rx+j*side*1.73)+sin(t*.72+offset+j)
         const z=cz+sin(a)*(rz+j*side*1.91)+cos(t*.69-offset-j)
         const phase=t*.94+j+seed*.7
         const y=cy+side*j*.81+1.52*sin(phase)+sin(t*.26+seed)*2
         const d2=(x-eye[0])**2+(y-eye[1])**2+(z-eye[2])**2
         if(d2>=far*far||!r.visible(x,y,z,1.72))continue
         const size=(.82+.37*hash(i,j))*alpha*ease(far*far,far*far*.64,d2)
         if(size<.14||this.sim.terrain.at(x,z)>y-1.6)continue
         const yaw=Math.atan2(-rx*sin(a)*sign,-rz*cos(a)*sign)
         const pitch=.115*cos(phase)
         const bank=-sign*.19+.16*cos(phase*.6)
         const flags=MAIN|(r.mirror&&y<81?MIRROR:0)|(r.cfg.shadow&&d2<4900?CAST:0)
         r.batch.instance(this.gull,transform(x,y,z,pitch,-yaw,bank,size,size,size,m),flags)
         const power=ease(-.46,.68,sin(phase*.9))
         const flap=.074+power*(sin(18.9*t+seed*3.7)*.64-.19)
         for(let s=-1;s<=1;s+=2){
            r.batch.instance(this.wing,transform(x,y,z,pitch,-yaw,bank+s*flap,s*size,size,size,m),flags)
         }
      }
   }
 }
 fireflies(){
   const [ex,ey,ez]=this.cam.eye,t=this.sim.time
   if(ey>205||ex>1220||ez> -850&&ex> -1820&&ez<1110)return
   const terrain=this.sim.terrain
   const i=Math.floor(ex/11),j=Math.floor(ez/11)
   const brightness=ease(.28,.92,this.night)*ease(.28,.13,this.wet)
   const soft=this.sim.cfg.reduced
   for(let x=i-3;x<=i+3;x++)for(let z=j-3;z<=j+3;z++){
     if(hash(x,z,41)<.46)continue
     const ox=(x+hash(x,z,13))*11,oz=(z+hash(x,z,24))*11
     const h=terrain.at(ox,oz)
     if(h<3||h>196||abs(ey-h)>16||!this.r.visible(ox,h+1.3,oz,5.4))continue
     for(let k=0;k<4*this.quality;k++){
       const seed=TAU*hash(x,z,k)
       const u=ox+sin(t*.57+seed)*2+cos(seed)*1.55
       const v=oz+cos(t*.64+seed)*1.7+sin(seed)*1.85
       const y=terrain.at(u,v)+1.08+sin(t*1.47+seed)*.52+cos(seed)*.44
       const d2=(u-ex)**2+(v-ez)**2+(y-ey)**2
       if(d2<1||d2>997)continue
       const pulse=soft?.7:clamp(.27+.67*sin(t*2.7+seed*9)+.25*sin(t*4.9+seed*5.19))
       const glow=brightness*ease(997,180,d2)*pulse
       if(glow<.07)continue
       const size=.047+sqrt(d2)*.003
       this.puff(u,y,v,size,size,MAT.SHADOW,0xfffa99,glow)
       this.puff(u,y,v,size*6,size*6,MAT.FLARE,0xc3ff50,glow*.71)
     }
   }
 }
}

