// TITAN • Solara Bay | Character atelier
// Rig coordinates in metres, +Y up, -Z forward. Pose matrices transform each
// bone directly from part space into character space. No inverse bind required.
import {transform, apply, ease, clamp, shade} from '../core/math.js'

const {sin, cos, PI, sqrt, abs, max, min, floor} = Math
const TAU=2*PI, ink=0x17203a, cream=0xffefcf, chrome=0xcad3dc, black=0x111932
const shoulder=.521, hip=.094, thigh=.432, shin=.429, arm=.301, forearm=.259
const sides=[-1,1]
const courier=(label,accent,skin,hair,cut,female,denim,trim,flash,lens)=>({
  label,tint:0xffffff,accent,skin,hair,cut,female,denim,trim,flash,lens,role:'courier',hero:true
})
const passer=(role,label,accent,skin,hair,cut,female,denim,trim,flash,lens=0)=>({
  role,label,tint:0xffffff,accent,skin,hair,cut,female,denim,trim,flash,lens,hero:false
})

// Send style.accent as the secondary instance colour (material 12).
export const STYLES=[
  courier('Kai',   0xf8462d,0xc9825e,0x231e33,'sweep',false,0x213049,cream,   0x22cfbf,0x1e5467),
  courier('Nova',  0x0cacac,0x9a5945,0x231b2b,'tail',true, 0x242639,0xffefd7,0xff773f,0x552c4b),
  courier('Rio',   0x563a9e,0x713d31,0x141726,'fade',false,0x131e33,0xf6bd45,0xf25a50,0x8a443e),
  courier('Ayla',  0xf7ebd2,0xe3a17b,0x893930,'bob',true, 0x2d3e61,0xe93951,0xef8833,0x332f5e),
  passer('patrol','Patrouille',0x2c4979,0xa5654a,0x261d25,'cap',false,0x182b48,0xffcc66,0x8aace0,0x232844),
  passer('tourist','Strandgast',0xff9767,0xe0a47c,0x583339,'cap',false,0x355975,0x237172,0xffdbc1),
  passer('runner','Hardloper',0x40b8a4,0x7d4638,0x191728,'tail',true,0x21223d,0xeee7d4,0xe84b60,0x3f274c),
  passer('office','Forens',0x477091,0xd78e61,0x252031,'sweep',false,0x2c374d,cream,0xe26345),
  passer('worker','Havenwerker',0xe97623,0x804d3f,0x2a1c24,'helmet',false,0x2b3850,0xffcd6e,0xe6eac0),
  passer('tourist','Surfer',0x4787cf,0xbd7159,0xd68b51,'bob',true,0xeee4cb,0xeabe78,0xff8865,0x2e344b),
  passer('runner','Atleet',0xf3da54,0x9b6246,0x26202e,'fade',false,0x272d43,0x3f4355,0xde4a4b),
  passer('office','Reiziger',0x9c3e62,0x904c40,0x181625,'bob',true,0x303047,0xfae8c6,0xe3bb8c),
  passer('casual','Wandelaar',0xecd297,0xb27558,0xdbc2ac,'sweep',false,0x44404b,0x863b45,0x8ca895,0x353048),
  passer('casual','Student',0xc54972,0xcc8f74,0x4c2634,'tail',true,0x44597e,cream,0xf87959),
]

const circle=n=>Array.from({length:n},(_,i)=>[sin((i+.5)*TAU/n),-cos((i+.5)*TAU/n)])
const limb=circle(9), round=circle(8), rough=circle(5), far=circle(4)
const trunk=[[-.58,-1],[.58,-1],[.92,-.74],[1,-.1],[.94,.69],[.62,1],[-.62,1],[-.94,.69],[-1,-.1],[-.92,-.74]]
const sole=[[-.54,-1],[.54,-1],[.96,-.84],[1,-.38],[.74,.22],[.8,.78],[.56,1],[-.56,1],[-.8,.78],[-.74,.22],[-1,-.38],[-.96,-.84]]
const face=[[-.37,-1],[.37,-1],[.77,-.8],[1,-.2],[.95,.49],[.67,.88],[.19,1],[-.38,.98],[-.81,.78],[-1,.32],[-.96,-.33],[-.74,-.82]]

// Cut a garment with horizontal cross sections. Section entries are
// [height, xRadius, zRadius, zOffset, fabricBelow, matBelow, xOffset].
function loft(m,profile,sections,color,mat=11,caps=3) {
  const count=profile.length
  let prev
  for(let i=0;i<sections.length;i++){
    const [y,rx,rz,z=0,c=color,k=mat,x=0]=sections[i]
    const ring=profile.map(([u,v])=>[u*rx+x,y,v*rz+z])
    if(i>0){
      for(let j=0;j<count;j++){
        const t=(j+1)%count
        m.quad(prev[j],ring[j],ring[t],prev[t],c,k)
      }
    }
    if(i===0&&(caps&1))for(let j=1;j<count-1;j++)m.tri(ring[0],ring[j],ring[j+1],c,k)
    if(i===sections.length-1&&(caps&2))for(let j=1;j<count-1;j++)m.tri(ring[0],ring[j+1],ring[j],c,k)
    prev=ring
  }
}

// A decal ribbon following a flat (or continuously changing) garment panel.
function band(m,points,width,color,mat=11){
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i]
    m.quad(a,b,[b[0],b[1]+width,b[2]],[a[0],a[1]+width,a[2]],color,mat)
  }
}

