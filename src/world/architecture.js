import {MAT} from '../core/mesh.js'
import {clamp,mixColor,shade} from '../core/math.js'
import {Face,arch,awning,bronze,ivory,ink,neon,titan,shell,oval,TOP,BOTH} from './architecture-forms.js'
import {service} from './architecture-venues.js'
export {sign} from './architecture-forms.js'

const aqua=0x48d7c6,graphite=0x364055
const paint=[0x087b84,0xab424b,0x346787,0xde6b48,0x6a587b,0xc35c4f,0x317866]
const light=[0x3cdcca,0xff925c,0x65e5ff,0xffbd63,0xff7190,0x61dfd6,0xff9167]
const opposite=[-1,1]
const isMirage=b=>b.style==='hotel'&&Math.abs(b.x+813.333)<.1&&Math.abs(b.z-442.45)<.1
const isVista=b=>b.style==='hotel'&&Math.abs(b.x-213.9)<.1&&Math.abs(b.z-682.45)<.1

function entrance(f,height,trim,brass,wide){
 const w=wide?3.16:2.44
 f.plate(0,height*.5,0,w+.36,height,.18,trim)
 f.panel(0,height*.5,.204,w,height-.23,0x284362,MAT.GLOSS)
 f.panel(0,.39,.232,w,.42,trim)
 f.panel(0,height*.76,.23,w,.093,brass)
 f.panel(0,height*.5,.245,.097,height,brass)
 for(const s of opposite){
   f.plate(s*.22,1.14,.2,.061,.66,.073,brass,MAT.METAL)
   f.plate(s*(w*.5+.29),height*.54,.008,.18,.89,.16,brass)
   f.panel(s*(w*.5+.29),height*.54,.19,.15,.65,0xffca85,MAT.LAMP)
 }
}

// Vertical arches over recessed bays, with reveals of real depth. The arch
// stones meet their piers without overlapping the face of the next pier.
function arcade(f,width,lobby,stone,trim,bays,depth){
 const span=width/bays,post=.43,spring=lobby*.57
 for(let i=0;i<bays;i++){
   const u=(i+.5-bays*.5)*span
   arch(f,u,spring,.01,span-post,lobby*.33,lobby-.12,depth,stone,7)
   if(Math.abs(u)>2){
     f.panel(u,.82,.055,span-post,.12,trim)
     f.panel(u,spring-.08,.054,span-post,.11,trim)
   }
 }
 for(let i=0;i<=bays;i++){
   const u=(i-bays*.5)*span
   f.plate(u,(lobby-.1)*.5,0,post,lobby-.1,depth+.045,stone,MAT.STUCCO,false)
   f.plate(u,spring-.11,.024,post+.21,.21,depth+.1,trim)
 }
}

// Period shop-window details. The dark backing and brass inlays sit between
// the two transoms. They stay clear of both the door and the arch piers.
function displayWindows(f,width,lobby,landmark,mark,trim,lamp){
 const center=landmark?width/(width<29?5:7):width*.25
 const v=Math.min(1.862,lobby*.36)
 for(const s of opposite){
   const u=s*center
   if(landmark){
     f.medallion(u,v,.084,1.518,1.518,0xeeb266,MAT.STRIP,.928,18)
     f.medallion(u,v+.093,.088,.883,.883,0xffab5d,MAT.STRIP,0,14)
     for(let j=0;j<3;j++){
       f.panel(u,v-.07-j*.171,.118,1.33-j*.201,.086,trim)
       for(const a of opposite)f.panel(u+a*1.14,v+.18-j*.115,.098,.58-.13*j,.039,bronze)
     }
   }else if(mark===17){
     f.panel(u,v,.073,1.724,1.109,ivory)
     f.panel(u,v+.63,.104,.75,.19,ivory)
     f.panel(u,v,.093,1.734,.725,trim)
     f.medallion(u,v,.13,1.05,1.05,graphite,0,0,12)
     f.medallion(u,v,.143,.784,.784,lamp,MAT.STRIP,.81,12)
     f.medallion(u+.115,v+.101,.161,.117,.117,ivory,0,0,7)
   }else if(mark===16||mark===30){
     f.medallion(u+.55,v-.09,.093,.51,.51,bronze,0,.61,12)
     f.m.quad(f.p(u-.389,v-.493,.139),f.p(u+.389,v-.493,.139),f.p(u+.61,v+.137,.139),f.p(u-.61,v+.137,.139),ivory)
     f.panel(u,v-.597,.13,1.437,.112,bronze)
     for(let k=-1;k<=1;k++){
       const a=u+.23*k
       f.m.quad(f.p(a-.099,v+.269,.111),f.p(a-.01,v+.269,.111),f.p(a+.145,v+.661,.111),f.p(a+.063,v+.661,.111),lamp,MAT.LAMP)
     }
   }else if(mark>=18&&mark<=20){
     f.medallion(u,v,.071,1.761,1.761,ivory)
     f.medallion(u,v,.101,1.639,1.639,ink)
     f.medallion(u,v,.127,1.379,1.379,0x657481,0,.91)
     f.medallion(u,v,.149,.71,.71,trim,0,.21)
     f.panel(u+.17,v-.53,.19,.794,.081,lamp,MAT.STRIP)
   }else if(mark===23){
     f.panel(u,v,.069,2.1,1.38,ink)
     for(const a of opposite){
       f.panel(u+a*.475,v,.091,.87,.824,a>0?trim:ivory)
       for(let j=-4;j<=4;j++)f.panel(u+j*.231,v+.566*a,.109,.147,.117,lamp,MAT.LAMP)
     }
   }else if(mark===25){
     const p=(a,b,t)=>f.p(u+a,v+b,t)
     f.m.tri(p(0,-.852,.096),p(.721,.716,.096),p(-.721,.716,.096),0xffb644)
     f.panel(u,v+.638,.11,1.504,.186,0xe57942)
     for(let j=-1;j<=1;j++)f.medallion(u+.299*j,v+Math.abs(j)*.419-.152,.127,.271,.271,0xbe4f3d,0,0,9)
   }else{
     f.medallion(u,v,.074,1.305,1.305,bronze,0,.852,12)
     f.medallion(u,v,.091,.949,.949,trim,0,0,10)
     for(let j=-1;j<=1;j++)f.panel(u,v+j*.169,.146,1.03-Math.abs(j)*.443,.061,ivory)
   }
 }
}

