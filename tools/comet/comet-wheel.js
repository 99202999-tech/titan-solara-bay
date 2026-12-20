import {PI,abs,sin,cos,max,sides,rubber,blend,span,patch,strip,lettering} from './comet-form.js'
import {spec} from './comet-shell.js'

const circle=span(56,0,PI*2)
const rim=span(44,0,PI*2)
const rubberBlack=0x141519,slate=0x27272b,bronze=0x907b50
const point=(a,r,x)=>[x,r*cos(a),r*sin(a)]
function lathe(m,U,profile,c,id,ao=1){
  patch(m,U,profile,(a,[x,r])=>point(a,r,x),c,id,ao)
}

// The wheel is authored with its lip facing +X. The two sides on an axle
// share one mesh, mirrored by the instance transform. Grooves are continuous
// around the circumference and are assembled at the same angles as the tread.
function tyre(m,w,r){
  const profile=[
    [-w*.819,.22],[-w,.286],[-w*.931,r-.021],[-w*.808,r-.005],[-w*.696,r-.002],
    [-w*.53,r-.0005],[0,r],[w*.53,r-.0005],[w*.696,r-.002],[w*.817,r-.004],
    [w*.901,r-.012],[w*.964,r-.024],[w*.993,r-.039],[w,r-.057],
    [w*.984,.258],[w*.95,.242],[w*.928,.231],[w*.901,.22]
  ]
  lathe(m,circle,profile,slate,10,(a,[x,h])=>.717+.267*max(0,1-abs(h-(r-.037))/.091))
  const channel=(a,t,h=.00065)=>point(a,r-.0055*t*t+h,w*t)
  for(const u of [-.429,0,.429]){
    patch(m,circle,[u-.045,u+.045],(a,t)=>channel(a,t,.0011),rubberBlack,10,.64)
  }
  for(const s of sides)for(let k=0;k<56;k++){
    const a=PI*k/28
    m.quad(channel(a,s*.729),channel(a+.068,s*.419),channel(a+.053,s*.419),
      channel(a-.015,s*.729),rubberBlack,10)
  }
  const ridgeX=(h)=>{
    // Interpolate the sidewall meridian, so lettering follows the moulding.
    const wall=profile.slice(10).reverse()
    let k=1
    while(k<wall.length-1&&wall[k][1]<h)k++
    const [xa,ha]=wall[k-1],[xb,hb]=wall[k]
    return blend(xa,xb,(h-ha)/(hb-ha))
  }
  for(const h of [.247,r-.024]){
    lathe(m,circle,[[ridgeX(h-.002),h-.002],[ridgeX(h)+.002,h],[ridgeX(h+.0015),h+.0015]],0x303036,10)
  }
  const mark=(a,h,width,text)=>{
    const map=(t,b)=>point(a+t/h,h+b,ridgeX(h+b)+.0017)
    lettering(m,map,text,0,0,width,.018,.0037,0x444448,10,.0015)
  }
  const mid=(.247+r-.024)*.5
  mark(0,mid,.202,'SOLARA')
  mark(PI,mid,.158,w>.14?'315 R18':'245 R18')
  for(const side of sides)for(let i=-1;i<=1;i++){
    const a=side*PI*.5+i*.076
    const p=(u,v)=>point(a+u,mid+v,ridgeX(mid+v)+.0017)
    m.quad(p(-.024,.008),p(.006,.008),p(.024,-.008),p(-.006,-.008),0x3e3d3f,10)
  }
}

