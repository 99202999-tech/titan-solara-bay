import {doorSpec} from '../../src/assets/vehicles.js'
import {PI,abs,sin,cos,min,max,sqrt,sides,white,dark,rubber,graphite,steel,blend,span,sorted,
  spline,sat,smooth,shift,norm,patch,strip,line,face} from './comet-form.js'
import {front,back,step,floor,start,end,roofA,roofB,rail,form,sidePoint,topPoint,railPoint,
  stationsZ} from './comet-shell.js'

const seal=0x111417,black=0x1d1b1b,saddle=0xbd7751, leather=0x874329, thread=0xeeba89
const contour=spline([
  [start,...railPoint(1,start).slice(0,2),.011,0],
  [-.904,.795,.824,.017,-.021],[-.655,.758,.961,.023,-.046],
  [-.378,.717,1.09,.025,-.038],[-.278,.703,1.128,.024,-.017],
  [roofA,.693,1.143,.023,0],[-.097,.689,1.154,.021,0],
  [.256,.686,1.158,.02,0],[.394,.687,1.154,.022,0],
  [roofB,.691,1.149,.024,0],[.552,.703,1.13,.027,.014],
  [.877,.743,1.048,.027,.032],[1.296,.808,.931,.019,.019],
  [end,...railPoint(1,end).slice(0,2),.011,0]
])
export function roof(u,z,d=0){
  const [x,y,a,b]=contour(z),t=1-u*u
  if(z===start||z===end)return topPoint(u*rail,z,d)
  return [x*u,y+t*a+d,z+t*b]
}
function pane(s,z,v,d=0){
  const [w,h]=contour(z),p=railPoint(s,z),height=h-p[1]
  const bow=.018*4*v*(1-v)*smooth(height/.245)
  return [blend(p[0],s*w,v)+s*(d+bow),blend(p[1],h,v),z]
}
const glassFront=sorted([start,-.999,-.975,-.917,-.855,-.703,-.56,-.407,-.339,-.28,-.252,roofA])
const roofPanel=sorted([roofA,-.137,-.054,.103,.25,.367,.405,roofB])
const glassBack=[roofB,.494,.567,.688,.824,.94,1.098,1.236,1.39,1.488,end]
const qScreen=sorted([-1,-.988,-.958,-.93,...span(10,-.916,.916),.93,.958,.988,1])
const railV=[0,.18,.45,.734,.923,1]