// Projecting marquee. The sign rests ON the canopy, and is forward of the
// cornice, so the lettering stays legible even when seen from directly below.
function marquee(f,lobby,mark,col,lamp,full,round,name=''){
 const lower=3.298,ht=clamp(lobby-lower-.25,.847,1.728),length=ht*4.38
 if(!full){
   f.plate(0,lower+.5*ht,0,length+.26,ht,1.7,ink)
   f.label(0,lower+.5*ht,1.79,length,ht-.063,mark)
   return
 }
 const {m}=f
 const [x,y,z]=f.p(0,lower,.98)
 shell(m,x,z,f.dx?2.1:length+1.64,f.dx?length+1.64:2.1,round?.81:.23,round?3:1,y-.171,y,col,0,BOTH)
 f.plate(0,lower+.5*ht,.012,length+.32,ht+.054,1.79,ink)
 if(name){
   if(name==='TITAN')titan(f,0,lower+.5*ht,1.89,length*.77,ht*.68)
   else neon(f,name,0,lower+.5*ht,1.889,length*.71,ht*.61,0xffcf8a,false,.135)
   for(const s of opposite){
     f.panel(s*length*.441,lower+.5*ht,1.881,.102,ht*.76,lamp,MAT.LAMP)
     f.panel(0,lower+ht*(.5+s*.441),1.848,length,.059,0xff9766,MAT.LAMP)
   }
 }else f.label(0,lower+.5*ht,1.849,length,ht-.063,mark)
 f.panel(0,lower-.117,2.057,length,.081,lamp,MAT.LAMP)
 for(const s of opposite){
   for(let j=0;j<3;j++){
     const w=1.6-.39*j
     f.panel(s*(length*.5+.18+w*.5),lower+ht*(.73-j*.21),.432,w,.081,lamp,MAT.LAMP)
   }
 }
}

function storefront(m,b,lobby,lod,stone,trim,lamp,style){
 const {x,y,z,w,d,side,mark,seed}=b
 const landmark=isVista(b),mirage=isMirage(b)
 const full=lod===0,shop=style==='shop',deco=style==='deco',hotel=style==='hotel'
 const flagship=style==='spire'
 const curved=hotel||deco||shop||flagship,canopy=shop||style==='brick'||hotel&&seed<.52&&!mirage
 const frame=curved?0x435b64:graphite
 // The structural footprint follows Plan.walls. Only the upper floors recede.
 const sill=full?.46:-.32
 if(full)shell(m,x,z,w+.14,d+.14,.6,2,y-.32,y+.46,shade(stone,.66),MAT.STUCCO,TOP)
 shell(m,x,z,w,d,full?.56:0,2,y+sill,y+lobby-.16,frame,MAT.WINDOW,0,curved?3.7:2.6,1,.62)
 shell(m,x,z,w+.86,d+.86,.98,full?2:0,y+lobby-.16,y+lobby+.18,stone,0,BOTH)
 const front=new Face(m,x,y,z+side*d*.5,side)
 if(curved||mark%3===0)marquee(front,lobby,mark,trim,lamp,full,curved,landmark?'VISTA':flagship?'TITAN':'')
 else if(full){
   front.plate(0,lobby-.77,.02,6.6,.18,2,trim)
   front.panel(0,lobby-.78,2.047,6.25,.085,lamp,MAT.LAMP)
 }
 if(!full)return
 const portals=flagship||deco||hotel&&seed>=.52||shop&&seed<.4||mirage
 if(portals){
    const bays=w<31?5:w<48?7:11
    arcade(front,w-2.15,lobby,stone,trim,bays,.161)
 }
 if(canopy){
    const center=shop?4.65:5.1
    const width=Math.min(13,w*.5-center-1.08)
    const drop=Math.min(.83,lobby-3.71)
    for(const s of opposite)awning(front,s*(center+width*.5),lobby-.32,.45,width,1.34,drop,trim,true)
 }
 entrance(front,2.9,ink,bronze,!shop)
 if(landmark||mirage||shop||flagship||mark===17||curved&&(mark>=16&&mark<=20||mark===23||mark===25||mark===30))displayWindows(front,w-2.15,lobby,landmark||mirage,mark,trim,lamp)
 for(const s of opposite){
   const f=new Face(m,x+s*w*.5,y,z,s,'x')
   if(landmark&&s>0||mirage&&s<0){
     arcade(f,d-2.12,lobby,stone,trim,7,.166)
     marquee(f,lobby,14,trim,lamp,true,true,'HOTEL')
     entrance(f,2.916,ink,bronze,true)
     displayWindows(f,d-2.12,lobby,true,mark,trim,lamp)
     continue
   }
   const columns=Math.max(3,Math.round((d-2)/8.1)),span=(d-2)/columns
   for(let j=0;j<=columns;j++){
     const u=(j-columns*.5)*span
     f.plate(u,(lobby-.14)*.5,.008,.46,lobby-.14,.22,stone,MAT.STUCCO,false)
     if(j===columns)continue
     const center=u+span*.5
     if(curved&&j%2===0){
        f.plate(center,lobby-.94,.01,span-.37,.21,1.19,trim)
        f.panel(center,lobby-.93,1.23,span-.55,.094,lamp,MAT.LAMP)
        f.panel(center,.86,.032,span-.5,.14,bronze)
     }else f.panel(center,lobby*.62,.039,span-.43,.088,stone)
   }
   if(!portals){
     const n=w>34?4:3,dx=(w*.5-1.07)/n
     for(let i=1;i<=n;i++)front.plate(s*dx*i,(lobby-.13)*.5,0,.49,lobby-.13,.26,stone,MAT.STUCCO,false)
   }
 }
}