function crest(m,s){
  // Horizon Courier insignia: a rising sun between winged arcs.
  const v=(x,y)=>[x,y,.126]
  const tint=s.trim
  for(const d of sides){
    for(let i=0;i<3;i++){
      const left=.023+i*.002, right=.119-i*.017
      const y=.368-i*.023
      m.quad(v(left*d,y),v(right*d,y+.021),v((right-.011)*d,y+.006),v(left*d,y-.012),tint)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*PI/8,b=(i+1)*PI/8
    m.tri(v(0,.381),v(.06*cos(a),.381+.055*sin(a)),v(.06*cos(b),.381+.055*sin(b)),tint)
  }
  m.quad(v(-.017,.371),v(.017,.371),v(.017,.318),v(-.017,.318),s.flash)
  m.tri(v(-.017,.318),v(.017,.318),v(0,.293),s.flash)
}

function jacket(m,s) {
  const f=s.female, w=f ? .914 : 1, x=f ? .152 : .171
  const W=0xffffff, h=s.hero, sport=s.role==='runner', patrol=s.role==='patrol'
  const stripe=h&&s.cut!=='bob'
  // The tucked undershirt closes the waist even at a deep racing lean.
  loft(m,trunk,[[.012,x-.022,.092],[.108,x-.006,.103]],ink,11,0)
  const sections=[
    [.081,x,.107,0,ink,11],
    [.099,x+.003,.109,0,ink,11],
    [.106,x+.003,.109,0,h ? s.trim : ink,11],
    [.12,x+.003,.109,0,ink,11],
    [.144,x+.016,.118],
    [.19,x+.01,.112],
    [.253,x+.012,.112],
    [.318,.205*w,.125,-.004],
    [.405,.219*w,f ? .15 : .136,f ? -.029 : -.015],
    [.475,.225*w,.126,-.005],
    [.542,.216*w,.106,-.001,stripe ? s.trim : W,stripe ? 11 : 12],
    [.58,.18*w,.085],
    [.602,.092,.076]
  ]
  loft(m,trunk,sections,W,12)
  // Follow the centre fabric panels so patches never hover over the fabric.
  const patch=(d,x0,x1,y0,y1,color,mat=11)=>{
    for(let i=1;i<sections.length;i++){
      const [a,,ar,az=0]=sections[i-1],[b,,br,bz=0]=sections[i]
      const low=max(y0,a),high=min(y1,b)
      if(high<=low)continue
      const depth=y=>az+d*(ar+.003)+((br-ar)*d+bz-az)*(y-a)/(b-a)
      m.quad([x0,low,depth(low)],[x1,low,depth(low)],[x1,high,depth(high)],[x0,high,depth(high)],color,mat)
    }
  }
  // chest: center placket follows the actual convexity of the jacket
  const zip=[ [.118,-.113],[.145,-.122],[.19,-.116],[.253,-.116],[.318,-.133],
    [.405,f ? -.183 : -.155],[.475,-.135],[.542,-.111],[.58,-.089],[.602,-.081] ]
  if(!sport && s.role!=='casual'){
    const half=s.role==='office' ? .043 : .009
    for(let i=1;i<zip.length;i++){
      const [y,z]=zip[i-1],[u,v]=zip[i]
      m.quad([-half,y,z],[half,y,z],[half,u,v],[-half,u,v],s.role==='office' ? s.trim : ink,11)
      if(h)m.quad([-.002,y,z-.001],[.002,y,z-.001],[.002,u,v-.001],[-.002,u,v-.001],chrome,2)
    }
  }
  loft(m,round,[[.561,.069,.069],[.672,.063,.065,-.014]],s.skin,0,0)
  if(h) {
    // Knit collar, shoulder yoke, a patch and pockets.
    loft(m,trunk,[
      [.569,.098,.088],[.6,.105,.094],[.61,.107,.095],
      [.617,.107,.095,0,s.trim],[.626,.106,.094]
    ],ink,11,0)
    m.box(.001,.543,-.12,.011,.036,.009,chrome,2,-.33)
    m.box(.001,.529,-.126,.019,.016,.009,s.flash,11,-.33)
    for(const d of sides) {
      m.tube([.106*d,.26,-.12],[.077*d,.18,-.122],.007,5,ink,11)
      m.tube([.113*d,.26,-.119],[.083*d,.18,-.121],.003,5,s.trim,11)
      m.tube([.053*d,.617,-.09],[.153*w*d,.55,-.105],.008,5,ink,11)
      m.tube([.138*w*d,.536,.10],[.056*d,.618,.089],.007,5,ink,11)
    }
    band(m,[[-.105,.438,f ? -.165 : -.148],[-.055,.438,f ? -.165 : -.148]],.016,s.trim)
    m.quad([-.104,.433,f ? -.167 : -.15],[-.055,.433,f ? -.167 : -.15],[-.077,.416,f ? -.179 : -.154],[-.098,.416,f ? -.179 : -.154],s.flash)
    // Double speedline, front and back.
    for(const d of sides)patch(d,-.117*w,.117*w,.458,.467,s.flash)
    if(s.cut==='bob'){
      // Parallel rally stripes wrap the shoulder yoke without covering the zip.
      for(const d of sides){
        patch(d,.022,.064,.475,.578,s.trim)
        patch(d,.072,.089,.475,.578,s.flash)
        patch(d,-.089,-.072,.475,.578,s.flash)
        patch(d,-.064,-.022,.475,.578,s.trim)
      }
    }
    crest(m,s)
  } else if(s.role==='worker'){
    for(const d of sides){
      for(const y of [.268,.407])patch(d,-.104,.104,y,y+.046,s.flash)
      for(const k of sides)patch(d,k*.052,k*.094,.454,.57,s.flash)
    }
  } else if(patrol){
    for(const d of sides)m.box(d*.084,.379,-.152,.073,.064,.013,0x233359,11,.24)
    m.ellipsoid([.086,.452,-.146],[.023,.031,.009],6,3,s.trim,2)
    m.box(-.175,.5,-.106,.054,.084,.045,black,10)
    m.tube([-.175,.5,-.116],[-.175,.6,-.116],.004,4,black,10)
    band(m,[[-.107,.369,.126],[.107,.369,.126]],.067,ink)
    for(let i=-2;i<=2;i++)m.box(i*.036,.401,.128,.021,.033,.003,s.trim)
  } else if(s.role==='office'){
    m.quad([-.03,.535,-.116],[.03,.535,-.116],[.02,.405,f ? -.186 : -.157],[-.02,.405,f ? -.186 : -.157],s.flash)
    m.tri([-.02,.405,f ? -.186 : -.157],[.02,.405,f ? -.186 : -.157],[0,.305,-.143],s.flash)
    for(const d of sides){
      m.tri([.053*d,.556,-.107],[.112*d,.507,-.122],[.046*d,.404,f ? -.184 : -.156],s.denim)
    }
  } else if(s.role==='tourist'){
    // Small asymmetrical sunbursts on a loose resort shirt.
    for(let i=0;i<6;i++)for(const d of sides){
      const x=d*(.048+(i%2)*.037)
      const [y,z]=zip[2+i]
      for(const a of [-1,1]){
        const v=a>0 ? (i===0 ? .116 : .125) : z-.004
        m.tri([x-.018,y-.003,v],[x+.019,y+.006,v],[x,y+.025,v],i%2 ? s.trim : s.flash)
      }
    }
  } else {
    for(const d of sides)patch(d,-.107*w,.107*w,.388,.429,s.trim)
  }
}

function hips(m,s) {
  const f=s.female, h=s.hero||s.role==='patrol'
  const w=f ? .178 : .187
  loft(m,trunk,[
    [-.073,w-.034,.077,.016,shade(s.denim,.78)],
    [-.03,w,.106,.015],[.018,w+.004,.119,.012],
    [.077,w-.012,.116,.012],[.099,w-.019,.11,0,ink]
  ],s.denim)
  if(h){
    loft(m,trunk,[[.038,w+.005,.123,.011],[.082,w,.124,.009]],0x131d31,10)
    for(const d of sides){
      m.box(.086*d,.06,-.116,.016,.053,.011,shade(s.denim,1.35),11)
      m.box(.093*d,.056,.136,.018,.059,.012,shade(s.denim,1.35),11)
    }
    m.box(0,.057,-.122,.069,.042,.016,chrome,2)
    m.box(0,.057,-.132,.044,.023,.009,ink)
    // The asymmetric dispatch pouch stays on the hip as the torso twists.
    const y=.031
    m.box(.076,y,.15,.167,.118,.049,ink,10,0,.068,.12)
    m.box(.071,y+.015,.175,.164,.081,.017,0x3f4b60,11,0,.068,.12)
    m.box(.073,y+.038,.187,.135,.009,.009,s.flash,11,0,.068,.12)
    for(const x of [.03,.116]){
      m.box(x,y-.009,.186,.018,.076,.011,0x1b2539,10,0,.068,.12)
      m.box(x,y-.016,.194,.024,.021,.009,chrome,2)
    }
    m.box(-.159,.036,.103,.071,.091,.068,ink,10,0,-.52)
    m.box(-.167,.067,.117,.072,.014,.065,s.trim,11,0,-.52)
  }
}

function head(m,s){
  const skin=s.skin, hair=s.hair, f=s.female, w=f ? .937 : 1
  const older=s.role==='casual'&&!f
  const broad=s.role==='worker'||s.cut==='fade'
  const jaw=s.role==='patrol' ? 1.09 : broad ? 1.075 : f ? .925 : 1
  const lip=f ? s.cut==='bob' ? 0x9a3644 : 0x752d39 : shade(skin,.76)
  let beard=skin
  if(s.cut==='fade'&&s.hero)beard=shade(skin,.68)
  if(s.role==='patrol')beard=shade(skin,.82)
  if(s.role==='worker')beard=shade(hair,1.43)
  if(older)beard=shade(hair,.82)
  loft(m,face,[
    [-.022,.031*jaw,.038,-.049,shade(beard,.8)],
    [-.013,.051*jaw,.059,-.039,shade(beard,.86)],
    [.017,.071*jaw,.073,-.026,shade(beard,.94)],
    [.047,.078*w,.086,-.013,beard],
    [.075,.084*w,.093,-.006],
    [.098,.085*w,.094,-.002],
    [.117,.085*w,.097,-.003],
    [.149,.082*w,.09,-.002],
    [.18,.067*w,.071,.001],[.196,.03,.044,.002]
  ],skin,0)
  // Nose bridge and angled cheek planes meet beneath the glasses.
  const bridge=broad ? .006 : f ? .0035 : .004
  const base=broad ? .018 : f ? .013 : .015, tip=f ? -.115 : older ? -.124 : -.118
  const a=[0,.093,-.097],b=[-bridge,.054,tip],c=[-base,.048,-.0987]
  const u=[bridge,.054,tip],v=[base,.048,-.0987]
  m.tri(a,b,c,skin);m.tri(a,u,b,skin);m.tri(a,v,u,skin)
  m.quad(c,b,u,v,shade(skin,.78))
  // A low-relief smile. Span the crease and lower lip separately.
  const pm=(x,y)=>[x,y,-.101+.06*abs(x)]
  const smile=s.role==='patrol' ? .021 : s.role==='tourist' ? .028 : .025
  for(const k of sides){
    m.quad(pm(.025*k,smile),pm(.009*k,.025),pm(0,.024),pm(.009*k,.022),lip)
    m.quad(pm(0,.024),pm(.009*k,.022),pm(.009*k,.02),pm(0,.021),shade(skin,.48))
    m.tri(pm(.009*k,.022),pm(.025*k,smile),pm(.009*k,.02),shade(skin,.48))
    m.quad(pm(0,.021),pm(.013*k,.021),pm(.008*k,.016),pm(0,.016),f ? shade(lip,1.19) : shade(skin,.94))
    if(beard!==skin){
      m.tri([.023*k,.046,-.101],[.061*k,.047,-.086],[.063*k,.065,-.085],beard)
      m.quad([.061*k,.047,-.086],[.079*k,.047,-.031],[.082*k,.075,-.028],[.063*k,.065,-.085],beard)
    }
    if(older||s.role==='worker'){
      m.quad(pm(.001*k,.042),pm(.023*k,.036),pm(.022*k,.028),pm(.002*k,.03),hair)
      m.tri(pm(.023*k,.036),[.034*k,.019,-.098],pm(.022*k,.028),shade(hair,.83))
    }
    if(s.cut==='tail'&&s.role==='casual'){
      for(const [x,y] of [[.038,.066],[.045,.061],[.048,.068],[.053,.063]]){
        m.ellipsoid([x*k,y,-.102+(x-.03)*.474],[.0016,.0015,.0013],4,2,shade(skin,.69))
      }
    }
  }
  for(const k of sides){
    m.ellipsoid([.082*w*k,.069,-.016],[.012,.023,.014],6,4,shade(skin,.92))
    if(f)m.ellipsoid([.085*w*k,.048,-.018],[.006,.007,.006],5,3,s.trim,2)
    if(s.lens){
      // Low, square-cut aviators with a wraparound temple.
      const pane=(size,depth,color,mat)=>{
        const poly=[[-.034,.018],[-.026,.025],[.027,.023],[.037,.018],[.032,-.011],[.015,-.024],[-.013,-.025],[-.029,-.016]]
        const points=poly.map(([x,y])=>[k*(.043+x*size),.088+y*size,depth+.2*x*size+.06*y])
        for(let i=1;i<points.length-1;i++)m.tri(points[0],points[i],points[i+1],color,mat)
      }
      pane(1.11,-.109,black,10);pane(.96,-.111,s.lens,3)
      m.tube([.071*k,.098,-.103],[.088*w*k,.09,-.005],.004,4,black,10)
      m.tube([.071*k,.098,-.104],[.083*w*k,.093,-.076],.0047,4,s.trim,2)
      m.tri([.023*k,.106,-.117],[.05*k,.106,-.111],[.039*k,.102,-.114],chrome,2)
    }else{
      // Curved brow and almond eyelids follow the two front cheek planes.
      const p=(x,y,z=0)=>[k*x*w,y,-.101+max(0,x-.03)*.474+z]
      const white=0xffedd7, line=shade(hair,.8)
      m.quad(p(.012,.083),p(.022,.089),p(.03,.09),p(.03,.079),white)
      m.tri(p(.012,.083),p(.03,.079),p(.02,.080),white)
      m.quad(p(.03,.09),p(.045,.088),p(.053,.085),p(.03,.079),white)
      m.tri(p(.053,.085),p(.04,.079),p(.03,.079),white)
      m.ellipsoid(p(.03,.084,-.0012),[.0065,.0063,.0029],8,4,0x242033)
      m.ellipsoid(p(.029,.086,-.004),[.0016,.0016,.0006],4,2,cream,2)
      const eyelid=[[.012,.083],[.023,.089],[.03,.09],[.045,.088],[.053,.085]]
      for(let j=1;j<eyelid.length;j++){
        const [x,y]=eyelid[j-1],[u,v]=eyelid[j]
        m.quad(p(x,y,-.002),p(x,y+.002,-.002),p(u,v+.002,-.002),p(u,v,-.002),line)
      }
      if(f)m.tri(p(.045,.088),p(.058,.09),p(.052,.085),line)
      m.quad(p(.012,.099),p(.011,.105),p(.032,.109),p(.032,.103),hair)
      m.tri(p(.032,.103),p(.032,.109),p(.059,.102),hair)
    }
  }
  if(s.lens)m.tube([-.011,.091,-.117],[.011,.091,-.117],.0025,4,chrome,2)
  const hLight=shade(hair,1.42),hDark=shade(hair,.80)
  // A shaped nape runs up behind the skull. The rear silhouette is visible
  // for most of the game so it's given the same detail as the profile.
  loft(m,face,[
    [.014,.048,.045,.041], [.051,.079,.077,.025],
    [.091,.087,.082,.022], [.137,.09,.089,.017],
    [.178,.073,.086,.009],[.199,.045,.05,.01]
  ],hair,0)
  const crop=s.cut==='cap'||s.cut==='helmet'
  for(const k of sides){
    m.tube([.073*w*k,.066,-.049],[.071*w*k,crop ? .108 : .138,-.039],.011,5,hair,0,crop ? .017 : .026)
  }
  const lock=(a,b,r,t,c)=>m.tube(a,b,r,6,c,0,t)
  if(s.cut==='sweep'){
    loft(m,face,[
      [.132,.089,.108,-.004],[.173,.095,.123,.002,hDark],
      [.197,.088,.109,.009],[.217,.067,.079,.011,hLight,0,-.013]
    ],hair,0)
    for(let i=-2;i<=2;i++){
      const x=i*.032, y=.189-.006*i*i
      lock([x+.019,y-.028,-.092],[x-.026,y+.015,-.013],.027,.042,i===1 ? hLight : hair)
      lock([x-.026,y+.015,-.013],[x-.032,y-.019,.095],.042,.009,i===1 ? hLight : hair)
      lock([x,.142,.08],[x-.019,.087+(i%2)*.012,.121-.006*i*i],.026,.003,hDark)
    }
    lock([.051,.174,-.086],[.022,.112,-.104],.027,0,hair)
    lock([-.026,.184,-.079],[-.083,.095,-.071],.04,.002,hLight)
  }else if(s.cut==='tail'){
    m.ellipsoid([0,.156,.011],[.097,.064,.117],10,5,hair)
    for(const k of sides){
      lock([.03*k,.171,-.061],[.079*k,.077,-.064],.044,.003,hair)
      lock([.044*k,.161,-.066],[.058*k,.104,-.098],.017,0,hLight)
    }
    lock([0,.151,.078],[.018,.182,.137],.045,.04,hair)
    lock([.014,.174,.123],[.019,.185,.148],.04,.041,s.flash)
    lock([.019,.185,.148],[.028,.138,.213],.04,.055,hair)
    lock([.028,.138,.213],[.021,.025,.25],.055,.046,hair)
    lock([.021,.025,.25],[-.036,-.104,.275],.046,0,hDark)
    lock([.044,.141,.201],[.07,-.069,.237],.032,0,hLight)
    lock([.005,.147,.206],[-.051,-.063,.249],.029,0,hDark)
  }else if(s.cut==='fade'){
    loft(m,face,[
      [.125,.088,.106,-.006],[.163,.095,.114,-.01,hDark],
      [.203,.096,.117,-.004],[.224,.076,.099,-.005,hLight]
    ],hair,0)
    for(let i=0;i<12;i++){
      const t=TAU*i/12
      m.ellipsoid([sin(t)*.075,.20+.008*(i%2),cos(t)*.092-.007],[.03,.024,.032],5,3,i%4===0 ? hLight : hair)
    }
    for(const k of sides)m.tube([.09*k,.113,-.022],[.084*k,.135,.048],.002,4,hLight)
  }else if(s.cut==='bob'){
    loft(m,face,[
      [-.016,.098,.052,.09],[.023,.106,.066,.056],
      [.102,.101,.084,.032],[.161,.096,.115,.008],[.207,.065,.09,.003]
    ],hair,0)
    m.ellipsoid([0,.175,-.009],[.09,.043,.104],10,4,hair)
    for(const k of sides){
      lock([.069*k,.154,-.053],[.092*k,.052,-.04],.035,.029,hair)
      lock([.092*k,.052,-.04],[.099*k,-.05,-.067],.028,.005,hLight)
      lock([.038*k,.172,-.075],[.061*k,.109,-.096],.031,0,hair)
      lock([.049*k,.107,.079],[.066*k,-.028,.138],.037,0,hLight)
    }
    lock([-.022,.179,-.094],[.04,.121,-.111],.031,.003,hLight)
  }else{
    const hat=s.role==='patrol' ? ink : s.trim
    loft(m,face,[[.114,.094,.111],[.133,.096,.114],[.185,.089,.108],[.212,.055,.064]],hat)
    m.ellipsoid([0,.12,-.097],[.087,.009,.085],9,3,hat,11,.13)
    if(s.role==='patrol'){
      loft(m,face,[[.129,.097,.115],[.136,.097,.115]],s.trim,2,0)
      m.ellipsoid([0,.162,-.111],[.02,.024,.007],5,3,s.trim,2)
    }else if(s.cut==='helmet'){
      loft(m,face,[[.114,.112,.129],[.122,.115,.133],[.129,.098,.116]],hat)
      m.box(0,.204,0,.021,.025,.134,hat)
    }else m.box(0,.162,-.113,.047,.03,.006,s.flash)
  }
}

function upperArm(m,s,d){
  const bare=s.role==='runner'||s.role==='casual'||s.role==='tourist'||s.role==='patrol'
  let r=s.female ? .90 : 1
  if(bare){
    loft(m,round,[
      [-arm-.03,.042*r,.041*r,.003],
      [-arm+.02,.048*r,.05*r,.003],
      [-.194,.058*r,.061*r],
      [-.129,.071*r,.072*r],
      [-.064,.063*r,.066*r],
      [.018,.062*r,.063*r],[.048,.027,.039,0,s.skin,0,-.038*d]
    ],s.skin,0)
    if(s.role!=='runner')loft(m,round,[
      [-.202,.074*r,.075*r],[-.19,.075*r,.076*r,0,s.trim,11],
      [-.134,.076*r,.077*r],[-.031,.088*r,.079*r],
      [.021,.079*r,.077*r],[.05,.049*r,.057*r,0,0xffffff,12,-.034*d]
    ],0xffffff,12)
  }else{
    const panel=s.hero||s.role==='worker'
    const insert=s.cut==='fade' ? ink : s.trim
    loft(m,limb,[
      [-arm-.044,.036*r,.04*r],[-arm-.012,.058*r,.061*r],
      [-.261,.065*r,.072*r],[-.224,.073*r,.075*r,.006],
      [-.213,.068*r,.07*r],[-.133,.079*r,.078*r],
      [-.124,.079*r,.078*r,0,panel ? s.flash : 0xffffff,panel ? 11 : 12],[-.106,.08*r,.078*r],
      [-.066,.084*r,.079*r,0,panel ? s.trim : 0xffffff,panel ? 11 : 12],[-.029,.087*r,.081*r],
      [.016,.081*r,.079*r,0,panel ? insert : 0xffffff,panel ? 11 : 12],
      [.039,.067*r,.068*r,0,0xffffff,12,-.018*d],
      [.051,.041*r,.048*r,0,0xffffff,12,-.046*d]
    ],0xffffff,12)
    if(d===-1&&s.hero){
      m.box(-.072*r,-.177,.001,.019,.064,.077,ink,11)
      for(let i=0;i<3;i++)m.box(-.082*r,-.177,.017*(i-1),.004,.032,.011,i===0 ? s.flash : s.trim,11,.29)
    }
  }
}

function lowerArm(m,s,d){
  const bare=s.role==='runner'||s.role==='casual'||s.role==='tourist'||s.role==='patrol'
  const r=s.female ? .897 : 1
  if(bare){
    loft(m,round,[
      [-forearm-.013,.03*r,.037*r],
      [-.183,.038*r,.042*r],
      [-.075,.052*r,.057*r],
      [-.03,.054*r,.056*r],[.018,.043*r,.044*r],[.036,.022,.031]
    ],s.skin,0)
  }else{
    loft(m,round,[
      [-forearm-.006,.039*r,.042*r,0,ink,11],
      [-.231,.043*r,.044*r,0,ink,11],
      [-.22,.046*r,.045*r,0,s.trim,11],
      [-.202,.048*r,.048*r,0,ink,11],
      [-.182,.062*r,.062*r],[-.146,.057*r,.06*r],
      [-.101,.065*r,.069*r],[-.081,.061*r,.068*r],
      [-.051,.071*r,.07*r],[.001,.062*r,.065*r],
      [.029,.038*r,.039*r]
    ],0xffffff,12)
  }
  if(d===-1&&(s.hero||s.role==='runner')){
    loft(m,round,[[ -.25,.047*r,.049*r],[-.22,.048*r,.05*r]],black,10,0)
    m.box(-.047*r,-.234,0,.018,.046,.048,chrome,2)
    m.box(-.058*r,-.234,0,.008,.037,.039,0x151f38,10)
    m.box(-.063*r,-.234,0,.004,.023,.028,s.flash,4)
  }
}

function hand(m,s,d){
  const glove=s.hero||s.role==='worker'
  const col=glove ? ink : s.skin
  loft(m,round,[
    [-.098,.024,.034],[-.077,.032,.045],[-.04,.035,.047],
    [-.009,.031,.038],[.018,.028,.034]
  ],col,glove ? 10 : 0)
  if(s.hero){
    m.box(.03*d,-.061,-.006,.009,.033,.052,0x47566c,10)
    m.box(.036*d,-.061,-.006,.003,.009,.041,s.flash,11)
  }
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.021
    m.tube([.012*d,-.077,z],[.009*d,-.121+.007*abs(i-1),z],.012,5,col,0,.011)
    m.tube([.009*d,-.118+.006*abs(i-1),z],[-.026*d,-.129+.008*abs(i-1),z-.002],.011,5,s.skin,0,.009)
  }
  m.tube([-.016*d,-.033,-.027],[-.036*d,-.079,-.04],.021,5,col,0,.017)
  m.tube([-.036*d,-.073,-.04],[-.037*d,-.1,-.027],.017,5,s.skin,0,.012)
}

