import {VEHICLES,doorSpec} from '../../src/assets/vehicles.js'
import {PI,abs,sin,cos,min,max,sqrt,sides,white,dark,rubber,steel,blend,span,sorted,spline,sat,
  smooth,shift,mix3,sub,norm,cross,patch,strip} from './comet-form.js'

// Fixed mounting points and the racetrack through the two wheel arches. These
// are independent of suspension, steering and door state during gameplay.
export const spec=VEHICLES.comet
export const front=doorSpec('comet').pivot[2],back=doorSpec('comet').stand[2]+.032
export const step=doorSpec('comet').sill, floor=.14, start=-1.024, end=1.544
export const nose=-1.971,tail=1.958
export const roofA=-.199,roofB=.435, rail=.828
const sillRadius=.058
const stations=[
 // z, half width, shoulder, centre of deck, glass seat
 [nose, .954,.641,.574,.602],[-1.814,.967,.702,.608,.65],
 [-1.593,.978,.766,.653,.732],[-1.328,.987,.797,.69,.768],
 [-1.205,.985,.791,.714,.764],[start,.979,.779,.762,.751],
 [front,.976,.77,.762,.747],[-.562,.961,.759,.758,.739],
 [-.142,.958,.762,.762,.743],[back,.968,.793,.782,.773],
 [.758,.99,.833,.812,.811],[1.062,1.008,.857,.832,.837],
 [1.328,1.010,.874,.86,.852],[end,1.008,.881,.873,.862],
 [1.728,1.006,.884,.876,.865],[tail,.986,.88,.869,.859]
]
const sample=spline(stations),cache=new Map()
export function form(z){
  if(cache.has(z))return cache.get(z)
  const [w,h,c,r]=sample(z)
  const row={w,h,c,r,b:h-sillRadius}
  cache.set(z,row)
  return row
}
export function sidePoint(s,z,y,d=0){
  const {w,b}=form(z),u=sat((y-floor)/(b-floor))
  const lower=.087*(1-u)**3+.007*(1-u)
  const waist=.009*sin(PI*u)**2
  const rocker=.016*smooth((u-.035)/.075)*smooth((.22-u)/.09)
  const intake=.046*smooth((z+.36)/.96)*smooth((.893-z)/.25)*smooth((u-.18)/.19)*smooth((.795-u)/.25)
  return [s*(w-lower-waist-rocker-intake+d),y,z]
}
export function topPoint(q,z,lift=0){
  const {w,h,c,r,b}=form(z)
  const f=abs(q),t=sat((f-rail)/(1-rail)),u=min(1,f/rail)
  const ridge=(h-r)*sin(u*PI*.5)**4
  const hood=c+(r-c)*(u*u*(2.45-1.45*u))+ridge*.17*sin(PI*u)
  const shoulder=b+sillRadius*sqrt(max(0,1-t*t))-(h-r)*(1-smooth(t/.627))
  return [q*w,(f<rail?hood:shoulder)+lift,z]
}
export const railPoint=(s,z)=>topPoint(s*rail,z)
const arcs=spec.wheels.filter(([x])=>x<0).map(([x,y,z,r,w])=>{
  const radius=r+.057
  return {x:abs(x)-w*.5-.041,y,z,r:radius,a:z-radius,b:z+radius}
})
const wheelGrid=arcs.flatMap(g=>span(24,0,PI).map((v,i)=>i===0?g.a:i===24?g.b:g.z-cos(v)*g.r))
export const stationsZ=sorted([...wheelGrid,...stations.map(r=>r[0]),-.913,-.338,.093,.51,.646,.818,1.846])
export const arcCut=(g,z)=>g.y+sqrt(max(0,g.r*g.r-(z-g.z)**2))
const qi=[0,.164,.282,.416,.553,.684,.762,rail,.876,.923,.962,.983,.995,1]
const crownQ=[...qi.slice(1).reverse().map(v=>-v),...qi]
const sideQ=qi.filter(v=>v>=rail)
const crease=[0,.029,.064,.082,.108,.13,.177,.239,.36,.55,.72,.864,.946,1]
function normalTop(q,z){
  const t=.00075
  if(abs(q)>.9999)return [Math.sign(q),0,0]
  return norm(cross(sub(topPoint(q,min(tail,z+t)),topPoint(q,max(nose,z-t))),
    sub(topPoint(q+t,z),topPoint(q-t,z))))
}
function sideNormal(s,z,y){
  const p=sidePoint(s,z+.001,y),q=sidePoint(s,z-.001,y),
    a=sidePoint(s,z,y+.001),b=sidePoint(s,z,y-.001)
  return norm([s,(b[0]-a[0])*s*500,(q[0]-p[0])*s*500])
}

