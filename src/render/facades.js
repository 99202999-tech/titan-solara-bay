// Close architectural detail for the existing Solara shells. All dimensions
// here follow the integer window schedule and lobby openings in architecture.js.
// The footprint, entrances and furniture are still owned by Plan and its worker.
import {facadePart} from '../assets/facades.js'
import {chunkAt} from '../world/geo.js'
import {clamp} from '../core/math.js'
import {MAIN,CAST,BLEND} from './batch.js'

const faces=[[0,1],[1,0],[0,-1],[-1,0]],sides=[-1,1]
const colors=[0x087b84,0xab424b,0x346787,0xde6b48,0x6a587b,0xc35c4f,0x317866]
const muted=[0x395c53,0x664236,0x195761,0xa5744f,0x543b46,0x3f5157,0x605141]
const fixed={garage:0xcc5142,dealer:0x72a9b5,cafe:0xcb5d40,radio:0xd8644c,shop:0x318674,
 bank:0xad8041,arcade:0x695288}
const layouts=new WeakMap(),libraries=new WeakMap()
const distant={sash:'sashFar',brick:'brickFar',fluted:'flutedFar',balcony:'balconyFar',
  shutter:'shutterFar',shadeHood:'shadeFar'}
const tall=new Set(['foyer','pillar','cornerLamp','geoArch','fanlight','servicePanel','doorPost','soffit'])
const center={sconce:0,cooling:0,louvres:0,garden:0,service:0,coffee:0,sunburst:0,venetian:2.486,
   soffit:3.64,ribbon:.26,fluted:1.703,shutter:1.7,drape:1.7,sash:1.7,brick:1.7,glassFin:1.8,
   valance:.76,shadeHood:2.674,balcony:.562,railTurn:.56,vistaRail:.56,base:.24,palmetto:.849}
// Keep the architectural outlines together while entering a city block.
// Small props have individual shorter ranges to keep costs under control.
const envelope=new Set(['sash','brick','glassFin','curved1','curved2','curved3','vistaBend','railTurn',
  'vistaRail','balcony','pillar','jamb','cornerLamp','geoArch','windowFrame','fluted','ribbon'])

function schedule(b){
 const {w,d,h,style,seed,mark}=b
 const shop=style==='shop',deco=style==='deco',hotel=style==='hotel',brick=style==='brick'
 const office=style==='spire'||style==='glass'||style==='tower'
 const vista=hotel&&Math.abs(b.x-213.9)<.1&&Math.abs(b.z-682.45)<.1
 const mirage=hotel&&Math.abs(b.x+813.333)<.1&&Math.abs(b.z-442.45)<.1
 const wrap=hotel&&(seed>.63||vista||mirage)
 const lobby=office?clamp(h*.31,4.4,5.3):shop?4.7:clamp(h*.37,3.98,5.16)
 const round=style==='glass'&&(seed>.36||seed<.18&&h>66)
 const radial=style==='spire'?.202:b.roof?.[0]?.kind==='drum'?.36:round?.269:seed>.56?.137:.055
 const gap=office?round?.55:.37:shop?.19:brick?.22:wrap?.58:.44
 const radius=office?Math.min(w,d)*radial:shop?2.46:brick?1.06:Math.min(w,d)*(wrap?.194:seed>.42?.134:.078)
 const rows=Math.max(office?2:1,Math.round((h-lobby)/(office?3.6:3.41)))
 const code=(mark+Math.floor(seed*11))%7
 const tint=fixed[b.room?.type]??(vista?0x147572:mirage?0x9a3b55:office?0x344953:colors[code])
 const portals=style==='spire'||deco||hotel&&seed>=.52||shop&&seed<.4||mirage
 return {b,vista,mirage,wrap,hotel,shop,brick,deco,office,portals,lobby,gap,radius,rows,
    tint,accent:muted[code],roll:Math.floor(seed*65521)}
}

