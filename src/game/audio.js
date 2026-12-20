// TITAN • Solara Bay. One streamed radio channel, a small bank of decoded menu
// cues, and a procedural sound stage. No samples are needed for simulation.
import tracks from '../../public/audio/tracks.json' with {type:'json'}
import {Horizonte,themes} from './horizonte-audio.js'
import {city,cityParks} from '../world/geo.js'
import {isTunnel,tunnelY} from '../world/terrain.js'

export {tracks}
const TAU=Math.PI*2
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const volume=n=>clamp((Number(n)||0)/100)
const rand=(a,b)=>a+Math.random()*(b-a)
const cues=new Set(['complete','record','discover','fail','cash','checkpoint','confirm','back','tick'])
const waves=new Set(['sine','triangle','sawtooth','square'])
const targets=new WeakMap()
function smooth(param,x,t,lag=.045,eps=.00003){
  if(!Number.isFinite(x)||Math.abs(targets.get(param)-x)<eps)return
  targets.set(param,x)
  param.setTargetAtTime(x,t,lag)
}
function bus(ctx,to,gain=0){
  const n=ctx.createGain()
  n.gain.value=gain
  n.connect(to)
  return n
}
function filter(ctx,kind,hz,q=.55){
  const f=ctx.createBiquadFilter()
  f.type=kind
  f.frequency.value=hz
  f.Q.value=q
  return f
}
function panNode(ctx,to,x){
  const n=ctx.createStereoPanner()
  n.pan.value=clamp(x,-1,1)
  n.connect(to)
  return n
}
function level(data,rms){
  let mean=0,power=0
  for(let i=0;i<data.length;i++)mean+=data[i]
  mean/=data.length
  for(let i=0;i<data.length;i++){
    data[i]-=mean
    power+=data[i]*data[i]
  }
  const scale=rms/Math.sqrt(power/data.length||1)
  for(let i=0;i<data.length;i++)data[i]=clamp(data[i]*scale,-.98,.98)
}

// Nominal speed in revolutions/minute, firing pattern across 720 crank degrees,
// exhaust tuning, transient strength, whine multiplier. The right banks on the
// V engines are slightly offset. The diesels have a much lower working range.
const motors={
  four:  [6150,[1,.91,.94,.85],1.07,.42,3.8],
  six:   [6600,[1,.83,.88,1,.77,.96],.93,.36,4.1],
  sport: [7950,[1,.68,.88,.61,1,.86,.72,.93],1,.57,4.9],
  twelve:[8800,[1,.66,.9,.83,.92,.6,.84,1,.71,.83,.75,.66],1.09,.61,5.6],
  moto:  [12600,[1,.81,.62,.94],1.48,.67,2.4],
  diesel:[3550,[1,.69,.83,.79,.96,.72],.78,.54,6.8],
  marine:[5700,[1,.69,.94,.53,.86,.87,.61,.8],.85,.39,3.7]
}
const models={comet:'sport',volt:'twelve',patrol:'sport',jet:'marine',moto:'moto',freight:'diesel',van:'diesel',cab:'four',hatch:'four',dune:'six',saloon:'six'}

// Build an integer number of cycles at 3,000 RPM. A cylinder contributes an
// exhaust pressure pulse, two damped pipe resonances and valve turbulence.
// Playback rate continuously follows the simulated gearbox, including shifts.
function bake(ctx,name){
  const sr=24000, period=sr/25
  const motor=motors[name]
  const blade=Math.round(sr/18)
  const n=motor?period*12:name==='rotor'?36*blade:name==='wail'?sr*3:name==='yelp'?sr:sr*2
  const b=ctx.createBuffer(1,n,sr)
  const data=b.getChannelData(0)
  let seed=2177
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed/2147483648}
  if(motor){
    const [,bank,pitch,crack]=motor
    // Reuse the impulse response. Only valve hiss and pressure vary per firing.
    const impulse=new Float32Array(620),valve=new Float32Array(126)
    for(let j=0;j<impulse.length;j++){
      const t=j*pitch/sr
      const pressure=Math.exp(-240*t)-Math.exp(-2800*t)
      const pipe=Math.sin(TAU*139*t)*Math.exp(-176*t)+.47*Math.sin(TAU*426*t)*Math.exp(-243*t)
      const click=.35*Math.sin(TAU*980*t)*Math.exp(-1100*t)
      impulse[j]=pressure*.51+pipe*.67+crack*click
      if(j<valve.length)valve[j]=.47*crack*Math.exp(-1100*t)
    }
    for(let i=0;i<12*bank.length;i++){
      const offset=Math.round((i+(i%2?.038:-.027)+.012*noise())*period/bank.length)+n
      const power=bank[i%bank.length]*(1+.076*noise())
      for(let j=0;j<impulse.length;j++)data[(offset+j)%n]+=power*impulse[j]
      for(let j=0;j<valve.length;j++)data[(offset+j)%n]+=power*noise()*valve[j]
    }
    for(let i=0;i<n;i++)data[i]=Math.tanh(1.34*data[i])
  }else if(name==='rotor'){
    let air=0
    const slap=new Float32Array(blade),tail=new Float32Array(blade)
    for(let i=0;i<blade;i++){
      const u=i/blade
      tail[i]=Math.exp(-u*7.6)
      slap[i]=tail[i]*(Math.sin(TAU*4*u)+.51*Math.sin(TAU*9*u))
    }
    for(let k=0;k<36;k++){
      const weight=1+.29*Math.sin(TAU*k/4)
      for(let i=0;i<blade;i++){
        air=.91*air+.09*noise()
        data[k*blade+i]=weight*(slap[i]+2.5*air*tail[i])+.19*air
      }
    }
  }else if(name==='wail'||name==='yelp'||name==='skid'){
    let phase=0
    const fast=name==='yelp',sine=new Float32Array(4096)
    for(let i=0;i<4096;i++)sine[i]=Math.sin(TAU*i/4096)
    for(let i=0;i<n;i++){
      const u=i*4096/n
      const hz=name==='skid'
        ? 1010+61*sine[u*15&4095]+32*sine[u*32&4095]
        : (fast?970:885)-(fast?299:325)*sine[(fast?u*2:u)+1024&4095]
      phase+=hz*4096/sr
      const p=phase+(name==='skid'?58*noise():0)
      data[i]=sine[p&4095]+.28*sine[2*p&4095]+.16*sine[3*p&4095]
    }
  }else{
    // One white and one wind-like noise bed. All sources use different offsets.
    let low=0,middle=0
    for(let i=0;i<n;i++){
      const v=noise()
      low+=.016*(v-low)
      middle+=.169*(v-middle)
      data[i]=name==='white'?v:.24*v+middle+3.1*low
    }
  }
  level(data,.242)
  return b
}