function hipRoof(m,x,y,z,w,d,height,tile,mat=MAT.TILE){
 const left=x-w*.5,right=x+w*.5,front=z+d*.5,back=z-d*.5
 const a=[left,y,front],b=[right,y,front],c=[right,y,back],e=[left,y,back]
 const u=[x-w*.27,y+height,z],v=[x+w*.27,y+height,z]
 m.quad(a,b,v,u,tile,mat)
 m.quad(c,e,u,v,tile,mat)
 m.tri(b,c,v,tile,mat)
 m.tri(e,a,u,tile,mat)
}

// Rounded corner balconies in glass and plaster. The longer slab is also
// the floor of a wrap-around bay; shorter balconies sit only on the sea side.
function terraces(m,b,lod,lobby,rows,radius,stone,rail,fullWrap){
 const {x,y,z,w,d,h,side,seed}=b
 const step=(h-lobby)/rows
 const steps=lod?1:isVista(b)?5:fullWrap?3:2
 const begin=fullWrap?1:0
 for(let floor=begin;floor<rows;floor++){
   if(lod&&floor!==1||floor>=8&&floor%3)continue
   const level=y+lobby+step*floor+(floor?0:.064)
   const width=fullWrap?w+.97:w*(seed<.28?.56:.77)
   const depth=fullWrap?d+1.36:2.38
   const cz=fullWrap?z+side*.12:z+side*(d*.5+.33)
   const r=fullWrap?radius+.64:1.04
   shell(m,x,cz,width,depth,r,steps,level-.113,level+.17,stone,0,lod?TOP:BOTH)
   if(!lod){
     shell(m,x,cz,width-.19,depth-.13,r-.083,steps,level+.17,level+.96,rail,MAT.GLOSS)
     shell(m,x,cz,width-.14,depth-.095,r-.054,steps,level+.96,level+1.07,ivory)
   }
 }
}

// Troughs hang from balcony rails, above the walkable street. Use folded
// blades and tiny hibiscus flowers instead of an opaque hedge along every bay.
function planter(f,u,v,t,w){
 f.plate(u,v,t-.094,w,.351,.29,0xa1573b)
 f.panel(u,v+.159,t+.231,w+.074,.087,0xe1a574)
 for(let i=0;i<11;i++){
   const a=u+(i-5)*w*.08,b=v+.106
   const x=a+.294*Math.sin(i*2.7),h=b+.384+.226*Math.cos(i*1.57)
   f.m.tri(f.p(a-.182,b,t+.131),f.p(a+.187,b,t+.118),f.p(x,h,t+.197),i%2?0x438a5f:0x617b46,MAT.LEAF)
   if(i%3===0)f.medallion(a,b+.251,t+.244,.179,.159,i%2?0xff9273:0xf25955,0,0,5)
 }
}

