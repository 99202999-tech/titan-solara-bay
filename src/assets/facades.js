// Solara, 1989. Profiled joinery, balcony hardware and street displays.
// Each model is built once. Local +Z faces the street and Y=0 is the
// existing floor line. The renderer fits the unit to its actual opening.
import {MAT} from '../core/mesh.js'
import {PI,TAU,shade} from '../core/math.js'
import {Face,neon} from '../world/architecture-forms.js'

const {STUCCO,BRICK,PAINT,TRIM,METAL,GLOSS,GLASS,LAMP,STRIP,LEAF,CLOTH}=MAT
const white=0xffffff,cream=0xffead0,linen=0xe6cfb2,chalk=0xefdaba,ochre=0xc59461
const bronze=0xb5804c,brass=0xe3b469,walnut=0x885034,cedar=0xab6549,cane=0xd4a067
const onyx=0x20202a,slate=0x283743,steel=0x586165,ash=0x928879,soot=0x161b23
const petrol=0x245460,seaglass=0x60999e,aqua=0x50cbbb,blue=0x3e7184
const apricot=0xf5a367,berry=0xc44553,sun=0xffca74,pearl=0xffe6ae
const sides=[-1,1]
const square=(x,y,z,w,h)=>[[x-w*.5,y-h*.5,z],[x+w*.5,y-h*.5,z],[x+w*.5,y+h*.5,z],[x-w*.5,y+h*.5,z]]

// Four sloping returns around a real aperture. Negative depths give the
// inside bevel. The occlusion tint is darkest at the recessed inner lip.
function reveal(f,x,y,z,w,h,width,depth,col,mat=0,ao=.81){
 const a=square(x,y,z,w,h),b=square(x,y,z+depth,w-2*width,h-2*width)
 for(let i=0;i<4;i++){
   const j=(i+1)&3
   f.m.quad(a[i],a[j],b[j],b[i],col,mat,undefined,undefined,[.99,.99,ao,ao])
 }
}

// The heater grille and the shutters share the same angled wood profile.
function slats(f,x,y,t,w,h,rows,col,mat=0){
 const pitch=h/rows,l=x-w*.5,r=x+w*.5
 for(let k=0;k<rows;k++){
   const p=y-h*.5+pitch*k
   f.m.quad([l,p,t],[r,p,t],[r,p+.82*pitch,t-.38*pitch],
     [l,p+.82*pitch,t-.38*pitch],col,mat,undefined,undefined,[1,1,.59,.59])
 }
}

