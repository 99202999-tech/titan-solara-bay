// Screen direction is fixed across edits. +r is always the camera side of
// the line between Alex and the witness. +f points from the witness to Alex.
import {PI,apply,clamp,localPoint,transform,smooth} from '../core/math.js'
import {crew} from './story.js'
import {scenes} from './cinema.js'
import {separation as gap,company,evidenceAt} from './meeting.js'
export class ShotList {
 constructor(sim,stage){
   this.stage=stage
   this.scene=scenes[stage.id]
   this.prop=this.scene.prop
   this.dir=stage.rot
   this.t=0
   this.o=sim.floorAt(stage.x,stage.z)
   this.spot=(r,h,f)=>{
      const p=localPoint(stage,r,f,this.dir)
      return [p.x,this.o+h,p.z]
   }
   const point=(r,f)=>{
      const p=localPoint(stage,r,f,this.dir)
      p.y=sim.floorAt(p.x,p.z)
      return p
   }
   const obj=evidenceAt(stage)
   obj.y=sim.floorAt(obj.x,obj.z)
   this.root=transform(obj.x,obj.y+.026,obj.z,0,PI/2-this.dir)
   const cast=(name,pos,dir)=>({...pos,dir,style:crew[name]?.style??sim.player.style,accent:name==='alex'?sim.player.accent:null,
      cinema:true,action:'listen',phase:0,role:name})
   this.actors=[cast(stage.who,point(0,0),this.dir-.081),cast('alex',point(.015,gap),this.dir+PI+.094)]
   for(const g of company(stage,sim.save.choices)){
     this.actors.push(cast(g.role,{x:g.x,z:g.z,y:sim.floorAt(g.x,g.z)},g.dir))
   }
   this.playing=false
   this.reduced=sim.cfg.reduced
   this.walls=sim.walls
 }
 cut(line){
    this.shot=line.shot||'two'
    this.line=line
    this.age=0
    if(line.fx==='play'||line.clip||line.fx==='onair')this.playing=true
    if(line.fx==='stop'||line.key)this.playing=false
 }
 sample(dt,mouth,aspect=16/9){
    this.t+=dt;this.age+=dt
    const {stage,prop,shot,line,t,age,actors,o,spot}=this
    const speak=!!line.who
    this.active=mouth||0
    const speaker=actors.find(a=>a.role===line.who)
    for(const [i,p] of actors.entries()){
       // Eye contact follows the speaker. When the reel runs people look
       // down at the machine. Move the eyes before bringing the head around.
       const other=speaker&&speaker!==p?speaker:actors[i===0?1:0]
       const evidence=shot==='detail'||(!speaker&&line.clip)
       const dx=(evidence?this.root[12]:other.x)-p.x,dz=(evidence?this.root[14]:other.z)-p.z
       const c=Math.cos(p.dir),s=Math.sin(p.dir)
       const gaze=[dx*c+dz*s,(evidence?this.root[13]+1.14:other.y+1.613)-p.y,-dx*s+dz*c]
       if(!p.gaze)p.gaze=gaze
       else {
         const f=1-Math.exp(-dt*11)
         for(let k=0;k<3;k++)p.gaze[k]+=(gaze[k]-p.gaze[k])*f
       }
       p.action=speak&&line.who===p.role?'talk':'listen'
       p.speaking=(p.speaking||0)+(Number(speak&&line.who===p.role)-(p.speaking||0))*(1-Math.exp(-dt*13))
       p.mouth=line.who===p.role?mouth:0
       p.phase=t*(1.93+i*.16)+i*2.7+.86
       if(shot==='detail'&&i===0&&!line.who){
          p.action='reach'
          p.phase=Math.sin(Math.PI*clamp(age/(line.seconds||1.7)))
          p.speed=1
       }
    }
    const a=actors[0].y-o,b=actors[1].y-o
    const u=this.reduced?.45:smooth(clamp(age/Math.max(1.7,line.seconds||5.3)))
    const drift=this.reduced?0:Math.sin(t*.92)*.004
    let eye,target,fov=31,near=.048,mirror=false
    switch(shot){
      case 'wide':{
         const distance=stage.id==='pits'?3.76:5.09
         eye=spot(distance-.56*u,2.095-.46*u,1.98+u*.44)
         target=spot(0,1.042,.897)
         fov=36;near=.12;mirror=true
         if(stage.id==='pier'){
            eye=spot(1.62+u*.74,1.47+.28*u,6.51-u*1.52)
            target=spot(-.215,1.335,.69)
            fov=31
         }
         if(stage.id==='live'||stage.id==='sands'){
            eye=spot(4.66-u,3.43-u*.91,6.15-u*1.32)
            target=spot(-.57,1.23,.84)
            fov=31
         }
         break
      }
      case 'out':
         eye=spot(3.88+1.21*u,1.42+u*.41,.24-.73*u)
         target=spot(-.18,1.23,.83)
         fov=31;near=.12;mirror=true
         break
      case 'two':
         eye=spot(2.42-.082*u,1.502+drift,.722+.141*u)
         target=spot(-.083,1.336+(a+b)*.5,.84)
         fov=34
         break
      case 'portrait':
         eye=spot(.566+u*.053,1.639+a+drift,1.859-u*.107)
         target=spot(.016,1.493+a,.259)
         fov=25.3
         break
      case 'hand':
         eye=spot(1.327-.093*u,1.479+a+.114*u,.999+drift)
         target=spot(-.134,1.395+a,.314+u*.029)
         fov=32.4
         break
      case 'close':
         eye=spot(.477-.028*u,1.613+a+drift,1.228-.085*u)
         target=spot(.051,1.566+a,.166)
         fov=26.4
         break
      case 'face':
         eye=spot(.454+.02*u,1.601+b+drift,gap-1.284+.136*u)
         target=spot(.077,1.565+b,gap-.166)
         fov=26.1
         break
      case 'listen':
         eye=spot(.914-.081*u,1.576+b+drift,gap-1.122+.045*u)
         target=spot(.056,1.501+b,gap-.235)
         fov=28.7
         break
      case 'reverse':
         eye=spot(.609-.027*u,1.585+b+drift,gap-1.873+u*.103)
         target=spot(.056,1.493+b,gap-.259)
         fov=25.3
         break
      case 'guest':{
         const p=actors.find(a=>a.role===line.who)||actors[0]
         const side=line.who==='ines'?1:-1
         target=[p.x,p.y+1.535,p.z]
         const q=localPoint(p,-.274*side,1.161,p.dir)
         eye=[q.x,p.y+1.658+drift,q.z]
         fov=29.2
         break
      }
      case 'detail':{
         let localEye=[-.248+u*.177,1.307,.724-.037*u]
         let aim=[-.013,1.161,.049]
         fov=38.6
         if(prop==='camera'||prop==='roll'){
           localEye=[.148-u*.092,1.135,.338]
           aim=[.002,1.013,.064]
           fov=32.4
         }else if(prop==='mic'){
           localEye=[.487-u*.135,1.33,.532]
           aim=[.073,1.196,.064]
         }else if(prop==='lifering'){
           localEye=[-.294+u*.23,1.434,1.129]
           aim=[.065,1.36,-.117]
           fov=42
         }
         eye=apply(this.root,localEye);target=apply(this.root,aim);near=.024
         break
      }
      case 'wheel':{
         // The real moving wheel on the main pier, looking back from the water.
         eye=[-281-u*5,9.3+u*2.41,916-u*5.87]
         target=[-360,22.64-u*4.5,899]
         fov=48.2;near=.24;mirror=true
         break
      }
    }
    if(shot==='out'||shot==='wide'||shot==='two'){
       const w=this.walls?.trace(target,eye,.095)
       if(w?.time<.999&&w.time>.075){
          const k=Math.max(.24,w.time-.045)
          eye=eye.map((v,i)=>target[i]+(v-target[i])*k)
          fov=Math.min(64,fov/k)
       }
    }
    return {eye,target,near,ground:shot==='wheel'?3.15:o,mirror,film:this,
       fov:fov*Math.min(1.72,Math.max(1,(shot==='two'?1.68:1.04)/aspect)),
       focus:Math.hypot(...eye.map((v,i)=>target[i]-v))}
 }
}