// Curved laminated glass, separate from the opaque B pillars and seals. The
// lower and upper edges are anchored to the cowl and roof fold respectively.
function screens(m,glass){
  for(const [Z,frontView] of [[glassFront,true],[glassBack,false]]){
    const U=qScreen.slice(3,-3)
    const grade=frontView?(u,z)=>.436-.208*smooth((z+.414)/.186):.22
    patch(glass,U,Z,roof,0x538396,50,grade)
    for(const z of [Z[0],Z.at(-1)]){
      const offset=(z===Z[0]?1:-1)
      patch(m,qScreen,[0,.012,.026],(u,t)=>roof(u,z+t*offset,.004),seal,10)
      strip(m,qScreen,(u,t)=>roof(u,z+offset*(.014+t),.0055),.004,graphite,10)
    }
    for(const s of sides){
      const U=[.927,.936,.942,.971,.993,1]
      patch(m,U,Z,(u,z)=>roof(s*u,z,.0025),rubber,10,.91)
      patch(m,[.95,.961,.982,.998,1],Z,(t,z)=>{
        const lift=.006+.009*sin(PI*(t-.95)/.05)
        return roof(s*t,z,lift)
      },white,1)
      patch(m,Z,[0,1],(z,v)=>v?pane(s,z,.973,.002):roof(s,z,.006),white,1)
      patch(m,Z,[0,1],(z,v)=>v?pane(s,z,.933,-.007):roof(s*.924,z,-.022),0x272324,11,.62)
    }
  }
  patch(m,qScreen,roofPanel,roof,white,1)
  patch(m,qScreen,roofPanel,(u,z)=>roof(u,z,-.028),0x292422,11,.57)
  for(const s of sides){
    patch(m,roofPanel,span(4,0,PI*.5),(z,a)=>shift(roof(s,z),s*.012*sin(a),-.026*(1-cos(a)),0),white,1)
    patch(m,roofPanel,[0,1],(z,v)=>shift(roof(s,z),s*blend(-.028,.012,v),-.026,0),seal,10)
    patch(m,roofPanel,[[1.011,-.017],[1.007,-.029],[.973,-.036],[.925,-.029]],
      (z,[q,h])=>roof(s*q,z,h),0x241e1b,11,.74)
    strip(m,roofPanel,(z,q)=>roof(s*(.971+q),z,.0031),.015,0x423334)
  }

  for(const z of [roofA,roofB]){
    patch(m,qScreen,[0,-.019,-.034],(u,t)=>roof(u,z,t),0x282320,11,.61)
  }
  // Wiper arms, blade and ball sockets sit just proud of the bowed glass.
  for(const s of sides){
    const a=roof(s*.429,-.994,.009)
    const b=roof(s*.429-.13,-.939,.015)
    const c=roof(s*.429+.076,-.931,.021)
    line(m,[a,b,c],.006,black)
    m.tube(a,shift(a,0,.009,0),.018,8,graphite,10)
    strip(m,span(6,s*.429-.29,s*.429+.398),(u,t)=>roof(u,-.933+(u-s*.429)*.093+t,.011),.013,black)
  }
  // Heat filaments sit inside the rear pane, the three slats are physical
  // sunshades with a visible gap to the engine under glass.
  for(const z of [.571,.676,.78,.888,1,1.11,1.22,1.33,1.44]){
    strip(m,span(8,-.893,.893),(u,t)=>roof(u,z+t,-.002),.0011,0x37302f,10)
  }
  for(const z of [.967,1.122,1.277,1.432]){
    const U=span(12,-.938,.938)
    patch(m,U,[[0,.013],[.048,.029],[.069,.025],[.069,.018],[.006,.007]],(u,[t,d])=>roof(u,z+t,d),0x292c30,13,.83)
    strip(m,U,(u,t)=>roof(u,z+.068+t,.0255),.005,0x43464a,2)
    for(const s of sides)patch(m,[.921,.947],[0,.068],(u,t)=>roof(s*u,z+t,.019),seal,10)
  }
  for(const s of sides){
    const Z=glassBack.filter(z=>z>.8)
    strip(m,Z,(z,t)=>roof(s*(.929+t),z,.016),.021,seal)
  }
}
function windows(m,door,glass,opening,s){
  const pillar=.827
  const sideGlass=(sink,lo,hi,top=1)=>{
    const Z=sorted([lo,...glassFront,...roofPanel,...glassBack,...stationsZ,hi]).filter(z=>z>=lo&&z<=hi)
    patch(sink,Z,railV,(z,k)=>pane(s,z,k*top),0x476d7c,50,.29)
  }
  sideGlass(opening,front,back)
  sideGlass(glass,back,pillar)
  const apron=[start,-.953,front]
  patch(m,apron,railV,(z,v)=>pane(s,z,v),white,1)
  patch(m,apron,railV,(z,v)=>pane(s,z,v,-.014),black,11,.59)
  const rear=sorted([pillar,...glassBack,...stationsZ,end]).filter(z=>z>=pillar&&z<=end)
  patch(m,rear,railV,(z,v)=>pane(s,z,v),white,1)
  patch(m,rear,railV,(z,v)=>pane(s,z,v,-.016),black,11,.58)
  patch(m,rear,[0,1],(z,u)=>pane(s,z,.987,-.016*u),seal,10,.63)
  patch(m,railV,[0,1],(v,u)=>pane(s,pillar,v,-.016*u),seal,10,.64)
  strip(m,rear,(z,t)=>pane(s,z,.057+t,.002),.025,0x4c3a35)
  const upper=sorted([...glassFront,...roofPanel,...glassBack,back,front,pillar])
  for(const [a,b,sink] of [[start,front,m],[front,back,door],[back,pillar,m],[pillar,end,m]]){
    const Z=sorted([...upper,...stationsZ]).filter(z=>z>=a&&z<=b)
    const sealAt=(z,v,d)=>pane(s,z,v,d)
    const thickness=z=>min(.47,.021/max(.028,contour(z)[1]-form(z).r))
    if(a>=front&&b<=pillar){
      patch(sink,Z,[0,1],(z,v)=>sealAt(z,v*thickness(z),.004),seal,10)
      strip(sink,Z,(z,t)=>sealAt(z,thickness(z)*.689+t,.0056),.012,0x585350,2)
      patch(m,Z,[0,1],(z,v)=>sealAt(z,1-v*thickness(z)*1.12,.004),seal,10)
    }
    if(a===pillar||b===front)continue
    for(const [t,h] of [[a,1],[b,-1]]){
      const width=t===back?.024:.018
      patch(m,[0,width*.67,width],railV,(k,v)=>pane(s,t+k*h,v,.004+sin(k*PI/width)*.005),seal,10)
    }
  }
  patch(m,[back,back+.023,.395],railV,(z,v)=>pane(s,z,v,-.009),rubber,10,.65)
  patch(m,[back,back+.027],railV,(z,v)=>pane(s,z,v,.009),0x2a292c,13)
  patch(m,railV,[0,1],(v,i)=>pane(s,back,v,-.037+i*.046),seal,10,.93)
}