class Scene {
  constructor(ctx,to,clips){
    this.ctx=ctx
    this.fx=to
    this.output=bus(ctx,to)
    this.tone=filter(ctx,'lowpass',16000)
    this.tone.connect(this.output)
    // Two short, non-regenerating wall reflections. No permanent feedback loop.
    this.reflection=bus(ctx,this.output)
    const a=ctx.createDelay(.3),b=ctx.createDelay(.3)
    a.delayTime.value=.067
    b.delayTime.value=.092
    const wall=filter(ctx,'lowpass',2560)
    this.tone.connect(a).connect(wall)
    wall.connect(this.reflection)
    wall.connect(b).connect(bus(ctx,this.reflection,.48))
    this.layers=new Map()
    this.clips=clips
    this.shots=new Set()
    this.next={}
    this.serial=0
    this.reset()
  }
  reset(){
    this.sim=null
    this.vehicle=null
    this.traffic=null
    this.police=null
    this.roomType=null
    this.surface='road'
    this.rain=0
    this.gas=0
    this.terrainTimer=this.nearTimer=this.timer=0
    this.water=0
    this.wet=false
    this.boost=false
    this.step=0
    this.active=false
    this.next={}
    smooth(this.output.gain,0,this.ctx.currentTime,.009)
    for(const node of this.layers.values())this.end(node)
    this.layers.clear()
    for(const shot of this.shots)shot.stop(this.ctx.currentTime+.04)
    this.shots.clear()
  }
  buffer(name){
    if(!this.clips.has(name))this.clips.set(name,bake(this.ctx,name))
    return this.clips.get(name)
  }
  source(type,pitch,loop){
    const c=this.ctx
    if(waves.has(type)){
      const osc=c.createOscillator()
      osc.type=type
      osc.frequency.value=pitch
      return osc
    }
    const src=c.createBufferSource()
    src.buffer=this.buffer(type)
    src.loop=loop
    src.playbackRate.value=pitch
    return src
  }
  end(n){
    const t=this.ctx.currentTime
    smooth(n.out.gain,0,t,.024)
    n.src.stop(t+.14)
  }
  // Each tick retires and fades the voices that are no longer in use.
  loop(id,type,amp,pitch,hz,kind='lowpass',pan=0,q=.55){
    if(amp<.00048||!Number.isFinite(amp+pitch+hz+pan))return
    const c=this.ctx,t=c.currentTime
    let n=this.layers.get(id)
    if(!n||n.type!==type){
      if(n)this.end(n)
      const src=this.source(type,pitch,true)
      const f=filter(c,kind,hz,q)
      const stereo=panNode(c,this.tone,pan)
      const out=bus(c,stereo)
      src.connect(f).connect(out)
      src.onended=()=>{src.disconnect();f.disconnect();out.disconnect();stereo.disconnect()}
      if(src.buffer)src.start(t,Math.random()*src.buffer.duration)
      else src.start(t)
      n={src,f,out,stereo,type}
      this.layers.set(id,n)
    }
    n.seen=this.serial
    smooth(n.out.gain,amp,t,.052)
    smooth(n.src.frequency||n.src.playbackRate,pitch,t,.042,.0007)
    smooth(n.f.frequency,hz,t,.059,3)
    smooth(n.stereo.pan,pan,t,.071,.013)
  }
  // One-shot envelopes, with exponential sweeps for impacts, splashes and chirps.
  burst(type,from,to,amp,duration,pan=0,delay=0,attack=.005,hold=0,q=.65,dest=this.tone){
    if(this.shots.size>=46||amp<=0)return
    const c=this.ctx,osc=waves.has(type),t=c.currentTime+delay
    const src=this.source(type,osc?from:rand(.8,1.15),!osc)
    const stereo=panNode(c,dest,pan)
    const out=bus(c,stereo)
    const f=osc?null:filter(c,'bandpass',from,q)
    const pitch=osc?src.frequency:f.frequency
    if(f)src.connect(f).connect(out)
    else src.connect(out)
    pitch.setValueAtTime(from,t)
    if(to!==from)pitch.exponentialRampToValueAtTime(to,t+duration*.79)
    out.gain.setValueAtTime(0,t)
    out.gain.linearRampToValueAtTime(amp,t+attack)
    if(hold>0)out.gain.setValueAtTime(amp,t+attack+hold)
    out.gain.exponentialRampToValueAtTime(.00005,t+duration)
    this.shots.add(src)
    src.onended=()=>{
      this.shots.delete(src)
      src.disconnect();f?.disconnect();out.disconnect();stereo.disconnect()
    }
    if(src.buffer)src.start(t,rand(0,src.buffer.duration))
    else src.start(t)
    src.stop(t+duration+.01)
  }
  ready(name,gap){
    const t=this.ctx.currentTime
    if(this.next[name]>t)return false
    this.next[name]=t+gap
    return true
  }
  horn(g=1,pan=0,model=this.vehicle?.kind){
    const tones=model==='truck'?[218,277]:model==='moto'?[512,633]:model==='boat'?[169,224]:[394,491]
    for(const f of tones){
      this.burst('triangle',f*1.011,f*.993,g*.088,.37,pan,0,.012,.22)
      this.burst('sine',f*2.013,f*1.989,g*.031,.35,pan,.009,.009,.22)
      this.burst('sawtooth',f*3.017,f*2.987,g*.017,.32,pan,.013,.015,.19)
    }
    this.burst('white',1560,620,g*.069,.21,pan)
  }
  splash(g=1,pan=rand(-.31,.31)){
    const wet=rand(.77,1.05)*g
    this.burst('pink',344,131,.59*wet,.48,pan,0,.019,.036)
    this.burst('pink',1340,574,.26*wet,.46,pan,.012,.043,.041)
    this.burst('white',3750,1430,.22*wet,.53,pan,.052,.054,.029)
    this.burst('sine',165,293,.053*wet,.16,pan,.018,.019)
    for(let i=0;i<6;i++){
      const f=rand(280,1240)
      this.burst('sine',f,f*rand(1.33,1.98),rand(.011,.034)*wet,
        rand(.053,.108),pan+rand(-.19,.19),rand(.037,.32),.004)
    }
  }
  foot(g=1){
    const p=this.sim?.player
    if(!p)return
    const left=(++this.step%2===0)?1:-1
    const pan=left*.115
    const k=rand(.9,1.06)*(p.speed>5.5?1.19:1)*g
    if(p.ground<.015||p.swimming){this.splash(k*.62,pan);return}
    const soft=this.surface==='sand'||this.surface==='grass'
    const wood=this.surface==='wood'
    this.burst('sine',rand(121,157),57,.078*k,.117,pan,0,.004)
    this.burst('pink',wood?340:235,116,.42*k,.165,pan,0,.003,0,1.02)
    this.burst('white',soft?1450:3170,soft?635:1250,k*(soft?.16:.13),soft?.22:.105,pan,.006,.007)
    this.burst('pink',soft?1080:630,310,k*.179,.152,pan,rand(.049,.076),.009)
    if(wood)this.burst('triangle',271,241,k*.029,.139,pan,.004)
    if(!soft&&this.rain>.3)this.burst('white',6700,2350,k*.108,.227,pan,.042,.012)
  }
  effect(name){
    const v=this.sim?.vehicle
    if(name==='step'){
      if(this.ready(name,.086))this.foot()
    }else if(name==='splash'){
      if(this.ready(name,.19))this.splash((this.sim?.player?.speed||0)<.5?.22:.79)
    }else if(name==='horn'&&this.ready(name,.37)){
      this.horn(1,0,v?.kind)
    }else if(name==='crash'&&this.ready(name,.118)){
      const a=clamp(.49+Math.abs(v?.speed||0)*.021,.52,1.08)
      this.burst('sine',133,39,.32*a,.42)
      this.burst('pink',389,66,.98*a,.55,-.17)
      this.burst('white',5210,592,.81*a,.52,.17,.011,.029)
      this.burst('pink',1160,206,.48*a,.57,-.19,.019,.042,.044,1.36)
      this.burst('sine',229,57,.16*a,.32,.11,.058)
      for(let k=0;k<6;k++){
        const x=rand(-.58,.58),f=rand(830,4150),delay=rand(.02,.31)
        this.burst('triangle',f,f*.81,.022*a,.168,x,delay)
        this.burst('white',f*1.43,f*.89,.21*a,.12,x,delay)
      }
    }else if(name==='latch'&&this.ready(name,.23)){
      this.burst('pink',1560,347,.33,.111,-.34)
      this.burst('triangle',1284,609,.026,.049,-.27,.015)
      this.burst('white',3960,975,.145,.082,-.3,.063)
    }else if(name==='door'&&this.ready(name,.21)){
      if(v?.kind==='moto'||v?.kind==='boat'){
        this.burst('pink',397,94,.39,.19)
        this.burst('white',2400,720,.16,.17,.16,.073)
        return
      }
      this.burst('white',2410,890,.21,.128,.26)
      this.burst('triangle',985,478,.034,.064,.26,.025)
      this.burst('sine',139,47,.165,.278,.17,.104)
      this.burst('pink',392,123,.75,.206,.17,.092)
      this.burst('white',3570,1255,.261,.1,.18,.1)
    }else if(name==='jump'){
      this.foot(1.05)
      this.burst('pink',370,1780,.108,.29,-.13,.031,.048)
    }else if(name==='land'){
      this.burst('sine',126,43,v?.18:.11,.277)
      this.burst('pink',390,116,v?.62:.35,.28,.14)
      this.burst('white',2150,380,v?.28:.15,.174,-.16,.031)
    }else if(name==='thunder'&&this.ready(name,3)){
      const x=rand(-.68,.68),lag=rand(.16,.88)
      this.burst('white',2270,361,.29,1.48,x,lag,.013)
      this.burst('pink',353,73,.95,2.24,x,lag,.021,.065)
      this.burst('sine',71,34,.136,1.35,x*.48,lag,.041)
      for(let i=0;i<6;i++)this.burst('pink',rand(89,210),48,.51,rand(1.4,2.8),rand(-.66,.66),lag+i*.275,.087)
    }else if(name==='siren'&&this.ready(name,.73)){
      for(const dt of [0,.205]){
        this.burst('triangle',649,1275,.056,.182,-.22,dt,.013,.081)
        this.burst('sine',1220,593,.041,.14,.21,dt+.074,.009,.026)
      }
    }
  }
  shutter(){
    if(!this.ready('shutter',.145))return
    // Mirror, curtain release, return spring and the short motor advance. Feed
    // the UI bus directly, since the world is paused while framing a picture.
    const click=(type,f,g,amp,duration,pan,delay,attack=.0018,hold=0)=>
      this.burst(type,f,g,amp,duration,pan,delay,attack,hold,.88,this.fx)
    click('white',6520,1730,.53,.108,-.07,0)
    click('pink',790,208,.51,.126,.04,.004)
    click('triangle',1380,609,.035,.067,-.12,.011)
    click('white',4170,1220,.37,.11,.08,.065)
    click('pink',416,128,.34,.093,.13,.071)
    click('triangle',359,601,.021,.173,.06,.098,.018,.048)
    click('white',1720,753,.142,.144,.08,.124,.019,.027)
    click('white',3970,1190,.196,.073,.04,.219)
  }
  surroundings(sim,p){
    const {x,z,y}=p,t=sim.terrain
    const road=sim.vehicle?.road||sim.roads?.nearest(x,z,16)
    const paved=road&&road.dist<road.e.half+.9&&road.e.type!=='gravel'
    const park=cityParks.has(Math.floor(x/120)+','+Math.floor(z/120))
    const town=city(x,z)||(x>964&&z>-405&&x<2480&&z<628)
    const h=t?.at(x,z)??y
    this.town=town
    const building=sim.inRoom
    const room=building?.room?.type||''
    if(this.roomType===''&&room&&room!=='garage'&&this.ready('chime',3.3)){
      this.burst('sine',1251,1244,.026,.55,-.23,0,.003)
      this.burst('sine',931,928,.029,.63,-.17,.094,.003)
    }
    this.roomType=room
    this.room=!!building
    this.tunnel=isTunnel(x,z)&&y<tunnelY(z)+8
    this.surface='grass'
    if(this.room||this.tunnel||paved||town&&!park)this.surface='road'
    else if(h<2.8||z>742&&z<930&&Math.abs(x)<950)this.surface='sand'
    else if(road?.e.type==='gravel'||x>1360&&z<-540)this.surface='gravel'
    if(!this.room&&h<3&&t?.deck?.(x,z,y)>h+.32)this.surface='wood'
    // Sample the height field sparingly. A bridge can be over water but high
    // enough that only a distant wash is audible.
    let shore=h<0?1:0
    if(!shore&&t&&y<39){
      for(const d of [23,65,123]){
        if(t.at(x+d,z)<0||t.at(x-d,z)<0||t.at(x,z+d)<0||t.at(x,z-d)<0){
          shore=d===23?.89:d===65?.56:.26
          break
        }
      }
    }
    this.water=shore*clamp(1-Math.max(0,y-3)/47)
  }
  engine(v,sim,speed,dt,inside){
    const air=v.kind==='heli',boat=v.kind==='boat'
    const gas=clamp(Math.abs(sim.input?.gas||0))
    const current=(v.brake&&!air?0:gas)
    this.gas+=(current-this.gas)*(1-Math.exp(-dt*12))
    const power=this.gas,damage=v.damage||0,boost=!!v.boosting
    const time=this.ctx.currentTime
    const rpm=clamp(v.rpm||0)
    if(air){
      const k=clamp(v.rotorSpeed??rpm)
      const lift=Math.abs(sim.input?.lift||0)
      const thrust=clamp(.24*power+.52*lift+speed/107)
      this.loop('rotor','rotor',k*(.188+.122*thrust),.19+.81*k,inside?1610:3570)
      this.loop('turbine','triangle',k*(.009+.009*thrust),137+428*k+71*thrust,1330)
      this.loop('engine','pink',k*(.079+.094*thrust),1.26,550+820*thrust,'bandpass',-.13)
      this.loop('airflow','white',k*(.026+.037*thrust),.85,3900,'bandpass',.11)
      return
    }
    const model=models[v.key]||'four'
    const tune=motors[model],throttle=clamp(power+(boost?.24:0))
    const damaged=damage>.65&&(Math.sin(time*16.1)+Math.sin(time*23.6))>1.17
    // Cylinder speed, intake and transmission whine remain independently
    // controllable. A damaged motor occasionally misses a beat under load.
    const revs=tune[0]*Math.max(.115,rpm)+Math.sin(time*17.3)*13+Math.sin(time*5.31)*8
    const strong=clamp(speed/27)
    const load=.36*strong+.55*throttle+.16*rpm
    const level=(.105+load*.154)*(damaged?.71:1)*(v.sinking?.35:1)
    const cut=(480+rpm*1620+power*1450+(boost?1100:0))*(inside?.66:1)
    this.loop('engine',model,level,revs/3000,cut,'lowpass',-.042,.69)
    this.loop('trans','sine',(.004+load*.0115)*(v.gear===-1?1.57:1),
      revs*tune[4]/60+(v.gear===-1?229:0),2300,'lowpass',.13)
    this.loop('intake','pink',(.024+load*.092)*(1+.25*damage),.61+rpm*.77,248+rpm*1010,'bandpass',.18,1.08)
    if(v.gear>this.gear&&this.gear>0&&speed>3&&this.ready('gear',.19)){
      this.burst('sine',116,51,.058,.149,.13)
      this.burst('white',2110,770,.104,.18,-.21,.021)
    }
    if(this.boost!==boost&&this.ready('boost',.16)){
      if(boost){
        this.burst('pink',318,2480,.248,.42,-.21,0,.068,.071)
        this.burst('sine',105,55,.118,.24)
      }else this.burst('white',3750,620,.116,.27,.11,.015,.017)
    }
    if(damaged&&this.ready('misfire',rand(.51,1.31))){
      this.burst('pink',429,84,.34,.18,-.29)
      this.burst('white',2640,370,.164,.14,-.27,.011)
    }
    this.loop('nitro','white',boost?.108:0,1.69,5100,'bandpass',-.34)
    this.loop('jet','pink',boost?.199:0,1.23,1260,'bandpass',.31)
    this.gear=v.gear
    this.boost=boost
    if(boat){
      const wake=clamp(speed/24)
      this.loop('wakeL','pink',wake*(.19+.054*Math.sin(time*4.3)),1.28,910,'bandpass',-.62)
      this.loop('wakeR','white',wake*(.123+.031*Math.sin(time*3.1)),.98,4260,'bandpass',.57)
      if(speed>8&&this.ready('wake',rand(.49,1.48)))this.splash(wake*.44)
      return
    }
    const onGround=!v.air&&v.sinking<.15
    const roll=onGround?clamp(speed/32):0
    const rough=this.surface==='sand'||this.surface==='grass'||this.surface==='gravel'
    this.loop('road','pink',roll*(rough?.193:.109),.64+speed*.018,
      (rough?193:333)+speed*3.2,'bandpass',0,.82)
    this.loop('spray','white',roll*(.025+this.rain*.112),.81+speed*.008,2950,'bandpass',-.19)
    if(rough&&speed>3&&this.ready('gravel',rand(.079,.21))){
      this.burst('pink',rand(288,513),143,.139*roll,.09,rand(-.61,.61))
    }
    const skid=onGround?clamp((v.slip||0)*1.31+(v.brake&&speed>12?.14:0))*clamp((speed-2)/6):0
    this.loop('friction','white',skid*.195,.77+speed*.01,1390+speed*8,'bandpass',-.31,1.28)
    this.loop('skid','skid',skid*(rough?.024:.071),.78+speed*.0055+Math.sin(time*26)*.022,2480,'lowpass',.26)
    if(v.sinking&&!this.wet)this.splash(1.31)
    this.wet=!!v.sinking
  }
  neighbors(sim,p,cam){
    let nearby=null,range=49,unit=null,distance=163
    for(const v of sim.vehicles||[]){
      if(v===sim.vehicle||v.hidden)continue
      const law=v.owner==='law'
      if(!law&&v.owner!=='traffic'&&v.owner!=='rival')continue
      const x=v.x-p.x,z=v.z-p.z,dy=v.y-p.y
      const d=Math.sqrt(x*x+z*z+dy*dy)
      if(law&&d<distance){
        unit=v;distance=d
      }else if(!law&&d<range){
        nearby=v;range=d
      }
    }
    let rightX=Math.cos(cam?.yaw??p.dir),rightZ=Math.sin(cam?.yaw??p.dir)
    if(cam?.eye&&cam?.target){
      const x=cam.target[0]-cam.eye[0],z=cam.target[2]-cam.eye[2],len=Math.hypot(x,z)||1
      rightX=-z/len;rightZ=x/len
    }
    const project=(v,d)=>{
      const x=v.x-p.x,z=v.z-p.z
      const pan=clamp((rightX*x+rightZ*z)/Math.max(d,2),-.92,.92)
      const closing=clamp(((p.vx-v.vx)*x+(p.vz-v.vz)*z)/Math.max(d,2),-71,71)
      return {pan,doppler:343/(343-closing)}
    }
    this.traffic=null
    if(nearby){
      const g=clamp(1-range/49)**2
      this.traffic={v:nearby,g,...project(nearby,range)}
    }
    this.police=null
    if(unit&&sim.wanted?.level){
      const g=clamp(1-distance/163)**1.37*(unit.clear===false?.71:1)
      this.police={g,...project(unit,distance)}
    }
  }
  street(sim){
    if(this.traffic){
      const {v,g,pan,doppler}=this.traffic
      const r=clamp(Math.abs(v.speed)/29)
      this.loop('pass','four',g*(.092+.091*r),(.35+.96*r)*doppler,758+r*980,'lowpass',pan)
      this.loop('passTyre','white',g*.091*r,.71*doppler,1570,'bandpass',pan)
      if(g>.69&&v.brake&&this.ready('caution',rand(8,22)))this.horn(g*.41,pan,v.kind)
    }
    if(this.police){
      const {g,pan,doppler}=this.police
      const heat=sim.wanted.level
      this.loop('patrol','wail',g*.144,doppler,2880,'lowpass',pan)
      this.loop('backup','yelp',heat>=2?g*(.047+.008*heat):0,.97*doppler,2510,'lowpass',pan*-.57)
    }
  }
  atmosphere(sim,p,speed,inside){
    const t=this.ctx.currentTime
    const wet=this.rain
    const exposed=this.tunnel?.01:this.room?.14:inside?.49:1
    const ocean=this.water
    const wind=clamp(speed/63),rush=wind*(.081+wind*.13)
    const alt=clamp(p.y/189)
    this.loop('wind','pink',.026+alt*.086+wet*.036+rush,.64+.71*wind,162+382*wind,'bandpass',-.12)
    this.loop('gust','pink',exposed*rush*.53,1.22,1310+wind*1160,'bandpass',.26)
    this.loop('wash','pink',ocean*(.097+.056*Math.sin(t*.993)+.019*Math.sin(t*1.68)),.83,890,'bandpass',-.49)
    this.loop('foam','white',ocean*(.046+.027*Math.sin(t*1.13+.9)),.79,3310,'bandpass',.44)
    const squall=1+.142*Math.sin(t*.818)+.099*Math.sin(t*1.59)
    this.loop('rainL','white',exposed*wet*.109*squall,.86,3660,'bandpass',-.58)
    this.loop('rainR','pink',exposed*wet*.177*squall,1.23,1900,'bandpass',.57)
    this.loop('rainFar','pink',exposed*wet*.143*squall,.74,364,'bandpass',-.09)
    if(wet*exposed>.15&&this.ready('rain',rand(.059,.133))){
      const f=rand(1210,5460),x=rand(-.81,.81)
      const g=wet*rand(.072,.207)*(inside?.96:exposed)
      this.burst('white',f,f*.69,g,rand(.026,.093),x,0,.0013)
      this.burst('sine',f*.36,f*.61,.088*g,rand(.024,.068),x,.002,.0017)
      if(inside)this.burst('pink',733,282,.75*g,.079,x,.004,.002)
    }
    if(this.town&&sim.cfg?.traffic&&sim.rules?.traffic){
      this.loop('city','pink',.047,1.06,524,'bandpass',.25)
    }
    if(sim.ride){
      this.loop('wheel','triangle',.014,79+Math.sin(t*2.7)*1.23,360,'lowpass',-.32)
      if(this.ready('creak',rand(2.2,4.7))){
        this.burst('pink',406,202,.109,.34,.46)
        this.burst('triangle',643,793,.009,.29,.41,.026,.049)
      }
    }
    if(this.roomType==='garage'){
      this.loop('shopFan','pink',.051,.63,216,'bandpass',-.48)
      if(this.ready('airTools',rand(4,11))){
        this.burst('white',3800,1030,.094,.47,.49,.09,.021)
        for(let i=0;i<5;i++)this.burst('pink',661,310,.19,.075,.53,i*.043)
      }
    }else if(this.roomType==='arcade'&&this.ready('cabinet',rand(5,11))){
      const pan=rand(-.7,.7)
      for(const [i,n] of [392,587,784,1175].entries()){
        this.burst('square',n,n,.007,.16,pan,i*.098,.004,.046)
      }
    }else if(this.roomType==='cafe'&&this.ready('cups',rand(5,14))){
      const pan=rand(-.74,.74)
      for(const delay of [0,.083]){
        this.burst('sine',1572,1565,.014,.3,pan,delay)
        this.burst('sine',3377,3350,.006,.21,pan,delay)
        this.burst('white',3560,1220,.044,.086,pan,delay)
      }
    }
    // A few spatial cues when the player slows down to explore. No simulation
    // random state is consumed, so audio settings cannot change a mission.
    if(speed>9||exposed<.5||wet>.26||sim.wanted?.level)return
    const day=sim.weather.hour>5.7&&sim.weather.hour<19.7
    if(ocean>.4&&day&&this.ready('gulls',rand(13,31))){
      const pan=rand(-.82,.82)
      for(let i=0;i<2;i++){
        this.burst('triangle',1090,684,.012*ocean,.485,pan,.51*i,.12,.028)
        this.burst('sine',1630,1040,.004*ocean,.371,pan,.51*i+.029,.061,.036)
      }
    }else if(!this.town&&ocean<.45&&this.ready('birds',day?rand(4,13):rand(1.9,5.1))){
      const pan=rand(-.89,.89)
      for(let k=0;k<(day?3:5);k++){
        const f=day?rand(2730,3650):3770
        this.burst('sine',f,day?f*.66:3845,day?.008:.0034,.11,pan,k*(day?.138:.079),.021,.009)
      }
    }
  }
  update(sim,dt,cam){
    const v=sim.vehicle,p=sim.focus
    if(!p||!Number.isFinite(p.x+p.z+p.y))return
    const changed=sim!==this.sim||v!==this.vehicle
    this.sim=sim
    this.timer+=clamp(dt||0,0,.23)
    if(!changed&&this.timer<.016)return
    dt=this.timer;this.timer=0
    this.serial++
    const t=this.ctx.currentTime
    if(changed){
      this.gear=v?.gear
      this.vehicle=v
      this.gas=0
      this.wet=false
      this.boost=false
      this.terrainTimer=this.nearTimer=0
    }
    this.active=true
    const first=cam?.first??sim.first
    const inside=!!(first&&v&&v.kind!=='moto'&&v.kind!=='boat')
    const speed=Math.abs(p.speed||0)
    this.rain=clamp(sim.weather?.rain||0)
    if((this.terrainTimer-=dt)<=0){
      this.terrainTimer=.19
      this.surroundings(sim,p)
    }
    if((this.nearTimer-=dt)<=0){
      this.nearTimer=.064
      this.neighbors(sim,p,cam)
    }
    smooth(this.output.gain,1,t,.029)
    smooth(this.tone.frequency,inside?4140:this.room?7200:15800,t,.14)
    smooth(this.reflection.gain,this.tunnel?.41:this.room?.17:0,t,.109)
    if(v)this.engine(v,sim,speed,dt,inside)
    else if(sim.lastRide?.kind==='heli'&&sim.lastRide.rotorSpeed>.05){
      // The visible blades keep spinning down when the pilot steps out.
      const last=sim.lastRide,k=last.rotorSpeed
      const d=Math.hypot(last.x-p.x,last.z-p.z,last.y-p.y)
      this.loop('rotor','rotor',k*.164*clamp(1-d/43),.19+.81*k,2970)
    }
    this.street(sim)
    this.atmosphere(sim,p,speed,inside)
    for(const [id,n] of this.layers)if(n.seen!==this.serial){
      this.end(n)
      this.layers.delete(id)
    }
  }
}

