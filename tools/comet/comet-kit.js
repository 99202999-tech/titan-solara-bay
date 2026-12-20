import {PI,sin,cos,sides,white,rubber,graphite,steel,blend,span,sorted,smooth,patch,strip,face} from './comet-form.js'
import {back,start,end,roofA,roofB,form,sidePoint,topPoint,stationsZ,bumper,rollPoint,nose,tail,
  spec} from './comet-shell.js'
import {roof} from './comet-cabin.js'

function intake(s,z,y,d=0){
  return sidePoint(s,z+.052*(y-.477),y+.128*(z-.569)*(y-.48),d)
}
export function sideDetails(m,doors){
  for(const s of sides){
    const map=(z,y,d=0)=>intake(s,z,y,d)
    face(m,map,.598,.452,.423,.324,.063,0xcca698,1,.004,.002,12)
    face(m,map,.602,.454,.402,.311,.048,0x1d1817,10,.009,.002,14)
    face(m,map,.622,.458,.354,.289,.039,0x080a0b,10,.015,.003,14)
    for(let i=0;i<7;i++){
      const z=.502+.043*i
      strip(m,span(6,.339,.574),(y,t)=>map(z+t,y,.024),.007,0x313236,10,.56)
    }
    const ends=[[-.596,.355,.331],[-.499,.422,.455],[-.411,.495,.541]]
    for(const [a,y0,y1] of ends){
      const shape=(z,[f,t])=>{
        const k=smooth((z-a)/(.807-a))
        const fwd=smooth((z-a)/.198)
        const y=blend(y0,y1,k)+t*(.0045+.012*k)
        const raised=.003+fwd*(.019+.043*smooth((z-.086)/.55))
        return sidePoint(s,z,y,blend(.003,raised,f))
      }
      for(const [sink,f,t] of [[doors[s],a,back-.006],[m,back+.006,.806]]){
        const Z=span(10,f,t)
        patch(sink,Z,[[0,-1],[.94,-.66],[1,-.38],[1,.54],[.92,.77],[0,1]],shape,white,1,
          (z,[u,v])=>v<0?.69+.14*u:.98)
        for(const z of [f,t]){
          const p=(u,v)=>shape(z,[u,v])
          sink.quad(p(0,-1),p(1,-.44),p(1,.52),p(0,1),0xbc9785,1)
        }
      }
    }
    // Brush strip and a folded lower sill, stopping short of both wheel wells.
    const Z=span(13,-.903,.87)
    patch(m,Z,[[.15,-.002],[.15,.016],[.177,.018],[.19,-.001]],
      (z,[y,d])=>sidePoint(s,z,y,d),graphite,10,.76)
    const cap=(u,v,d=0)=>sidePoint(s,1.719+u,.741+v,d)
    if(s===1){
      face(m,cap,0,0,.146,.119,.039,rubber,10,.003,.001,4)
      face(m,cap,0,0,.139,.111,.036,white,1,.006,.003,4)
    }
  }
}

function ribbons(m,rally){
  for(const s of sides){
    const ranges=rally?[[.054,.151],[.177,.189]]:[[.028,.168],[.179,.197]]
    for(const U of ranges){
      const path=(a,b)=>sorted([a,...stationsZ.filter(z=>z>a&&z<b),b])
      patch(m,U,path(nose,start),(x,z)=>topPoint(s*x/form(z).w,z,.004),white,12)
      patch(m,U,span(4,.59,1),(x,t)=>rollPoint(-1,s*x/form(nose).w,t,.005),white,12)
      if(!rally){
        patch(m,U,span(8,roofA,roofB),(x,z)=>roof(s*x/roof(1,z)[0],z,.005),white,12)
        patch(m,U,path(end,tail),(x,z)=>topPoint(s*x/form(z).w,z,.005),white,12)
      }
    }
  }
}

function street(m){
  ribbons(m,false)
  const lip=span(18,-.872,.872)
  patch(m,lip,[[.204,.028],[.167,.054],[.158,.085],[.14,.085]],
    (x,[h,d])=>bumper(-1,x,h,d),graphite,10)
  strip(m,lip,(x,t)=>bumper(-1,x,.154+t,.087),.018,white,12)
  for(const s of sides){
    const st=span(12,-.89,.858)
    const p=(z,[y,d])=>sidePoint(s,z,y,d)
    patch(m,st,[[.193,.009],[.176,.076],[.153,.076],[.135,.018]],p,graphite,10)
    patch(m,st,[[.173,.078],[.161,.078]],p,white,12)
    const anchor=(x,y,z)=>[x*s,y,z]
    patch(m,[.521,.548],[[1.853,.854],[1.874,1.001],[1.958,1.044],[2.014,1.044],[1.965,.874]],
      (x,[z,y])=>anchor(x,y,z),graphite,2)
    m.box(s*.897,1.051,1.99,.018,.116,.271,rubber,10,-.104)
    m.box(s*.907,1.061,1.982,.002,.024,.212,white,12,-.104)
  }
  const foil=(q,[z,y])=>[.897*q,1.039+y+.017*q*q,z+.044*q*q]
  patch(m,span(14,-1,1),[[1.874,0],[1.866,.013],[1.881,.033],[1.929,.041],
    [2.061,.044],[2.083,.048],[2.078,.031],[1.875,-.002]],foil,white,12)
}
function rally(m,doors){
  ribbons(m,true)
  const light=(x,y,z)=>{
    m.tube([x,y,z+.089],[x,y,z+.009],.075,14,graphite,10,.098)
    m.tube([x,y,z+.01],[x,y,z],.099,18,steel,2,.095)
    const p=(u,v,d)=>[x+u,y+v,z-d]
    face(m,p,0,0,.174,.174,.086,0xd3aa63,36,.005,.014,4,6)
    for(const t of [-.04,0,.04])strip(m,[-.068,.068],(v,u)=>p(t+u,v,.021),.007,rubber)
  }
  for(const x of [-.321,-.107,.107,.321])light(x,.416,-2.33)
  m.box(0,.35,-2.274,.854,.033,.112,graphite,10)
  for(const [x,,z,r,w] of spec.wheels){
    m.box(x,.169,z+r+.085,w*1.072,.246,.024,rubber,10,.064)
    m.box(x,.092,z+r+.094,w*1.065,.024,.016,white,12,.064)
  }
  for(const s of sides){
    const m=doors[s]
    const paper=(z,y,d)=>sidePoint(s,z+.19*(y-.506),y,d)
    face(m,paper,-.314,.506,.314,.214,.021,0xe8dfce,13,.033,.007,7)
    for(let i=0;i<3;i++){
      const z=-.414+.069*i
      m.quad(paper(z,.578,.045),paper(z+.055,.578,.045),paper(z+.115,.439,.045),paper(z+.06,.439,.045),
        [graphite,0xf5af43,0xbb3618][i],13)
    }
  }
  m.box(0,.265,2.218,.343,.052,.107,steel,2)
  patch(m,span(16,0,2*PI),span(5,0,2*PI),(a,b)=>{
    const r=.041+.013*cos(b)
    return [.128+r*cos(a),.232+r*sin(a),2.279+.013*sin(b)]
  },0xbb351c,13)
}
export function cometKits(){
  return {street,rally}
}
