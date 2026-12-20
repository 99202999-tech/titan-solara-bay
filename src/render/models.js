import {StreetKit} from './street-kit.js'
import {drawPier,drawPierKiosk} from './pier.js'
import {drawRetirement} from './pier-life.js'
import {nursery} from '../assets/palm-pack.js'
import {drawLucero} from './lucero.js'
import {omega} from '../game/lucero.js'
import {drawFacades} from './facades.js'
import {drawComet,primeComet,cockpitLamps} from './comet.js'
import {cinematicCostume,costumePose} from '../assets/people-tailored.js'
import {Portraits,castEnabled,portraitSlots} from './portraits.js'
import {wantsStrands} from '../assets/people-strands.js'
import {outcrop,contactFrame} from '../world/grounding.js'
import {drawPassenger,passengerShell} from './passengers.js'
import {meeting} from '../game/meeting.js'
import {drawStage} from './stage.js'
import {Props} from './props.js'
import {mat4} from 'gl-matrix'
import {Mesh} from '../core/mesh.js'
import {transform,clamp,TAU,PI,apply,unit,DEG} from '../core/math.js'
import {ALL,BLEND,CAST,MAIN,MIRROR} from './batch.js'
import {FLORA,plant} from '../assets/flora.js'
import {LANDMARKS,landmark} from '../assets/landmarks.js'
import {person,pose,aimGaze,STYLES} from '../assets/people.js'
import {driveHands,steeringAngles} from '../assets/hands.js'
import {boardingPose} from '../game/boarding.js'
import {VEHICLES,vehicle,doorSpec,driverDoor,cockpit,steering,rotor,accessory,wheel,speedNeedle} from '../assets/vehicles.js'