// Four metres by one 3.4 m storey. The frame surrounds the aperture already
// present in MAT.FACADE so the rooms retain their original individual lights.
function sash(f,brick=false){
 const mat=brick?BRICK:STUCCO,stone=brick?0xca8767:chalk
 const h=2.795,y=1.703
 reveal(f,0,y,.014,3.126,h+.104,.07,.111,shade(stone,.83),mat)
 reveal(f,0,y,.125,2.986,h-.036,.09,0,stone,mat)
 reveal(f,0,y,.125,2.806,h-.216,.073,-.097,0x765844)
 reveal(f,0,y,.028,2.66,h-.362,.056,.031,0xe9ded2,METAL)
 reveal(f,0,y,.059,2.548,h-.474,.043,-.021,slate)
 f.panel(0,1.708,.039,.079,2.29,onyx)
 f.panel(.018,1.708,.056,.036,2.266,linen)
 f.panel(0,2.449,.067,2.482,.061,steel,METAL)
 f.plate(0,.385,.029,3.188,.141,.184,shade(stone,.91),mat)
 f.panel(0,.429,.227,3.192,.048,cream)
 if(brick){
   // The brick facing ends at the original left and right masonry joints.
   // Preserve the glass instead of covering each window with an extra pane.
   for(const s of sides)f.panel(s*1.77,1.66,.025,.46,3.156,0xac6a53,BRICK)
   f.panel(0,.162,.024,3.08,.218,0x985e48,BRICK)
   f.panel(0,3.241,.024,3.08,.205,0xb9775c,BRICK)
   f.plate(0,3.011,.025,3.23,.246,.117,0x9d5239,BRICK)
   for(let j=-5;j<=5;j++)f.panel(j*.282,3.009,.153,.022,.236,0xc3ac98)
 }
}
function sashFar(f,brick=false){
 // Thin inlays drop out before they become subpixel highlights. These
 // wider, matte profiles stay on the same sill and retain the opening.
 const c=brick?0xc88666:0xe9d2b2
 reveal(f,0,1.708,.053,3.126,2.899,.193,.071,c,brick?BRICK:STUCCO)
 reveal(f,0,1.708,.124,2.74,2.513,.121,-.061,0x765844)
 f.panel(0,1.708,.094,.084,2.298,0x354449)
 f.panel(0,.378,.186,3.136,.16,0xe5ca9e)
 if(brick){
    for(const s of sides)f.panel(s*1.77,1.66,.044,.46,3.156,0xac6a53,BRICK)
    f.panel(0,3.059,.177,3.23,.238,0xab6443,BRICK)
 }
}
function flutedFar(f){
 for(const s of sides){
    f.panel(s*1.812,1.704,.092,.294,3.057,0xcdab83,STUCCO)
    f.panel(s*1.674,1.704,.162,.083,3.018,0xa27b55)
 }
}
function fluted(f){
 // Pilasters at the masonry joints. Their recessed centres keep the old
 // paint readable. Sunlight catches the two bullnose returns.
 for(const s of sides){
    const l=s*1.678,r=s*1.98
    f.m.quad([l,.204,.039],[r,.204,.091],[r,3.253,.091],[l,3.253,.039],0xe2c5a1,STUCCO)
    f.panel(s*1.676,1.708,.083,.073,3.063,0x937557,METAL)
    f.panel(s*1.879,1.706,.104,.081,2.911,0xac8c6f,STUCCO)
    f.panel(s*1.884,1.696,.117,.032,2.829,0xdbbc8e)
    for(const y of [.291,3.107])f.panel(s*1.828,y,.124,.298,.128,cream)
 }
}
function jamb(f){
 f.panel(0,1.699,.039,.998,3.396,0xe29d88,STUCCO)
 for(const s of sides){
    f.plate(s*.384,1.721,.053,.11,3.094,.082,0xd18c72,STUCCO,false)
    f.panel(s*.361,1.675,.146,.039,2.911,0xe5b78f)
 }
 f.panel(0,1.711,.105,.147,3.114,0xab6b55)
}
function glassFin(f){
 // Slim steel cover strips reveal the joints in the original curtain wall.
 f.plate(-1.097,1.8,.013,.104,3.58,.073,steel,METAL,false)
 f.panel(-1.066,1.8,.097,.024,3.579,0xacc8cc,METAL)
 f.plate(0,.106,.019,2.174,.161,.124,slate,METAL)
 f.panel(0,.162,.151,2.177,.032,0x92afb4)
 f.panel(0,2.994,.036,2.159,.078,steel,METAL)
 f.panel(.009,1.518,.045,.045,2.834,0x566774,METAL)
}
function shutterFar(f){
 for(const s of sides){
    const x=s*1.72
    f.panel(x,1.697,.195,.468,2.443,white,TRIM)
    for(let i=0;i<5;i++)f.panel(x,.766+i*.459,.214,.357,.167,0x473a38)
 }
}
function shutter(f){
 for(const s of sides){
   const x=s*1.72
   f.plate(x,1.69,.019,.459,2.489,.154,slate)
   reveal(f,x,1.69,.194,.476,2.506,.063,-.022,white,TRIM)
   slats(f,x,1.69,.223,.348,2.352,18,white,TRIM)
   for(const y of [.681,2.552])f.panel(x,y,.228,.443,.081,white,PAINT)
 }
}
function venetian(f){
 slats(f,0,2.507,.046,2.47,.657,8,0xc9baa1)
 for(const x of [-.999,.986])f.panel(x,2.495,.07,.018,.692,walnut)
 f.panel(0,2.161,.074,2.508,.046,0xe2cdb0)
 f.m.tube([1.13,1.734,.046],[1.13,2.458,.052],.012,4,0xf5dbb1,0,.009,false)
}
function drape(f){
 // The alternating folds gather at the sash rather than moving with the eye.
 for(const s of sides){
   for(let j=0;j<7;j++){
     const a=j/7,b=(j+1)/7
     const z=.037+.012*(j%2)
     const dye=j%2?0xb39c88:0xe9c69d
     const x=s*1.238
     const pt=(v,k,t)=>[x-s*v*k,t,z+.001*k]
     for(const [low,high,v,w] of [[.586,1.409,.346,.182],[1.409,2.824,.182,.586]]){
       const p=[pt(a,v,low),pt(b,v,low),pt(b,w,high),pt(a,w,high)]
       f.m.quad(...(s>0?p.reverse():p),dye,CLOTH)
     }
   }
   f.panel(s*1.149,1.416,.062,.243,.047,bronze)
 }
}

function cooling(f){
 const m=f.m
 // Shaded condenser box. Threaded brackets, service bends and a circular fan.
 for(const s of sides){
   m.box(s*.418,-.37,.227,.072,.054,.424,steel,METAL)
   m.tube([s*.418,-.62,.038],[s*.418,-.374,.381],.026,5,steel,METAL,.026,false)
 }
 f.plate(0,.011,.036,1.176,.651,.356,0x9b9186)
 f.plate(0,.025,.365,1.167,.583,.047,0xe2d3bb)
 f.plate(0,.342,.019,1.213,.054,.42,0xd4cebb)
 f.medallion(-.238,.012,.423,.542,.542,onyx,0,0,16)
 f.medallion(-.238,.012,.438,.551,.551,ash,METAL,.893,16)
 for(let k=0;k<5;k++){
   const a=k*TAU/5,p=(q,r)=>[-.238+r*Math.cos(a+q),.012+r*Math.sin(a+q),.447]
   m.quad(p(0,.046),p(.066,.232),p(.58,.193),p(.93,.065),0x6a7074,METAL)
 }
 f.medallion(-.238,.012,.46,.115,.115,ash,METAL,0,8)
 for(let k=-3;k<=3;k++){
   const w=Math.sqrt(.26*.26-.066*.066*k*k)*2
   f.panel(-.238,.012+k*.066,.47,w,.014,0x989d94,METAL)
 }
 f.panel(.323,-.042,.424,.328,.333,steel)
 slats(f,.323,-.042,.442,.321,.33,6,0xc7b598)
 f.panel(.312,.21,.426,.333,.054,white,TRIM)
 const bends=[[.581,-.137,.128],[.696,-.161,.111],[.734,-.312,.113],[.734,-.629,.094],[.733,-.714,.01]]
 for(let i=1;i<bends.length;i++)m.tube(bends[i-1],bends[i],.024,6,0xb7af9c,METAL,.024,false)
}
function shadeFar(f){
 for(let i=0;i<3;i++){
   const a=(i-1.5)*.946,b=a+.946,c=i===1?0xeed1b6:white
   f.m.quad([a,2.349,.75],[b,2.349,.75],[b,2.984,.159],[a,2.984,.159],c,i===1?CLOTH:TRIM)
 }
}
function shadeHood(f){
 // A tilted canvas hood. The outer edge rolls into seven scalloped hems.
 for(let i=0;i<7;i++){
   const u=(i-3)*.406,a=u-.203,b=u+.203,mat=i%2?CLOTH:TRIM
   const c=i%2?0xf0d6b1:white
   f.m.quad([a,2.46,.75],[b,2.46,.75],[b,2.984,.159],[a,2.984,.159],c,mat)
   const p=[u,2.452,.756]
   for(let k=0;k<5;k++){
     const point=j=>[u-.203*Math.cos(PI*j/5),2.452-.149*Math.sin(PI*j/5),.756]
     f.m.tri(p,point(k),point(k+1),c,mat)
   }
 }
 f.m.box(0,2.454,.721,2.836,.031,.045,onyx)
 for(const s of sides){
   const x=s*1.42
   f.m.tri([x,2.463,.748],[x,2.984,.165],[x,2.362,.159],0xae7955,CLOTH)
   f.m.tube([x,2.259,.122],[x,2.445,.75],.018,5,slate,METAL,.018,false)
 }
}