// Each batch item uses a cardinal local basis. Different widths and floor
// heights reuse the same vertex buffer. Large placements are built once
// and released together with their streamed tile, including after LOD swaps.
function wall(plan,dx,dz){
 const {b}=plan
 const across=dx?b.d:b.w
 const x=b.x+dx*b.w*.5,z=b.z+dz*b.d*.5
 const a={...plan,x,z,dx,dz,across,front:dz===b.side,blade:dx===1&&plan.vista||dx===-1&&plan.mirage,items:[]}
 a.put=(id,u,v,t,sx,sy,distance,casts=false,sz=1,accent=a.tint,bend=false)=>{
   const mat=new Float32Array(16)
   mat[0]=dz*sx;mat[2]=-dx*sx;mat[5]=sy;mat[8]=dx*sz;mat[10]=dz*sz
   mat[12]=x+dz*u+dx*t;mat[13]=b.y+v;mat[14]=z-dx*u+dz*t;mat[15]=1
   const high=tall.has(id)
   const rise=(center[id]??(high?2.42:1.16))*sy
   const profile=envelope.has(id)
   const far=profile?(plan.vista||plan.mirage?111:b.z>611?97:distance):distance
   a.items.push({id,mat,casts,accent,bend,profile,d2:far*far,
     y:mat[13]+rise,r:bend?5*sx+1.79:Math.max(high?3.43:2.27,2.21*sx,1.81*sy)})
 }
 if(b.room)venue(a)
 else{
   ground(a)
   if(!a.shop)upper(a)
 }
 return a.items
}

// Model placement is keyed by the address, never by the render frame.
function shopBay(a,u,w,base,head,i,keep=false,t=0){
 if(w<1.38||head-base<1.33)return
 const {put,b,roll}=a
 const sx=w*.25,sy=(head-base)/2.4,code=(roll+i*17+137)%12
 if(keep)return
 put('windowFrame',u,base,t,sx,sy,76)
 const cafe=b.room?.type==='cafe'||b.mark===16||b.mark===25||b.mark===30
 const audio=b.room?.type==='radio'||b.mark>=18&&b.mark<=20
 const close=cafe?'cafe':audio?'hiFi':code<5?'gallery':code<8?'cafe':'hiFi'
 const part=code===9||code===11?'blinds':close
 // Leave some bays completely reflective. Modelled display windows get
 // recessed furniture and a thin layer of clear glass over the contents.
 if(code===2||code===5||code===8)return
 put(part,u,base,t,sx,sy,45)
 put('glass',u,base,t,sx,sy,45)
}

