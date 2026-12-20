// TITAN • Individual curved leaf surfaces and ringed palm trunks.
// Dimensions are metres at scale 1.
import {GOLDEN,TAU,FOLD,HUSK,LEAF,clamp,mix,tint,unit,stream,move,sub,cross,polar,bridge} from './botany.js'
const {sin,cos,PI,abs,max,min}=Math

// The first two patches are unwrapped fans. In the next two the long
// axis follows a rachis. The last two carry dead sheaths and a fruit truss.
const patches=[
 [0,0,1024,512],[0,512,1024,512],[1024,0,1024,512],[1024,512,1024,512],
 [1024,1024,256,512],[1280,1024,256,256]
]
function card(m,rect,steps,ts,shape,baseColor,flip=1,fade=.62){
 const [x,y,w,h]=patches[rect],frond=rect===2||rect===3
 const palm=rect<2
 const simple=frond&&steps===1
 let prev
 for(const t of ts){
   const ring=[]
   const single=palm&&t===0||simple&&(t===0||t===1)
   for(let j=0;j<=(single?0:steps);j++){
      const s=single?0:j/steps*2-1
      const p=shape(s,t)
      // Surface tangents from the same analytic curve at every LOD.
      const along=sub(shape(s,min(1,t+.002)),shape(s,max(0,t-.002)))
      const across=sub(shape(min(1,s+.002),t),shape(max(-1,s-.002),t))
      const face=unit(cross(across,along))
      // A radius-weighted angular coordinate makes straight pleats run
      // from the hastula all the way to the edge of a triangular fan.
      const k=.5+.5*flip*s*(palm?(t+.022)/1.022:1)
      const u=(x+16+(w-32)*(frond?t:k))/2048
      const v=(y+16+(h-32)*(frond?k:t))/2048
      const brightness=mix(fade,1,t**.65)*(.994+.034*s)
      ring.push(m.vert(...p,...face,tint(baseColor,brightness),FOLD,u,v,mix(.65,1,t**.52)))
   }
   if(prev?.length===1){
      for(let j=1;j<=steps;j++)m.index(prev[0],ring[j-1],ring[j])
   }else if(ring.length===1&&prev){
      for(let j=1;j<=steps;j++)m.index(prev[j-1],prev[j],ring[0])
   }else if(prev)bridge(m,prev,ring)
   prev=ring
 }
}

function petiole(m,p,q,r,tip,lod,wood=0x9c9b50){
 const axis=unit(sub(q,p)),side=unit(cross(axis,[0,1,0])),up=unit(cross(side,axis))
 if(lod===0){
   const from=[],to=[]
   for(let i=0;i<3;i++){
     const a=i*TAU/3+.18
     const n=move(move([0,0,0],up,cos(a)),side,sin(a))
     from.push(m.vert(...move(p,n,r),...n,tint(wood,.63),LEAF,0,0,.78))
     to.push(m.vert(...move(q,n,tip),...n,wood,LEAF))
   }
   from.push(from[0]);to.push(to[0]);bridge(m,from,to)
 }else{
   const a=m.vert(...move(p,side,-r),...up,tint(wood,.73),LEAF)
   const b=m.vert(...move(q,side,-tip),...up,wood,LEAF)
   const c=m.vert(...move(p,side,r),...up,tint(wood,.73),LEAF)
   m.index(a,b,c)
 }
}