// Supports for the teal rails on the existing curved hotel balconies.
function balconyFar(f){
 f.panel(0,.903,.046,3.999,.072,0xc0d6cb)
 for(let j=0;j<3;j++)f.panel((j-1.5)*4/3,.556,.084,.085,.797,0x786952)
}
function balcony(f){
 f.panel(0,.239,.018,3.994,.076,0xacbcaa,METAL)
 f.panel(0,.917,.029,3.995,.053,0xdae7dc)
 f.panel(0,.874,.028,3.995,.029,petrol)
 for(let j=0;j<3;j++){
   const x=(j-1.5)*4/3
   f.plate(x,.561,.017,.068,.8,.064,0x594734,METAL,false)
   f.panel(x+.014,.551,.096,.029,.785,linen)
 }
}
function garden(f){
 const m=f.m
 // A terracotta trough on two bent iron brackets with waxy leaves, trailing
 // stems and bougainvillea. Vertex motion comes from the same wind as palms.
 for(const x of [-.665,.665]){
   m.box(x,-.116,.156,.06,.053,.346,onyx,METAL)
   m.tube([x,-.334,-.017],[x,-.122,.278],.026,5,steel,METAL,.026,false)
 }
 m.box(0,.049,.156,1.719,.334,.347,0x9b5438)
 m.box(0,.173,.166,1.801,.092,.375,0xc17a54)
 f.panel(0,.12,.362,1.796,.036,linen)
 m.box(0,.227,.162,1.677,.037,.316,0x443336)
 for(let k=0;k<23;k++){
   const u=(k-11)*.064
   const c=[0x538742,0x598454,0x385936,0x40775c,0x718743][k%5]
   const x=u+.296*Math.cos(1.38*k),y=.37+.22*(1+Math.sin(k*4.845)),z=.264+.149*Math.cos(k*3.743)
   const tip=[x+.069,y-.146*(k%3),z+.056]
   const mid=.5*(u+x)
   const a=[u,.182,.13],b=[mid+.135,y*.7,z],d=[mid-.113,y*.701,z-.044],p=[mid,.724*y,z+.05]
   m.tri(a,b,p,c,LEAF);m.tri(a,p,d,shade(c,.78),LEAF)
   m.tri(p,b,tip,c,LEAF);m.tri(p,tip,d,shade(c,.78),LEAF)
   if(k%3===0){
     for(let j=0;j<4;j++){
       const q=j*PI*.5
       m.tri([mid,y*.79,z+.112],[mid+.115*Math.cos(q),y*.79+.115*Math.sin(q),z+.136],
         [mid+.12*Math.cos(q+1.314),y*.79+.114*Math.sin(q+1.314),z+.17],
         [0xff586c,0xda315c,0xe55783,0xf38591][j])
     }
   }
 }
 for(const x of [-.766,.317,.556]){
   for(let j=0;j<(x<0?6:x<.43?4:9);j++){
     const a=x+.068*Math.sin(j),h=.267-.082*j,b=a+.128*(j%2?1:-1)
     m.tri([a,h,.398],[a-.063,h-.119,.391],[b,h-.172,.458],j%3?0x3e7751:0x618345,LEAF)
   }
 }
}
function palmetto(f){
 const m=f.m
 // A sheltered fan palm in a flared ceramic pot. Each folded blade is
 // made of three curved sections with a slight droop at the tip.
 m.tube([0,.057,0],[0,.508,0],.139,9,0xac6141,STUCCO,.274)
 m.tube([0,.457,0],[0,.534,0],.289,9,0xd78f62,0,.297,false)
 m.tube([0,.523,0],[0,.535,0],.259,8,0x4f3425)
 m.tube([0,.427,0],[.072,1.241,0],.063,6,0x735033,0,.027,false)
 for(let j=0;j<12;j++){
   const a=j*2.39996,len=.49+.291*Math.sin(j*1.319)
   const h=.953+j*.051
   const c=[0x38805a,0x4d8c51,0x628d46,0x669758,0x699450][j%5]
   const pt=(bend,t,side,y)=>[
     .054+Math.cos(a+.24*bend)*len*t+Math.sin(a)*side,
     h+y,
     Math.sin(a+.24*bend)*len*t*.54-Math.cos(a)*side*.754]
   const offset=.143+.074*Math.sin(j*1.797)
   const leaf=[pt(0,0,0,-.214),pt(.22,.38,0,offset),pt(.61,.77,0,offset+.085),pt(.94,1,0,offset-.138)]
   for(const s of sides){
      const p=pt(.22,.38,s*.143,offset-.061),q=pt(.61,.77,s*.104,offset+.011)
      const tint=s>0?c:shade(c,.748)
      m.tri(leaf[0],p,leaf[1],tint,LEAF)
      m.quad(leaf[1],p,q,leaf[2],tint,LEAF)
      m.tri(leaf[2],q,leaf[3],tint,LEAF)
   }
 }
}
function base(f){
 // 4 m of raised limestone below the shop windows, including dark kick,
 // vertical joints, bullnose sill and a thin band of polished inlay.
 f.plate(0,.255,.068,3.994,.41,.061,0xb9a894,STUCCO)
 f.panel(0,.096,.144,3.991,.105,0x403842)
 f.plate(0,.428,.079,4,.096,.103,0x856447,METAL)
 f.panel(0,.452,.191,3.991,.029,brass,METAL)
 f.panel(0,.29,.135,.026,.172,0x776a58)
}
function pillar(f){
 // Modelled capitals and deep grooves catch oblique light. The face is
 // mounted on an existing pier that already projects 20 cm from the glass.
 f.plate(0,1.418,.2,.447,2.273,.041,linen,STUCCO,false)
 for(let j=-1;j<=1;j++){
   const x=j*.115
   f.panel(x,1.481,.249,.056,1.844,0x957457)
   f.panel(x+.018,1.481,.258,.025,1.844,0xbfa585)
 }
 for(const [y,h,w,c] of [[.194,.25,.593,0x70564f],[.364,.086,.561,ochre],[.446,.081,.523,cream],
   [2.529,.103,.515,cream],[2.619,.063,.563,bronze],[2.735,.139,.608,linen]]){
   f.plate(0,y,.145,w,h,.131,c,STUCCO)
 }
}
function geoArch(f){
 // The ring matches the elliptical arcade in architecture.js. Its brass
 // soffit sits just in front of the old glass. Keystone stays under cornice.
 const point=(j,r,y,z)=>[-Math.cos(PI*j/7)*r,2.736+Math.sin(PI*j/7)*y,z]
 for(let j=0;j<7;j++){
   const a=point(j,2,1.584,.192),b=point(j+1,2,1.584,.192)
   const c=point(j+1,1.88,1.459,.193),d=point(j,1.88,1.459,.193)
   f.m.quad(d,c,b,a,cream,STUCCO)
   f.m.quad(c,d,point(j,1.88,1.459,.021),point(j+1,1.88,1.459,.021),0x926544,METAL)
   const e=point(j,1.847,1.421,.11),g=point(j+1,1.847,1.421,.11)
   f.m.quad(e,g,point(j+1,1.888,1.46,.111),point(j,1.888,1.46,.111),brass,METAL)
 }
 f.plate(0,4.264,.162,.301,.359,.088,0xd7b891,STUCCO)
 f.panel(0,4.287,.261,.071,.32,bronze,METAL)
 for(const s of sides)f.plate(s*1.939,1.573,.029,.117,2.281,.142,0x654643,METAL,false)
}
function fanlight(f){
 // Leaded fanlights, laid on the inside face of each arch.
 const y=2.736
 f.plate(0,y-.029,.068,3.83,.106,.08,0x563e33,METAL)
 f.panel(0,y-.019,.153,3.844,.042,brass,METAL)
 for(let j=1;j<=5;j++){
   const a=j*PI/6,x=1.79*Math.cos(a),v=1.386*Math.sin(a)
   const p=[x*.22,y+v*.22,.085],q=[x,y+v,.085]
   f.m.tube(p,q,.021,5,brass,METAL,.021,false)
 }
 f.medallion(0,y,.107,.879,.543,ochre,METAL,0,13)
 f.medallion(0,y,.117,.737,.425,petrol,0,0,13)
 f.medallion(0,y,.127,.484,.248,apricot,LAMP,0,13)
}
function foyer(f){
 const m=f.m
 // A 3.16 m pair of closed glazed doors. Used only on solid buildings.
 // Handle axes follow the original entrance mesh exactly.
 for(const s of sides){
   const u=.801*s
   f.panel(u,1.29,.251,1.457,1.645,0x283e48,GLASS)
   reveal(f,u,1.293,.256,1.451,1.76,.054,.041,ochre,METAL)
   f.panel(u,.367,.254,1.488,.308,walnut)
   f.panel(u,.216,.277,1.513,.101,bronze,METAL)
   f.panel(u,1.778,.286,1.332,.042,brass)
   f.panel(u,2.503,.246,1.391,.432,petrol,GLASS)
   for(let k=-1;k<=1;k++)f.panel(u+k*.381,2.502,.263,.035,.43,bronze,METAL)
   reveal(f,u,2.503,.265,1.407,.467,.031,.023,0xd3a66d,METAL)
   f.plate(.086*s,1.226,.216,.077,1.977,.063,0x623e2d,METAL)
   for(const v of [.864,1.419])f.medallion(s*.213,v,.282,.113,.113,bronze,METAL,0,9)
   m.tube([s*.214,.819,.298],[s*.214,1.451,.298],.034,7,0xf2c989,METAL)
   f.panel(s*.227,1.151,.333,.013,.534,pearl)
   for(const x of [.349,.79,1.231])f.panel(x*s,1.668,.308,.187,.041,linen)
   for(const h of [1.223,1.904])f.plate(s*1.879,h,.171,.189,.099,.063,bronze,METAL)
 }
 f.plate(0,2.86,.192,3.411,.114,.087,0x633f32)
 f.panel(0,2.883,.286,3.328,.027,brass,METAL)
 f.plate(0,.093,.079,3.478,.091,.21,0xc7ae8f,STUCCO)
 // A hanging brass plate distinguishes closed doors from playable venues.
 for(const s of sides)m.tube([.899,1.648,.307],[.899+s*.297,1.456,.307],.008,4,brass,METAL,.008,false)
 f.medallion(.899,1.648,.315,.058,.058,ochre,METAL,0,8)
 f.plate(.899,1.34,.267,.808,.274,.031,0x18272e)
 reveal(f,.899,1.34,.299,.81,.276,.022,.013,bronze,METAL)
 neon(f,'PRIVATE',.899,1.343,.308,.659,.126,cream,false,.113)
 for(const s of sides)f.panel(s*.801,.396,.281,1.359,.044,cane,METAL)
}