function mirror(door,s){
  const x=s*1.036,y=.851,z=-.668
  const trace=(t,f,d)=>{
    const a=Math.sign(cos(t))*abs(cos(t))**.595,b=Math.sign(sin(t))*abs(sin(t))**.659
    return [x+s*f*(a*.119-.008*b),y+f*(b*.063+.007*a),z+d+.048*a*f]
  }
  const rings=[[0,-.117],[.36,-.108],[.649,-.09],[.896,-.058],[.989,-.026],[1,-.013],[.985,-.007]]
  patch(door,span(18,0,2*PI),rings,(t,[f,d])=>trace(t,f,d),white,1)
  patch(door,span(18,0,2*PI),[[.985,-.007],[.973,.003],[.89,.007],[.812,.003],[.802,-.001]],
    (t,[f,d])=>trace(t,f,d),seal,10)
  // A convex mirror needs a continuous normal at its centre, where the
  // radial polygon fan collapses onto a single point.
  const mirrorNormal=(t,f)=>{
    const a=f*Math.sign(cos(t))*abs(cos(t))**.595,b=f*Math.sign(sin(t))*abs(sin(t))**.659
    const du=.048-.0144*a,dv=-.0144*b
    return norm([s*(.007*dv-.063*du),-.008*du-.119*dv,.119*.063+.008*.007])
  }
  patch(door,span(18,0,2*PI),[0,.27,.54,.806],(t,f)=>trace(t,f,.005-f*f*.0072),0x76909b,3,1,mirrorNormal)
  const a=shift(railPoint(s,-.765),s*.027,.001,0),b=[s*.982,.818,-.731]
  door.tube(a,b,.024,7,0x26272a,13,.032)
  door.ellipsoid(a,[.055,.024,.094],10,5,seal,10)
  patch(door,[-.859,-.809,-.75,-.716],railV,(z,v)=>pane(s,z,v*sat((-.716-z)/.143),.007),seal,10)
}
function doorSkin(m,s){
  const x=s*.808,mid=(front+back)*.5
  const zGrid=stationsZ.filter(z=>z>=front&&z<=back)
  const inner=(z,h,dx=0)=>[x+s*dx,h,z]
  const base=(z,t)=>inner(z,blend(step+.009,form(z).r-.022,t),.018*(1-t))
  const trim=(z,t)=>shift(base(z,t),-s*.021*sin(t*PI),0,0)
  patch(m,zGrid,[0,.134,.37,.617,.786,.95,1],trim,black,11,.73)
  patch(m,zGrid,[0,1],(z,v)=>v?trim(z,1):railPoint(s,z),black,11,.91)
  patch(m,zGrid,[0,1],(z,v)=>v?trim(z,0):sidePoint(s,z,step),0xcdc0ba,1,.75)
  for(const [z,d] of [[front,1],[back,-1]]){
    const levels=span(7)
    patch(m,levels,[0,1],(t,u)=>u?sidePoint(s,z,blend(step,form(z).b,t)):trim(z,t),0xe0d5cf,1,.78)
    const near=trim(z,1)
    const profile=[.828,.871,.92,.966,.985,.995,1]
    for(let i=1;i<profile.length;i++)m.tri(near,topPoint(profile[i-1]*s,z),topPoint(profile[i]*s,z),white,1)
    const p=shift(near,0,-.031,0)
    line(m,[shift(trim(z,.03),-s*.004,0,.01*d),shift(p,-s*.004,0,.01*d)],.007,rubber)
  }
  const map=(z,y,d=0)=>[s*(.783-d),y,z]
  face(m,map,mid,.537,1.089,.192,.042,leather,11,.005,.009,6)
  for(let i=0;i<11;i++)strip(m,[.482,.608],(y,t)=>map(-.719+i*.086+t,y,.016),.006,0x70422e,11)
  face(m,map,mid+.045,.454,.786,.079,.03,black,11,.032,.035,4)
  face(m,map,mid-.073,.619,.2,.043,.012,dark,10,.02)
  face(m,map,mid-.064,.624,.153,.022,.006,steel,2,.023)
  face(m,map,mid+.118,.336,.647,.103,.021,rubber,10,.02,.026,3)
  const speaker=d=>map(front+.176,.348,d)
  m.tube(speaker(.003),speaker(.021),.084,16,steel,2,.076,false)
  m.tube(speaker(.017),speaker(.023),.073,16,seal,10)
  for(let i=-3;i<=3;i++){
    const w=sqrt(.067**2-(i*.018)**2)
    strip(m,[.348-w,.348+w],(y,t)=>map(front+.176+i*.018+t,y,.024),.005,graphite)
  }
  face(m,map,back-.08,.296,.092,.032,.009,0xac2d19,5,.029)
  const flank=(z,y,d=0)=>sidePoint(s,z,y,d)
  face(m,flank,.174,.67,.193,.054,.022,seal,10,.004,.003)
  face(m,flank,.16,.677,.139,.025,.009,graphite,13,.013,.009,4)
  face(m,flank,.161,.673,.121,.005,.002,steel,2,.023)
  m.tube(flank(.241,.671,.006),flank(.241,.671,.011),.011,9,steel,2)
  mirror(m,s)
}