// The radio keeps a single streaming element. Web Audio only decodes the short
// action cues. Keeping five full-length stereo AudioBuffers would cost >200 MiB.
export class Sound {
  constructor(cfg){
    this.cfg=cfg
    this.ctx=null
    this.scene=null
    this.stream=null
    this.horizonte=null
    this.theme=null
    this.primed=null
    this.index=0
    this.loaded=-1
    this.positions=tracks.map(()=>0)
    this.home=true
    this.paused=true
    this.playing=false
    this.unlocked=false
    this.tabHidden=false
    this.closed=false
    this.effects=false
    this.buffers=new Map()
    this.clips=new Map()
    this.warmList=['pink','white','sport','four','skid','wail','six','diesel','moto','marine','rotor','twelve','yelp']
    this.voices=new Set()
    this.last={}
    this.version=0
    this.playToken=0
    this.abort=new AbortController()
  }
  open(){
    const a=this.stream=new Audio()
    a.loop=true
    a.preload='none'
    a.addEventListener('playing',()=>{this.playing=!a.paused&&!this.closed})
    a.addEventListener('pause',()=>{if(a.paused)this.playing=false})
    a.addEventListener('error',()=>{this.playing=false})
    try{
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
      this.master=bus(ctx,ctx.destination)
      const comp=ctx.createDynamicsCompressor()
      comp.threshold.value=-7
      comp.knee.value=6
      comp.ratio.value=8
      comp.attack.value=.003
      comp.release.value=.165
      // A transparent final knee catches coincident collisions and reward
      // stings even when every slider is at 100%. Normal play stays linear.
      const ceiling=ctx.createWaveShaper()
      const curve=new Float32Array(4097)
      for(let i=0;i<curve.length;i++){
        const x=i/2048-1,u=Math.abs(x)
        curve[i]=u<=.72?x:Math.sign(x)*(.72+.214*Math.tanh((u-.72)/.214))
      }
      ceiling.curve=curve
      comp.connect(ceiling).connect(this.master)
      this.speechGate=bus(ctx,comp,1)
      this.music=bus(ctx,this.speechGate)
      this.duck=bus(ctx,this.music,1)
      this.fx=bus(ctx,comp)
      this.media=ctx.createMediaElementSource(a)
      this.station=bus(ctx,this.duck,1)
      this.world=bus(ctx,this.fx,1)
      this.media.connect(this.station)
      this.horizonte=new Horizonte(ctx,this.music,this.fx,this.station,this.world)
    }catch{
      // A device without a Web Audio output can still play the radio.
      this.ctx?.close().catch(()=>{})
      this.ctx=this.duck=this.horizonte=null
    }
  }
  unlock(){
    if(this.closed)return
    if(!this.unlocked||!this.stream||this.ctx?.state==='suspended'||
       (this.stream.paused&&this.index>=0&&this.cfg.music>0)){
      this.unlocked=true
      this.sync()
    }
  }
  tune(play){
    const a=this.stream
    if(!a)return
    if(!play){
      this.playToken++
      this.playing=false
      if(!a.paused)a.pause()
      return
    }
    const i=this.index
    if(this.loaded!==i||a.error){
      if(this.loaded>=0)this.positions[this.loaded]=a.currentTime||0
      this.playing=false
      this.loaded=i
      a.src='./audio/'+tracks[i].file
      if(this.positions[i]>0)a.currentTime=this.positions[i]
    }
    if(!a.paused)return
    const token=++this.playToken
    a.play().then(()=>{
      if(token===this.playToken)this.playing=!a.paused
    }).catch(()=>{
      // Source switches can interrupt play(). A gesture can retry a blocked start.
      if(token===this.playToken)this.playing=false
    })
  }
  warm(){
    // Use spare time during the menu and terrain load. A missing clip can
    // still be made synchronously if the player reaches it immediately.
    if(!this.effects||!this.warmList.length||!globalThis.requestIdleCallback)return
    this.warmup=requestIdleCallback(slot=>{
      if(!this.effects||this.closed)return
      if(slot.timeRemaining()>4){
        const id=this.warmList.shift()
        if(!this.clips.has(id))this.clips.set(id,bake(this.ctx,id))
      }
      this.warm()
    })
  }
  stopEffects(){
    if(this.warmup!=null)cancelIdleCallback(this.warmup)
    this.version++
    this.effects=false
    this.scene?.reset()
    this.last={}
    if(this.duck){
      const t=this.ctx.currentTime
      this.duck.gain.cancelScheduledValues(t)
      this.duck.gain.setTargetAtTime(1,t,.08)
    }
    for(const src of this.voices)src.stop()
    this.voices.clear()
  }
  sync(){
    if(this.closed||!this.unlocked)return
    const {mute,volume:main,music,fx}=this.cfg
    const gain=volume(main),score=volume(music),effects=volume(fx)
    const world=!this.home&&!this.paused
    const musicOn=score>0&&(this.index>=0||world&&(this.theme||this.primed))
    const active=!this.tabHidden&&!mute&&gain>0&&(musicOn||effects>0)
    const hold=(this.paused||this.tabHidden)&&!this.home&&!mute&&gain>0&&effects>0
    if(!active){
      this.tune(false)
      this.horizonte?.sync({theme:this.theme,primed:this.primed,hard:true,hold})
      if(this.effects)this.stopEffects()
      if(this.ctx){
        const p=this.master.gain
        p.cancelScheduledValues(this.ctx.currentTime)
        p.value=0
        targets.delete(p)
        if(this.ctx.state==='running')this.ctx.suspend().catch(()=>{})
      }
      return
    }
    if(!this.stream)this.open()
    const ctx=this.ctx
    const musicGain=score*(this.home?1.16:this.paused?.37:.97)
    if(ctx){
      if(ctx.state!=='running')ctx.resume().catch(()=>{})
      const t=ctx.currentTime
      smooth(this.master.gain,gain,t,.024)
      smooth(this.music.gain,musicGain,t,.092)
      smooth(this.fx.gain,effects,t,.024)
      if(effects===0&&this.effects)this.stopEffects()
      if(effects>0&&!this.effects){
        this.effects=true
        this.cue('tick')
        this.cue('confirm')
        this.warm()
      }
      this.horizonte?.sync({theme:this.theme,primed:this.primed,hold,
        music:world&&score>0,effects:world&&effects>0})
      if(!world&&this.scene?.active)this.scene.reset()
    }else this.stream.volume=clamp(gain*musicGain)
    this.tune(score>0&&this.index>=0)
  }
  // A nearby encounter can prepare its cue without altering the radio.
  // Never evict the cue of a live conversation with a proximity update.
  primeStory(theme){
    if(this.closed||this.theme||theme!=null&&!themes.includes(theme))return false
    if(this.primed!==theme){
      this.primed=theme||null
      this.sync()
    }
    return true
  }
  story(theme){
    if(this.closed||theme!=null&&!themes.includes(theme))return false
    if(this.theme&&this.theme===theme)return true
    this.primed=null
    this.theme=theme||null
    if(!this.theme)this.horizonte?.clearTape()
    this.sync()
    return true
  }
  tape(name){
    if(this.closed||!this.effects||this.home||this.paused)return false
    return this.horizonte?.tape(name)??false
  }
  menu(){
    if(this.closed)return
    this.theme=null
    this.primed=null
    this.index=0
    this.home=true
    this.paused=true
    this.sync()
  }
  radio(index){
    if(this.closed)return
    this.home=false
    this.index=Number.isInteger(index)&&index>=0&&index<tracks.length?index:-1
    this.sync()
  }
  pause(paused){
    this.paused=!!paused
    this.sync()
  }
  hidden(hidden){
    this.tabHidden=!!hidden
    this.sync()
  }
  cue(name){
    if(this.buffers.has(name))return this.buffers.get(name)
    const req=fetch('./cues/'+name+'.ogg',{signal:this.abort.signal})
      .then(resp=>resp.ok?resp.arrayBuffer():null)
      .then(raw=>raw&&!this.closed?this.ctx.decodeAudioData(raw):null)
      .catch(()=>null)
      .then(buf=>{
        if(!buf)this.buffers.delete(name)
        return buf
      })
    this.buffers.set(name,req)
    return req
  }
  ui(name){
    if(!this.effects||this.closed||!cues.has(name))return
    const c=this.ctx
    const t=c.currentTime
    const big=name==='record'||name==='complete'||name==='fail'
    if(this.last[name]>t||this.voices.size>=12)return
    if(big&&this.last.reward>t)return
    if(big)this.last.reward=t+.31
    this.last[name]=t+(big?.78:name==='discover'?.53:name==='tick'?.044:.095)
    const version=this.version
    this.cue(name).then(buf=>{
      if(!buf||this.closed||version!==this.version||c.currentTime-t>(big?1.7:.6))return
      const start=c.currentTime
      if(big){
        const p=this.duck.gain
        p.cancelScheduledValues(start)
        p.setTargetAtTime(.42,start,.042)
        p.setTargetAtTime(1,start+buf.duration*.7,.195)
      }
      const src=c.createBufferSource()
      src.buffer=buf
      const g=bus(c,this.fx,big?.84:1)
      src.connect(g)
      src.onended=()=>{this.voices.delete(src);src.disconnect();g.disconnect()}
      src.start()
      this.voices.add(src)
    })
  }
  sfx(name){
    if(cues.has(name)){this.ui(name);return}
    if(!this.effects||this.closed)return
    const shutter=name==='shutter'||name==='photo'||name==='camera'
    if(!shutter&&(this.home||this.paused))return
    if(!this.scene)this.scene=new Scene(this.ctx,this.world,this.clips)
    if(shutter){this.scene.shutter();return}
    if(!this.scene.active){
      this.scene.active=true
      smooth(this.scene.output.gain,1,this.ctx.currentTime,.004)
    }
    this.scene.effect(name)
  }
  update(sim,dt,cam){
    if(!this.effects||this.paused||this.home||this.closed||!sim)return
    if(!this.scene)this.scene=new Scene(this.ctx,this.world,this.clips)
    this.scene.update(sim,dt,cam)
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    this.horizonte?.dispose()
    this.horizonte=null;this.theme=null;this.primed=null
    this.stopEffects()
    this.tune(false)
    this.abort.abort()
    this.buffers.clear()
    this.clips.clear()
    if(this.stream){
      this.stream.removeAttribute('src')
      this.stream.load()
    }
    this.media?.disconnect()
    this.scene=null
    this.stream=null
    this.ctx?.close().catch(()=>{})
  }
}