function colonnade(a){
 const {across,b,put,lobby,blade,vista,mirage}=a
 const w=across-(blade?2.12:2.15),n=blade?7:b.w<31?5:b.w<48?7:11
 const span=w/n,sy=lobby/4.8,spring=lobby*.57
 for(let j=0;j<=n;j++){
   const u=(j-n*.5)*span
   put('pillar',u,0,0,1,sy,86,true)
   if(j===1||j===n-1)put('sconce',u,Math.max(2.398,.437*lobby),0,.87,.96,53)
   if(j===n)continue
   const center=u+.5*span,sx=(span-.43)/4
   put('geoArch',center,0,0,sx,sy,97,true)
   const central=Math.abs(center)<.15
   if(!central)put('fanlight',center,0,0,sx,sy,42)
   if(!central&&(vista||mirage))put('sunburst',center,spring+.483,.168,.513,.513,76)
   const logo=(vista||mirage)&&Math.abs(center)<span*1.3
   const emblem=Math.abs(Math.abs(center)-w*.25)<span*.5&&
     ((b.style==='shop'||b.style==='spire')||[16,17,18,19,20,23,25,30].includes(b.mark))
   if(!central)shopBay(a,center,span-.708,.467,spring-.092,j,logo||emblem)
 }
}
function ground(a){
 const {across:w,put,b,lobby,front,blade,portals,shop,deco}=a
 const prime=front||blade
 if(a.hotel||shop||deco)put('cornerLamp',w*.5-.56,0,-.56,1,lobby/4.8,73,false,1,a.tint,true)
 const bays=Math.max(3,Math.round((w-1.6)/4))
 const dx=(w-1.6)/bays
 for(let k=0;k<bays;k++){
   const u=(k+.5-bays*.5)*dx
   if(!prime||Math.abs(u)>dx*.5+1.65)put('base',u,0,0,dx*.25,1,59)
   if((a.vista||a.mirage||deco)&&Math.abs(u)>dx*.5+2.741)put('ribbon',u,lobby-.136,.431,dx*.25,.583,69)
 }
 if(prime){
   put('foyer',0,0,0,shop?.777:1,1,49)
   if(plateSign(a)){
     const wide=clamp(lobby-3.548,.847,1.728)*4.38+1.64
     put('soffit',0,0,0,(wide-1.78)/6.43,1,49)
   }
 }
 if(blade||front&&portals){
   colonnade(a)
   return
 }
 const cap=Math.min(3.194,lobby-.998)
 if(front){
   const n=w>34?4:3,step=(w*.5-1.07)/n
   for(const s of sides)for(let k=1;k<=n;k++){
     const x=s*step*k
     put('pilaster',x,0,0,.99,cap/3.122,72,true)
     if(k===1)put('sconce',x,2.421,.068,.88,.88,46)
     const u=x-s*.5*step
     if(k===1)continue
     const logo=Math.abs(Math.abs(u)-(w-2.15)*.25)<.53*step&&
       (shop||[16,17,18,19,20,23,25,30].includes(b.mark))
     shopBay(a,u,step-.57,.473,cap,k+(s>0?7:0),logo)
     put('valance',u,cap,-.003,(step-.47)/4,(lobby-cap-.165)/3.218,76)
   }
 }else{
   const n=Math.max(3,Math.round((w-2)/8.1)),step=(w-2)/n
   for(let j=0;j<=n;j++){
     const u=(j-.5*n)*step
     if(a.dx){
        put('pilaster',u,0,0,.974,cap/3.122,71,true)
        if((j+1)%3===0)put('sconce',u,2.407,.072,.84,.83,41)
     }
     if(j===n)continue
     const span=step-.511
     const head=shop&&Math.abs(u+step*.5)<step?lobby-1.812:cap
     for(let k=0;k<2;k++){
       const center=u+step*.5+(k-.5)*span*.5
       shopBay(a,center,span*.5-.036,.466,head,j*2+k)
       if(!shop||Math.abs(center)>5.27)put('valance',center,cap,0,span/8,(lobby-cap-.162)/3.218,68)
     }
   }
 }
}
function plateSign(a){
 return a.blade||a.hotel||a.shop||a.deco||a.b.style==='spire'||a.b.mark%3===0
}

function venue(a){
 const {b,front,put,dx}=a
 const span=(b.w-b.gap)*.5
 if(front){
   for(const s of sides){
     const u=s*(b.w+b.gap)*.25
     put('doorPost',s*(b.gap*.5+.32),0,0,1,1,67)
     if(b.room.type==='garage'){
        put('servicePanel',u,0,0,(span-2.27)/4,1,79)
        put('louvres',u,5.984,.463,(span-1.6)/4,1,77,true)
        put('service',u,5.968,.68,1.63,.98,57)
     }else{
        const bay=(span-2.04)/4
        const arched=b.room.type==='cafe'||b.room.type==='bank'
        for(let j=0;j<4;j++){
           const x=u+(j-1.5)*bay
           const skip=(j===0&&s>0)||(j===1||j===2)&&['radio','arcade'].includes(b.room.type)
           shopBay(a,x,bay-.296,1.38,arched?3.4:4.327,j+(s>0?4:0),skip,.241)
           if(arched)put('geoArch',x,.963,.224,(bay-.27)/4,.897,73,true)
        }
        put('louvres',u,5.993,.463,(span-1.45)/4,.816,78)
        if(b.room.type==='cafe')put('coffee',u,5.973,.68,1.67,.884,54)
     }
   }
 }else if(dx){
   const count=6
   for(let j=0;j<count;j++){
     const x=(j+.5-count*.5)*(b.d-1.4)/count
     if(Math.abs(x)>5.692){
       put('louvres',x,1.562,.233,.862,.791,64)
       put('cooling',x,5.954,.499,.91,.859,49,true)
     }
   }
 }
}