function upperLeg(m,s,d){
  const n=s.denim,r=s.female ? .94 : 1
  const shorts=s.role==='runner'||s.role==='tourist'
  if(shorts){
    loft(m,round,[
      [-thigh-.049,.043,.046],[-thigh,.059,.067,-.004],
      [-.356,.061*r,.068*r,.003],[-.293,.072*r,.078*r],
      [-.157,.092*r,.097*r],[-.053,.091*r,.098*r]
    ],s.skin,0)
    const hem=s.role==='runner' ? -.169 : -.32
    loft(m,round,[
      [hem,.098*r,.099*r],[hem+.021,.098*r,.1*r,0,s.trim],
      [hem+.083,.101*r,.104*r],[-.049,.101*r,.111*r], [.016,.094*r,.099*r]
    ],n)
  }else{
    loft(m,limb,[
      [-thigh-.059,.024*r,.024*r],[-thigh-.042,.049*r,.052*r],[-thigh-.021,.064*r,.068*r],
      [-.394,.067*r,.076*r,-.008],[-.365,.065*r,.074*r,-.004],
      [-.34,.073*r,.074*r,.002],[-.315,.07*r,.074*r],
      [-.246,.077*r,.086*r],[-.137,.093*r,.111*r,-.005],
      [-.067,.099*r,.114*r],[-.004,.095*r,.109*r,.006],
      [.062,.077*r,.086*r,.002]
    ],n)
    const seam=s.role==='patrol' ? s.trim : shade(n,1.42)
    m.tube([.097*d*r,-.06,.02],[.068*d*r,-.355,.015],.0035,4,seam,11)
    if(s.hero){
      const x=.091*r*d
      m.box(x,-.171,.008,.026,.13,.114,shade(n,1.14),11,0,0,-.117*d)
      m.box(x*1.14,-.132,.008,.012,.043,.118,shade(n,1.3),11,0,0,-.117*d)
      m.box(x*1.22,-.15,.027,.008,.015,.029,s.flash,11)
    }
  }
}

