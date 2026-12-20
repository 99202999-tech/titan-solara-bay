import {drawStudio} from './studio.js'
// Hand-built Blender props. Bind points in object space, dimensions in metres.
// Small scenes share meshes between the world, conversations and vehicle views.
import {mat4} from 'gl-matrix'
import {readGLB} from '../core/glb.js'
import {transform,apply,PI,heading,angle,distance,localPoint,clamp} from '../core/math.js'
import {cabinets} from '../world/cabinets.js'
import {piers} from '../world/plan.js'
import {crew} from '../game/story.js'
import {equipment} from '../assets/evidence.js'
import {meeting,siteFor} from '../game/meeting.js'
import {scenes} from '../game/cinema.js'
import {landmark} from '../assets/landmarks.js'
import {MAIN} from './batch.js'

const kit={spool:'horizonte',mic:'horizonte',recorder:'horizonte',camera:'camera',roll:'camera',lantern:'rescue',lifering:'rescue'}
const flightTop=.96
const frequencies=[89.2,101.5,94.3,96.8,98.1]
function roadCase(m){
 const alloy=0xb6b9b2,black=0x26263a,wood=0x873c31
 for(const x of [-.47,.47]){
   for(const s of [-1,1]){
     m.tube([x,.013,s*.255],[x,.782,-s*.21],.019,7,alloy,2)
     m.tube([x,.014,s*.255],[x,.065,s*.224],.023,8,black)
   }
   m.box(x,.381,0,.051,.041,.046,alloy,2)
 }
 m.tube([-.47,.354,0],[.47,.354,0],.022,8,black)
 m.box(0,.847,0,1.14,.214,.62,wood)
 m.box(0,.899,0,1.152,.031,.629,black)
 for(const h of [.751,.894,.947])m.box(0,h,0,1.16,.019,.636,alloy,2)
 for(const x of [-.56,.56])for(const z of [-.301,.301]){
   m.box(x,.854,z,.029,.21,.036,alloy,2)
   m.box(x,.746,z,.058,.044,.052,black)
 }
 for(const x of [-.414,.414]){
   m.box(x,.886,.324,.08,.096,.017,black)
   m.box(x,.886,.333,.053,.066,.007,alloy,2)
 }
 m.box(0,.833,.325,.216,.072,.012,black)
 m.box(0,.848,.346,.161,.018,.022,alloy,2)
 m.box(.255,.824,.318,.106,.066,.012,0xf4deaa,0,0,0,.09)
 m.box(.255,.836,.327,.105,.018,.012,0xef6356,0,0,0,.09)
 // Airmail envelope with red wax, set on the corner of the case.
 m.box(-.33,.960,.169,.241,.006,.132,0xecc88a,0,0,.12)
 m.tube([-.312,.963,.166],[-.312,.969,.166],.015,9,0xa12226)
}
function rescueStand(m){
 m.tube([0,.01,0],[0,1.22,0],.047,9,0x405257,2)
 m.tube([0,1.16,0],[0,1.21,.161],.023,7,0xb6b9b2,2)
 m.tube([0,0,0],[0,.087,0],.131,10,0x32353e,2)
}
export class Props{
 constructor(models){
   this.m=models
   this.loaded=new Map()
   this.pending=new Map()
   this.retry=new Map()
   this.abort=new AbortController()
   this.roots=transform()
 }
 dispose(){
   this.abort.abort();this.m.portraits?.dispose()
   this.loaded.clear()
 }
 async file(url){
   const response=await fetch(url,{signal:AbortSignal.any([this.abort.signal,AbortSignal.timeout(24000)])})
   if(!response.ok)throw Error('Missing asset '+url)
   return response.arrayBuffer()
 }
 request(key){
   const memo=this.loaded.get(key)
   if(!key||memo||this.abort.signal.aborted)return memo
   if(this.pending.has(key)||this.retry.get(key)>performance.now())return null
   const job=this.file('./models/'+key+'.glb')
     .then(bytes=>{
       if(this.abort.signal.aborted)return
       const map=readGLB(bytes),set={}
       for(const [name,mesh] of map)set[name]=this.m.r.backend.createMesh(mesh.freeze())
       this.loaded.set(key,set)
     })
     .catch(()=>this.retry.set(key,performance.now()+24000))
     .finally(()=>this.pending.delete(key))
   this.pending.set(key,job)
   return null
 }
 loadScene(stage){
   const key=kit[scenes[stage.id]?.prop]
   const files=stage.id==='live'?[key,'stage',this.m.r.cfg.detail>=1?'lucero':null]:stage.id==='studio'||stage.id==='splice'?[key,'studio']:[key]
   for(const name of files)this.request(name)
   return Promise.all(files.map(name=>this.pending.get(name)))
 }
 recorder(root,t,playing=true,active=0){
   const meshes=this.request('horizonte'),m=this.m
   if(!meshes)return
   const {recorder,spool,vu}=meshes
   m.local(recorder,root,0,0,0)
   for(const s of [-1,1]){
     m.local(spool,root,s*.112,.217,.105,0,0,playing?-t*(s<0?2.45:3.35):s)
     const amp=active||.42+.2*Math.sin(t*14.1+s)
     m.local(vu,root,-.145+s*.031,.041,.102,0,0,playing?.53-amp*1.14:.63)
   }
 }
 camera(root,t,focus=false){
   const set=this.request('camera'),m=this.m
   if(!set)return
   m.local(set.camera,root,0,0,0)
   m.local(set.flash,root,0,.0425,0)
   m.local(set.lens,root,.002,-.006,.019,0,0,focus?Math.sin(t*1.8)*.72:0)
   m.local(set.roll,root,.099,-.041,.008)
 }
 cassette(root,t){
   const set=this.request('radio')
   if(!set)return false
   this.m.local(set.cassette,root,0,0,0,0,0,0,1,MAIN)
   for(const s of [-1,1])this.m.local(set.cassetteSpool,root,s*.02125,.004,0,0,0,t*3+s,1,MAIN)
   return true
 }
 cockpit(root,seat,index){
   const set=this.request('radio')
   if(!set)return
   const r=mat4.multiply(this.roots,root,transform(.019,seat[1]-.446,seat[2]-.620,0,0,0,1.62))
   const pos=((frequencies[index]||88)-98)*.0041
   this.m.local(set.radio,r,0,0,0,0,0,0,1,MAIN)
   this.m.local(set.radioDial,r,-.0715,0,.0018,0,0,-1.34,1,MAIN)
   this.m.local(set.radioDial,r,.0715,0,.0018,0,0,-pos*56,1,MAIN)
   this.m.local(set.radioNeedle,r,pos,.0135,.0024,0,0,0,1,MAIN)
 }
 insert(frame){
   const m=this.m,{prop,root,t,active,playing}=frame
   const id=frame.stage.id
   const benchMesh=id==='pier'?m.get('flight',roadCase):m.get('evidence-'+id,mesh=>equipment(mesh,id))
   m.local(benchMesh,root,0,0,0)
   m.flat(root[12],root[13]+.026,root[14],1.61,1.04,40,0x171828,.64,frame.dir-PI/2)
   const bench=(x,y,z,ry=0,s=1)=>mat4.multiply(this.roots,root,transform(x,flightTop+y,z,0,ry,0,s))
   const ext=this.request(kit[prop])
   if(!ext)return
   if(prop==='spool'||prop==='mic'||prop==='recorder'){
     this.recorder(bench(prop==='mic'?-.174:0,0,-.041),t,playing,active)
     m.local(ext.mic,root,prop==='mic'?.174:.364,flightTop,.065,0,-.28,0,prop==='mic'?1.09:1)
     const p=apply(root,[prop==='mic'?-.174:0,1.011,.052])
     m.glow(...p,.163,0xff9836,.27)
   }else if(prop==='camera'||prop==='roll'){
     this.camera(bench(0,.042,.053,-.08),t,true)
     m.local(ext.roll,root,-.127,flightTop,.076,0,.51)
   }else if(prop==='lantern'){
     m.local(ext.lantern,root,0,flightTop,.014,0,.12)
     m.glow(...apply(root,[0,1.138,.102]),.56,0xff773f,.51)
   }else if(prop==='lifering'){
     m.local(ext.lifering,root,0,flightTop,-.144,-.07)
     m.local(ext.divemask,root,.2,flightTop,.031)
   }
   m.flat(root[12],root[13]+flightTop+.012,root[14],prop==='roll'||prop==='camera'?.332:.849,.47,40,0x141420,.69,frame.dir-PI/2)
 }
 draw(sim,cam){
   const m=this.m,[ex,ey,ez]=cam.eye,t=sim.time
   const near=(x,z,r)=>Math.abs(ex-x)<r&&Math.abs(ez-z)<r
   const show=(x,y,z,rad)=>m.r.visible(x,y+.8,z,rad)
   const frame=cam.film
   const mark=meeting(sim)
   if(frame){
      this.insert(frame)
      for(const actor of frame.actors)m.person(actor,true)
   }else if(mark?.who&&near(mark.x,mark.z,65)){
      const p=sim.focus,d=distance(p,mark)
      const site=siteFor(sim,mark)
      const prop=scenes[mark.id]?.prop
      this.request(kit[prop])
      if(d<31&&show(mark.x,sim.floorAt(mark.x,mark.z),mark.z,2.4)){
         const scene=site.desk
         const base=transform(scene.x,sim.floorAt(scene.x,scene.z)+.026,scene.z,0,PI/2-mark.rot)
         this.insert({stage:mark,prop,root:base,dir:mark.rot,t,active:0,playing:false})
      }
      let x=mark.x,z=mark.z
      if(!sim.vehicle&&d<.48){
         const q=localPoint(p,0,-.50,d>.03?heading(mark,p):mark.rot)
         x=q.x;z=q.z
      }
      const y=sim.floorAt(x,z)
      const dir=mark.rot+angle(heading(mark,p)-mark.rot)*Math.min(1,Math.max(0,1.32-d*.08))
      const since=sim.goodbye?.stage===mark?t-sim.goodbye.at:-1
      const waving=since>.46&&since<3.36&&d<13
      // Aim in the witness's own basis. Respect a player who approaches
      // from either side without rotating an eye through the socket.
      const lx=p.x-x,lz=p.z-z,c=Math.cos(dir),s=Math.sin(dir)
      const gaze=d<8?[lx*c+lz*s,clamp((p.y??y)-y+(sim.vehicle?1.12:1.55),.71,2.4),-lx*s+lz*c]:null
      if(show(x,y,z,2))m.person({x,y,z,dir,principal:true,gaze,style:crew[mark.who].style,phase:waving?since*3.46:t*1.44,action:waving?'wave':d<5?'listen':'idle'},true)
      for(const guest of site.visitors){
        const y=sim.floorAt(guest.x,guest.z)
        if(show(guest.x,y,guest.z,2))m.person({...guest,y,principal:true,style:crew[guest.role].style,phase:t*1.53,action:'listen'},true)
      }
   }
   for(const {x,y,z,rot} of cabinets){
      if(!near(x,z,38))continue
      const set=this.request('arcade')
      if(!show(x,y,z,2.1))continue
      if(!set)m.r.batch.place(m.get('arcade-fallback',mesh=>landmark(mesh,'arcade',0)),x,y,z,rot+PI,1,MAIN)
      else{
         const r=transform(x,y,z,0,rot)
         m.local(set.arcade,r,0,0,0)
         m.local(set.arcadeStick,r,-.187,1.018,.321,-.076,0,.07)
         m.flat(x,y+.017,z,1.3,1.45,40,0x151728,.73)
         m.glow(...apply(r,[0,1.34,.425]),.84,0x22e7ed,.114)
      }
   }
   if(near(420,314,58))drawStudio(this,cam,t,sim.weather.hour)
   if(near(429.8,308,36)&&show(429.8,6.1,308,4)){
      this.recorder(transform(431.76,6.36,308.12,0,-.12),t,false)
   }
   for(const p of piers){
     if(!near(p.x,p.z,p.d*.5+32))continue
     const {x,y,z,w,d}=p
     for(const side of [-1,1]){
       const u=x+side*(w*.5-.47)
       if(Math.abs(ex-u)>32)continue
       const set=this.request('rescue')
       if(!set)continue
       for(let i=0;i<Math.floor(d/23);i++){
         const a=z-d*.5+14+i*23
         if(!near(u,a,31)||!show(u,y,a,1.6))continue
         const r=transform(u,y+.023,a,0,-side*PI*.5)
         if(i===1||i===4){
            m.local(m.get('rescueStand',rescueStand),r,0,0,0)
            m.local(set.lifering,r,0,.276,.141)
         }else m.local(set.bollard,r,0,0,0)
       }
     }
   }
   if((sim.save?.ending||frame?.stage.id==='live')&&near(-360,899,505)){
      const p=[-360,7.835,899]
      const lamp=m.get('red-buoy',mesh=>mesh.tube([0,-.218,0],[0,.218,0],.25,12,0xff2420,4))
      m.r.batch.place(lamp,...p,0,1,MAIN)
      m.glow(...p,Math.max(4,Math.hypot(ex+360,ez-899)*.066),0xff1919,.96)
   }
 }
}

