import {PI,abs,sin,cos,sides,white,dark,rubber,graphite,steel,silver,blend,span,sorted,sat,
  smooth,shift,patch,strip,face,lettering} from './comet-form.js'
import {start,end,form,sidePoint,topPoint,stationsZ,bumper,rollPoint,nose,tail} from './comet-shell.js'

const amber=0xde6119,alloy=0x9b988e
const rear=(x,y,d)=>bumper(1,x,y,d)
const frontFace=(x,y,d)=>bumper(-1,x,y,d)
const circles=span(22,0,PI*2)
const gold=0xb28b52
const silverbead=0xc4c3b9
const driveAmber=s=>s<0?1:2

function emblem(m,map,x,y,r,d){
  const ring=(a,k,h)=>map(x+r*k*cos(a),y+r*k*sin(a),d+h)
  patch(m,circles,[[1.04,-.004],[1.04,.002],[.996,.004],[.89,.005],[.873,.002]],
    (a,[k,h])=>ring(a,k,h),silverbead,2)
  patch(m,circles,[0,.82,.88],(a,k)=>ring(a,k,.002),0x111826,13)
  // Asymmetric five-point comet on enamel. The longer points sweep back to
  // the lower left and repeat on the pressed centre caps.
  const path=[[.109,.814],[.247,.322],[.798,.235],[.274,.079],[-.127,-.723],[-.165,-.077],[-.86,-.184],[-.115,.296]]
  const point=([a,b])=>map(x+a*r,y+b*r,d+.005)
  for(let i=0;i<path.length;i++)m.tri(point([.088,.167]),point(path[i]),point(path[(i+1)%path.length]),i%2?silver:gold,2)
}

function taillamps(m,s){
  const map=(x,y,d=0)=>rear(x*s,y,d)
  const spanX=sorted([...span(9,.311,.806),.833,.859,.88,.907,.93,.946,.953])
  face(m,map,.633,.611,.661,.244,.041,0x0d0e12,10,.014,.003,17)
  face(m,map,.632,.612,.645,.229,.035,0x36302f,13,.018,.002,19)
  face(m,map,.634,.613,.637,.225,.032,0x35090c,13,.022,.004,19)
  // A pair of wide ribbed C12 reflectors, inset reversing lamp and wrap-
  // around amber turn signal beneath a shared smoked graphite bezel.
  face(m,map,.592,.667,.533,.095,.017,0x9b1012,36,.028,.009,14,0)
  face(m,map,.908,.667,.087,.095,.016,0xb65010,36,.034,.007,8,driveAmber(s))
  face(m,map,.383,.556,.112,.087,.014,0xaaa49c,36,.03,.004,4,3)
  face(m,map,.695,.556,.493,.087,.019,0x881114,36,.033,.007,19,0)
  strip(m,spanX,(x,u)=>map(x,.612+u,.035),.012,0x181519,13)
  for(const [a,b,y] of [[.327,.853,.676],[.458,.932,.547]]){
    const U=span(16,a,b)
    strip(m,U,(x,t)=>map(x,y+t,.043),.004,0x681118,13,.73)
  }
  for(const [x,y] of [[.862,.668],[.444,.554]]){
    strip(m,[y-.044,y+.044],(v,u)=>map(x+u,v,.04),.006,dark)
  }
  const corner=(z,y,d=0)=>sidePoint(s,z,y,d)
  face(m,corner,1.843,.503,.133,.026,.008,rubber,10,.0021)
  face(m,corner,1.843,.503,.122,.021,.006,0x941b14,36,.0045,.002,4,8)
}
function exhaust(m,x){
  const z=rear(x,.209,.055)[2],y=.209
  const p=(a,r,t)=>[x+r*cos(a),y+r*sin(a),z+t-.089*r*sin(a)]
  const ring=(profile,c,id,ao)=>patch(m,circles,profile,(a,[r,t])=>p(a,r,t),c,id,ao)
  ring([[0,-.074],[.043,-.063],[.046,-.024],[.046,-.006]],0x110e0e,10,.31)
  ring([[.053,-.143],[.054,-.082],[.054,-.019],[.053,-.002]],0x676463,2,.81)
  ring([[.053,-.004],[.052,0],[.05,.001],[.047,.001],[.046,-.002],[.046,-.007]],0xbcbab6,2,.91)
  ring([[.0539,-.028],[.055,-.027],[.055,-.023],[.0539,-.023]],0x80776e,2,.78)
}
function plate(m){
  // Rear number plate sits on the bumper's recessed licence plinth. The
  // registration uses bent strip geometry rather than a texture decal.
  const y=.381,map=(x,y,d=0)=>[x,y,2.266+d]
  m.box(0,y,2.251,.47,.145,.032,0x1d1b19,10)
  face(m,map,0,y,.491,.161,.024,0x12161a,10,.002)
  face(m,map,0,y,.467,.15,.016,0x8c816e,2,.005)
  face(m,map,0,y,.459,.142,.014,0x171e2b,13,.0065)
  face(m,map,0,y,.442,.129,.012,0x242a34,0,.0078)
  const ink=(x,y)=>map(x,y,.0096)
  lettering(m,ink,'TITAN',0,y-.012,.311,.063,.0117,0xf5df9a,36,0,9)
  lettering(m,ink,'SOLARA',0,y+.046,.129,.013,.0031,0xc0a270)
  for(const x of [-.192,.192]){
    m.tube(map(x,y+.046,.008),map(x,y+.046,.014),.0068,7,steel,2)
    m.tube(map(x,y-.046,.008),map(x,y-.046,.012),.006,7,steel,2)
    strip(m,span(2,y+.039,y+.053),(y,t)=>map(x+t,y,.0149),.0014,graphite)
  }
  for(const x of [-.113,.113]){
    m.box(x,.467,2.247,.081,.013,.047,rubber,10)
    m.box(x,.463,2.26,.051,.011,.019,0xc0ad88,5)
  }
}