// Street modules are 4 m by 2.4 m. Their origin sits on top of the plinth.
// Keep the original decorated panes exposed. Extra shop interiors fit the
// unoccupied windows on either side of them.
function windowFrame(f){
 reveal(f,0,1.205,.122,3.966,2.426,.078,.073,0x382e2c,METAL)
 reveal(f,0,1.205,.195,3.81,2.27,.048,-.046,bronze,METAL)
 f.plate(0,.086,.092,3.985,.157,.146,slate)
 f.panel(0,.113,.249,3.991,.039,0xbb935c,METAL)
 f.plate(0,2.311,.073,3.967,.136,.152,white,TRIM)
 for(const x of [-1.12,1.12]){
   f.plate(x,1.2,.073,.064,2.15,.131,0x433833,METAL,false)
   f.panel(x,1.2,.222,.027,2.093,brass,METAL)
 }
 f.panel(0,1.842,.211,3.805,.048,0xc0ad8e,METAL)
 f.panel(0,1.795,.216,3.816,.018,onyx)
}
function glass(f){
 // Thin semi-transparent panes in the blend pass. Window contents behind
 // them are lit, solid models. The sill, curtains and several rails hide
 // the pane edges so they never need to overlap the neighboring window.
 f.panel(0,1.212,.177,3.789,2.133,0x88b4c6,48)
 for(const x of [-1.793,1.157]){
   f.m.quad([x,.189,.181],[x+.168,.189,.181],[x+.678,2.233,.181],[x+.501,2.233,.181],0xa9d2ec,48)
 }
}
function room(f,warm=false){
 const color=warm?0x84463a:0x254556
 f.panel(0,1.219,.071,3.924,2.31,shade(color,.56))
 reveal(f,0,1.202,.074,3.907,2.299,.447,.014,color)
 f.panel(0,1.467,.094,2.975,.98,0x18202b)
 f.panel(0,.384,.131,3.755,.349,warm?walnut:0x344555)
 f.panel(0,.574,.148,3.763,.071,cane,METAL)
 f.panel(0,2.173,.137,3.732,.064,shade(color,1.33))
 for(const s of sides){
   const x=s*1.531
   for(let j=0;j<7;j++){
     const a=s*(1.182+j*.101),b=s*(1.326+j*.073)
     const t=.131-.029*(j%2)
     f.m.quad([b,.574,t],[b+s*.076,.574,t],[a+s*.106,2.209,t],[a,2.209,t],
        j%2?shade(color,1.13):shade(color,1.79),CLOTH)
   }
   f.panel(x+.043,1.158,.144,.51,.069,brass,METAL)
   const u=s*.731
   f.panel(u,2.094,.12,.026,.267,brass)
   f.m.quad([u-.194,1.933,.13],[u+.194,1.933,.13],[u+.077,2.065,.13],[u-.077,2.065,.13],0x985444,METAL)
   f.medallion(u,1.918,.133,.17,.12,pearl,LAMP,0,8)
 }
}
function cafe(f){
 room(f,true)
 f.panel(0,1.424,.108,.997,.729,cane)
 f.panel(0,1.424,.119,.888,.66,slate)
 for(let row=0;row<5;row++){
   const h=1.575-.093*row
   f.panel(-.101,h,.124,.452-.097*(row%2),.019,cream)
   f.panel(.272,h,.124,.101,.019,pearl,LAMP)
 }
 f.panel(0,1.698,.136,.497,.039,apricot,LAMP)
 // Books, an espresso pot, glazed cups and a stem vase in the window.
 for(const s of sides){
   const x=s*.682
   f.panel(x,1.004,.133,.086,.447,ash,METAL)
   f.panel(x,.839,.147,.38,.071,onyx)
   f.panel(x,1.248,.145,.673,.062,brass,METAL)
   for(let j=0;j<2;j++){
     const u=x-.136+j*.227
     f.m.quad([u-.057,1.292,.136],[u+.057,1.292,.136],[u+.087,1.425,.136],[u-.087,1.425,.136],cream)
     f.medallion(u+.096,1.376,.138,.102,.069,cream,0,.62,8)
     f.panel(u,1.284,.141,.184,.023,linen)
   }
 }
 f.panel(.591,.738,.138,.291,.302,0x9aaca4,METAL)
 f.panel(.579,.905,.141,.343,.066,onyx)
 f.medallion(.764,.744,.142,.137,.229,onyx,0,.61,10)
 for(let k=0;k<7;k++){
   const h=.231+(k%4)*.041
   f.panel(-.899+k*.072,.602+h*.5,.135,.063,h,[apricot,slate,cream,blue,cane][k%5])
 }
 f.m.quad([-.083,.616,.151],[.117,.616,.151],[.078,.804,.151],[-.046,.804,.151],seaglass,GLOSS)
 for(let i=-1;i<=1;i++){
   f.m.tri([.004,.775,.143],[.068,.784,.143],[i*.147,.991-.085*i,.143],0x679065)
   f.medallion(i*.147,.978-.085*i,.151,.117,.094,i?apricot:cream,0,0,7)
 }
}
function gallery(f){
 room(f)
 // Offset row of sun-bleached travel prints in stained wood frames.
 for(const s of sides){
   const x=s*.466,a=s>0?apricot:aqua,b=s>0?berry:blue
   f.panel(x,1.431,.101,.824,.933,brass,METAL)
   f.panel(x,1.431,.111,.737,.854,cream)
   f.panel(x,1.466,.121,.661,.672,b)
   f.medallion(x-.086,1.536,.131,.362,.38,pearl,LAMP,0,16)
   f.m.tri([x-.31,1.237,.133],[x+.307,1.237,.133],[x+.11,1.616,.133],slate)
   for(let k=0;k<4;k++)f.panel(x,1.171+.058*k,.14,.649,.041,k%2?a:b)
   f.panel(x,1.069,.14,.296,.019,onyx)
   for(let j=0;j<3;j++){
     const u=x-.239+j*.233
     const h=.12+.077*j
     f.panel(u,.613+h*.5,.118,.217,h,j%2?a:linen)
     f.panel(u,.669,.139,.132,.026,slate)
   }
 }
}
function hiFi(f){
 room(f)
 for(const s of sides){
   const x=s*.76
   f.panel(x,1.135,.112,.44,1.042,walnut)
   f.panel(x,1.135,.122,.383,.97,onyx)
   for(const [h,r] of [[.91,.331],[1.312,.225],[1.499,.082]]){
     f.medallion(x,h,.134,r,r,ash,METAL,0,11)
     f.medallion(x,h,.14,r*.822,r*.822,slate,0,0,11)
     f.medallion(x,h,.147,r*.396,r*.396,soot,0,0,9)
   }
 }
 for(let i=0;i<2;i++){
   const y=.704+i*.24
   f.panel(0,y,.126,.832,.212,steel,METAL)
   f.panel(0,y,.137,.791,.148,onyx)
   f.panel(-.172,y,.142,.343,.087,i?apricot:aqua,LAMP)
   for(let j=0;j<3;j++)f.medallion(.113+.098*j,y,.147,.073,.08,linen,METAL,0,6)
 }
 f.medallion(0,1.459,.137,.663,.663,onyx,GLOSS,0,20)
 f.medallion(0,1.459,.144,.541,.541,ash,METAL,.954,19)
 f.medallion(0,1.459,.15,.247,.247,apricot,LAMP,0,13)
 f.medallion(0,1.459,.162,.062,.062,slate,0,0,7)
}
function blinds(f){
 f.panel(0,1.189,.071,3.883,2.327,0x22323c)
 slats(f,0,1.493,.114,3.788,1.413,18,0x99795e,CLOTH)
 for(const x of [-1.297,0,1.297])f.panel(x,1.42,.121,.041,1.55,0xd4b185)
 f.panel(0,.738,.121,3.77,.079,cedar)
 for(const s of sides){
   const u=s*1.486
   f.panel(u,.45,.116,.147,.37,steel)
   f.panel(u,.474,.136,.121,.149,cream)
 }
}
function valance(f){
 // Cast-iron lattice and tiny warm bulbs above the head of each display.
 f.panel(0,1.642,.017,3.998,3.247,0x394751,GLASS)
 f.panel(0,.741,.064,3.975,1.252,0x243241)
 for(let j=-4;j<=4;j++){
   const x=.429*j
   f.m.quad([x-.171,.376,.098],[x-.121,.376,.098],[x+.161,1.21,.098],[x+.114,1.21,.098],ash,METAL)
   f.m.quad([x+.124,.376,.106],[x+.173,.376,.106],[x-.111,1.21,.106],[x-.164,1.21,.106],bronze,METAL)
   if(j%2===0)f.panel(x,1.394,.129,.19,.093,pearl,LAMP)
 }
 f.plate(0,1.571,.032,4,.159,.124,white,TRIM)
 f.panel(0,1.627,.173,4,.028,ochre,METAL)
 for(const s of sides)f.plate(s*1.939,1.593,.037,.119,3.115,.115,slate,METAL,false)
}