function lowerLeg(m,s,d){
  const shorts=s.role==='runner'||s.role==='tourist'
  const n=shorts ? s.skin : s.denim, r=s.female ? .937 : 1
  const w=shorts ? .041 : .053
  loft(m,limb,[
    [-shin-.006,w*r,.052*r],[-.294,w*r,.053*r,.006],
    [-.215,.058*r,.068*r,.012],[-.151,.066*r,.077*r,.019],
    [-.101,.066*r,.076*r,.019],[-.047,.062*r,.065*r,.004],
    [.006,.061*r,.066*r,-.003],[.034,.049,.054]
  ],n,shorts ? 0 : 11)
  const cuff=shorts ? cream : shade(n,1.25)
  loft(m,round,[
    [-.414,.058*r,.058*r],[-.373,.062*r,.064*r],
    [-.362,.063*r,.065*r,0,shorts ? s.flash : shade(n,.86)],
    [-.337,.065*r,.068*r]
  ],cuff)
  if(!shorts){
    m.tube([.061*r*d,-.04,.01],[.067*r*d,-.16,.02],.0035,4,shade(n,1.45),11)
    m.tube([.067*r*d,-.16,.02],[.052*r*d,-.342,.009],.0035,4,shade(n,1.45),11)
  }
}

function trainingShoe(m,s){
  const color=s.role==='office' ? 0x332732 : s.role==='patrol' ? black : cream
  const stripe=s.hero ? 0xffffff : s.flash
  loft(m,sole,[
    [-.081,.059,.133,-.061,black,10],
    [-.072,.062,.137,-.061,ink,10],
    [-.05,.062,.138,-.061,color,10],
    [-.042,.061,.137,-.061,stripe,s.hero ? 12 : 11],
    [-.022,.059,.13,-.056,color],
    [-.007,.056,.113,-.04,color],
    [.004,.061,.078,-.01,color],
    [.037,.061,.067,-.004,color],
    [.062,.057,.063,-.004,ink]
  ],color)
  for(const d of sides){
    m.quad([d*.054,-.032,-.004],[d*.056,.03,-.053],
      [d*.058,.029,-.021],[d*.055,-.033,.023],stripe,s.hero ? 12 : 11)
    m.tri([d*.055,-.036,-.006],[d*.062,-.036,-.089],[d*.058,-.017,-.062],ink)
  }
  m.box(0,.036,.063,.029,.066,.013,s.flash,11,.05)
  m.box(0,.015,-.077,.058,.099,.009,ink,11,-.61)
  for(let i=0;i<4;i++)m.tube([-.029,-.008+i*.014,-.106+i*.009],[.029,-.008+i*.014,-.106+i*.009],.0036,4,color,11)
  if(s.hero){
    for(let i=0;i<7;i++){
      const z=-.174+.034*i, r=i<3 ? .043 : .033
      m.quad([-r,-.082,z-.004],[r,-.082,z+.004],[r,-.082,z+.016],[-r,-.082,z+.008],i===3 ? s.flash : 0x39435c,10)
    }
  }
}