export function rearEnd(m){
  // The full-width rear valance is cast graphite with two slim rub strips,
  // a central slatted vent, rolled exhaust outlets and a small stamped lip.
  face(m,rear,0,.61,.613,.245,.023,dark,10,.006)
  for(let k=0;k<8;k++){
    const y=.507+.029*k
    patch(m,[-.294,-.126,0,.126,.294],[[0,.013],[.003,.022],[.012,.025],[.019,.008]],
      (x,[h,d])=>rear(x,y+h,d),0x2d3034,13,.74)
  }
  for(const x of [-.206,.206]){
    strip(m,[.507,.724],(y,t)=>rear(x+t,y,.0255),.008,graphite)
  }
  face(m,rear,0,.551,.311,.059,.012,0x111215,10,.029)
  emblem(m,rear,0,.648,.052,.03)
  lettering(m,(x,y)=>rear(x,y,.035),'COMET',0,.551,.254,.028,.0056,silver,2,.006)
  face(m,rear,0,.796,.362,.033,.009,0x28141a,10,.011,.002,6)
  face(m,rear,0,.796,.343,.023,.007,0x721411,36,.015,.003,8,5)
  lettering(m,(x,y)=>rear(x,y,.006),'C12',.669,.38,.119,.034,.0113,0x281d1a,10,.009)
  lettering(m,(x,y)=>rear(x,y,.008),'C12',.669,.382,.119,.034,.0071,silver,2,.009)
  const cover=(q,z,d)=>topPoint(q,z,d)
  for(const s of sides){
    taillamps(m,s)
    strip(m,span(6,end,tail),(z,t)=>cover(s*(.815+t),z,.003),.007,0x472e28)
    strip(m,span(5),(k,t)=>rollPoint(1,s*(.815+t),k,.003),.008,0x442f2b)
    const notch=(x,y,d)=>rear(x*s,y,d)
    face(m,notch,.697,.217,.317,.141,.058,dark,10,.011,.002,7)
    for(const x of [.633,.763])exhaust(m,x*s)
    for(const x of [.222,.451]){
      const q=rear(s*x,.221,.015)
      patch(m,[0,.018,.024],[[.117,-.387],[.129,-.069],[.164,.029],[.251,.005]],
        (k,[y,d])=>[s*(x+k),y,q[2]+d],0x292a2d,10,.81)
    }
  }
  const profile=[[0,0],[.004,.012],[.014,.016],[.036,.016],[.052,.01],[.06,-.001]]
  patch(m,span(24,-.872,.872),profile,(q,[z,y])=>{
    const p=rollPoint(1,q,.763-z*3.13)
    return shift(p,0,y*smooth((.879-abs(q))/.097),0)
  },white,1)
  plate(m)
}
const popGrid=sorted([-1.952,-1.906,-1.814,-1.713,-1.641,-1.59])
function lampTop(s,u,z,d=0){
  const k=sat((z+1.952)/.362)
  const x=.618+u*blend(.144,.149,k)+.012*k
  return topPoint(s*x/form(z).w,z,d)
}
function popup(m,lid,s){
  const grid=span(5,-1,1)
  patch(m,grid,popGrid,(u,z)=>lampTop(s,u,z,.004),rubber,10,.65)
  const cover=(u,z)=>lampTop(s,u,z,.009)
  const lo=-1.942,hi=-1.602,zGrid=[lo,...popGrid.slice(1,-1),hi]
  const U=span(5,-.938,.938)
  patch(lid,U,zGrid,cover,white,1)
  const wall=(u,z,k)=>shift(cover(u,z),0,-k*blend(.144,.008,(z-lo)/(hi-lo)),.004)
  for(const u of [-.938,.938])patch(lid,zGrid,[0,1],(z,k)=>wall(u,z,k),0x22262a,10,.84)
  patch(lid,U,[0,1],(u,k)=>wall(u,lo,k),rubber,10,.77)
  patch(lid,U,zGrid,(u,z)=>wall(u,z,1),dark,10,.73)
  patch(lid,U,[0,1],(u,k)=>shift(cover(u,lo),0,-k*.016,0),white,1)
  const map=(x,y,d=0)=>[s*x,y,lo-d]
  face(lid,map,.618,.537,.251,.105,.021,alloy,2,.002)
  face(lid,map,.618,.537,.241,.096,.018,0xa99e88,36,.005,.009,6,6)
  for(let i=-4;i<=4;i++)strip(lid,[.506,.568],(y,t)=>map(.618+i*.025+t,y,.014),.003,0x9c8461,2)
}
export function frontEnd(m,lids){
  const U=span(22,-.895,.895)
  strip(m,U,(x,t)=>frontFace(x,.334+t,.015),.012,rubber)
  strip(m,U,(x,t)=>frontFace(x,.187+t,.025),.018,graphite)
  face(m,frontFace,0,.267,1.235,.123,.039,dark,10,.009,.003,10)
  for(const y of [.236,.27,.303]){
    strip(m,span(10,-.575,.575),(x,t)=>frontFace(x,y+t,.0155),.008,graphite)
  }
  for(let i=-7;i<=7;i++)strip(m,[.214,.319],(y,t)=>frontFace(i*.077+t,y,.017),.007,0x313133)
  for(const s of sides){
    popup(m,lids,s)
    const map=(x,y,d=0)=>frontFace(s*x,y,d)
    face(m,map,.682,.427,.448,.142,.041,0x15161a,10,.017,.002,16)
    face(m,map,.656,.43,.365,.105,.028,0x343338,13,.022,.004,14)
    face(m,map,.557,.429,.136,.083,.012,0xb7ac94,36,.028,.009,5,4)
    face(m,map,.696,.429,.124,.083,.012,0xada793,36,.028,.009,6,4)
    face(m,map,.829,.429,.121,.083,.017,amber,36,.027,.009,9,driveAmber(s))
    face(m,map,.749,.264,.17,.104,.026,dark,10,.026,.004,6)
    for(const y of [.246,.278])strip(m,span(5,.682,.817),(x,t)=>map(x,y+t,.038),.007,graphite)
    const corner=(z,y,d=0)=>sidePoint(s,z,y,d)
    face(m,corner,-1.848,.424,.129,.034,.008,rubber,10,.003)
    face(m,corner,-1.848,.424,.116,.026,.007,amber,36,.007,.002,4,driveAmber(s))
    // Hood seam and the low heat-extractor slot are mapped to the stamped
    // surface, preserving the front suspension clearance and driver sightline.
    const path=sorted([...stationsZ,...span(9,nose,start)]).filter(z=>z>=nose&&z<=start)
    const rib=z=>blend(.413,.524,(z-nose)/(start-nose))
    strip(m,path,(z,k)=>topPoint(s*(rib(z)+k),z,.004),.0078,0x402c29,1,.76)
    for(let i=0;i<5;i++){
      const z=-1.315+i*.042
      strip(m,span(6,.213,.436),(u,t)=>topPoint(s*u,z+t,.005),.019,dark)
      strip(m,span(6,.213,.436),(u,t)=>topPoint(s*u,z+.007+t,.008),.006,0x36363b)
    }
  }
  strip(m,span(9,-.414,.414),(q,t)=>topPoint(q,nose+.025+t,.0032),.0078,0x402c29,1,.76)
  emblem(m,frontFace,0,.46,.034,.007)
}