// The pink VISTA hotel is the first corner a new driver sees on the paseo.
// Its vertical neon blade is readable from the road in both day and night.
function vista(m,b,lod,lobby){
 const {x,y,z,w,h}=b
 const f=new Face(m,x+w*.5,y,z,1,'x')
 const v=(lobby+h)*.5,span=h-lobby
 f.plate(0,v+.58,-.58,5.25,span+1.26,1.3,0xf5c5a5,MAT.STUCCO)
 f.plate(0,v+.92,.7,3.98,span+1.87,.32,0x106370)
 if(lod===2)return
 neon(f,'VISTA',0,v-.16,1.107,2.33,span-2.16,0xffcd86,true,.14)
 for(const s of opposite){
   f.panel(s*1.78,v+.9,1.065,.096,span+1.53,aqua,MAT.LAMP)
   f.panel(s*2.35,v,.745,.126,span-.12,0xff8055,MAT.LAMP)
 }
 f.medallion(0,h+.5,1.088,1.93,1.93,0xff8758,MAT.LAMP,0,lod?10:20)
 if(lod)return
 const front=new Face(m,x,y,z+b.d*.5)
 const bay=span/Math.round(span/3.41)
 for(const a of opposite){
   planter(f,a*7.7,lobby+bay*(a>0?1:3)+.89,.412,2.4)
   planter(front,a*5.45,lobby+bay*(a>0?2:1)+.812,.74,2.07)
 }
 for(let k=0;k<4;k++){
   const r=3.12-.46*k
   f.panel(0,h+.42-k*.21,1.119,r,.078,0x126773)
 }
 for(const s of opposite){
   for(let k=0;k<3;k++){
     const length=3.67-.72*k
     f.plate(s*(length*.5+2.55),h-.71-k*.47,-.51,length,.23,1.06,ivory)
     f.panel(s*(length*.5+2.55),h-.71-k*.47,.581,length,.092,aqua,MAT.LAMP)
   }
 }
}


// The taxi pickup at Calle Palma has a named hotel on the north-east
// corner. Sunset enamel relief and hand-lettering face both approach roads.
function mirageHotel(m,b,lod,stone,trim,lamp){
 const {x,y,z,w,h}=b
 const f=new Face(m,x-w*.5,y,z,-1,'x')
 const v=h-1.11
 f.plate(0,v,-1,12.41,6.6,1.77,stone,MAT.STUCCO)
 f.plate(0,v-.44,.739,11.86,5.28,.222,trim)
 if(lod===2)return
 f.medallion(0,v+1.12,.991,3.54,3.54,0xffa45b,MAT.STRIP,0,lod?12:26)
 for(let j=0;j<4;j++)f.panel(0,v+1.26-.36*j,1.054,3.61,.086+j*.026,trim)
 f.panel(0,v-.893,1.099,11.48,2.494,0x243b51)
 neon(f,'MIRAGE',0,v-.871,1.178,9.45,1.63,0xffdc9e,false,.136)
 for(const s of opposite){
   f.panel(0,v-.893+s*1.178,1.16,11.34,.079,lamp,MAT.LAMP)
   if(lod===0)for(let k=0;k<3;k++){
     const w=2.69-.564*k
     f.panel(s*(2.16+w*.5),v+1.6-.387*k,1.123,w,.126,lamp,MAT.STRIP)
   }
 }
}

// Every step, observation ring and mast follows the shared collision plan.
// The beacon and the gallery remain recognisable from the far side of the bay.
function crown(m,b,lod,stone,lamp){
 if(!b.roof)return
 const spire=b.style==='spire'
 const metal=mixColor(stone,0xac825b,.49)
 for(const part of b.roof){
   const {kind,x,z,w,d,bottom,top}=part
   const high=top-bottom
   if(kind==='mast'){
     const tip=top-.86
     m.tube([x,bottom,z],[x,tip,z],w*.5,lod?5:9,0xc0c6ce,MAT.METAL,spire?.34:.11,false)
     m.tube([x,tip,z],[x,top,z],spire?.55:.31,6,0xff4739,MAT.GLOW)
     if(spire&&lod<2)for(let i=1;i<=3;i++){
       const y=bottom+high*.213*i,r=w*.5+.44-.408*i
       m.tube([x,y,z],[x,y+.77,z],r,9,i%2?lamp:0xff654b,MAT.STRIP)
     }
   }else if(kind==='tier'||kind==='deco'){
     const deco=kind==='deco',steps=spire?lod?2:5:lod?1:3
     const radius=part.radius
     const skin=deco?MAT.FACADE:MAT.WINDOW
     shell(m,x,z,w,d,radius,steps,bottom,top,stone,skin,TOP,2.4,Math.max(1,Math.round(high/3.5)))
     if(lod===0||spire){
       const color=deco?bronze:lamp
       shell(m,x,z,w+.61,d+.61,radius+.31,steps,bottom+.04,bottom+.46,color,MAT.LAMP,TOP,0,1,.84,shade(stone,.74))
     }
   }else{
     const steps=spire?lod?16:28:lod===2?8:lod?12:18
     const band=(low,up,start,end,color,skin,lid=null)=>
       oval(m,x,z,w,d,bottom+high*low,bottom+high*up,start,end,steps,color,skin,lid)
     if(kind==='gallery'){
       band(0,.29,.58,.969,metal,MAT.METAL)
       band(.29,.34,.969,1,0xffb769,MAT.STRIP)
       band(.34,.75,1,1,graphite,MAT.WINDOW)
       band(.75,.82,1,.987,lamp,MAT.STRIP)
       band(.82,1,.987,.56,metal,MAT.METAL,stone)
     }else if(kind==='lantern'){
       band(0,.65,1,.78,graphite,MAT.WINDOW)
       band(.65,.72,.78,.72,lamp,MAT.STRIP)
       band(.72,1,.72,.32,metal,MAT.METAL,stone)
     }else{
       band(0,.69,1,.879,ink,MAT.WINDOW)
       if(lod<2)band(.69,.75,.879,.846,lamp,MAT.LAMP)
       band(lod===2?.69:.75,1,lod===2?.879:.846,.51,metal,MAT.METAL,stone)
     }
   }
 }
}