const width=s=>s.female ? .19 : .211
const label=d=>d===1 ? 'R' : 'L'

// Eleven animated segments for the middle distance. Hands, pelvis and head
// are baked into their neighbours. Both feet still articulate on the ground.
function medium(add,s){
  const body=add('body'),w=width(s)
  const bare=s.role==='tourist'||s.role==='runner'
  const shortSleeves=bare||s.role==='patrol'||s.role==='casual'
  const h=s.hero
  loft(body,round,[
    [-.073,.15,.096,0,s.denim,11],
    [.102,.178,.117,0,s.denim,11],[.145,.192,.13],
    [.253,.184,.128],[.422,w*1.12,.148],
    [.462,w*1.12,.138,0,s.trim,11],
    [.539,w*1.05,.117],[.591,.107,.079]
  ],0xffffff,12)
  loft(body,rough,[[.558,.068,.07],[.663,.067,.067,-.018]],s.skin,0,0)
  loft(body,round,[
    [.61,.071,.074,-.039],[.689,.089,.104,-.03],[.765,.093,.106,-.025],
    [.837,.093,.102,-.017,s.cut==='helmet' ? s.trim : s.hair],[.86,.058,.064,-.016,s.hair]
  ],s.skin,0)
  // Give the back of the head a proper hairline instead of a flat cap.
  body.quad([-.075,.665,.049],[.075,.665,.049],[.085,.765,.068],[-.085,.765,.068],s.hair)
  body.quad([-.055,.663,.071],[.055,.663,.071],[.063,.767,.076],[-.063,.767,.076],s.hair)
  if(s.lens)body.quad([-.077,.691,-.131],[.077,.691,-.131],[.071,.743,-.133],[-.071,.743,-.133],s.lens,3)
  if(s.cut==='tail')body.tube([0,.785,.069],[.018,.609,.216],.059,4,s.hair,0,.022)
  if(s.cut==='bob')body.box(0,.706,.056,.165,.211,.087,s.hair)
  if(h){
    for(const d of sides)body.tri([0,.272,.144],[.112*d,.391,.145],[0,.398,.146],s.trim)
  }
  if(s.cut==='cap'||s.cut==='helmet')body.box(0,.751,-.1,.171,.021,.18,s.trim,11,.07)
  for(const d of sides){
    const l=label(d)
    loft(add('arm'+l),rough,[
      [-.332,.05,.058],[-.162,.078,.079,0,shortSleeves ? s.skin : 0xffffff,shortSleeves ? 0 : 12],
      [-.036,.092,.087,0,h ? s.trim : 0xffffff,h ? 11 : 12],[.052,.072,.077,0,0xffffff,12,-.031*d]
    ],0xffffff,12)
    loft(add('fore'+l),rough,[
      [-.382,.033,.043],[-.259,.038,.044,0,s.skin,0],
      [-.103,.057,.063],[.028,.063,.066]
    ],shortSleeves ? s.skin : 0xffffff,shortSleeves ? 0 : 12)
    loft(add('thigh'+l),rough,[
      [-.485,.065,.067],[-.19,.095,.104,0,bare ? s.skin : s.denim,bare ? 0 : 11],[.043,.105,.118]
    ],s.denim)
    const leg=add('shin'+l)
    loft(leg,rough,[
      [-.437,.055,.057],[-.156,.073,.085,.014],[.031,.066,.077]
    ],bare ? s.skin : s.denim,bare ? 0 : 11)
    loft(add('foot'+l),far,[
      [-.081,.081,.1881,-.061],[-.018,.082,.182,-.056],[.024,.067,.083]
    ],s.role==='patrol' ? ink : cream)
  }
}