function railing(a,k,v){
 const {put,b,wrap,across:w,front,dx,blade,radius,roll}=a
 if(wrap?k===0:!front)return
 if(k>=8&&k%3)return
 const span=wrap?w-.344-radius*2:w*(b.seed<.28?.56:.77)-2.134
 const n=Math.max(2,Math.round(span/3.764)),step=span/n
 const t=wrap?dx?.39:front?.735:.495:1.455
 const shift=wrap&&dx?-.12*dx*b.side:0
 if(wrap){
    const scale=(radius+.557)/5
    const u=w*.5-radius+(dx?.058+shift:-.167)
    const depth=-radius+(dx?-.167:.058+.12*a.dz*b.side)
    put(a.vista?'vistaRail':'railTurn',u,v,depth,scale,1,87,false,scale,a.tint,true)
 }
 for(let j=0;j<n;j++){
   let u=shift+(j+.5-n*.5)*step,width=step
   if(blade&&(a.vista||b.h-v<5.4)){
     // Trim the last panel to the edge of the projecting enamel sign.
     const edge=a.vista?2.637:6.23,end=Math.abs(u)+step*.5
     if(end<=edge+.387)continue
     if(end-step<edge){
       width=end-edge
       u=Math.sign(u)*(end+edge)*.5
     }
   }
   put('balcony',u,v,t,width*.25,1,88,false,.64)
   // The original Vista balconies already have four hanging flower boxes.
   const oldBox=blade?(k===1?7.7:k===3?-7.7:0):front?(k===2?5.45:k===1?-5.45:0):0
   if(width<1.871||a.vista&&oldBox&&Math.abs(u-oldBox)<2.437)continue
   const edge=j===0||j===n-1,code=roll+j*7+k*13
   if(a.vista?edge&&(j===0?k%2===0:k%2===1):code%9===1){
      put('palmetto',u,v+.147,t-.39,.879,1.09,a.vista?109:73,true,.896)
   }else if(a.vista?code%3===0&&k>1:code%6===1){
      put('garden',u,v+1.172,t-.258,1.169,.986,a.vista?98:67,true)
   }
 }
}
function upper(a){
 const {put,b,lobby,roll,radius,gap,deco,office,brick,hotel,rows,dx,blade,front}=a
 const pitch=(b.h-lobby)/rows
 const run=a.across-2*(gap+radius)
 const n=Math.max(1,Math.round(run/(office?2.34:brick?3.18:3.88)))
 const span=run/n
 const sx=span/(office?2.34:4),sy=pitch/(office?3.6:3.4)
 if(sx<.54)return
 for(let k=0;k<Math.min(rows,office?14:12);k++){
   const v=lobby+pitch*k
   if(hotel)railing(a,k,v+(k?0:.064))
   if(blade&&a.vista){
     // The centre VISTA blade otherwise clips an upper window in half.
     for(const side of sides)put('jamb',side*(span+2.625)*.5,v,-gap,span-2.625,sy,107)
   }
   if((hotel||deco)&&radius>=1.364){
     const u=a.across*.5-gap-radius,scale=radius/5
     const count=Math.max(1,Math.round(radius*Math.PI*.5/3.88))
     put(a.vista?'vistaBend':'curved'+count,u,v,-gap-radius,scale,sy,78,false,scale,a.tint,true)
   }
   for(let j=0;j<n;j++){
     const u=(j+.5-n*.5)*span
     if(blade&&(a.vista||b.h-v<5.4)&&Math.abs(u)<span*.5+(a.vista?2.641:6.23))continue
     if(deco&&(dx||front)&&Math.abs(u)<span*.5+(dx?1.77:clamp(b.w*.12,2.4,4.375)))continue
     if(office){
       if(!j||j===n-1)continue
       put('glassFin',u,v,-gap,sx,sy,62)
       continue
     }
     const code=(roll+j*13+17*k+(dx+1)*5)%31
     const rail=brick&&front&&k<4&&(j===1||j===n-2)
     const depth=brick?.875:1
     put(brick?'brick':'sash',u,v,-gap,sx,sy,82,false,depth)
     if(a.vista||hotel&&!a.wrap&&k===0||deco&&(k===0||k===1)){
        put('fluted',u,v,-gap,sx,sy,81,false,depth)
     }
     if(code%6===0)put('venetian',u,v,-gap,sx,sy,36,false,depth)
     else if(code%5===1||a.vista&&code%3===0)put('drape',u,v,-gap,sx,sy,a.vista?88:48,false,depth)
     if(rail)continue
     const balcony=hotel&&(a.wrap||front)
     const blind=a.vista?(k===0||k===rows-1&&j%3===1||k===3&&j%4===0):a.wrap&&k===0&&code%4!==1
     if(blind){
        put('shadeHood',u,v,-gap,sx,sy,a.vista?113:81,true,1,a.tint)
     }else if((code===7||code===19)&&!balcony&&k>0){
        put('cooling',u,v+.845,-gap,1,1,57,true)
     }else if(code%8===2&&k<6&&!balcony&&pitch>=3.091){
        put('shadeHood',u,v,-gap,sx,sy,76,true,1,a.tint)
     }else if((code%4===0||brick&&code%3===0)&&!(a.vista&&dx)){
        put('shutter',u,v,-gap,sx,sy,68,true,depth,a.accent)
     }
     if(!balcony&&(code===5||code===22)&&k>0){
        put('garden',u,v+.498,-gap+.177,.795,.847,55,true)
     }
   }
 }
}