function spoke(m,axis,h,lip){
  // Broad cast centre swept rearwards into the rim, undercut on the trailing
  // side. The folded edge catches a thin line of reflected sky while turning.
  const stations=[
    [.059,.029,h+.001,0],[.083,.028,h+.007,.012],[.107,.023,h+.004,.036],
    [.163,.025,h-.001,.099],[.195,.044,lip-.012,.121],[.207,.059,lip-.003,.13]
  ]
  const sections=[[-1,-.027],[-1,-.008],[-.903,-.002],[-.794,0],[.478,.002],[.812,0],[.986,-.006],[1,-.027]]
  const panel=([r,w,x,t],[q,d])=>point(axis+t+q*w/r,r,x+d)
  patch(m,stations,sections,panel,0xcac6b9,2,(_,[t])=>1-.286*abs(t)**3)
  patch(m,stations,[sections[0],sections.at(-1)],panel,0x3b3d3e,2,.52)
  const inset=stations.slice(1,-1)
  patch(m,inset,[[.418,.0035],[.621,.0028]],panel,0x615f5a,13,.83)
  const bolt=point(axis+.608,.055,h+.001)
  const shift=dx=>[bolt[0]+dx,bolt[1],bolt[2]]
  m.tube(shift(-.003),shift(.005),.0145,9,rubber,10,.013,false)
  m.tube(shift(-.002),shift(.007),.0095,6,0xc6c1b6,2)
}
function hub(m,h){
  lathe(m,rim,[[h-.062,.059],[h-.016,.077],[h-.005,.073],[h+.001,.065],[h+.001,.046],[h+.004,.042]],
    0xaaa79c,2)
  lathe(m,span(20,0,2*PI),[[h+.002,.046],[h+.009,.043],[h+.012,.033]],0x5e5e5b,2)
  lathe(m,span(20,0,2*PI),[[h+.012,.033],[h+.013,.03],[h+.014,0]],0x171a20,13)
  const p=(u,v)=>[h+.015,v,u]
  m.quad(p(-.026,-.004),p(-.004,.003),p(.009,.025),p(.004,-.003),0xf7df9d,2)
  m.quad(p(.025,.003),p(.004,-.003),p(-.009,-.025),p(-.004,.003),bronze,2)
  for(let i=0;i<5;i++)spoke(m,PI*.4*i,h,h+.018)
}

function rotor(m,w){
  const f=w*.366
  lathe(m,rim,[[f-.017,.161],[f-.006,.167],[f,.167],[f,.074],[f+.021,.071],
    [f+.021,0]],0x757675,2,(a,[x,r])=>r<.088?.47:.79)
  for(const r of [.097,.159]){
    lathe(m,rim,[[f+.0009,r-.0017],[f+.0009,r+.0017]],0x484949,2)
  }
  for(let i=0;i<22;i++){
    const a=i/11*PI
    for(const [offset,h] of [[0,.124],[.08,.146]]){
      const p=(dx,dy)=>point(a+offset+dx,h+dy,f+.001)
      m.quad(p(-.024,-.0027),p(.024,-.0027),p(.024,.0027),p(-.024,.0027),0x262724,10)
    }
  }
}

export function brakeCaliper(m){
  const point=([a,h],x)=>[x,h*cos(a),h*sin(a)]
  const trace=[[1.155,.139],[1.223,.166],[1.335,.175],[1.697,.176],[1.811,.171],[1.991,.142],
    [1.894,.113],[1.533,.108],[1.298,.119],[1.155,.139]]
  patch(m,trace,[-.033,.017,.024],point,0x8c321f,13,.84)
  for(const x of [-.033,.024])for(let i=0;i<trace.length-1;i++)
    m.tri(point(trace[i],x),point(trace[i+1],x),[x,0,.141],0x993829,13)
  for(const a of [1.329,1.832]){
    const p=x=>point([a,.141],x)
    m.tube(p(.023),p(.029),.013,9,0x66281f,13,.012)
    m.tube(p(.029),p(.033),.009,6,0x817c71,2)
  }
  const cover=(q,y,d)=>[.025+d,y,.143+q]
  patch(m,[-.021,.021],[-.016,.016],(q,y)=>cover(q,y,0),0x712419,13)
  strip(m,[-.054,-.031,0,.031,.054],(u,v)=>[.032,u,.115+v+.003*cos(93*u)],.0037,0x919497,2)
  lettering(m,(q,y)=>[.026,q,.143-y],'C12',0,0,.039,.012,.002,0xb39373,2)
}

export function roadWheel(m,axle){
  const [,,,r,width]=spec.wheels[axle*2]
  const w=width*.5,h=w*.81-(axle?.016:0),lip=w*.925
  tyre(m,w,r)
  lathe(m,rim,[[-w*.82,.221],[-w*.772,.211],[h-.034,.206],[h+.006,.204]],0x353639,13,.67)
  lathe(m,rim,[[h-.005,.206],[h+.003,.207],[lip-.013,.213],[lip-.005,.222],
    [lip+.002,.225],[lip+.001,.231],[lip-.003,.235],[lip-.015,.235]],0xc9cbc8,2)
  hub(m,h)
  rotor(m,w)
}