// Inset downlights and ribs under the existing projecting sign canopy.
function soffit(f){
 const m=f.m
 for(let j=-3;j<=3;j++){
   const x=j*1.029
   m.box(x,3.101,.987,.049,.043,1.746,bronze,METAL)
   if(j%2){
     m.tube([x,3.049,1.49],[x,3.113,1.49],.139,9,slate,METAL,.168,false)
     m.tube([x,3.041,1.49],[x,3.05,1.49],.119,8,pearl,LAMP)
   }
 }
}
function sconce(f){
 const m=f.m
 f.plate(0,.01,.163,.157,.634,.056,0x554539,METAL)
 m.box(0,.206,.283,.071,.053,.172,steel,METAL)
 m.tube([0,-.191,.323],[0,.141,.323],.084,8,0xffd185,LAMP,.143,false)
 for(let j=0;j<4;j++){
   const a=PI*.5*j+.646
   const p=(r,h)=>[r*Math.cos(a),h,.323+r*Math.sin(a)]
   m.tube(p(.09,-.192),p(.148,.152),.011,4,0x634634,METAL,.011,false)
 }
 m.tube([0,.153,.323],[0,.227,.323],.184,8,petrol,METAL,.032)
 m.tube([0,-.216,.323],[0,-.184,.323],.053,8,slate,METAL,.128)
}
function servicePanel(f){
 // Raised rails and curled shutter lips fit over the old garage doors.
 for(const s of sides){
    const u=s*1.91
    f.plate(u,2.994,.329,.15,4.087,.135,steel,METAL)
    f.panel(u,2.939,.473,.037,3.859,ochre,METAL)
    f.panel(u,1.639,.481,.141,.328,apricot,LAMP)
 }
 f.plate(0,4.841,.369,3.942,.238,.137,white,TRIM)
 for(let j=0;j<8;j++){
    const y=1.27+(j+1)*.44
    f.panel(0,y-.053,.335,3.643,.027,slate)
    f.panel(0,y+.045,.33,3.643,.019,0x96a6a7,METAL)
 }
 reveal(f,0,3.26,.388,3.221,.688,.073,.028,0xa69b87,METAL)
 f.panel(0,3.24,.428,2.976,.037,brass,METAL)
 f.plate(0,1.197,.34,1.633,.163,.101,slate)
 f.panel(0,1.186,.456,1.474,.031,0xb7bbb6,METAL)
}
function doorPost(f){
 // Car and pedestrian openings use the same narrow frame outside their
 // existing clear width. The centre of the passage never receives a model.
 f.plate(0,2.619,.216,.426,5.273,.102,white,TRIM,false)
 for(const x of [-.176,.176])f.plate(x,2.648,.324,.084,4.842,.127,steel,METAL)
 for(const y of [.286,.399,.512,4.76,4.886])f.panel(0,y,.477,.441,.047,brass,METAL)
 f.plate(0,1.253,.394,.387,.639,.109,slate)
 f.panel(0,1.396,.518,.181,.086,apricot,LAMP)
 for(let j=0;j<4;j++)f.panel(0,1.077+j*.051,.524,.271,.019,0x899793,METAL)
}
function louvres(f){
 f.plate(0,0,.032,3.946,.834,.137,0x392e35)
 slats(f,0,0,.196,3.707,.675,6,0x766250,METAL)
 for(const x of [-1.273,0,1.273])f.panel(x,0,.201,.057,.665,cream)
}
function pilaster(f){
 f.plate(0,1.594,.219,.479,3.082,.053,0x814537,BRICK,false)
 f.plate(0,.263,.173,.579,.443,.113,0x553832)
 f.plate(0,.547,.192,.577,.109,.126,ochre)
 f.panel(0,1.767,.286,.147,2.112,0xa0715a,STUCCO)
 for(const h of [.881,2.624])f.panel(0,h,.302,.327,.103,bronze,METAL)
}
function ribbon(f){
 // Grain and highlights are local geometry on the raised deck face. The
 // underlying wrap remains visible between the vertical brass fixings.
 for(const x of [-1.856,1.856])f.plate(x,.274,.021,.063,.428,.035,bronze,METAL,false)
 f.panel(0,.139,.058,3.897,.052,0xecc890,METAL)
 f.panel(0,.387,.058,3.914,.091,white,TRIM)
 for(let j=-3;j<=3;j++)f.panel(j*.456,.264,.063,.317,.087,j%2?0x674230:0x9b6c4a)
}
function plaque(f,label){
 f.plate(0,0,-.016,2.6,.59,.056,0x2d3b46)
 reveal(f,0,0,.055,2.592,.572,.045,.014,brass,METAL)
 neon(f,label,0,.007,.091,2.173,.351,0xffdb9c,false,.125,STRIP)
}
function sunburst(f){
 // The two flanks of the Vista hotel get a fan of stepped brass rays.
 f.medallion(0,0,.056,1.56,1.56,petrol,GLOSS,0,22)
 f.medallion(0,0,.077,1.392,1.392,brass,METAL,.923,24)
 f.medallion(0,0,.094,.418,.418,apricot,LAMP,0,17)
 for(let j=0;j<14;j++){
   const q=TAU*j/14
   const p=(a,r)=>[r*Math.cos(q+a),r*Math.sin(q+a),.108]
   f.m.quad(p(-.139,.25),p(-.041,.576),p(.039,.576),p(.139,.25),brass,METAL)
 }
}