// Glass landmarks keep a dense central core for the Horizon occlusion test.
// A short setback below the crown and swept corner glazing soften the skyline.
function tower(m,b,lod){
 const {x,y,z,w,d,h,color,seed,style,mark}=b
 const spire=style==='spire',lobby=clamp(h*.31,4.4,5.3)
 const accent=spire?aqua:light[mark%light.length]
 const body=mixColor(color,0x58808e,.23),stone=mixColor(color,ivory,.23)
 const round=style==='glass'&&(seed>.36||seed<.18&&h>66)
 const drum=b.roof?.[0].kind==='drum'
 const radius=Math.min(w,d)*(spire?.202:drum?.36:round?.269:seed>.56?.137:.055)
 const steps=lod===2?(radius>2.7?1:0):lod?(drum||spire?2:1):drum||spire?6:round?4:3
 const top=y+h,rows=Math.max(2,Math.round((h-lobby)/3.6))
 const gap=round?.55:.37
 shell(m,x,z,w-gap*2,d-gap*2,radius,steps,lod===2?y-.32:y+lobby,top,body,MAT.WINDOW,TOP,2.34,rows)
 crown(m,b,lod,stone,accent)
 if(spire)for(const s of opposite){
   const f=new Face(m,x,y,z+s*(d*.5-gap),s)
   if(lod===2)f.panel(0,h-11,.94,21.6,6.47,ink)
   else f.plate(0,h-11,0,21.6,6.47,.94,ink)
   titan(f,0,h-11,1.097,19.73,4.29,!lod)
   if(lod===2)continue
   const flank=new Face(m,x+s*(w*.5-gap),y,z,s,'x')
   const n=lod?12:24
   flank.medallion(0,h-11,.093,10.48,10.48,ink,0,0,n)
   flank.medallion(0,h-11,.174,9.78,9.78,accent,MAT.STRIP,.915,n)
   flank.panel(0,h-9.17,.239,5.61,1.51,0xffdb98,MAT.STRIP)
   flank.panel(0,h-11.94,.253,1.76,4.03,0xffdb98,MAT.STRIP)
   for(const a of opposite)for(let k=0;k<3;k++){
     const span=5.725-k*1.472
     flank.panel(a*(5.72+span*.5),h-10.07-.93*k,.169,span,.368,accent,MAT.LAMP)
   }
 }
 if(lod===2)return
 storefront(m,b,lobby,lod,stone,graphite,accent,style)
 shell(m,x,z,w,d,radius+gap,steps,top-.33,top+.33,stone,0,BOTH)
 const pitch=(h-lobby)/rows
 if(lod)return
 for(let k=1;k<rows;k++){
   if(k%4!==0||k>15&&k%8)continue
   const line=y+lobby+k*pitch
   shell(m,x,z,w-.19,d-.19,radius+gap-.1,round?4:2,line-.19,line+.14,stone,0,BOTH)
 }
 const extent=w*.5-gap-radius
 for(const s of opposite){
   const sideWall=new Face(m,x+s*(w*.5-gap),y,z,s,'x')
   const run=h-lobby+.88,center=(h+lobby+.68)*.5
   for(const a of opposite){
     const u=a*(d*.5-gap-radius-.71)
     sideWall.plate(u,center,-.03,1.18,run,.88,stone,MAT.METAL)
     sideWall.panel(u,center,.891,.217,run-.9,accent,MAT.LAMP)
   }
   const f=new Face(m,x,y,z+s*(d*.5-gap),s)
   const n=round?1:3
   for(const a of opposite)for(let k=0;k<n;k++){
     const u=a*(extent-.43-k*(extent-.68)/n)
     f.plate(u,center,-.014,k?.31:.72,run,.76,stone,MAT.METAL)
     if(!k)f.panel(u,center,.78,.107,run-.24,accent,MAT.LAMP)
   }
 }
}

function decoCrest(m,b,lod,lobby,stone,trim,lamp){
 const {x,y,z,w,d,h,side}=b
 const f=new Face(m,x,y,z+side*d*.5,side)
 const span=h-lobby,width=clamp(w*.24,4.8,8.75)
 if(lod===2){
   f.plate(0,h+1.32,-.87,width*.71,3.54,1.52,stone)
   return
 }
 for(let i=0;i<3;i++){
   const rise=1.1*(i+1),length=width*(1-.255*i)
   f.plate(0,lobby+(span+rise+.045*i)*.5,-.87,length,span+rise-.045*i,1.21+.21*i,i===1?trim:stone,MAT.STUCCO)
 }
 const size=width*.32
 f.medallion(0,h+1.33,.827,size,size,trim,0,0,lod?9:20)
 f.medallion(0,h+1.33,.889,size*.75,size*.75,lamp,MAT.LAMP,.64,lod?9:20)
 if(lod===1)return
 for(const s of opposite){
   f.panel(s*width*.315,lobby+span*.49,.589,.14,span*.94,lamp,MAT.LAMP)
 }
 if(span>14&&b.seed<.54){
   const size=Math.min(span*.78,18.3)
   f.panel(0,lobby+span*.51,.834,2.38,size+.68,ink)
   neon(f,'HOTEL',0,lobby+span*.51,.927,1.66,size,lamp,true,.139)
 }else for(let i=-1;i<=1;i++)f.panel(i*.47,lobby+span*.47,.834,.196,span*.79,trim)
}