// Closed UV seam. The foot flares where the roots emerge. Slight irregular
// constrictions echo the rhythm of old rings without a smooth pipe profile.
function trunk(m,lod,v,fan){
 const rand=stream(1152+v+(fan?107:0))
 const height=(fan?13.35:10.45)*[1,.965,.91][v]
 const bend=(fan?.46:1.55)*[.53,1.05,-.91][v],tilt=rand(-.39,.38)
 const sweep=fan?rand(.16,.29):rand(.38,.71)
 const center=t=>[bend*t*(1.9-.94*t),height*t,t*tilt+sweep*sin(t*PI)]
 const base=(fan?.239:.199)*rand(.91,1.12)
 const radius=t=>base*(1.08-.32*t+.84*Math.exp(-32*abs(t))+.64*clamp((t-.895)*10)**1.89)
 const n=[15,6,4][lod],tint0=[0xfff9f1,0xf2f1e7,0xfdebd6][v]
 const rotation=v*.31
 let last
 function section(t,scale,edge=0){
   const p=center(t),ring=[]
   const d=sub(center(t+.001),center(t-.001))
   const r=radius(t)*scale
   const rs=t<0?0:(radius(t+.001)-radius(t-.001))/(.002*height)
   for(let j=0;j<=n;j++){
     const a=rotation+TAU*(j%n)/n
     const lump=.031*sin(4*a+t*11.4)+.021*sin(7*a-t*8.6)
     const flare=clamp(1-abs(t)*21)**2
     const root=flare*(.109*sin(7*a+.69)-.062*cos(5*a))
     const dy=.016*sin(3*a+9*t)+.014*cos(a+5*t)
     const at=polar(p,a,r*(1+lump+root),dy)
     const na=a-flare*(.38*cos(7*a+.69)+.15*sin(5*a))
     const normal=unit([cos(na),edge-rs-(cos(a)*d[0]+sin(a)*d[2])/d[1],sin(na)])
     const u=j/n+.28*v+.007*sin(t*17)
     const z=-t*height/(fan?1.83:1.61)+.31*v-.006*cos(3*a+.3)
     const k=clamp(.634+t*5.2)*(.985+1.4*lump+.59*root)*(1-.24*clamp((t-.86)*8))
     ring.push(m.vert(...at,...normal,tint(tint0,k),HUSK,u,z,t<.016?.69:.96))
   }
   if(last)bridge(m,last,ring)
   last=ring
 }
 section(-.041,1.47)
 if(lod===0){
   section(.001,1.085,.18)
   section(.011,1.035,.112)
   section(.023,.982,.038)
   section(.047,1.017)
   for(let i=0;i<9;i++){
      const t=.102+i*.098+rand(-.014,.014)
      section(t,rand(.97,1.037),rand(-.036,.047))
   }
 }else{
   for(const t of (lod===1?[.018,.16,.57]:[.038,.52]))section(t,1)
 }
 if(lod!==2)section(.935,1.02)
 if(!lod)section(.986,1.15)
 section(1.011,.86)
 return center(1)
}

function skirt(m,lod,v,crown,fan){
 const dead=fan?15:7,rad=fan?.653:.469
 for(let i=0;i<dead;i++){
   if(lod===2&&i%3||lod===1&&i%3===2)continue
   const rnd=stream(v*109+i*13+722)
   const a=i*GOLDEN+v
   const over=i%3===0
   const len=rad*rnd(2.69,4.93)*(fan?(over?1.33:1.04):.92)
   const span=rad*rnd(.78,1.21)
   const root=polar(crown,a,rad*.38,rnd(-.14,.24)-(over?.18:0))
   const drift=rnd(-.27,.31)
   const shape=(s,t)=>polar(root,a,
       rad*(.21+(over?.95:1.21)*sin(t*2.64+.12)**.79-.316*s*s),-len*t+rad*.18*Math.sin(t*PI),
       s*span+t*drift+.063*Math.sin(t*8.52+a))
   const shade=tint([0xf5ebda,0xe6d7ce,0xfcc899][i%3],rnd(.66,1.09))
   card(m,4,lod===0?2:1,[[0,.29,.66,1],[0,.49,1],[0,1]][lod],shape,shade,i%2?1:-1,.73)
 }
 if(lod)return
 // A flowering truss hangs between the lowest sunlit leaves.
 if(fan){
   for(let i=0;i<6;i++){
     const a=GOLDEN*i+v,root=polar(crown,a,.31,.16)
     const size=1-.29*Math.sin(i+v)
     const shape=(s,t)=>polar(root,a,.12+size*(1.02*t+.38*sin(PI*t*.84)-.16*s*s),.16*t-size*1.29*t*t,.44*s+.23*t)
     card(m,5,1,[0,.37,.69,1],shape,0xffdbac)
   }
 }else{
   for(let i=0;i<5;i++){
      const p=polar(crown,GOLDEN*i+v,.412+(i%2)*.08,.04-.29*(i%2))
      m.ellipsoid(p,[.146,.21,.157],5,3,i%2?0x868238:0x9c8735,LEAF,0,0,i*.8)
   }
 }
}