// Quarter columns follow the 56 cm corners of the street-level shell.
// A green enamel finger and a ribbed frosted lamp wrap under its capital.
function cornerLamp(f){
 const pt=(i,h,r)=>{
   const a=PI*i/12
   return [Math.sin(a)*r,h,Math.cos(a)*r]
 }
 const band=(y,t,h,r,c,mat=0)=>{
   for(let j=0;j<6;j++){
     f.m.quad(pt(j,y,t),pt(j+1,y,t),pt(j+1,h,r),pt(j,h,r),c,mat)
   }
 }
 band(.084,.723,.344,.723,0x634f46,STUCCO)
 band(.344,.723,.487,.649,linen,STUCCO)
 band(.487,.649,.574,.665,bronze,METAL)
 band(.574,.665,4.173,.665,0x24525a,GLOSS)
 band(4.173,.665,4.312,.739,ochre,METAL)
 band(4.312,.739,4.531,.755,linen,STUCCO)
 band(4.531,.755,4.637,.589,cream,STUCCO)
 for(const j of [0,6]){
    const a=pt(j,.083,.735),b=pt(j,4.637,.735)
    const p=j===0?[-.147,.083,.504]:[.504,.083,-.147]
    const q=[p[0],4.637,p[2]]
    f.m.quad(a,b,q,p,chalk,STUCCO)
    const x=j===0?0:.736,z=j===0?.736:0
    f.m.tube([x,.083,z],[x,4.607,z],.033,5,0xa67c5c,METAL,.033,false)
 }
 for(let j=1;j<=5;j++){
    const a=pt(j,.667,.683),b=pt(j,4.066,.683)
    f.m.tube(a,b,.021,5,j%2?0xc2aa85:brass,METAL,.021,false)
 }
 for(let j=2;j<4;j++){
    const a=pt(j,1.774,.707),b=pt(j+1,1.774,.707)
    const c=pt(j+1,3.713,.707),d=pt(j,3.713,.707)
    f.m.quad(a,b,c,d,0xffd090,LAMP)
    for(const v of [1.71,1.908,3.537,3.648]){
       f.m.quad(pt(j,v,.724),pt(j+1,v,.724),pt(j+1,v+.093,.724),pt(j,v+.093,.724),bronze,METAL)
    }
 }
}