function town(m,b,lod){
 const {x,y,z,w,d,h,color,seed,style,mark,side}=b
 // Vista's exact lot is part of the seeded beachfront row. Vary colour,
 // arches, trim and balcony styles across all the other addresses.
 const landmark=isVista(b),mirage=isMirage(b)
 const hotel=style==='hotel',deco=style==='deco',brick=style==='brick',shop=style==='shop'
 const lobby=shop?4.7:clamp(h*.37,3.98,5.16)
 const steps=lod?1:landmark?5:3
 const top=y+h,rows=Math.max(1,Math.round((h-lobby)/3.41))
 const wrap=hotel&&(seed>.63||landmark||mirage)
 const stone=landmark?0xffe6bf:mixColor(ivory,color,.25)
 const body=landmark?0xee9a86:brick?mixColor(0xa85942,color,.4):mixColor(color,ivory,.1)
 const code=(mark+Math.floor(seed*11))%paint.length
 const trim=landmark?0x127b7e:mirage?0x9a3b55:paint[code],lamp=landmark?aqua:mirage?0xff815b:light[code]
 const radius=shop?2.46:brick?1.06:Math.min(w,d)*(wrap?.194:seed>.42?.134:.078)
 const gap=shop?.19:brick?.22:wrap?.58:.44
 const pitched=brick&&seed>.34||hotel&&seed<.24&&!mirage
 if(lod<2)storefront(m,b,lobby,lod,stone,trim,lamp,style)
 const skin=shop?MAT.STUCCO:MAT.FACADE
 shell(m,x,z,w-gap*2,d-gap*2,radius,lod===2&&radius<2.1?0:steps,lod===2?y-.32:y+lobby,top,body,skin,pitched?0:TOP,brick?3.18:3.88,rows)
 if(pitched)hipRoof(m,x,top+.12,z,w+.59,d+.59,Math.min(3.5,w*.11),seed>.55?0x945243:0xa96a47)
 if(shop&&lod===2)return
 if(deco){
   decoCrest(m,b,lod,lobby,stone,trim,lamp)
   crown(m,b,lod,stone,lamp)
 }
 if(landmark)vista(m,b,lod,lobby)
 if(mirage)mirageHotel(m,b,lod,stone,trim,lamp)
 if(lod===2){
   if(pitched)shell(m,x,z,w+.63,d+.63,0,0,top-.15,top+.12,stone)
   return
 }
 const capW=w+.56,capD=d+.56
 shell(m,x,z,capW,capD,pitched?0:radius+gap+.28,steps,top-.29,top+.12,stone,0,BOTH)
 if(hotel)terraces(m,b,lod,lobby,rows,radius,stone,mixColor(0x348f9a,trim,.23),wrap)
 if(!pitched&&!shop&&!b.roof){
   // Separate glass atriums, clerestories and occupied penthouses.
   // Their upper faces catch the sunset when seen from an aircraft.
   const cx=x+w*.093,cz=z-d*.08,a=w*(deco?.47:.36),q=d*.29
   const glass=mixColor(0x235165,trim,.18)
   if(hotel&&h>18||deco&&h>26){
     const ht=top+Math.min(5.36,h*.076+1.36),r=Math.min(a,q)*.37
     shell(m,cx,cz,a,q,r,lod?1:3,top+.12,ht,glass,MAT.WINDOW,lod?TOP:0,2.88)
     if(!lod)shell(m,cx,cz,a+.57,q+.57,r+.28,3,ht-.214,ht+.08,stone,0,BOTH)
   }else if(seed<.58){
     oval(m,cx,cz,a,q,top+.13,top+1.61,1,.76,lod?8:16,glass,MAT.GLASS,graphite)
     if(!lod)oval(m,cx,cz,a,q,top+.26,top+.55,1,.95,16,bronze,MAT.METAL)
   }else{
     shell(m,cx,cz,a,q,0,0,top+.12,top+.73,graphite,MAT.METAL)
     hipRoof(m,cx,top+.73,cz,a,q,1.33,glass,MAT.GLASS)
   }
 }
 if(lod===1)return
 if(shop){
   const front=new Face(m,x,y,z+side*d*.5,side)
   const height=h-lobby
   for(let j=0;j<3;j++){
     const plate=(w-6.2)*(.95-.23*j)
     front.plate(0,lobby+height*.48-.36+j*.36,-.23,plate,.119,.4,j===1?trim:stone)
   }
   for(const s of opposite){
     const f=new Face(m,x+s*w*.5,y,z,s,'x')
     f.plate(0,lobby-.57,.07,8.51,2.19,1.61,ink)
     f.label(0,lobby-.57,1.72,8.18,1.98,mark)
   }
 }else if(deco){
   const pitch=(h-lobby)/rows
   for(let k=1;k<rows;k++){
     if(k>4&&k%5)continue
     const line=y+lobby+pitch*k
     shell(m,x,z,w-.12,d-.12,radius+gap-.06,2,line-.097,line+.144,stone,0,BOTH)
   }
   for(const s of opposite){
      const f=new Face(m,x+s*(w*.5-gap),y,z,s,'x')
      for(let j=-1;j<=1;j++){
        const end=h+1.33-.56*Math.abs(j)
        f.plate(j*1.24,(end+lobby)*.5,0,.99,end-lobby,.54,stone,MAT.STUCCO)
        f.panel(j*1.24,(end+lobby)*.5,.57,.17,end-lobby-.39,j?trim:lamp,j?0:MAT.LAMP)
      }
   }
 }else if(brick)brickBalconies(m,b,lobby,rows,gap,stone,trim)
 if(!pitched){
   shell(m,x,z,w+.39,d+.39,radius+gap+.19,steps,top+.12,top+.26,deco||wrap?lamp:trim,deco||wrap?MAT.LAMP:0,TOP,0,1,.84,shade(stone,.79))
   if(!shop&&seed<.68&&!b.roof){
     m.box(x-w*.21,top+.91,z+d*.1,2.83,1.31,2.52,0xa0abb0,MAT.METAL)
     m.tube([x-w*.21,top+1.56,z+d*.1],[x-w*.21,top+1.7,z+d*.1],.87,10,graphite)
   }
 }
}