// A single, closed silhouette at the far LOD. Feet carry a small static step.
function distant(m,s){
  const w=width(s)*1.24
  loft(m,far,[[.836,.202,.152],[1.028,.22,.16,0,s.denim,11],[1.423,w,.187],[1.511,w*.75,.132]],0xffffff,12)
  loft(m,far,[[1.484,.099,.115,-.024],[1.638,.125,.14,-.026],[1.755,.115,.123,0,s.hair]],s.skin,0)
  for(const d of sides){
    const x=width(s)*d
    loft(m,far,[
      [.796,.064,.066,-.103*d,s.skin,0,1.25*x],[1.134,.087,.09,-.029*d,0xffffff,12,1.22*x],
      [1.459,.099,.098,0,0xffffff,12,x]
    ],0xffffff,12)
    loft(m,far,[
      [.012,.081,.109,.138*d-.02,ink,11,.12*d],
      [.459,.087,.102,.069*d,s.denim,11,.1*d],[.939,.136,.128,0,s.denim,11,.093*d]
    ],s.denim)
  }
}

export function person(m,style=0,lod=0){
  const s=STYLES[style]||STYLES[0],parts=[]
  function add(id){
    const mesh=m.child()
    parts.push({id,mesh})
    return mesh
  }
  if(lod>=2)distant(add('body'),s)
  else if(lod===1)medium(add,s)
  else{
    hips(add('pelvis'),s)
    jacket(add('body'),s)
    head(add('head'),s)
    for(const d of sides){
      const l=label(d)
      upperArm(add('arm'+l),s,d)
      lowerArm(add('fore'+l),s,d)
      hand(add('hand'+l),s,d)
      upperLeg(add('thigh'+l),s,d)
      lowerLeg(add('shin'+l),s,d)
      trainingShoe(add('foot'+l),s)
    }
  }
  return parts
}

// --- Animation -------------------------------------------------------------
// phase is in radians. A cycle starts at right heel strike.
// The planted foot rolls around its heel and toe as it travels backwards.
// Advance phase by TAU * distance / stride(action, speed).
export function stride(action='walk',speed=1.5) {
  return action==='run'||action==='panic'
    ? clamp(1.25+.32*abs(speed),1.85,3.8)
    : clamp(.84+.29*abs(speed),.78,1.58)
}

function place(out,key,p,x=0,y=0,z=0){
  return out[key]=transform(p[0],p[1],p[2],x,y,z,1,1,1,out[key])
}

// Align -Y to a segment with an independently controllable anatomical yaw.
function link(out,key,a,b,yaw) {
  const m=out[key]||(out[key]=new Float32Array(16))
  const x=cos(yaw),z=-sin(yaw)
  const dx=a[0]-b[0],dy=a[1]-b[1],dz=a[2]-b[2]
  const n=1/(sqrt(dx*dx+dy*dy+dz*dz)||1)
  const ux=dx*n,uy=dy*n,uz=dz*n
  const vx=-z*uy,vy=z*ux-x*uz,vz=x*uy
  const r=1/(sqrt(vx*vx+vy*vy+vz*vz)||1)
  m[0]=(uy*vz-uz*vy)*r;m[1]=(uz*vx-ux*vz)*r;m[2]=(ux*vy-uy*vx)*r;m[3]=0
  m[4]=ux;m[5]=uy;m[6]=uz;m[7]=0
  m[8]=vx*r;m[9]=vy*r;m[10]=vz*r;m[11]=0
  m[12]=a[0];m[13]=a[1];m[14]=a[2];m[15]=1
}