// An arch has its own return flange and dark wheel tub. Exposed ends meet
// the rocker at full thickness rather than leaving a gap below axle level.
function arch(m,s,g){
  const zs=stationsZ.filter(z=>z>=g.a&&z<=g.b)
  const lip=(z,d,h)=>{
    const y=arcCut(g,z)
    const p=z+(z-g.z)*h/g.r,q=y+(y-g.y)*h/g.r
    return sidePoint(s,p,q,d)
  }
  const rings=[[-.012,0],[.008,0],[.012,.003],[.012,.008],[.006,.017],[-.001,.032]]
  patch(m,zs,rings,(z,[d,h])=>lip(z,d,h),white,1,(_,[d])=>d<0?.77:.99)
  const tub=(z,u)=>{
    const a=lip(z,-.012,0),b=[s*g.x,min(a[1]-.008,form(z).r-.02),z]
    return mix3(a,b,u)
  }
  patch(m,zs,[0,1],tub,rubber,10,(z,u)=>.64-u*.39)
  for(let k=1;k<zs.length;k++)m.tri(tub(zs[k-1],1),tub(zs[k],1),[s*g.x,floor-.011,g.z],dark,10)
  for(const z of [g.a,g.b]){
    const a=lip(z,-.012,0),b=tub(z,1)
    const c=sidePoint(s,z,floor,-.012),d=[s*g.x,floor-.011,z]
    m.quad(a,b,d,c,dark,10)
    m.tri(b,d,[s*g.x,floor-.011,g.z],dark,10)
    patch(m,[floor,step,g.y],rings,(y,[x,h])=>sidePoint(s,z+Math.sign(z-g.z)*h,y,x),white,1,.91)
  }
}
function sideshell(m,door,s){
  const marks=[nose,arcs[0].a,arcs[0].b,front,back,arcs[1].a,arcs[1].b,tail]
  const cut=(g,z)=>g?arcCut(g,z):floor
  for(let k=1;k<marks.length;k++){
    const a=marks[k-1],b=marks[k],hinged=a===front
    const g=arcs.find(g=>g.a===a)
    const zs=stationsZ.filter(z=>z>=a&&z<=b)
    const panel=hinged?door:m
    const fy=(z,u)=>blend(floor,form(z).b,u)
    const wall=(z,level)=>{
      const y=level===-1?step:level>=0?fy(z,level):floor
      return sidePoint(s,z,max(cut(g,z),y))
    }
    const ao=(z,p)=>.69+.31*smooth((p[1]-floor)/.218)
    const levels=hinged?[-1,...crease.filter(v=>v>=.177)]:crease
    patch(panel,zs,levels,wall,white,1,(z,u)=>ao(z,wall(z,u)),(z,u,p)=>sideNormal(s,z,p[1]))
    if(hinged){
      const rocker=[...crease.filter(v=>v<=.13),-1]
      patch(m,zs,rocker,wall,white,1,(z,u)=>ao(z,wall(z,u)),(z,u,p)=>sideNormal(s,z,p[1]))
    }
    patch(panel,sideQ,zs,(u,z)=>topPoint(s*u,z),white,1,1,(u,z)=>normalTop(s*u,z))
    if(!g){
      patch(m,zs,[0,1,2],(z,i)=>{
        const p=sidePoint(s,z,floor)
        return i===0?p:i===1?shift(p,-s*.027,-.018,0):[0,floor-.018,z]
      },rubber,10,.64)
    }
  }
  for(const g of arcs)arch(m,s,g)
  const stepPoint=z=>sidePoint(s,z,step)
  const inner=(z,h)=>[s*.787,h,z]
  const zDoor=stationsZ.filter(z=>z>=front&&z<=back)
  patch(m,zDoor,[0,1],(z,t)=>t?inner(z,step-.012):stepPoint(z),0xb9b6b0,1,.68)
  patch(m,zDoor,[0,1],(z,t)=>inner(z,t?floor:step-.012),rubber,10,.83)
  strip(m,zDoor,(z,u)=>[s*(.886+u),step-.002,z],.05,rubber)
  strip(m,[front+.121,back-.104],(z,u)=>[s*(.828+u),step-.006,z],.037,steel,2)
  strip(m,zDoor,(z,u)=>sidePoint(s,z,step+u,.002),.008,dark)
  for(const z of [front,back]){
    const p=railPoint(s,z)
    const ring=[stepPoint(z),...crease.filter(u=>u>=.177).map(u=>sidePoint(s,z,blend(floor,form(z).b,u))),
      ...sideQ.slice(0,-1).reverse().map(u=>topPoint(s*u,z))]
    for(let i=1;i<ring.length;i++)m.tri(inner(z,step),ring[i-1],ring[i],0x998e88,1)
    m.tri(inner(z,step),inner(z,p[1]-.019),p,rubber,10)
    m.tube(inner(z,step+.009),inner(z,p[1]-.02),.013,6,rubber,10)
    const levels=[step,...crease.filter(v=>v>=.177).map(v=>blend(floor,form(z).b,v))]
    strip(m,levels,(y,u)=>sidePoint(s,z+u,y,.003),.0095,0x422f2b,1,.75)
    strip(m,sideQ,(t,u)=>shift(topPoint(s*t,z+u),s*.0026*t**9,.0026*(1-t**9),0),.0095,0x422f2b,1,.75)
  }
}