function drawWall(m,library,a,dx,dz,reach,flags){
 const r=m.r,[ex,ey,ez]=r.cam.eye
 const b=a.b,x=b.x+dx*b.w*.5,z=b.z+dz*b.d*.5
 const lateral=(ex-x)*dz-(ez-z)*dx,normal=(ex-x)*dx+(ez-z)*dz
 const h=Math.min(b.h,63),w=dx?b.d:b.w
 const cornerOnly=normal<-.79
 if(cornerOnly&&(lateral<w*.5-.79||(!a.hotel&&!a.deco&&!a.shop)))return
 const across=Math.max(0,Math.abs(lateral)-w*.5)
 const wallDistance=normal*normal+across*across+Math.max(0,ey-b.y-h)**2
 if(wallDistance>reach*12769||!r.visible(x,b.y+h*.5,z,Math.hypot(w*.5,h*.5)+2))return
 if(normal>48&&m.world.horizon.covered(x,b.y,z,w*.5+1,h))return
 const id=dx+dz*2
 const items=a[id]??(a[id]=wall(a,dx,dz))
 for(let i=0;i<items.length;i++){
    const p=items[i],mat=p.mat,cx=mat[12],cz=mat[14],y=p.y
    if(cornerOnly&&!p.bend)continue
    const d2=(ex-cx)**2+(ez-cz)**2+(ey-y)**2
    if((p.profile?wallDistance:d2)>p.d2*reach||!r.visible(cx,y,cz,p.r))continue
    const glass=p.id==='glass'
    const cast=p.casts&&(flags&CAST)&&d2<r.shadowRange*r.shadowRange
    const key=d2>reach*1471&&distant[p.id]||p.id
    const mesh=library[key]??(library[key]=m.get('facade:'+key,g=>facadePart(g,key)))
    const pass=glass?BLEND:cast?MAIN|CAST:MAIN
    r.batch.instance(mesh,mat,pass,0xffffff,p.accent,0,0,glass?.123:1)
 }
}

import {drawVista} from './vista.js'

export function drawFacades(m){
 const {world,r}=m,quality=r.cfg.detail
 if(!(quality>1.08)||!world.upgrades)return
 let library=libraries.get(m)
 if(!library){library=Object.create(null);libraries.set(m,library)}
 const reach=clamp(quality*.75,.82,1.41)**2
 const [x,y,z]=r.cam.eye
 for(const tile of world.visibleTiles){
   if(!(tile.flags&MAIN)||tile.dist>240||!tile.houses?.length)continue
   const first=tile.houses[0],entry=world.upgrades.get(chunkAt(first.x,first.z))
   if(entry?.lod!==0)continue
   let list=layouts.get(entry)
   if(!list){
     list=tile.houses.filter(b=>b.style!=='villa'&&b.style!=='warehouse').map(schedule)
     layouts.set(entry,list)
   }
   for(const a of list){
     const b=a.b
     if(y>b.y+b.h+90||Math.abs(x-b.x)>126+b.w*.5||Math.abs(z-b.z)>126+b.d*.5)continue
     for(const [dx,dz] of faces)drawWall(m,library,a,dx,dz,reach,tile.flags)
     if(a.vista)drawVista(m,b,tile.flags)
   }
 }
}