// Two rigid links constrained to a bend plane. The pole steers knees away
// from the bike tank and elbows away from the torso.
function solve(out,key1,key2,a,b,pole,len1,len2,yaw){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  const dist=sqrt(dx*dx+dy*dy+dz*dz)||.001
  const ux=dx/dist,uy=dy/dist,uz=dz/dist
  const along=clamp(.5*(dist+(len1*len1-len2*len2)/dist),-len1,len1)
  const side=sqrt(max(0,len1*len1-along*along))
  const projection=pole[0]*ux+pole[1]*uy+pole[2]*uz
  const px=pole[0]-projection*ux,py=pole[1]-projection*uy,pz=pole[2]-projection*uz
  const v=side/(sqrt(px*px+py*py+pz*pz)||1)
  const joint=[a[0]+ux*along+px*v,a[1]+uy*along+py*v,a[2]+uz*along+pz*v]
  link(out,key1,a,joint,yaw)
  link(out,key2,joint,b,yaw)
}

// Heel roll on landing, metatarsal roll through toe-off and an accelerated
// recovery arc. Angular offsets are folded into the ankle's world height.
function step(d,t,running,speed){
  const length=stride(running ? 'run' : 'walk',speed)
  const contact=running ? min(.38,.914/length) : min(.59,.868/length)
  const reach=length*contact
  const back=running ? .632 : .60
  const landing=running ? .085 : .232, takeoff=running ? -1.03 : -.714
  let z,lift=0,angle
  if(t<contact){
    const u=t/contact
    z=(u+back-1)*reach
    angle=landing*(1-ease(0,.29,u))+takeoff*ease(.62,1,u)
  }else{
    const u=(t-contact)/(1-contact)
    z=(back-ease(0,1,u))*reach+sin(TAU*u)*(running ? .048 : .024)
    const arc=sin(PI*u)
    lift=arc*arc*(running ? .343*(1.55-1.18*u) : .061)
    angle=takeoff+(landing-takeoff)*ease(.245,.895,u)
  }
  // Keep the contact point stationary during heel strike and toe-off.
  const pivot=angle<0 ? -.194 : .072
  z+=pivot*(1-cos(angle))+.081*sin(angle)
  const y=.081*cos(angle)+pivot*sin(angle)+lift
  return {q:[(.097+.012*lift)*d,y,z],angle}
}

function swimmer(out,s,phase,lod) {
  const p=[0,-.139+.018*sin(phase*2),0]
  const body=place(out,'body',p,-1.34,.32*cos(phase),.05*cos(phase))
  if(!lod) {
    place(out,'pelvis',p,-1.427,.16*cos(phase))
    place(out,'head',apply(body,[0,.636,-.02]),-.512,-.42*ease(.13,.96,sin(phase)),.19*cos(phase))
  }
  for(const d of sides){
    const l=label(d),a=phase+(d===-1 ? PI : 0)
    const h=[d*.096,p[1],0]
    const q=place(out,'thigh'+l,h,-1.382+.21*cos(2*phase)*d,-.025*d)
    const r=place(out,'shin'+l,apply(q,[0,-thigh,0]),-1.644+.318*sin(2*phase)*d,-.025*d)
    place(out,'foot'+l,apply(r,[0,-shin,0]),-2.782+.227*sin(2*phase)*d)
    const bend=-sin(a),upper=PI*.5-a
    const base=apply(body,[width(s)*d,shoulder,0])
    const bicep=place(out,'arm'+l,base,upper,-d*.13,d*(.16+.63*bend*bend))
    const lower=upper+.266*min(0,bend)+1.287*max(0,bend)
    const fore=place(out,'fore'+l,apply(bicep,[0,-arm,0]),lower,d*.166,-d*.051)
    if(!lod)place(out,'hand'+l,apply(fore,[0,-forearm,0]),lower-.17,d*.28)
  }
}

// Compact sculling strokes keep the head above the water at rest.
function tread(out,s,phase,lod) {
  const p=[0,-.603+.023*sin(phase*2),.013*cos(phase)]
  const body=place(out,'body',p,-.113,.104*cos(phase),.069*sin(phase))
  if(!lod) {
    place(out,'pelvis',p,-.07,.073*cos(phase))
    place(out,'head',apply(body,[0,.636,-.02]),.023,.18*cos(phase))
  }
  for(const d of sides){
    const l=label(d)
    const q=place(out,'thigh'+l,[d*hip,p[1],p[2]],.42+.37*d*cos(phase),-.21*d,.31*d)
    const r=place(out,'shin'+l,apply(q,[0,-thigh,0]),-.386-.41*d*sin(phase),-.17*d,-.08*d)
    place(out,'foot'+l,apply(r,[0,-shin,0]),-.91-.51*d*sin(phase),-.22*d)
    const base=apply(body,[width(s)*d,shoulder,0])
    const upper=place(out,'arm'+l,base,.12,.17*d*cos(phase),d*(1.21+.215*cos(phase)))
    const lower=place(out,'fore'+l,apply(upper,[0,-arm,0]),1.53,.39*d*sin(phase),-.48*d)
    if(!lod)place(out,'hand'+l,apply(lower,[0,-forearm,0]),1.23,.33*d*sin(phase),-.418*d)
  }
}

// Pronate the glove over the handlebar. Local +X is the back of the right
// hand, and points upward while the thumb is inside the grip.
function grip(out,key,p,d){
  const v=sin(-.226),u=cos(-.226)
  const m=out[key]||(out[key]=new Float32Array(16))
  m[0]=0;m[1]=d*u;m[2]=d*v;m[3]=0
  m[4]=0;m[5]=-v;m[6]=u;m[7]=0
  m[8]=d;m[9]=0;m[10]=0;m[11]=0
  m[12]=p[0];m[13]=p[1];m[14]=p[2];m[15]=1
}

function seated(out,s,lod,moto,phase){
  const p=[0,0,0]
  const body=place(out,'body',p,moto ? -.46 : .053)
  if(!lod){
    place(out,'pelvis',p,moto ? -.145 : .053)
    place(out,'head',apply(body,[0,.636,-.024]),moto ? -.087 : -.043,.038*sin(phase))
  }
  for(const d of sides){
    const l=label(d)
    const ankle=moto ? [d*.25,-.415,.038] : [d*.156,-.403,-.388]
    const wrist=moto ? [d*.325,.177,-.49] : [d*.135,.1,-.273]
    solve(out,'thigh'+l,'shin'+l,[d*hip,0,0],ankle,[d*(moto ? .283 : .071),.1,-1],thigh,shin,-d*.094)
    solve(out,'arm'+l,'fore'+l,apply(body,[width(s)*d,shoulder,0]),wrist,[d*.45,-.5,1],arm,forearm,-d*.12)
    place(out,'foot'+l,ankle,moto ? -.152 : 0,-d*.073)
    if(!lod)grip(out,'hand'+l,wrist,d)
  }
}

// Gestures requiring contact are constrained to a moving target on the
// torso or head, instead of assuming the character is facing forwards.
function gesture(out,lod,d,l,base,body,head,action,phase){
  let p,pole,rx=0,ry=0,rz=0
  if(action==='salute'&&d===1){
    p=apply(head,[.167,.032,-.096])
    pole=[1,-.24,-.46];rx=.05;ry=.064;rz=-2.277
  }else if(action==='look'&&d===-1){
    p=apply(head,[-.09,.127,-.128])
    pole=[-1,-.11,-.48];ry=.592*sin(phase);rz=1.69
  }else if(action==='clap'){
    const separation=.034+.159*ease(-.82,1,cos(phase*2))
    p=apply(body,[d*separation,.327+.022*sin(phase*2),-.361])
    pole=[d*.572,-1,.3];rx=2.729;ry=.067*d
  }else if(action==='rest'){
    p=apply(body,[d*.209,.182,-.056])
    pole=[d*.72,0,.68];rx=.306;rz=-.177*d
  }else return false
  solve(out,'arm'+l,'fore'+l,base,p,pole,arm,forearm,-d*.19)
  if(!lod)place(out,'hand'+l,p,rx,ry,rz)
  return true
}