// The cap follows the same section at the ends of the long side panels.
// Depth samples form a continuous rubber rub strip and recessed lamp area.
const rearShape=spline([
  [.14,.244],[.167,.271],[.24,.281],[.285,.284],[.301,.287],
  [.325,.298],[.375,.306],[.432,.299],[.457,.271],[.47,.231],
  [.483,.214],[.534,.213],[.646,.208],[.744,.198],[.759,.219],
  [.78,.247],[.804,.248],[.822,.234]
])
const frontShape=spline([
  [.14,.275],[.165,.285],[.195,.277],[.219,.254],[.273,.246],
  [.32,.244],[.342,.269],[.367,.277],[.411,.28],[.453,.271],
  [.511,.238],[.546,.216],[.583,.175]
])
export function bumper(t,x,y,d=0){
  const z=t>0?tail:nose,{w}=form(z),p=sidePoint(1,z,y)
  const u=min(1,abs(x/w)),q=sat((u-.704)/.296)
  const depth=(t>0?rearShape:frontShape)(y)[0]
  return [x-Math.sign(x)*u**4*(w-p[0]),y,z+t*((depth-.041*u*u)*sqrt(max(0,1-q*q))+d)]
}
export function rollPoint(t,q,k,d=0){
  const z=t>0?tail:nose,{w,b}=form(z),p=bumper(t,q*w,b),r=topPoint(q,z),v=k*PI*.5
  return [p[0],blend(b,r[1],sin(v))+d*sin(v),blend(p[2],z,1-cos(v))+t*d*cos(v)]
}
function endCap(m,t){
  const z=t>0?tail:nose,{w,b}=form(z)
  const skin=(q,y)=>bumper(t,q*w,y)
  const bands=t>0?[
    [[floor,.167,.24,.285,.299],0x23252a,10],
    [[.299,.311,.326,.376,.43,.455,.467],white,1],
    [[.467,.473,.489,.523,.653,.734,.759],0x17181c,13],
    [[.759,.773,.792,.809,b],white,1]
  ]:[
    [[floor,.164,.18],0x24262a,10],[[.18,.197,.219,.271,.32,.341,.367,.411,.453,.512,.545,b],white,1]
  ]
  const shade=(q,y)=>.73+.27*smooth((y-.14)/.22)
  for(const [levels,col,id] of bands){
    // Share every boundary sample with the rocker. A rounded lamp opening
    // terminates before the side of the car, with paint around each corner.
    const Y=sorted([...levels,...crease.map(v=>blend(floor,b,v)).filter(y=>y>levels[0]&&y<levels.at(-1))])
    if(t>0&&id!==1){
      const cut=.923,lo=levels[0],hi=levels.at(-1)
      const boundary=y=>{
        const f=(y-lo)/(hi-lo)
        return cut+(id===13?.056:.045)*(1-(2*f-1)**6)
      }
      patch(m,crownQ.filter(u=>abs(u)<=cut),Y,skin,col,id,shade)
      for(const s of sides){
        patch(m,[0,.58,1],Y,(u,y)=>skin(s*blend(cut,boundary(y),u),y),col,id,shade)
        const W=qi.filter(q=>q>=cut).map(q=>(q-cut)/(1-cut))
        patch(m,W,Y,(u,y)=>skin(s*blend(boundary(y),1,u),y),white,1,shade)
      }
    }else patch(m,crownQ,Y,skin,col,id,shade)
  }
  patch(m,crownQ,span(5),(q,k)=>rollPoint(t,q,k),white,1,.998)
  patch(m,crownQ,[0,1],(q,k)=>k?skin(q,floor):[q*.84,floor-.018,z],dark,10,.68)
}
export function shell(m,doors){
  for(const s of sides)sideshell(m,doors[s],s)
  const top=qi.filter(u=>u<=rail)
  const U=[...top.slice(1).reverse().map(q=>-q),...top]
  for(const [a,b] of [[nose,start],[end,tail]]){
    const V=stationsZ.filter(z=>z>=a&&z<=b)
    patch(m,U,V,topPoint,white,1,.99,normalTop)
  }
  // A return panel behind the cowl also roofs the aft edge of both front
  // wheel houses. It remains hidden below the front screen and dashboard.
  patch(m,U,[start,start+.041,front],(q,z)=>topPoint(q,z,-(z-start)*.453),0x212329,1,.68)
  endCap(m,-1)
  endCap(m,1)
}