function brickBalconies(m,b,lobby,rows,gap,stone,trim){
 const {x,y,z,w,d,h,side}=b
 const f=new Face(m,x,y,z+side*(d*.5-gap),side)
 const pitch=(h-lobby)/rows
 const bays=Math.max(2,Math.round((w-gap*2-2.12)/3.18))
 const span=(w-gap*2-2.12)/bays
 for(const a of opposite){
   const u=a*(bays*.5-1.5)*span
   f.plate(a*(w*.5-gap-1.33),(h+lobby)*.5,0,.62,h-lobby,.3,0xa66653,MAT.BRICK)
   for(let k=0;k<Math.min(rows,4);k++){
     const v=lobby+pitch*k
     f.plate(u,v+.17,.01,span+.56,.19,1.14,stone)
     f.panel(u,v+.79,1.09,span+.38,.79,trim,MAT.GLOSS)
     f.panel(u,v+1.23,1.12,span+.46,.109,graphite)
     for(const s of opposite){
       f.panel(u+s*span*.44,v+pitch*.58,.039,.41,pitch*.68,trim)
       f.plate(u+s*(span*.5+.17),v+.739,0,.08,.98,1.08,graphite)
     }
   }
 }
}

function villa(m,b,lod){
 const {x,y,z,w,d,h,side,seed,color}=b
 const top=y+h,upper=h>6.55
 const body=mixColor(color,ivory,.27),tile=seed>.6?0xa9503d:seed>.25?0xbc6c50:0x546577
 const pitch=seed>.27||w<20
 const wall=upper?3.58:h
 const setback=upper?Math.min(1.81,w*.055):0
 const width=w-setback*2,depth=d-setback*2
 const radius=upper?Math.min(3.21,w*.116):.62
 if(lod===2){
   shell(m,x,z,w,d,0,0,y-.32,top,body,MAT.FACADE,TOP,4.21,upper?2:1)
 }else{
   shell(m,x,z,w,d,.58,2,y-.32,y+wall,body,MAT.FACADE,upper?TOP:0,4.23,1)
   if(upper){
     shell(m,x,z,width,depth,radius,lod?1:3,y+wall,top,body,MAT.FACADE,0,3.98)
     shell(m,x,z,w+.59,d+.59,.94,1,y+wall-.13,y+wall+.19,ivory,0,BOTH)
   }
 }
 const eave=lod===2?0:.18
 if(lod<2)shell(m,x,z,width+.88,depth+.88,pitch?0:radius+.41,lod?1:2,top-.24,top+eave,ivory,0,BOTH)
 if(pitch)hipRoof(m,x,top+eave,z,(lod===2?w:width)+.84,(lod===2?d:depth)+.84,Math.min(3.8,w*.096),tile)
 if(lod===2)return
 const front=new Face(m,x,y,z+side*d*.5,side)
 const garage=w*.255*side,garageW=clamp(w*.264,4.46,6.78)
 const wood=seed>.61?0x744837:seed>.3?0x276d6e:0x455b76
 // The street face gets its own openings. Garage follows the existing drive,
 // while the front path stays level all the way to the threshold.
 front.panel(0,wall*.5-.05,.029,w-1.12,wall+.02,body,MAT.STUCCO)
 front.plate(garage,1.43,.04,garageW+.37,2.88,.085,shade(body,.56))
 front.panel(garage,1.39,.157,garageW,2.74,seed>.68?wood:shade(ivory,.76))
 front.plate(0,1.43,.041,2.48,2.93,.105,wood)
 if(lod===1)return
 front.panel(0,1.21,.17,1.95,2.34,0x704638)
 arch(front,0,2.17,.151,2.03,.82,3.21,.101,ivory,9)
 for(const s of opposite){
   front.plate(s*1.14,1.54,.09,.26,3.18,.165,ivory,MAT.STUCCO)
   front.panel(s*.395,1.54,.199,.56,1.07,0x32424f,MAT.GLOSS)
   front.plate(s*1.36,1.96,.07,.155,.48,.13,bronze)
   front.panel(s*1.36,1.96,.222,.13,.32,0xffd69a,MAT.LAMP)
 }
 front.plate(.77,1.1,.19,.066,.32,.072,bronze,MAT.METAL)
 for(let i=1;i<=5;i++)front.panel(garage,i*.46,.182,garageW-.13,.038,shade(body,.51))
 for(let i=-1;i<=1;i++)front.panel(garage+i*garageW*.29,2.53,.19,garageW*.23,.24,0x354455,MAT.GLOSS)
 const n=clamp(Math.round((w*.5-2.23)/4.21),1,4),span=(w*.5-2.38)/n
 for(let i=0;i<n;i++){
   const u=-side*(1.55+(i+.5)*span),win=Math.min(2.4,span*.52)
   front.panel(u,1.96,.081,win,1.75,ink,MAT.WINDOW)
   for(const s of opposite)front.panel(u+s*win*.633,1.96,.107,win*.237,1.82,wood)
   front.plate(u,1.025,.04,win+.51,.12,.19,ivory)
   front.panel(u,2.31,.102,win,.057,ivory)
 }
 if(!pitch||seed>.67)awning(front,garage,3.29,.033,garageW+.67,1.06,.31,wood,false)
 if(upper){
   const cx=x-w*.164
   shell(m,cx,z+side*(d*.5-.28),w*.39,2.26,.94,3,y+wall+.19,y+wall+.98,wood,MAT.GLOSS)
   shell(m,cx,z+side*(d*.5-.28),w*.39+.12,2.31,.99,3,y+wall+.98,y+wall+1.09,ivory,0,TOP)
 }
 if(pitch&&seed<.69)m.box(x-w*.29,top+1.38,z+.23*d,1.11,3.13,1.02,0xae6f53,MAT.BRICK)
}