// LOD 1 still needs temporary pelvis and head transforms for IK. Keep these
// calculation matrices separate from the caller's visible joint dictionary.
const helper={}
/**
 * Supply a reusable dictionary as the final argument to avoid allocating
 * matrices each frame. Standing origin = ground; swim/tread = waterline;
 * sit/moto = centre of hips. The bike seat is [0, .87, .22] in vehicle space.
 * Social gestures: wave, cheer, clap, salute, look, dance, rest.
 */
export function pose(style=0,lod=0,action='idle',phase=0,speed=0,out={}){
  const s=STYLES[style]||STYLES[0]
  const swimming=action==='swim',treading=action==='tread'
  const motor=action==='moto',sitting=action==='sit'
  if(lod>=2){
    out.body=transform(0,swimming ? -.34 : treading ? -1.531 : motor||sitting ? -.92 : 0,swimming ? .885 : 0,
      swimming ? -1.34 : 0,0,0,1,1,1,out.body)
    return out
  }
  if(swimming){swimmer(out,s,phase,lod);return out}
  if(treading){tread(out,s,phase,lod);return out}
  if(motor||sitting){seated(out,s,lod,motor,phase);return out}

  const panic=action==='panic', running=action==='run'||panic
  const moving=running||action==='walk', fall=action==='fall', jump=action==='jump'||fall
  const wave=action==='wave', cheer=action==='cheer',dance=action==='dance'
  const look=action==='look',social=look||action==='clap'||action==='salute'||action==='rest'
  const cs=cos(phase), sn=sin(phase)
  const rhythm=phase/TAU
  const t=rhythm-floor(rhythm)
  speed=abs(speed)||(running ? 4.8 : 1.58)

  const sway=moving ? (running ? .016 : .024)*sn : jump ? 0 : dance ? .073*sn : .013+.01*sn
  const hipYaw=moving ? (running ? .128 : .103)*cs : jump ? .12 : dance ? .236*sn : .044
  const hipRoll=moving ? -.023*sn : jump ? .055 : dance ? -.085*sn : -.01
  const root=[sway,0,0]
  const pelvis=place(lod ? helper : out,'pelvis',root,0,hipYaw,hipRoll)
  let height=moving ? running ? .86-.056*sin(2*phase+.32) : .897-.023*cos(2*phase-.41)
    : jump ? .904 : dance ? .869-.033*cos(2*phase) : .932+.0022*cs
  const legs=[]
  for(const d of sides){
    const f=d===1 ? t : t<.5 ? t+.5 : t-.5
    let ankle
    if(moving)ankle=step(d,f,running,speed)
    // On descent, bring both feet below the hips and spread the arms to balance.
    else if(fall)ankle=d===1
      ? {q:[.149,.173+.017*sn,-.134],angle:-.285}
      : {q:[-.136,.228+.024*cs,.127],angle:-.482}
    else if(jump)ankle=d===1
      ?{q:[.11,.36+.029*sn,-.272],angle:-.55}
      :{q:[-.124,.281+.031*cs,.385],angle:-.93}
    else if(dance){
      const kick=ease(.1,1,d*sn)
      ankle={q:[d*(.171+.081*kick),.081+.107*kick,-.103*kick],angle:-.436*kick}
    }else ankle={q:[.137*d,.081,d*.073],angle:0}
    const start=apply(pelvis,[d*hip,0,0])
    const dx=start[0]-ankle.q[0],dz=start[2]-ankle.q[2]
    const reach=thigh+shin-.001
    height=min(height,ankle.q[1]-start[1]+sqrt(max(0,reach*reach-dx*dx-dz*dz)))
    legs.push({d,start,...ankle})
  }
  root[1]=pelvis[13]=height
  const lean=moving ? running ? -.236 : -.058 : fall ? -.114+.058*sn : jump ? -.25 : dance ? -.092+.073*cos(2*phase) : -.027+.011*sn
  const yaw=moving ? -(running ? .249 : .164)*cs : fall ? -.073+.046*cs : jump ? -.18 : dance ? -.267*sn : look ? .16*sn : -.048+.025*sn
  const roll=moving ? .041*sn : jump ? -.074 : dance ? .104*cs : .018-.008*cs
  const body=place(out,'body',root,lean,yaw,roll)
  let headMatrix
  if(!lod||social){
    const nod=dance ? .129*cos(phase*2) : .016*sn
    headMatrix=place(lod ? helper : out,'head',apply(body,[0,.644,-.02]),-.038+lean*.19+nod,
      moving ? yaw*.247 : jump ? .027 : look ? .592*sn : .15*cs,roll*.42)
  }
  for(const {d,start,q,angle} of legs){
    start[1]+=height
    const l=label(d)
    solve(out,'thigh'+l,'shin'+l,start,q,[.124*d,0,-1],thigh,shin,-.072*d)
    place(out,'foot'+l,q,angle,-.091*d)

    // Contralateral arm swing. The wrist follows the two rigid links.
    let a=-.123+.031*sn*d, b=.214+.029*cs*d
    let az=.163*d, bz=.018*d, ay=.037*d, by=.119*d
    if(moving){
      const swing=d*cos(phase-.118)
      a=running ? -.31-.842*swing : -.198-.422*swing
      b=running ? a+1.329-.19*swing : a+.402-.093*swing
      az=d*(running ? .215 : .142)
      bz=d*(running ? -.142 : -.048)
      ay=d*(.097-.068*swing)
      by=d*(running ? .331 : .216)
      if(panic){az=.62*d+.286*sn;b+=.55;by=0}
    }else if(fall){
      a=.266-.193*d+.091*sn
      b=a+.833+.14*cs
      az=d*(1.22+.144*sn)-.134*cs
      bz=d*(.773+.204*sn)
      by=.261*d
    }else if(jump){
      a=d===1 ? -.986 : .822
      b=a+.82
      az=.516*d
      bz=.363*d
    }else if(dance){
      a=.137+.5*d*cs
      az=d*(.744+.637*d*sn)
      b=1.763+.397*cos(phase*2)
      by=d*(.391+.234*cs)
      bz=.198*sn
    }
    if(cheer||wave&&d===1){
      a=.33;b=.018;az=d*2.03;bz=d*(PI+.475*sin(phase*3))
      ay=.05;by=.011
    }
    const shoulderPoint=apply(body,[width(s)*d,shoulder,0])
    if(social&&gesture(out,lod,d,l,shoulderPoint,body,headMatrix,action,phase))continue
    const upper=place(out,'arm'+l,shoulderPoint,a,ay,az)
    const fore=place(out,'fore'+l,apply(upper,[0,-arm,0]),b,by,bz)
    if(!lod)place(out,'hand'+l,apply(fore,[0,-forearm,0]),b-.046,by,bz)
  }
  return out
}