// Rounded hotel returns are built as ruled ribbons. Sample the *chords*
// of the existing corner mesh, including each tangent. A perfect circle
// would float off a three-segment bend or cut into its weathered plaster.
function rounded(f,steps,bays,rail=false){
 const point=(a,y,t)=>{
   const q=a*steps,k=Math.min(steps-1,Math.floor(q)),delta=PI*.5/steps
   const x0=Math.sin(k*delta),z0=Math.cos(k*delta)
   const x=x0+(Math.sin((k+1)*delta)-x0)*(q-k)
   const z=z0+(Math.cos((k+1)*delta)-z0)*(q-k)
   return [(5+t)*x,y,(5+t)*z]
 }
 const band=(l,r,b,h,back,front,c,mat=0)=>{
   let a=l
   for(let j=Math.floor(l*steps)+1;a<r;j++){
      const end=Math.min(j/steps,r)
      f.m.quad(point(a,b,back),point(end,b,back),point(end,b+h,front),point(a,b+h,front),c,mat)
      a=end
   }
 }
 if(rail){
   band(0,1,.202,.062,.026,.026,0xacbcaa,METAL)
   band(0,1,.892,.053,.027,.027,0xdae7dc)
   for(let j=0;j<7;j++){
     const x=.081+j*.1391
     band(x-.005,x+.005,.173,.763,.031,.031,0x9e825e,METAL)
   }
   return
 }
 for(let i=0;i<bays;i++){
   const l=(i+.112)/bays,r=(i+.888)/bays
   const d=.053/bays
   band(l,r,.374,.093,.037,.155,0xb9987e,STUCCO)
   band(l,r,.467,.076,.155,.037,cream)
   band(l,r,2.869,.124,.153,.117,chalk,STUCCO)
   band(l,r,2.764,.105,.043,.153,0x825c48)
   band(l+d,r-d,2.446,.059,.053,.053,0x858073,METAL)
   const middle=(l+r)*.5
   band(middle-.011/bays,middle+.011/bays,.518,2.324,.063,.063,slate)
   for(const a of [l,r-d]){
     band(a,a+d,.48,2.409,.119,.119,linen,STUCCO)
     const u=a===l?a+d:a,t=a===l?.119:.027,v=a===l?.027:.119
     f.m.quad(point(u,.501,t),point(u,.501,v),point(u,2.813,v),point(u,2.813,t),0x6a4836)
   }
 }
}

const parts={sash,fluted,palmetto,cornerLamp,jamb,shutterFar,shadeFar,sashFar,flutedFar,balconyFar,brickFar:f=>sashFar(f,true),brick:f=>sash(f,true),glassFin,shutter,venetian,drape,cooling,shadeHood,balcony,garden,
  base,pillar,geoArch,fanlight,foyer,windowFrame,glass,cafe,gallery,hiFi,blinds,valance,
  soffit,sconce,servicePanel,doorPost,louvres,pilaster,ribbon,sunburst,
  service:f=>plaque(f,'SERVICE'),coffee:f=>plaque(f,'COFFEE'),
  curved1:f=>rounded(f,3,1),curved2:f=>rounded(f,3,2),curved3:f=>rounded(f,3,3),
  vistaBend:f=>rounded(f,5,2),railTurn:f=>rounded(f,3,0,true),vistaRail:f=>rounded(f,5,0,true)}

export function facadePart(m,id){
  parts[id](new Face(m,0,0,0))
}