// North-light industrial roofs. The glazed face of each sawtooth is a
// separate material, visible from high roads, aircraft and the port cranes.
function warehouse(m,b,lod){
 const {x,y,z,w,d,h,color,mark,seed}=b
 const top=y+h,teeth=Math.max(2,Math.round(w/24)),span=w/teeth
 const rise=h*.21,front=z+d*.5,back=z-d*.5
 shell(m,x,z,w,d,0,0,y-.32,top,color,MAT.STUCCO)
 for(let i=0;i<teeth;i++){
   const left=x-w*.5+i*span,right=left+span,peak=right-2.3
   const a=[left,top,front],p=[peak,top+rise,front],q=[right,top,front]
   const j=[left,top,back],s=[peak,top+rise,back],k=[right,top,back]
   m.quad(a,p,s,j,0x76838c)
   m.quad(p,q,k,s,graphite,MAT.WINDOW,[[0,0],[0,1],[d*.25,1],[d*.25,0]])
   m.tri(a,q,p,color,MAT.STUCCO)
   m.tri(k,j,s,color,MAT.STUCCO)
 }
 if(lod===2)return
 const tint=seed>.5?0x2d6875:0xb34e37
 const bays=Math.floor(w/16),pitch=(w-2.2)/bays
 for(const s of opposite){
   const f=new Face(m,x,y,z+s*d*.5,s)
   const head=Math.min(6.7,h*.59)
   f.plate(0,h-.19,.01,w+.31,.39,.61,graphite)
   f.plate(0,head+.48,.01,w-1.34,.29,1.37,tint)
   if(h>10)f.label(0,h-4,.16,18.3,4.01,mark)
   const side=new Face(m,x+s*w*.5,y,z,s,'x')
   const count=Math.floor(d/4)
   side.panel(0,h*.71,.066,d-1.36,h*.276,graphite,MAT.WINDOW,[[0,1],[count,1],[count,0],[0,0]])
   side.plate(0,h*.55,0,d,.29,.34,tint)
   if(lod===0)for(let k=-2;k<=2;k++)side.plate(d*.214*k,h*.5,0,.56,h,.258,graphite)
   for(let i=0;i<bays;i++){
     const u=(i+.5-bays*.5)*pitch
     const width=Math.min(pitch-2.14,10.38)
     f.plate(u,head*.5,0,width+.51,head+.26,.144,graphite)
     f.panel(u,head*.5,.174,width,head,0x65727a)
     if(lod===1)continue
     for(let k=1;k<7;k++)f.panel(u,head*k/7,.209,width-.16,.091,0x465059)
     for(let k=-1;k<=1;k++)f.panel(u+k*width*.286,head*.64,.243,width*.239,head*.096,0x22394b,MAT.GLOSS)
     for(const a of opposite){
       f.plate(u+a*(width*.5+.54),1.1,0,.54,2.31,.231,0xffba39)
       for(let j=0;j<3;j++)f.panel(u+a*(width*.5+.54),.49+j*.67,.261,.53,.27,ink)
     }
     f.panel(u,head+.47,1.416,width*.34,.12,0xffd188,MAT.LAMP)
   }
 }
}

export function buildHouse(m,b,lod){
 if(b.room)service(m,b,lod)
 else if(b.style==='villa')villa(m,b,lod)
 else if(b.style==='warehouse')warehouse(m,b,lod)
 else if(b.style==='tower'||b.style==='glass'||b.style==='spire')tower(m,b,lod)
 else town(m,isMirage(b)?{...b,mark:47,color:0xe9a07c}:b,lod)
}