// Boxed bolsters, recessed seat pleats and a double-stitched head restraint.
function bucket(m,s){
  const [x,h,z]=doorSpec('comet',s).seat
  const backrest=(q,t,d=0)=>{
    const y=h-.025+.526*t
    const width=.222+.025*sin(PI*t)-.038*t
    return [x+q*width,y,z+.142+.089*t-.109*abs(q)**3-d]
  }
  const seat=(q,t,d=0)=>[x+q*(.232-.014*t*t),h-.022+.064*q**4+.023*t*t+d,z+.105-.504*t]
  const U=[-1,-.91,-.76,-.62,0,.62,.76,.91,1]
  const V=[0,.13,.42,.71,.918,1]
  for(const [map,base] of [[backrest,.078],[seat,.073]]){
    patch(m,U,V,map,saddle,11,(q,t)=>.69+.24*abs(q)+.06*t)
    patch(m,U,[0,1],(q,t)=>map(q,t,-base),leather,11,.69)
    for(const side of sides){
      patch(m,V,span(5,0,PI),(t,a)=>{
        const q=side*(1+.064*sin(a))
        return map(q,t,-base*(1-cos(a))*.5)
      },leather,11,.89)
      strip(m,V,(t,u)=>map(side*(.735+u),t,.002),.017,thread,11)
    }
    for(const t of [0,1])patch(m,U,span(4,0,PI),(q,a)=>map(q,t+(.044*t-.022)*sin(a),-.5*base*(1-cos(a))),leather,11,.86)
    for(let i=-2;i<=2;i++){
      const channel=(q,t)=>map(i*.232+q*.111,t,.008*(1-q*q))
      patch(m,[-1,0,1],[.086,.452,.943],channel,0xb57451,11,(q,t)=>.948-.28*abs(q))
    }
  }
  for(const sign of sides){
    const p=[x+sign*.083,h+.468,z+.257]
    m.tube(p,shift(p,0,.124,0),.009,6,steel,2)
  }
  const head=(q,t,d=0)=>[x+.167*q,h+.619+.114*t,z+.272-.087*d]
  patch(m,span(18,0,PI*2),[[-.93,0],[-.91,.73],[-.84,.92],[-.69,.99],[-.28,1],[.42,.98],[.79,.891],[.943,.72],[1,.413],[1.02,0]],
    (a,[d,w])=>{
      const rounded=v=>Math.sign(v)*abs(v)**.58
      return head(rounded(cos(a))*w,rounded(sin(a))*w,d)
    },leather,11,.91)
  face(m,(q,t,d)=>head(q/.167,t/.114,d/.087),0,0,.271,.154,.053,saddle,11,.089,.009,3)
  m.box(x,h-.087,z-.117,.435,.081,.404,black,10)
}