export function washingtonia(m,lod,v){
 m.leafMask=true
 const crown=trunk(m,lod,v,true)
 const count=38
 for(let i=0;i<count;i++){
    if(lod===2&&i%3===2)continue
    const rnd=stream(i+3179*v+3914)
    const age=i/(count-1),a=i*GOLDEN+.353*v+rnd(-.13,.13)
    const compact=(i+v*7)%4===0
    const elev=-.71+age*2.18+rnd(-.137,.135)
    const reach=rnd(.94,1.44)*(1-.16*age**4)*(compact?.58:1)
    const length=rnd(1.46,1.83)*(1-.18*age**6)*(compact?.94:1)*[1,1.039,1.164][lod]
    const pivot=polar(crown,a,.171,(age-.58)*.489)
    const base=polar(pivot,a,reach*cos(elev),reach*sin(elev))
    const pitch=elev-.013-.268*(1-age)+rnd(-.229,.203)
    const roll=rnd(-.918,.96)
    const spread=rnd(1.29,1.54)-.568*age**5
    const cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll)
    const fall=rnd(.453,.832)*(1.106-.577*age)
    const ripple=rnd(.052,.109)
    const shape=(s,t)=>{
       const angle=s*spread,r=length*(t+.022)
       const edge=t*t*t*(lod===2?.45:1)
       const jitter=.119*sin(s*10.31+a)+.169*sin(s*4.4+i)
       const side=sin(angle)*r*(lod===2?.929:.853)
       const front=cos(angle)*r*(1-.183*edge)
       const bowl=-.391*abs(s)*t+ripple*sin(s*10.789+a)*t-.039*t*t
       const y=sr*side+cr*bowl
       const origin=lod===2?move(pivot,sub(base,pivot),t):base
       return polar(origin,a,cp*front-sp*y,
          sp*front+cp*y-(fall+jitter)*edge,
          cr*side-sr*bowl)
    }
    const young=age>.55||(age>.3&&rnd()>.66)
    const tint0=[0xe4d6a5,0xe1e3cc,0xf8f5de,0xfffce5][min(3,Math.floor(age*4))]
    const c=tint(tint0,rnd(.915,1.13))
    if(lod!==2)petiole(m,pivot,polar(base,a,.11*cp,.11*sp),.075,.034,lod,young?0x94964f:0x818343)
    card(m,young?1:0,[compact?5:7,compact?2:3,3][lod],[[0,.395,.714,1],[0,.532,1],[0,1]][lod],shape,c,i%2?1:-1,.67)
 }
 skirt(m,lod,v,crown,true)
}

export function cocos(m,lod,v){
 m.leafMask=true
 const crown=trunk(m,lod,v,false)
 const count=25
 for(let i=0;i<count;i++){
   if(lod===2&&i%11===5)continue
   const rnd=stream(i*419+v*1531+73)
   const age=i/(count-1),a=i*GOLDEN+.44*v+rnd(-.126,.133)
   const reach=(3.42+1.39*sin(age*PI)-1.96*age**4)*rnd(.884,1.097)
   const lift=(.97+.66*sin(age*PI)-.55*age**5)*rnd(.78,1.25)
   const rise=-3.29+6.46*age+rnd(-.535,.522)
   const span=(.838-.426*age**3)*rnd(.83,1.19)*(lod===2?1.37:1)
   const arc=rnd(-.715,.74),roll=rnd(-.46,.425)
   const base=polar(crown,a,.086,(age-.58)*.44)
   const rib=t=>polar(base,a,reach*t*(1.34-.34*t),rise*t+4*t*(1-t)*lift,arc*t*t)
   const shape=(s,t)=>{
      const u=t+(lod===2?.086:.179)*abs(s)*sin(t*PI)
      const w=span*(.047+.953*max(0,sin(t*PI))**.496)
      const twist=roll+.224*sin(t*6.37+i)
      const y=w*(.176*abs(s)+(lod===2?.142:.538)*s*s+twist*s)+.106*sin(t*14.77+a)*abs(s)
      return polar(rib(u),a,0,-y,w*s)
   }
   const young=age>.48||(age>.28&&rnd()>.6)
   const main=[0xf1df9b,0xe2e4c5,0xf2f1e1,0xfef5ce][min(3,Math.floor(age*4))]
   const hue=tint(main,rnd(.895,1.12))
   if(!lod)petiole(m,base,rib(.205),.078,.034,lod,0x9c8c42)
   const cuts=age<.8?[0,.126,.246,.406,.562,.738,.896,1]:[0,.163,.41,.69,.88,1]
   card(m,young?3:2,[4,2,1][lod],[cuts,[0,.319,.653,1],[0,.329,.647,1]][lod],
        shape,hue,i%2?1:-1,.61)
 }
 skirt(m,lod,v,crown,false)
}