const glint=0xffeed7
const identity=transform()
export class Models {
 constructor(renderer,stream){
   this.r=renderer;this.world=stream;this.cache=new Map();this.rigs=new Map()
   this.temp=transform();this.child=transform();this.shades=new Map();this.personTmp={}
   this.used=0;this.props=new Props(this);this.portraits=new Portraits(this);this.stones=new WeakMap()
   this.tailoring=new Map();this.fitted=new Set()
   this.palms=nursery(this.props.abort.signal)
   this.palmLoad=this.palms.palmLoad
   this.forestLoad=this.palms.forestLoad
   primeComet(this)
 }
 get(id,make){
  if(this.cache.has(id))return this.cache.get(id)
  const m=this.r.model(make)
  this.cache.set(id,m)
  return m
 }
 square(mat,col=0xffffff){
  return this.get('rect'+mat+':'+col,m=>m.quad([-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0],col,mat))
 }
 flat(x,y,z,w,d,mat,col,alpha,dir=0,slope=0){
  if(alpha<.001)return
  const mesh=this.square(mat,col)
  this.r.batch.instance(mesh,transform(x,y,z,-PI*.5+slope,-dir,0,w,d,1,this.temp),BLEND,0xffffff,0xffffff,0,0,alpha)
 }
 glow(x,y,z,size,color,alpha,mat=44,stretch=1) {
  if(alpha<.005)return
  const m=this.temp,{right,up,batch}=this.r
  m[0]=right[0]*size;m[1]=right[1]*size;m[2]=right[2]*size
  m[4]=up[0]*size*stretch;m[5]=up[1]*size*stretch;m[6]=up[2]*size*stretch
  m[8]=0;m[9]=0;m[10]=1;m[12]=x;m[13]=y;m[14]=z
  batch.instance(this.square(mat,color),m,BLEND,0xffffff,0xffffff,0,0,alpha)
 }
 local(mesh,root,x,y,z,rx=0,ry=0,rz=0,s=1,flags=ALL,tint=0xffffff,accent=0xffffff){
   transform(x,y,z,rx,ry,rz,s,s,s,this.child)
   mat4.multiply(this.temp,root,this.child)
   this.r.batch.instance(mesh,this.temp,flags,tint,accent)
 }
 // Only the head differs between the two pier variants. Keep the clothes,
 // torso, hands, eyelids and jaw shared even if a player switches in a replay.
 attachRig(style,fine,parts){
   const key=fine==='tailored'?'cast:'+style:fine?'pier:'+style:style*4-1
   if(this.rigs.has(key))return
   if(parts[0]?.fitted)this.fitted.add(style)
   if(fine===true){
     const original=this.rigs.get(style*4-1)
     const head=parts.find(p=>p.id==='head')
     if(!original||!head)return
     this.rigs.set(key,original.map(p=>p.id==='head'?{id:p.id,mesh:this.r.backend.createMesh(head.mesh)}:p))
   }else this.rigs.set(key,parts.map(p=>({id:p.id,mesh:this.r.backend.createMesh(p.mesh)})))
 }
 releaseFitting(style){
   const key='cast:'+style
   for(const part of this.rigs.get(key)||[])this.r.backend.free(part.mesh)
   this.rigs.delete(key)
   this.fitted.delete(style)
 }
 // Use the same Blender face and wardrobe in close third-person views
 // as in the story. Walking never waits for the performer worker.
 streamPrincipal(actor){
   if(!actor||!castEnabled(this.r.cfg)||!portraitSlots.includes(actor.style))return
   const key='cast:'+actor.style
   if(this.rigs.has(key)&&this.portraits.loaded.has(actor.style))return
   if(this.tailoring.has(key)||this.portraits.pending.has(actor.style)||this.portraits.failures.get(actor.style)>performance.now())return
   this.prepareCast([actor],null)
 }
 prepareCast(actors,stage){
   const detailed=this.portraits.prepare(actors,!!stage)
   if(!this.world.audition||this.r.cfg.detail<1.28)return detailed
   const jobs=[detailed]
   for(const actor of actors){
      const style=actor.style
      const premium=castEnabled(this.r.cfg)&&portraitSlots.includes(style)
      const variations=premium?['tailored']:wantsStrands(this.r.cfg,actor,{film:{stage,shot:'close'}})?[false,true]:[false]
      for(const fine of variations){
         const key=fine==='tailored'?'cast:'+style:fine?'pier:'+style:style*4-1
         if(this.rigs.has(key))continue
         if(!this.tailoring.has(key)){
            const stream=fine==='tailored'?this.props.file('./wardrobe/'+style+'.bin').catch(()=>null):Promise.resolve(null)
            const job=stream.then(fitting=>{
              if(this.props.abort.signal.aborted)return
              return new Promise(resolve=>this.world.audition(style,fine,key,parts=>{
                if(parts&&!this.props.abort.signal.aborted)this.attachRig(style,fine,parts)
                resolve()
              },fitting))
            }).finally(()=>this.tailoring.delete(key))
            this.tailoring.set(key,job)
         }
         jobs.push(this.tailoring.get(key))
      }
   }
   return Promise.all(jobs)
 }
 person(actor,priority=false,base=null){
   const {x,y,z,dir,action,phase,speed,style=0}=actor
   const {cam,cfg,batch}=this.r
   const d=Math.hypot(x-cam.eye[0],z-cam.eye[2],y-cam.eye[1])
   if(!priority&&(d>115*cfg.detail+35||!this.r.visible(x,y+1,z,1.8)||this.world.horizon.covered(x,y,z,.6,2.1)))return
   const principal=!cam.film&&!base&&(actor===this.walking||actor.principal)&&castEnabled(cfg)
   if(principal&&d<26*cfg.detail)this.streamPrincipal(actor)
   const roaming=principal&&d<13*cfg.detail&&this.rigs.has('cast:'+style)&&this.portraits.loaded.has(style)
   const lod=actor.cinema?-1:priority||d<15*cfg.detail?0:action==='moto'?1:d>40*cfg.detail?2:1
   const frames=pose(style,lod,action||'idle',phase||0,speed||0,this.personTmp,actor.ground==null?undefined:y-actor.ground,actor.mouth,actor.speaking)
   if((actor.cinema||roaming)&&actor.gaze)aimGaze(style,frames,actor.gaze)
   const root=base||transform(x,y,z,0,-dir,0,actor.scale||1)
   const flags=MAIN|(d<78?CAST:0)
   // Locomotion phase follows distance, so it cannot drive blinking.
   const closeActor=roaming?{...actor,phase:this.time*1.41+style*.21}:actor
   const real=(actor.cinema||roaming)&&this.portraits.pose(closeActor,root,frames.head,roaming)
   const dressed=real&&portraitSlots.includes(style)
   if(dressed)costumePose(frames,action||'idle',phase||0,speed||0,actor.speaking)
   const fine=!real&&wantsStrands(cfg,actor,cam)
   const id=dressed?'cast:'+style:fine?'pier:'+style:style*4+lod
   if(!this.rigs.has(id)){
     const raw=person(new Mesh(),style,lod,fine,dressed?cinematicCostume:null)
     if(fine&&this.rigs.has(style*4-1)){
       const head=raw.find(p=>p.id==='head')
       this.attachRig(style,true,[{id:'head',mesh:head.mesh.freeze()}])
     }else this.rigs.set(id,raw.map(p=>({id:p.id,mesh:this.r.backend.createMesh(p.mesh.freeze())})))
   }
   for(const p of this.rigs.get(id)){
     if(real&&/^(head|lip|jaw|tail|iris[LR]|lid[LR]|brow[LR])$/.test(p.id))continue
     mat4.multiply(this.temp,root,frames[p.id])
     batch.instance(p.mesh,this.temp,flags,0xffffff,actor.accent||STYLES[style].accent,0,0,dressed?3:2)
   }
   if(!base&&d<50&&!actor.noShade&&!actor.swimming)this.flat(x,(actor.ground??y)+.028,z,1.06,1.35,40,0x151728,.48,dir)
 }
 car(car,priority=false,driver=null,fp=false,transfer=null){
   const {x,y,z,dir=0,key,paint=0xffffff,accent=0xffcc66,damage=0,turn=0}=car
   const {r}=this,{batch:b,cam,cfg}=r
   const spec=VEHICLES[key];if(!spec)return
   const d=Math.hypot(x-cam.eye[0],y-cam.eye[1],z-cam.eye[2])
   const threshold=cfg.detail*230+80
   if(!priority&&r.probe?.active){
      const reflect=r.probe.visible(x,y+.9,z,spec.length)
      if(reflect){
        const cheap=this.get('car'+key+'2:0:0',m=>vehicle(m,key,2))
        transform(x,y+(car.bounce||0),z,car.pitch||0,-dir,car.roll||0,1,1,1,this.temp)
        b.instance(cheap,this.temp,reflect,paint,accent,clamp(damage)*.89,car.brake?1:0,1,turn)
      }
   }
   if(!priority&&(d>threshold||!r.visible(x,y+.9,z,spec.length)||this.world.horizon.covered(x,y,z,spec.length*.5,spec.height)))return
   const lod=priority||d<14*cfg.detail?0:d<70*cfg.detail?1:2
   const root=car.model??(car.model=transform())
   transform(x,y+(car.bounce||0),z,car.pitch||0,-dir,car.roll||0,1,1,1,root)
   const flags=MAIN|(d<125?CAST:0)|(r.mirror&&d<160?MIRROR:0)
   const brake=car.brake?1:0
   if(fp){
     // Keep the frame, mirrors and road sight line when switching dashboards.
     const kit=key==='comet'&&cfg.detail>=1?this.props.request('comet-dash'):null
     const panel=kit?.dash&&kit.wheel&&kit.needle&&kit.clockHand&&this.props.request('radio')?kit:null
     const shell=this.get(panel?'int:comet-frame':'int'+key,m=>cockpit(m,key,!!panel))
     b.instance(shell,root,MAIN,paint,accent)
     if(panel){
       b.instance(panel.dash,root,MAIN,paint,accent,0,brake,1,turn)
       // The clock has a single local hand mesh at two depths. A fractional
       // world hour drives the shorter hand continuously between the marks.
       const hour=this.clockHour??12
       this.local(panel.clockHand,root,.019,.775,-.736,0,0,-hour*PI/6,.67,MAIN)
       this.local(panel.clockHand,root,.019,.775,-.734,0,0,-(hour%1)*TAU,1,MAIN)
     }
     if(key==='comet'){
       this.props.cockpit(root,spec.driver,this.station)
       cockpitLamps(this,car,root)
     }
     const control=steeringAngles(key,car.steer||0)
     this.local(panel?.wheel||this.get('steer'+key,m=>steering(m,key)),root,...control,1,MAIN,paint,accent)
     driveHands(this,root,key,control,STYLES[driver?.style]||STYLES[0],driver?.accent)
     const needle=panel?.needle||this.get('speed',speedNeedle)
     this.local(needle,root,...spec.gauge,0,0,2.28-clamp(Math.abs(car.speed)*3.6/270)*4.56,1,MAIN)
     if(spec.tach)this.local(needle,root,...spec.tach,0,0,2.28-clamp(car.rpm||0)*4.56,1,MAIN)
     if(cfg.shadow)b.instance(this.get('car'+key+1,m=>vehicle(m,key,1)),root,CAST,paint,accent)
     return
   }
   const rider=lod===0&&this.rider?.car===car?this.rider:null
   const hinge=transfer||rider?.panel
   const opening=hinge?.door&&hinge.open>.001?hinge.side:0
   const seating=lod===0&&(driver||transfer||rider)&&doorSpec(key)
   const windowSide=seating?(hinge?.side||-1):0
   const detailed=key==='comet'&&lod===0&&!rider&&cfg.detail>=1&&(priority||cfg.detail>=1.28||d<10)
     &&drawComet(this,car,root,flags,opening,hinge,windowSide)
   if(!detailed){
     const shellID='car'+key+lod+':'+opening+':'+windowSide
     const mesh=rider?passengerShell(this,car,root,opening,windowSide):this.get(shellID,m=>vehicle(m,key,lod,opening,windowSide))
     b.instance(mesh,root,flags,paint,accent,clamp(damage)*.89,brake,1,turn)
     if(lod===0){
       if(opening){
         const door=this.get('panel'+key+opening+':'+car.kit,m=>driverDoor(m,key,opening,car.kit,true))
         this.local(door,root,...hinge.door.pivot,0,hinge.door.angle*hinge.open,0,1,flags,paint,accent)
       }
       if(car.kit)this.local(this.get('kit'+key+car.kit+':'+opening,m=>accessory(m,key,car.kit,opening)),root,0,0,0,0,0,0,1,flags,paint,accent)
       for(const [i,[ox,oy,oz,radius,,steer]] of spec.wheels.entries()){
          this.local(this.get('tyre'+key+i,m=>wheel(m,key,i)),root,ox,oy+(car.suspension?.[i]||0),oz,-(car.odometer||0)/radius,steer?-(car.wheelAngle??(car.steer||0)*.46):0,0,1,flags,paint,accent)
       }
       if(spec.rotor){
         this.local(this.get('rotor',m=>rotor(m)),root,...spec.rotor,0,car.rotor||0,0,1,flags)
         this.local(this.get('tail',m=>rotor(m,true)),root,...spec.tail,(car.rotor||0)*2,0,0,1,flags)
       }
     }
   }
   if(seating&&driver&&!transfer){
     const mount=mat4.multiply(new Float32Array(16),root,transform(...seating.seat))
     this.person({...driver,action:'sitCar',speed:-1,phase:this.time*1.41,x,y,z,ground:y-seating.seat[1]},true,mount)
   }
   if(driver&&spec.kind==='moto'&&!transfer){
     const mount=mat4.multiply(new Float32Array(16),root,transform(...spec.seat))
     this.person({...driver,action:'moto',x,y,z},priority,mount)
   }
   if(spec.kind!=='boat'&&d<95){
     const h=car.ground??y,shadow=spec.kind==='heli'?clamp((30-y+h)/30)*.57:.85
     if(y-h<30)this.flat(x,h+.082,z,spec.width*1.79,spec.length*1.46,40,0x0b1021,shadow,dir,car.pitch||0)
   }
   if(!detailed&&(r.atmo.night>.24||brake||key==='patrol')&&d<120){
     for(const s of [-1,1]){
       const rel=spec.kind==='moto'?.06:spec.width*.37
       const rear=apply(root,[s*rel,spec.height*.53,spec.length*.5+.04])
       const front=apply(root,[s*rel,spec.height*.48,-spec.length*.5-.03])
       if(car.light!==false)this.glow(...front,3.8,glint,r.atmo.night*.77)
       this.glow(...rear,brake?2.16:1.55,0xff1212,.42*r.atmo.night+brake*.53)
       if(key==='patrol'){
         const loc=apply(root,[s*.54,1.58,0])
         if(Math.sin(car.phase||this.time*17)*s>0)this.glow(...loc,5,s===1?0x3e6aff:0xff1a29,.98)
       }
     }
   }
 }
 animated(o,flags,dist){
   const {x,y,z,key,s,color,rot}=o
   const root=transform(x,y,z,0,rot,0,s)
   const meta=LANDMARKS[key]
   const model=k=>this.get('decor'+k+'0',m=>landmark(m,k,0))
   if(key==='wheel'&&drawLucero(this,root,flags,dist))return
   this.r.batch.instance(model(key+'Base'),root,flags,color)
   if(key==='turbine'){
     this.local(model('turbineRotor'),root,...meta.pivot,0,0,this.time*1.73+x,1,flags)
   }else{
     const phi=this.time*omega
     this.local(model('wheelRing'),root,...meta.pivot,0,0,phi,1,flags)
     for(let i=0;i<meta.count;i++){
       if(i===this.ride?.index&&!this.ride.exterior)continue
       const angle=phi+i*TAU/meta.count
       const tint=meta.colors[i%meta.colors.length]
       this.local(model('wheelPod'),root,Math.cos(angle)*meta.radius,meta.pivot[1]+Math.sin(angle)*meta.radius,0,0,0,0,1,flags,tint)
     }
   }
 }
 scenery(t){
   this.time=t
   const r=this.r,s=this.world,b=r.batch,cfg=r.cfg,[ex,ey,ez]=r.cam.eye
   const quality=cfg.detail
   const night=r.atmo.night
   let count=0
   const shadow=r.shadowFocus
   if(quality>1.08)drawFacades(this)
   const street=this.streetKit??=new StreetKit(this)
   drawPier(this)
   for(const tile of s.visibleTiles){
    street.signals(tile,t,night,quality)
    for(let kind=0;kind<2;kind++){
     const plants=kind===0
     const list=plants?tile.foliage:tile.decor
     const max=plants?255*quality+148:304*quality+116
     for(const o of list){
       if(o.understory&&quality<.92)continue
       const {x,y,z,rot,key,rad,s:scale}=o
       const dx=ex-x,dz=ez-z,dy=ey-y
       const dist2=dx*dx+dz*dz+dy*dy
       const limit=rad>=30?cfg.draw*.845:Math.min(max,rad*quality*57+44)
       if(dist2>limit*limit)continue
       const d=Math.sqrt(dist2)
       const main=tile.flags&MAIN&&r.visible(x,y+rad*.47,z,rad)
       const cast=(tile.flags&CAST)&&Math.abs(shadow[0]-x)<r.shadowRange*1.3+rad&&Math.abs(shadow[2]-z)<r.shadowRange*1.3+rad
       const mirror=(tile.flags&MIRROR)&&d<470&&r.visible(x,-y-rad*.45,z,rad)
       if(tile.flags>15&&d<169&&!o.understory&&rad>1.3){
          const probe=r.probe.visible(x,y+rad*.47,z,rad)
          if(probe){
            const proxy=(!plants&&key==='lamp'&&street.parts()?.lampFar)||(plants&&this.palms?.model(this,key,2,o.variant||0))||this.get('reflection.'+key,m=>plants?plant(m,key,2,0,false):landmark(m,key,1))
            b.place(proxy,x,y,z,rot,scale,probe,o.color)
          }
       }
       if(!main&&!cast&&!mirror)continue
       if(!cast&&!mirror&&s.horizon.covered(x,y,z,Math.max(1,rad*.32),rad*1.14)){s.occluded++;continue}
       const flags=(main?MAIN:0)|(cast?CAST:0)|(mirror?MIRROR:0)
       if(!plants&&key==='kiosk'&&drawPierKiosk(this,o,flags,d)){count++;continue}
       if(!plants&&key==='stage'){
         const set=d<132?this.props.request('stage'):this.props.loaded.get('stage')
         if(set?.stage&&set.stageDistant){drawStage(this,set,o,flags,t,d);count++;continue}
       }
       const near=(key==='rock'?clamp(rad*9.5,32,104):clamp(rad*5.2,22,148))*quality
       const lod=plants?d<near*.85?0:d<near*2.35?1:2:d<near?0:1
       if(!plants&&(key==='wheel'&&d<326*quality||key==='turbine'&&d<300*quality)){
         this.animated(o,flags,d);count++
         continue
       }
       const variant=plants?(o.variant||0):0
       const arid=key==='rock'&&x>1200&&z<-600
       const id=(plants?'tree':'decor')+key+lod+(plants?variant:'')+(arid?'sand':'')
       const model=(!plants&&key==='lamp'&&street.lamp(d,quality,main))||(plants&&this.palms?.model(this,key,lod,variant))||this.get(id,m=>plants?plant(m,key,lod,variant,arid):landmark(m,key,lod))
       if(plants&&key==='rock'){
          let matrix=this.stones.get(o)
          if(!matrix){matrix=outcrop(o,s.terrain);this.stones.set(o,matrix)}
          b.instance(model,matrix,flags,o.color)
          if(main&&d<84*quality){
             const blob=contactFrame(matrix,scale,this.temp)
             b.instance(this.square(40,0x151524),blob,BLEND,0xffffff,0xffffff,0,0,.54)
          }
       }else b.place(model,x,y,z,rot,scale,flags,o.color)
       count++
       if(!main)continue
       if(!plants&&night>.19&&d<155&&(key==='lamp'||key==='neon')){
         const [,,reach]=LANDMARKS[key].light
         const lightX=x+Math.sin(rot)*reach,lightZ=z+Math.cos(rot)*reach
         const u=key==='lamp',color=u?0xffdb85:0x32ffe1
         this.glow(lightX,y+LANDMARKS[key].light[1]*scale,lightZ,u?6.6:4.7,color,.66*night)
         this.flat(lightX,y+.057,lightZ,u?19:10,u?17:10,41,color,.33*night)
       }
       if(d<55&&plants&&rad>4&&key!=='rock'){
         const size=rad*.83
         this.flat(x,y+.15,z,size,size,40,0x13202a,.28)
       }
     }
    }
   }
   this.used=count
 }
 draw(sim,cam,dt){
   const r=this.r
   const v=sim.vehicle
   const probe=v&&['car','truck','moto'].includes(VEHICLES[v.key]?.kind)?v:null
   const lights=v?{probe,pos:[v.x,v.y+.36,v.z,v.light?1:0],axis:[Math.sin(v.dir),-Math.cos(v.dir),v.brake?1:0,0],damage:sim.impact||0}:{damage:sim.impact||0}
   r.begin(cam,sim.weather,sim.time,dt,lights)
   this.world.draw(dt)
   this.station=sim.save?.radio??-1
   this.clockHour=sim.weather.hour
   this.pierVoice=sim.pierVoice
   this.ride=sim.ride
   this.scenery(sim.time)
   const tr=sim.transfer
   this.walking=!cam.film&&!v&&!tr?sim.player:null
   this.portraits.begin(cam.film)
   const frame=cam.film,spot=frame?.stage||meeting(sim)
   this.rider=frame?null:sim.passenger
   const crowdClear=!spot?.who?()=>true:p=>(p.x-spot.x)**2+(p.z-spot.z)**2>(frame?48:1.75)
   this.props.draw(sim,cam)
   if(!frame)drawRetirement(this,sim,cam)
   for(const car of sim.vehicles)if(car!==v&&car!==tr?.car&&!car.hidden&&(!frame||crowdClear(car)))this.car(car,false,car.driver)
   for(const p of sim.people)if(!p.hidden&&crowdClear(p)&&(!frame||!frame.actors.some(actor=>actor.style===p.style)))this.person(p)
   if(!frame&&tr){
     this.car(tr.car,true,null,false,tr)
     this.person(boardingPose(tr,sim.player),true)
   }else if(!frame&&v)this.car(v,true,sim.player,cam.first)
   else if(!frame&&!cam.first&&!cam.souvenir)this.person(sim.player,true)
   if(this.rider)drawPassenger(this,this.rider,cam)
   sim.drawExtras?.(this,cam)
   r.end()
 }
}