function dash(m){
  const [x,h,z]=doorSpec('comet').seat
  m.box(0,.325,-.826,1.601,.338,.145,black,11)
  patch(m,span(10,-1,1),[[-1.017,.732],[-.92,.723],[-.715,.698],[-.634,.673],[-.564,.626],
    [-.552,.593],[-.559,.535],[-.605,.513],[-.612,.403],[-.788,.332]],
    (u,[z,y])=>[.816*u,y-.02*u*u,z+.033*u*u],0x29292c,11,.79)
  const fascia=(x,y,d)=>[x,y,-.55+d]
  face(m,fascia,x,.603,.433,.15,.051,rubber,10,.044,.023)
  for(const s of sides){
    const ax=x+s*.083
    m.tube([ax,.613,-.51],[ax,.613,-.478],.069,16,steel,2,.067)
    m.tube([ax,.613,-.481],[ax,.613,-.474],.063,16,black,10)
    m.tube([ax,.613,-.471],[ax+s*.037,.631,-.471],.0025,4,0xc55227,5)
  }
  for(const x of [0,.495,-.683])for(let i=0;i<4;i++)
    strip(m,[x-.077,x+.077],(u,t)=>fascia(u,.563+i*.017+t,.024),.007,graphite)
  m.box(0,.291,-.214,.219,.205,.871,black,11)
  m.box(0,.408,-.123,.186,.035,.507,leather,11)
  m.tube([0,.419,-.293],[0,.503,-.331],.01,8,steel,2)
  m.ellipsoid([0,.503,-.331],[.029,.037,.031],8,5,black,11)
  const p=[x,h+.29,z-.443],rim=(a,d=0)=>shift(p,cos(a)*(.157+d),sin(a)*(.157+d),-.033*sin(a))
  patch(m,span(26,0,2*PI),span(6,0,2*PI),(a,b)=>shift(rim(a,.014*cos(b)),0,0,.014*sin(b)),black,10,.82)
  m.tube(p,shift(p,0,.015,-.154),.038,10,rubber,10)
  for(const a of [-PI/2,-.146,PI+.146])m.tube(p,rim(a),.024,6,graphite,2,.013)
  m.tube(p,shift(p,0,0,.036),.047,12,black,10,.04)
  m.tube(roof(0,-.244,-.006),[0,1.047,-.291],.013,8,rubber,10)
  const mirror=(x,y,d)=>[x,y,-.29+d+x*.11]
  face(m,mirror,0,1.043,.239,.074,.019,rubber,10)
  face(m,mirror,0,1.043,.222,.061,.013,0x536672,3,.009,.005)
  for(const s of sides){
    const p=roof(s*.526,-.201,-.033)
    m.box(...p,.387,.019,.124,0x2b2626,11,-.079)
  }
}
function engine(m){
  const xAxis=span(6,-1,1)
  patch(m,xAxis,[[.448,.762],[.595,.744],[1.529,.731],[1.568,.863]],
    (x,[z,y])=>[x*.815,y,z],0x211e1d,10,.62)
  for(const s of sides){
    patch(m,[.448,.691,.983,1.242,1.566],[0,1],(z,k)=>[s*.792,blend(.704,form(z).r,k),z],black,10,.65)
    const block=(x,z,d=0)=>[s*(.311+x),.816-abs(x)*.159+d,z]
    face(m,block,0,1.09,.338,.733,.072,0x393638,2,0,.009,3)
    face(m,block,0,1.089,.211,.646,.028,0x782d23,13,.022,.008,3)
    for(const x of [-.08,-.053,.052,.079])strip(m,[.807,1.361],(z,t)=>block(x+t,z,.039),.009,steel,2)
    for(let i=0;i<6;i++)m.tube([s*.069,.789,.781+.108*i],[s*.165,.809,.781+.108*i],.034,6,0x9a9992,2)
  }
  m.box(0,.795,1.057,.154,.082,.685,0x252629,2)
}
export function cabin(m,doors,glass,panes){
  screens(m,glass)
  m.box(0,floor+.003,-.197,1.602,.021,1.344,dark,10)
  m.box(0,.464,.441,1.571,.602,.044,0x26221f,11)
  for(const s of sides){
    windows(m,doors[s],glass,panes[s],s)
    doorSkin(doors[s],s)
    bucket(m,s)
    patch(m,[back,.425,.508],[0,1],(z,v)=>[s*.781,blend(floor,form(z).r,v),z],black,11,.71)
    const anchor=pane(s,.393,.806,-.039)
    const reel=[s*.689,.283,.178]
    m.tube(anchor,reel,.021,5,rubber,10)
    m.ellipsoid(anchor,[.019,.044,.03],8,4,black,10)
    m.box(s*.126,.316,.028,.05,.083,.051,rubber,10)
    m.box(s*.126,.356,.028,.044,.012,.043,0xba3419,13)
  }
  dash(m)
  engine(m)
}
