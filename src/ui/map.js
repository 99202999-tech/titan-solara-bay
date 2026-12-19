// TITAN • Solara Bay
// The full map and the HUD share a terrain relief and spatially binned vector
// geometry. Nothing below needs a map service or a separate map data source.
import {clamp, distance, TAU, mod, ease, noise} from '../core/math.js'
import {keyLabel} from '../core/config.js'
import {esc} from './elements.js'
import {EDGE, MAX, TILE, districts, placeName, landings, serviceAreas, horizNames, vertNames} from '../world/geo.js'
import {SIDE, STEP} from '../world/terrain.js'
import {rampSpots, stageInfo, wheelPlace} from '../world/plan.js'
import {fmtDistance, fmtTime, money, sections, asPoint} from '../game/catalog.js'
import {radarSites, perks} from '../game/explore.js'
import {VEHICLES} from '../assets/vehicles.js'

const GOLD='#ffc657', AQUA='#4af3df', WHITE='#fffbed', INK='#071221', SEA='#0b374c'
const DRAG=5, WORLD=2*EDGE
const number=n=>String(n).padStart(2,'0')
const distanceText=(m,km=true)=>km?fmtDistance(m):m<160.94?Math.round(m*3.28084)+' ft':(m/1609.344).toFixed(m>1609?1:2).replace('.',',')+' mi'
const speedText=(speed,km)=>Math.round(speed*(km?1:.621371))+(km?' km/u':' mph')
const pointInMap=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&Math.abs(p.x)<=MAX&&Math.abs(p.z)<=MAX

// Each crossed grid edge has an unambiguous ID. Join the crossings into
// closed rings so that the sea and inland lakes clip cleanly at street zoom.
function makeShore(heights,N,D){
 const joins=new Map()
 for(let j=1;j<N;j++){
   const z=j*D-EDGE
   for(let i=1;i<N;i++){
     const n=j*N+i,a=heights[n-N-1],b=heights[n-N],c=heights[n-1],h=heights[n]
     if((a<0)===(b<0)&&(b<0)===(c<0)&&(c<0)===(h<0))continue
     const x=i*D-EDGE
     let pair=null
     function edge(id,u,v){
       let p=joins.get(id)
       if(!p)joins.set(id,p={x:u,z:v,id})
       if(!pair){pair=p;return}
       if(pair.a)pair.b=p
       else pair.a=p
       if(p.a)p.b=pair
       else p.a=pair
       pair=null
     }
     if((a<0)!==(b<0))edge(2*(n-N-1),x-D+D*a/(a-b),z-D)
     if((b<0)!==(h<0))edge(2*(n-N)+1,x,z-D+D*b/(b-h))
     if((c<0)!==(h<0))edge(2*(n-1),x-D+D*c/(c-h),z)
     if((a<0)!==(c<0))edge(2*(n-N-1)+1,x-D,z-D+D*a/(a-c))
   }
 }
 const line=new Path2D()
 for(const origin of joins.values()){
   line.moveTo(origin.x,origin.z)
   let p=origin,last=null
   do{
     joins.delete(p.id)
     const next=last===p.a?p.b:p.a
     if(!next)break
     line.lineTo(next.x,next.z)
     last=p;p=next
   }while(p!==origin&&joins.has(p.id))
   line.closePath()
 }
 const outside=new Path2D(line)
 outside.rect(-EDGE,-EDGE,WORLD,WORLD)
 return {line,outside}
}

// Use a compact 10 m elevation raster. At HUD scale the precomposed surface
// is sufficient, at street scale a second marine plate fills the coast rings.
function makeRelief(terrain){
 const D=STEP*2,N=WORLD/D
 const canvas=document.createElement('canvas')
 const water=document.createElement('canvas')
 canvas.width=canvas.height=water.width=water.height=N
 const ctx=canvas.getContext('2d',{alpha:false})
 const ocean=water.getContext('2d',{alpha:false})
 const img=ctx.createImageData(N,N),pixels=img.data
 const surface=ocean.createImageData(N,N),sea=surface.data
 const heights=new Float32Array(N*N)
 const data=terrain.data
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   heights[j*N+i]=data?data[2*j*SIDE+2*i]:terrain.at(i*D-EDGE,j*D-EDGE)
 }
 // Distance to land defines the water depth bands and the near-shore glow.
 const shore=makeShore(heights,N,D)
 const coast=new Float32Array(N*N)
 for(let j=0;j<N;j++){
   for(let i=0;i<N;i++){
     const n=j*N+i,h=heights[n]
     if(h<0)coast[n]=Math.min(96,i?coast[n-1]+1:96,j?coast[n-N]+1:96,
       i&&j?coast[n-N-1]+1.414:96,j&&i<N-1?coast[n-N+1]+1.414:96)
   }
 }
 for(let j=N-1;j>=0;j--){
   const z=j*D-EDGE
   for(let i=N-1;i>=0;i--){
     const x=i*D-EDGE,n=j*N+i,y=heights[n],k=n*4
     let r,g,b
     if(y<0){
       const d=coast[n]=Math.min(coast[n],i<N-1?coast[n+1]+1:96,j<N-1?coast[n+N]+1:96,
         i<N-1&&j<N-1?coast[n+N+1]+1.414:96,i&&j<N-1?coast[n+N-1]+1.414:96)
       const f=1/(1+d*.094)
       const trace=(Math.abs(d-5.8)<.45||Math.abs(d-13)<.47||Math.abs(d-25.5)<.43)?7.5:0
       const edge=Math.max(0,1-d*.3)
       const gulf=clamp((3670-Math.max(Math.abs(x),Math.abs(z)))/750)
       r=11+f*10+trace+edge*8
       g=55+gulf*(f*74+f*f*15+trace+edge*30)
       b=76+gulf*(f*70+trace+edge*14)
       sea[k]=r;sea[k+1]=g;sea[k+2]=b
     }else{
       sea[k]=29;sea[k+1]=182;sea[k+2]=163
       const slope=heights[n+2]-heights[n-2]+.62*(heights[n+2*N]-heights[n-2*N])
       const shade=clamp(slope*.83,-16,26)
       const level=Math.min(1,y*.0036)
       const band=y>20&&y%30<Math.min(4,Math.abs(slope)*.15)?8:0
       const light=shade+level*20-band
       if(x>=-999&&x<=990&&z>=-860&&z<743){
         r=27;g=43;b=59
       }else if(z>=743&&z<960&&x>=-977&&x<=979||y<3.5){
         r=180+shade*.5;g=154+shade*.5;b=112+shade*.5
       }else if(x>=930&&x<2555&&z>=-610&&z<720){
         r=49;g=58;b=67
       }else{
         const scrub=noise(x/220,z/200,7)-.5
         const rock=ease(80,210,y+scrub*90)
         const desert=ease(770,1620,x+scrub*550)*ease(-570,-1230,z+260*scrub)
         const sun=light+scrub*11
         r=29+sun+rock*23+desert*80
         g=74+sun+rock*3+desert*1.8
         b=64+sun+rock*25-desert*1.8
       }
     }
     sea[k+3]=255
     pixels[k]=r;pixels[k+1]=g;pixels[k+2]=b;pixels[k+3]=255
   }
 }
 ctx.putImageData(img,0,0)
 ocean.putImageData(surface,0,0)
 return {canvas,water,shore,pixel:D}
}

const groundPaint={
 block:'#33475a', green:'#346952', square:'#485469', yard:'#355956', lot:'#243747',
 runway:'#1e3143', dashes:'#93abb1', strip:'#395368', pier:'#d8c59d', farm:'#66734a',
 cabin:'#202f43',tower:'#203043',shop:'#596674',landmark:'#253c47',pool:'#30a4b5'
}
const roadPaint={
 street:['#869aa9',11,.86],avenue:['#bbc7c9',18,1.43],highway:['#f2cd96',23.6,2.1],
 coast:['#cbcbbf',13,1.75],pass:['#b8c5bd',10,1.45],gravel:['#caa577',9,1.35],
 bridge:['#f6d5a4',23.6,2.4],viaduct:['#c7cfc9',14,1.9],
 tunnel:['#b4e1e2',14,1.9],circuit:['#e8e2d9',17.2,2.15]
}
const CLUSTER_METRES=TILE*4
class Landscape {
 constructor(sim){
   this.base=makeRelief(sim.terrain)
   this.bins=new Map()
   const paths=(type,x,z)=>{
     const i=Math.floor(x/CLUSTER_METRES),j=Math.floor(z/CLUSTER_METRES),k=i*128+j
     let bin=this.bins.get(k)
     if(!bin){
       bin={x:(i+.5)*CLUSTER_METRES,z:(j+.5)*CLUSTER_METRES,paths:Object.create(null)}
       this.bins.set(k,bin)
     }
     return bin.paths[type]??=new Path2D()
   }
   const rect=(t,x,z,w,d)=>paths(t,x,z).rect(x-w*.5,z-d*.5,w,d)
   // Plan footprints, including piers and the actual service entrances.
   for(const p of sim.plan.features){
     const {x,z,w,d,type}=p
     if(type==='block')rect(p.extra.park?'green':p.extra.plaza?'square':'block',x,z,w,d)
     if(type==='park')rect('pool',x,z,9,9)
     if(type==='yard'||type==='lot'||type==='farm')rect(type,x,z,w,d)
     if(type==='pier'||type==='quay')rect('pier',x,z,w,d)
     if(type==='boardwalk'){
       for(let i=0;i<16;i++)rect('pier',x-w*.5+(i+.5)*w/16,z,w/16+.5,d)
     }
     if(type==='helipad')rect('strip',x,z,w,d)
     if(type==='runway'){
       for(let i=0;i<6;i++)rect('runway',x,z-d*.5+(i+.5)*d/6,w,d/6+.5)
       for(let k=-13;k<=13;k++)rect('dashes',x,z+k*41,4,19)
       for(const side of [-1,1]){
         for(let k=0;k<6;k++)rect('dashes',x+(k-2.5)*11,z+side*(d*.5-32),5,31)
       }
     }
   }
   for(const {x,z,w,d,h,room} of sim.plan.buildings)rect(room?'shop':h>=40?'tower':'cabin',x,z,w,d)
   const footprints={terminal:[47,90],hangar:[39,45],platform:[24,38],lighthouse:[8,8],tower:[16,16],stage:[32,14],wheel:[8,44],container:[11,4.4],fountain:[8,8],pontoon:[3,11],crane:[14,8],turbine:[8,8],dish:[13,13]}
   for(const {key,x,z,s} of sim.plan.decor){
     const size=footprints[key]
     if(size)rect(key==='pontoon'?'pier':key==='fountain'?'pool':'landmark',x,z,size[0]*s,size[1]*s)
   }
   let last=null,end=null
   for(const e of sim.roads.edges){
     const p=paths(e.type,(e.a.x+e.b.x)/2,(e.a.z+e.b.z)/2)
     if(p!==last||end!==e.a)p.moveTo(e.a.x,e.a.z)
     p.lineTo(e.b.x,e.b.z);last=p;end=e.b
   }
   this.visible=[]
 }
 dispose(){
   this.bins.clear()
   this.visible.length=0
   this.base.canvas.width=this.base.canvas.height=1
   this.base.water.width=this.base.water.height=1
 }
 // c is in world space with the origin at (0,0), k is CSS pixels per metre.
 paint(c,k,x,z,radius,mini){
   const {canvas,water,shore,pixel}=this.base
   const near=this.visible
   near.length=0
   const pad=radius+CLUSTER_METRES*.5+150
   for(const bin of this.bins.values()){
     if(Math.abs(x-bin.x)<pad&&Math.abs(z-bin.z)<pad)near.push(bin.paths)
   }
   const u0=clamp((x-radius+EDGE)/pixel,0,canvas.width)
   const v0=clamp((z-radius+EDGE)/pixel,0,canvas.height)
   const u1=clamp((x+radius+EDGE)/pixel,0,canvas.width)
   const v1=clamp((z+radius+EDGE)/pixel,0,canvas.height)
   const fill=surface=>c.drawImage(surface,u0,v0,u1-u0,v1-v0,u0*pixel-EDGE-pixel/2,v0*pixel-EDGE-pixel/2,
     (u1-u0)*pixel,(v1-v0)*pixel)
   if(u1>u0&&v1>v0)fill(canvas)
   c.lineCap='round';c.lineJoin='round'
   if(!mini&&u1>u0&&v1>v0){
     c.strokeStyle='#baab87';c.lineWidth=19
     c.stroke(shore.line)
     c.save()
     c.clip(shore.outside,'evenodd')
     fill(water)
     c.restore()
     c.strokeStyle='#82d9cb'
     c.lineWidth=Math.max(.92/k,1.1)
     c.stroke(shore.line)
   }
   if(!mini)drawGrid(c,k,x,z,radius)
   const detail=k>.197
   for(const t in groundPaint){
     if(!detail&&(t==='yard'||t==='cabin'||t==='pool'))continue
     c.fillStyle=groundPaint[t]
     for(const group of near)if(group[t])c.fill(group[t])
   }
   const stroke=(type,color,width)=>{
     c.strokeStyle=color;c.lineWidth=width
     for(const group of near)if(group[type])c.stroke(group[type])
   }
   for(const t in roadPaint){
     const [,w,min]=roadPaint[t]
     const size=Math.max(w*.83,min/k)
     stroke(t,t==='circuit'?'#d15849':'#162235',size+(mini?1.35:1.55)/k)
   }
   for(const t in roadPaint){
     const [color,w,min]=roadPaint[t]
     const size=Math.max(w*.83,min/k)
     if(t==='tunnel'||t==='gravel'){
       c.setLineDash([6/k,4/k])
       stroke(t,color,size*.81)
       c.setLineDash([])
     }else stroke(t,color,size)
   }
   if(k>.22){
     for(const t of ['bridge','highway'])stroke(t,'#855645',Math.max(.7/k,1.45))
     if(!mini&&k>1.3){
       c.setLineDash([4,3])
       for(const t of ['avenue','pass','coast','viaduct'])stroke(t,'#5e7588',.8/k)
       c.setLineDash([])
     }
   }
 }
}

function drawGrid(c,k,x,z,r){
 const step=[50,100,200,500,1000,2000].find(v=>v*k>=66)||2000
 const a=Math.floor((x-r)/step),b=Math.floor((z-r)/step)
 const endX=Math.ceil((x+r)/step),endZ=Math.ceil((z+r)/step)
 c.strokeStyle='#9cdce514';c.lineWidth=.85/k
 c.beginPath()
 for(let i=a;i<=endX;i++){c.moveTo(i*step,z-r);c.lineTo(i*step,z+r)}
 for(let j=b;j<=endZ;j++){c.moveTo(x-r,j*step);c.lineTo(x+r,j*step)}
 c.stroke()
 c.beginPath();c.strokeStyle='#b9fffa43'
 const arm=2.2/k
 for(let i=a;i<=endX;i++)for(let j=b;j<=endZ;j++){
   c.moveTo(i*step-arm,j*step);c.lineTo(i*step+arm,j*step)
   c.moveTo(i*step,j*step-arm);c.lineTo(i*step,j*step+arm)
 }
 c.stroke()
 c.strokeStyle='#81b9ca80'
 c.setLineDash([8/k,10/k]);c.strokeRect(-MAX,-MAX,MAX*2,MAX*2);c.setLineDash([])
}


// Same silhouettes on the map, in the legend and on the HUD at low DPI.
const glyphs={
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5 7.5 7.5 0 1 1 18 10.5M16 16L22 22',
 compass:'M22 12A10 10 0 1 1 2 12 10 10 0 1 1 22 12ZM16 8L10 10 8 16 14 14Z',
 mouse:'M5 9A7 7 0 1 1 19 9V15A7 7 0 1 1 5 15ZM5 11H19M12 2V11M9 5V8',
 all:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 star:'M12 2L15.2 8.5 22 9.5 17 14.3 18.2 21.3 12 18 5.8 21.3 7 14.3 2 9.5 8.8 8.5Z',
 flag:'M4 22V3M4 4Q8 1 13 3.5T21 3V14Q17 16.5 13 14T4 14M10 3V14M16 5V15M4 9Q8 6.5 13 9T21 8.5',
 trophy:'M6 3H18V9Q18 14 12 16Q6 14 6 9ZM6 5H2Q2 12 8 12M18 5H22Q22 12 16 12M12 17V21M7 21H17',
 case:'M3 7H21V20H3ZM8 7V4H16V7M3 12H21M11 12V14H13V12',
 photo:'M2 7H7L9 4H15L17 7H22V20H2ZM16 13A4 4 0 1 1 8 13 4 4 0 1 1 16 13',
 travel:'M14 2 4 14H11L10 22 20 9H13Z',
 service:'M21 4 17 8 14 5 17 2Q10 1 10 8L10.4 10 3 17Q1 19 3 21T7 21L14 13Q23 14 21 4Z',
 radio:'M9 17V5L20 3V15M9 17A3 3 0 1 1 3 17 3 3 0 1 1 9 17M20 15A3 3 0 1 1 14 15 3 3 0 1 1 20 15M9 9L20 7',
 bank:'M3 8L12 3 21 8ZM3 21H21M6 11V17M12 11V17M18 11V17',
 cafe:'M3 6H17V12Q17 18 10 18H9Q3 18 3 12ZM17 7H19Q25 7 20 13L17 14M4 21H18',
 arcade:'M4.6 7Q5 5 8 5H16Q19 5 19.4 7L22 17Q22 21 18 19L15 15H9L6 19Q2 21 2 17ZM6 10H10M8 8V12M15 11H15.2M17 9H17.2',
 shop:'M4 8H20L21 21H3ZM8 10V6A4 4 0 0 1 16 6V10',
 car:'M3 12 5.5 6Q6 5 8 5H16Q18 5 18.5 6L21 12V18H3ZM3 12H21M5 18V20M19 18V20M6 15H8M16 15H18',
 boat:'M2 14 12 10 22 14 18 20 H6ZM7 11V6H17V11M12 6V3M12 10V18',
 heli:'M4 3H18M11 3V8M4 8H10Q16 8 17 15Q17 17 14 17H7Q3 16 3 13Q3 10 4 8ZM15 11H21L22 8M9 17V21M5 21H17M10 9V13H16',
 radar:'M3 18A10 10 0 1 1 21 18ZM12 15L17 8M5 12H6M8 7L9 8M12 5V6M18 12H19',
 tape:'M3 4H21V20H3ZM7 20L8 16H16L17 20M9 10A1.5 1.5 0 1 1 6 10 1.5 1.5 0 1 1 9 10M18 10A1.5 1.5 0 1 1 15 10 1.5 1.5 0 1 1 18 10M9 10H15',
 lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
 goal:'M12 2L22 12 12 22 2 12ZM12 9L15 12 12 15 9 12Z',
 pin:'M12 22Q4 14 4 10A8 8 0 0 1 20 10Q20 14 12 22ZM15 10A3 3 0 1 1 9 10 3 3 0 1 1 15 10',
 route:'M8 18A3 3 0 1 1 2 18 3 3 0 1 1 8 18M22 6A3 3 0 1 1 16 6 3 3 0 1 1 22 6M8 18H18A3 3 0 0 0 18 12H6A3 3 0 1 1 6 6H16',
 focus:'M20 12A8 8 0 1 1 4 12 8 8 0 1 1 20 12M2 12H6M18 12H22M12 2V6M12 18V22M13 12A1 1 0 1 1 11 12 1 1 0 1 1 13 12',
 fit:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 plus:'M4 12H20M12 4V20',minus:'M4 12H20', close:'M5 5L19 19M19 5L5 19',check:'M4 12 10 18 20 6',
 list:'M4 5H5M4 12H5M4 19H5M10 5H21M10 12H21M10 19H21',
 wheel:'M20 10A8 8 0 1 1 4 10 8 8 0 1 1 20 10M8 21L12 10 16 21M12 10V2M5 7L19 13M5 13L19 7',
 ramp:'M3 20H21V12L3 20ZM4 12L9 9M12 7L16 5M19 4L21 3',
 person:'M16 7A4 4 0 1 1 8 7 4 4 0 1 1 16 7M4 21V19Q4 14 12 14T20 19V21',
 police:'M12 2L20 5V12Q20 17 12 22Q4 17 4 12V5ZM9 11H15M12 8V14'
}
const glyphCache=new Map()
function glyph(name){
 if(!glyphCache.has(name))glyphCache.set(name,new Path2D(glyphs[name]||glyphs.pin))
 return glyphCache.get(name)
}
const svg=name=>`<svg class="ta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[name]||glyphs.pin}"/></svg>`

const categories=[
 ['all','Overzicht',WHITE,'all'],
 ['story','Verhaal',GOLD,'star'],
 ['race','Races','#ff704f','flag'],
 ['skill','Uitdagingen','#cfa0ff','trophy'],
 ['work','Betaald werk','#97ec83','case'],
 ['photo','Fotoreizen','#ff8eb9','photo'],
 ['travel','Snelreizen',AQUA,'travel'],
 ['service','Winkels & service','#ffdb95','service'],
 ['vehicle','Voertuigen','#90caff','car'],
 ['radar','Flitspalen & schansen','#fba86a','radar'],
 ['tape','Cassettes','#e096f8','tape'],
 ['area','Gebieden','#7edbd1','compass']
].map(([key,title,color,icon])=>({key,title,color,icon}))
const groups=Object.fromEntries(categories.map(g=>[g.key,g]))
const services={
 garage:['Garage','service'],dealer:['Autosalon','car'],radio:['Radiostudio','radio'],shop:['Winkel','shop'],
 arcade:['Arcadehal','arcade'],bank:['Bank','bank'],cafe:['Café','cafe'],stage:['Festivalpodium','radio'],wheel:['Reuzenrad','wheel']
}
const attractions=[...serviceAreas,{...wheelPlace,type:'wheel',label:'Reuzenrad',id:'wheel'},{...stageInfo,type:'stage',label:'Solara FM',id:'stage'}]
const vehicleKind={car:'Auto',moto:'Motor',truck:'Vrachtwagen',boat:'Boot',heli:'Helikopter'}
// Discovery locations use actual reachable road or landing coordinates.
const sights={
 playa:[-70,720],rosa:[720,-240],vista:[-720,360],centro:[0,0],palmas:[-720,-360],norte:[120,-720],neon:[360,360],
 puerto:[1440,120],aero:[2030,-240],brisa:[-2440,120],caleta:[-2540,900],bosque:[-1140,-1600],faro:[-125,-3240],
 cumbre:[-298,-2188],bahia:[-1440,120],desert:[1890,-2690],deep:[2360,1350],arc:[1670,1680],
 laguna:[1135,-1290],circuit:[1710,-1710]
}
const fold=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
const makePoint=(where,id,name,key,options)=>({
 x:where.x,z:where.z,id,name,key,icon:groups[key].icon,color:groups[key].color,
 caption:groups[key].title,priority:1,...options
})
function ready(sim,p){return sim.rules.fastTravel||sim.save.unlockedFast.includes(p.id)}
function listPOI(sim){
 const points=[],{save:s,jobs}=sim
 for(const job of jobs.list){
   if(!jobs.allowed(job))continue
   const source=job.at?asPoint(job.at):job.steps[0]
   if(!pointInMap(source))continue
   const active=job===jobs.task
   const spot=active?jobs.marker||source:source
   const key=job.race?'race':job.category
   const current=job===jobs.currentStory
   const done=s.jobs[job.id]?.count>0
   const caption=job.race?sections[job.category]:key==='story'?'Verhaal · '+number(job.index+1):sections[key]
   points.push(makePoint(spot,job.id,job.title,key,
     {job,done,active,current,caption,priority:active?98:current?96:key==='story'?6:key==='race'?12:key==='work'?15:key==='photo'?4:14}))
 }
 for(const p of landings){
   const locked=!ready(sim,p)
   points.push(makePoint(p,'travel-'+p.id,p.name,'travel',{place:p,priority:locked?8:27,icon:locked?'lock':'travel',locked}))
 }
 for(const p of attractions){
   const [caption,icon]=services[p.type]
   const priority=p.type==='garage'?23:p.type==='shop'?19:p.type==='dealer'?17:11
   points.push(makePoint({x:p.x,z:p.door??p.z},p.id,p.label,'service',{caption,icon,priority,service:p.type}))
 }
 for(const [i,v] of sim.vehicles.entries()){
   if(v.hidden||v===sim.vehicle||!['public','player','loan','borrowed'].includes(v.owner))continue
   const special=v.kind==='boat'||v.kind==='heli'
   points.push(makePoint(v,'park-'+i,VEHICLES[v.key].name,'vehicle',
      {caption:vehicleKind[v.kind],icon:special?v.kind:'car',special,vehicle:v,priority:v===sim.lastRide?25:special?13:1}))
 }
 for(const p of radarSites){
   const best=s.records[p.id]||0
   points.push(makePoint(p,p.id,p.name,'radar',{site:p,caption:'Flitspaal',done:best>=p.goal,best,priority:4}))
 }
 for(const [i,[x,z]] of rampSpots.entries())points.push(makePoint({x,z},'ramp-'+i,'Schans · '+placeName(x,z),'radar',{caption:'Sprong',icon:'ramp',priority:3}))
 if(s.perks.tracker)for(const t of sim.explore.tapes){
   if(!s.found.includes(t.id))points.push(makePoint(t,t.id,t.title,'tape',{caption:'Cassette · '+number(t.index+1),priority:14}))
 }
 for(const [id,[x,z]] of Object.entries(sights)){
   const done=s.visited.includes(id)
   points.push(makePoint({x,z},'area-'+id,districts[id],'area',{caption:done?'Ontdekt':'Te ontdekken',done,area:id}))
 }
 for(const p of points){
   p.dist=distance(sim.focus,p)
   p.search=fold([p.name,p.caption,placeName(p.x,p.z),p.job?.key&&VEHICLES[p.job.key]?.name].join(' '))
 }
 return points
}

function drawPath(c,path,k,tint,width,halo=true){
 if(!path||path.length<2)return
 c.beginPath()
 c.moveTo(path[0].x,path[0].z)
 for(let i=1;i<path.length;i++)c.lineTo(path[i].x,path[i].z)
 c.lineJoin='round';c.lineCap='round'
 if(halo){
   c.lineWidth=(width+3.4)/k
   c.strokeStyle='#04121fd6'
   c.stroke()
 }
 c.strokeStyle=tint;c.lineWidth=width/k;c.stroke()
}
function drawRoute(c,sim,k,mini,selected){
 const job=selected?.job||sim.jobs.task
 if(job?.path?.length&&(!mini||!sim.save.waypoint)){
   c.save()
   c.setLineDash([6/k,5/k])
   drawPath(c,job.path,k,mini?'#fff5b4':groups.race.color,mini?1.7:3,false)
   c.restore()
 }
 if(sim.route.length&&sim.objective){
   const color=sim.save.waypoint?AQUA:GOLD
   drawPath(c,sim.route,k,color,mini?3.05:4.7)
   if(!mini&&sim.routeLeft*k>56){
     c.save()
     c.setLineDash([5/k,22/k])
     drawPath(c,sim.route,k,'#fffad9c9',1.45,false)
     c.restore()
   }
 }
}
function disk(c,x,y,r,color,outline,width=1){
 c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()
 if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke()}
}
function arrow(c,x,y,angle,size){
 c.save();c.translate(x,y);c.rotate(angle)
 c.scale(size/18,size/18)
 disk(c,0,0,13,'#0d1b32c9',AQUA,1.8)
 c.beginPath();c.moveTo(0,-10.7);c.lineTo(7.5,8);c.lineTo(0,4.6);c.lineTo(-7.5,8);c.closePath()
 c.strokeStyle=INK;c.lineJoin='round';c.lineWidth=2.2;c.stroke()
 c.fillStyle=WHITE;c.fill();c.restore()
}
function badge(c,x,y,icon,color,r,selected=false,done=false){
 if(selected)disk(c,x,y,r+5,'#08101fcf',WHITE,1.6)
 disk(c,x,y,r,color,INK,r>10?2.45:1.55)
 const scale=r*.059
 c.save()
 c.translate(x,y);c.scale(scale,scale);c.translate(-12,-12)
 c.lineWidth=r>9?2.45:3.1;c.lineCap='round';c.lineJoin='round'
 c.strokeStyle=INK;c.stroke(glyph(icon))
 c.restore()
 if(done){
   disk(c,x+r*.7,y+r*.7,6,'#a2f88a',INK,1.4)
   c.save()
   c.translate(x+r*.7-4.1,y+r*.7-4.1)
   c.scale(.34,.34)
   c.strokeStyle=INK;c.lineWidth=4;c.stroke(glyph('check'));c.restore()
 }
}
function law(c,sim,project,mini){
 const {wanted}=sim
 const r=mini?5:7
 for(const unit of wanted.units){
   const [x,y]=project(unit)
   const left=sim.cfg.flashes&&Math.floor(sim.time*5)%2
   disk(c,x,y,r,left?'#3ea6ff':'#ff495f','#08131e',1.6)
   c.beginPath();c.arc(x,y,r-.7,0,Math.PI)
   c.fillStyle=left?'#ff495f':'#3ea6ff';c.fill()
   if(unit.clear){
     c.beginPath();c.arc(x,y,r+1.5,0,TAU);c.lineWidth=1.3;c.strokeStyle='#ff9085';c.stroke()
   }
 }
 for(const v of sim.jobs.rivals)if(!v.hidden){
   const p=project(v)
   disk(c,p[0],p[1],mini?3.4:5,'#ff8269',INK,1.6)
 }
}
function canvasSize(canvas,w,h,ratio){
 const rw=Math.max(1,Math.round(w*ratio)),rh=Math.max(1,Math.round(h*ratio))
 if(canvas.width!==rw)canvas.width=rw
 if(canvas.height!==rh)canvas.height=rh
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.setTransform(rw/w,0,0,rh/h,0,0)
 ctx.fillStyle=SEA;ctx.fillRect(0,0,w,h)
 return ctx
}
function compass(c,x,y,yaw,mini=false){
 c.save();c.translate(x,y)
 if(mini){
   disk(c,0,0,10,'#051223e7','#aadbe99c')
   c.fillStyle=WHITE;c.textAlign='center';c.textBaseline='middle'
   c.font='700 11px barlow, sans-serif'
   c.fillText('N',0,.25)
   c.rotate(-yaw)
   c.beginPath();c.moveTo(0,-14);c.lineTo(-3,-8);c.lineTo(3,-8);c.closePath()
   c.fillStyle='#ff6c48';c.fill()
 }else{
   disk(c,0,0,24,'#091625a0','#eff9ec8c',1)
   c.fillStyle=WHITE;c.textAlign='center';c.textBaseline='middle'
   c.font='700 15px barlow, sans-serif';c.fillText('N',0,-35)
   for(let j=0;j<24;j++){
     c.fillStyle=j%6===0?WHITE:'#eaffff99'
     c.fillRect(-.66,-24,1.32,j%6===0?5:2)
     c.rotate(TAU/24)
   }
   for(const color of ['#ff674e',WHITE]){
     c.fillStyle=color
     c.beginPath();c.moveTo(0,-16);c.lineTo(-5,0);c.lineTo(5,0);c.closePath();c.fill()
     c.rotate(Math.PI)
   }
   disk(c,0,0,2,INK)
 }
 c.restore()
}
function miniTarget(c,x,y,cx,cy,w,h,color,manual){
 const dx=x-cx,dy=y-cy
 const scale=Math.min(1,(dx<0?cx-9:w-cx-9)/Math.abs(dx||.0001),(dy<0?cy-9:h-cy-9)/Math.abs(dy||.0001))
 if(scale<1){
   c.save()
   c.translate(cx+dx*scale,cy+dy*scale)
   c.rotate(Math.atan2(dy,dx))
   c.beginPath();c.moveTo(7,0);c.lineTo(-3,6.1);c.lineTo(-.8,0);c.lineTo(-3,-6.1);c.closePath()
   c.strokeStyle=INK;c.lineJoin='round';c.lineWidth=2.8;c.stroke()
   c.fillStyle=color;c.fill();c.restore()
 }else badge(c,x,y,manual?'pin':'goal',color,8.5)
}


// Label offsets follow the actual district boundaries instead of a regular
// grid. At narrower views the same space is handed over to street names.
const areas=[
 ['brisa',-2515,-350,.044],['bosque',-1075,-1430,.109],['cumbre',-415,-2170,.05],['desert',1880,-2500,.05],
 ['playa',-70,775,.125],['centro',-126,-140,.08],['puerto',1495,97,.075],['aero',2280,-103,.095],
 ['circuit',2110,-1715,.12],['laguna',846,-1510,.115],['caleta',-2448,620,.095],['arc',180,1770,.05],
 ['faro',-138,-3075,.09],['neon',285,312,.23],['vista',-730,338,.25],['rosa',722,-287,.2],
 ['norte',87,-612,.2],['palmas',-735,-432,.23],['bahia',-1442,-330,.088],['deep',-1985,2800,.056]
]
function labelPlaces(c,view,circles,blocked){
 const {w,h,k,ox,oy,x,z}=view
 const busy=circles.map(g=>[g.u-g.r-4,g.v-g.r-(g.count?10:4),g.u+g.r+(g.count?10:4),g.v+g.r+4]).concat(blocked)
 const hasSpace=(x,y,r,d)=>{
   if(x-r<0||x+r>w||y-d<0||y+d>h)return false
   for(const a of busy)if(x+r>a[0]&&x-r<a[2]&&y+d>a[1]&&y-d<a[3])return false
   busy.push([x-r,y-d,x+r,y+d])
   return true
 }
 c.save();c.textAlign='center';c.textBaseline='middle'
 c.lineJoin='round';c.lineWidth=3.6
 for(const [id,px,pz,threshold] of areas){
   if(k<threshold)continue
   const sea=id==='deep'||id==='bahia'||id==='laguna'
   const u=ox+(px-x)*k,v=oy+(pz-z)*k
   const size=sea?clamp(k*98,20,33):clamp(k*60,14,22)
   const text=sea?districts[id]:districts[id].toUpperCase()
   c.font=sea?`400 ${size}px yellowtail,cursive`:`700 ${size}px barlow-condensed,sans-serif`
   c.letterSpacing=sea?'0px':k>.22?'2.4px':'1.4px'
   const half=c.measureText(text).width*.5+3
   const step=Math.min(38,k*167)
   for(const dy of [0,-step,step,-step*1.7,step*1.7]){
     if(!hasSpace(u,v+dy,half,size*.75))continue
     c.strokeStyle=sea?'#123246af':'#092032db'
     c.strokeText(text,u,v+dy)
     c.fillStyle=sea?'#a2eee8e0':'#faf9eede'
     c.fillText(text,u,v+dy)
     break
   }
 }
 c.letterSpacing='0px'
 if(k>.72){
   c.font='700 12px barlow, sans-serif'
   c.strokeStyle='#1b2c3ad9';c.fillStyle='#fffaeb'
   c.lineWidth=3.5
   function roadLabel(name,px,pz,turn){
     const u=ox+(px-x)*k,v=oy+(pz-z)*k
     const width=c.measureText(name).width*.5+8
     if(!hasSpace(u,v,turn?11:width,turn?width:11))return
     c.save()
     c.translate(u,v)
     if(turn)c.rotate(-Math.PI*.5)
     c.strokeText(name,0,0);c.fillText(name,0,0)
     c.restore()
   }
   for(let i=0;i<horizNames.length;i++){
     if(k<1.17&&i%2===1)continue
     for(let q=-7.42+(i%3);q<7.6;q+=3)roadLabel(horizNames[i],q*TILE,(i-7)*TILE,false)
   }
   for(let i=0;i<vertNames.length;i++){
     if(k<1.17&&i%2===1)continue
     for(let q=-6.47+(i%3);q<5.55;q+=3)roadLabel(vertNames[i],(i-8)*TILE,q*TILE,true)
   }
   roadLabel('Puente del Sol',-1450,120)
   roadLabel('Túnel Azul',0,-1860,true)
   roadLabel('Vía Cobre',1550,120)
   roadLabel('Avenida Brisa',-2318,120)
 }
 c.restore()
}

function tipUnit(k,km){
 const lengths=km?[20,50,100,200,500,1000,2000,5000]:[30.48,60.96,152.4,402.336,804.672,1609.344,3218.688]
 const len=lengths.find(m=>m*k>58)||lengths.at(-1)
 return {width:len*k,text:km?len>=1000?len/1000+' km':len+' m':len<160?Math.round(len*3.28084)+' ft':(Math.round(len/1609.344*100)/100+' mi').replace('.',',')}
}

function drawScale(c,k,km,x,y){
 const scale=tipUnit(k,km)
 c.save()
 c.lineWidth=2;c.strokeStyle='#ecfff4';c.fillStyle=WHITE
 c.beginPath()
 c.moveTo(x,y-5);c.lineTo(x,y);c.lineTo(x-scale.width,y);c.lineTo(x-scale.width,y-5)
 c.moveTo(x-scale.width/2,y);c.lineTo(x-scale.width/2,y-3)
 c.stroke()
 c.textAlign='right';c.textBaseline='bottom';c.font='700 13px barlow, sans-serif'
 c.fillText(scale.text,x,y-6)
 c.restore()
}

const controls=[
 ['plus','Inzoomen (+)'],['minus','Uitzoomen (−)'],
 ['focus','Mijn positie (spatie)'],['fit','Hele kaart (Home)']
]
const tapButton=(action,icon,label,cls='')=>`<button type="button" class="${cls}" data-atlas="${action}" aria-label="${label}" title="${label}">${svg(icon)}</button>`
const tapAction=(action,icon,label,primary=false)=>`<button type="button" class="ta-action${primary?' ta-primary':''}" data-atlas="${action}">${svg(icon)}<span>${label}</span></button>`

export class Atlas {
 constructor(sim){
   this.sim=sim
   this.land=new Landscape(sim)
   this.filter='all'
   this.view={x:0,z:100,w:0,h:0,ox:0,oy:0,k:0,fit:.08}
   this.miniScale=0
   this.miniSizes=new WeakMap()
   this.opened=false
   this.drawToken=0
   this.miniSites=attractions.map(p=>({x:p.x,z:p.door??p.z,icon:services[p.type][1]}))
 }
 mini(canvas,yaw){
   if(!canvas||!this.land)return
   const sim=this.sim,o=sim.focus
   const previous=this.miniSizes.get(canvas)
   const actualW=canvas.clientWidth,actualH=canvas.clientHeight
   // A canvas without explicit CSS dimensions inherits its intrinsic size.
   // Do not feed that back into the device-pixel scale on every HUD tick.
   const intrinsic=previous&&actualW===previous.pw&&actualH===previous.ph
   const w=intrinsic?previous.w:actualW||190,h=intrinsic?previous.h:actualH||135
   if(w<2||h<2)return
   // The HUD can scale independently from the 3D framebuffer.
   const ratio=clamp(window.devicePixelRatio||1,1.35,2)
   const c=canvasSize(canvas,w,h,ratio)
   if(!previous||previous.w!==w||previous.h!==h||previous.pw!==canvas.width||previous.ph!==canvas.height){
     this.miniSizes.set(canvas,{w,h,pw:canvas.width,ph:canvas.height})
   }
   const angle=sim.cfg.mapRotate?(Number.isFinite(yaw)?yaw:o.dir):0
   const cx=w*.5,cy=h*(sim.cfg.mapRotate?.57:.5)
   const magnification=sim.inAir ? .18 : sim.inWater ? .29 : sim.vehicle ? .53/(1+.012*Math.abs(o.speed)) : .78
   const target=magnification*Math.min(w/190,h/135)
   this.miniScale=this.miniScale?this.miniScale+(target-this.miniScale)*.23:target
   const k=this.miniScale
   const radius=Math.hypot(w*.5,h*.6)/k+25
   const a=Math.cos(angle)*k,b=Math.sin(angle)*k
   const project=p=>[cx+(p.x-o.x)*a+(p.z-o.z)*b,cy+(p.z-o.z)*a-(p.x-o.x)*b]
   c.save()
   c.translate(cx,cy);c.rotate(-angle);c.scale(k,k);c.translate(-o.x,-o.z)
   this.land.paint(c,k,o.x,o.z,radius,true)
   drawRoute(c,sim,k,true)
   c.restore()
   const occupied=[[cx,cy],[17,17]]
   const mark=(where,name,color,size)=>{
     if(Math.abs(where.x-o.x)>radius||Math.abs(where.z-o.z)>radius)return
     const p=project(where)
     if(p[0]<size||p[0]>w-size||p[1]<size||p[1]>h-size)return
     for(const q of occupied)if((p[0]-q[0])**2+(p[1]-q[1])**2<16*16)return
     badge(c,p[0],p[1],name,color,size)
     occupied.push(p)
   }
   if(sim.save.perks.tracker)for(const p of sim.explore.tapes)if(!sim.save.found.includes(p.id))mark(p,'tape',groups.tape.color,7.15)
   for(const p of this.miniSites)mark(p,p.icon,groups.service.color,7.25)
   if(!sim.jobs.active&&!sim.wanted.level){
     const next=sim.jobs.currentStory
     if(next)mark(next.at?asPoint(next.at):next.steps[0],'star',GOLD,7.35)
     for(const p of landings)if(ready(sim,p))mark(p,'travel',AQUA,6.65)
   }
   for(const v of sim.vehicles){
     if(v===sim.vehicle||v.hidden||Math.abs(v.x-o.x)>radius||Math.abs(v.z-o.z)>radius)continue
     if(v.owner==='law'||v.owner==='rival')continue
     if(v.kind==='boat'||v.kind==='heli')mark(v,v.kind,groups.vehicle.color,6.8)
     else if(v===sim.lastRide)mark(v,'car',groups.vehicle.color,7.1)
     else if(v.owner!=='traffic'&&!sim.vehicle)mark(v,'car','#bdddf5',5.3)
     else if(v.owner==='traffic'){
       const p=project(v)
       disk(c,p[0],p[1],1.6,'#eff7efad','#1c324190',.9)
     }
   }
   if(sim.vehicle&&!sim.inAir&&!sim.inWater){
     for(const p of radarSites)mark(p,'radar',groups.radar.color,6.5)
   }
   law(c,sim,project,true)
   const goal=sim.objective
   if(goal){
     const [x,y]=project(goal)
     const manual=!!sim.save.waypoint
     miniTarget(c,x,y,cx,cy,w,h,manual?AQUA:GOLD,manual)
   }
   arrow(c,cx,cy,o.dir-angle,14)
   compass(c,17,17,angle,true)
 }
 open(container,actions){
   if(this.opened)this.close()
   const sim=this.sim
   this.opened=true
   this.actions=actions
   this.points=listPOI(sim)
   this.lookup=new Map(this.points.map(p=>[p.id,p]))
   this.categoryMap=Object.fromEntries(categories.map(g=>[g.key,[]]))
   this.categoryMap.search=[]
   for(const p of this.points)this.categoryMap[p.key].push(p)
   for(const [key,list] of Object.entries(this.categoryMap)){
     if(key==='story')continue
     list.sort((a,b)=>a.dist-b.dist)
   }
   this.hover=null;this.drag=new Map();this.gesture=false
   this.highlight=null;this.cluster=null;this.filter='all';this.circles=[]
   this.view.k=0;this.keyboard=false
   const root=this.root=document.createElement('section')
   root.className='ta-map'
   root.setAttribute('aria-label','Wereldkaart van Solara Bay')
   root.innerHTML=`
    <canvas class="ta-surface" aria-label="Kaart. Klik op een locatie om een routepunt te plaatsen." tabindex="-1"></canvas>
    <div class="ta-vignette"></div>
    <div class="ta-brand"><i></i><h2>Kaart</h2><span>Solara Bay</span></div>
    <button class="ta-exit" data-atlas="back"><kbd>Esc</kbd> Terug ${svg('close')}</button>
    <div class="ta-left">
      <div class="ta-summary" aria-live="polite"></div>
      <label class="ta-find" hidden>${svg('search')}
        <input type="search" aria-label="Zoek een locatie of opdracht" placeholder="Zoek een plek of opdracht" maxlength="70" autocomplete="off" spellcheck="false">
      </label>
      <section class="ta-sheet" aria-label="Kaartlegenda"></section>
    </div>
    <nav class="ta-controls" aria-label="Kaartbediening">
     ${controls.map(([action,label])=>tapButton(action,action,label)).join('')}
    </nav>
    <button type="button" class="ta-layer" data-atlas="toggle">${svg('list')}<span>Legenda</span></button>
    <div class="ta-footer"><span>${svg('mouse')} Routepunt</span><span><kbd>WASD</kbd> Verschuiven</span><span><kbd>−</kbd> <kbd>+</kbd> Zoom</span><span><kbd>Spatie</kbd> Mijn positie</span><span><kbd>Enter</kbd> Kiezen</span><span><kbd>/</kbd> Zoeken</span></div>
    <div class="ta-tooltip" hidden></div>
    <div class="ta-map-message" role="status" hidden></div>`
   container.append(root)
   this.canvas=root.querySelector('.ta-surface')
   this.summary=root.querySelector('.ta-summary')
   this.sheet=root.querySelector('.ta-sheet')
   this.tip=root.querySelector('.ta-tooltip')
   this.message=root.querySelector('.ta-map-message')
   this.searchBox=root.querySelector('.ta-find')
   this.searchInput=this.searchBox.querySelector('input')
   this.left=root.querySelector('.ta-left')
   this.controls=root.querySelector('.ta-controls')
   this.toggle=root.querySelector('.ta-layer')
   this.abort=new AbortController()
   const on=(target,type,fn,opts)=>target.addEventListener(type,fn,{...opts,signal:this.abort.signal})
   on(this.searchInput,'input',()=>this.search())
   on(this.searchInput,'keydown',e=>{
     if(e.code==='Escape')return
     e.stopPropagation()
     if(e.isComposing)return
     if(e.code==='Enter'||e.code==='NumpadEnter'){
       e.preventDefault()
       const first=this.categoryMap.search[0]
       if(first){this.canvas.focus({preventScroll:true});this.select(first)}
     }
   })
   on(root,'click',e=>{
     const node=e.target.closest('button[data-atlas]')
     if(node&&!node.disabled)this.command(node.dataset.atlas,node.dataset.point)
   })
   on(this.canvas,'pointerdown',e=>this.down(e))
   on(this.canvas,'pointermove',e=>this.move(e))
   on(this.canvas,'pointerup',e=>this.up(e))
   on(this.canvas,'pointercancel',e=>this.cancelDrag(e))
   on(this.canvas,'lostpointercapture',e=>this.cancelDrag(e))
   on(this.canvas,'pointerleave',()=>this.tip.hidden=true)
   on(this.canvas,'contextmenu',e=>e.preventDefault())
   on(this.canvas,'wheel',e=>{
     e.preventDefault();e.stopPropagation()
     const [u,v]=this.pos(e)
     const delta=e.deltaMode===1?e.deltaY*20:e.deltaMode===2?e.deltaY*this.view.h:e.deltaY
     this.zoom(Math.exp(-clamp(delta,-320,320)*.00195),u,v)
   },{passive:false})
   this.resize=new ResizeObserver(()=>this.layout())
   this.resize.observe(root)
   this.panel()
   this.layout()
   document.fonts.ready.then(()=>{if(this.root===root)this.queue()})
   this.canvas.focus({preventScroll:true})
 }
 close(){
   if(!this.opened)return
   this.opened=false
   this.abort.abort()
   this.resize.disconnect()
   this.drag.clear()
   if(this.drawToken)cancelAnimationFrame(this.drawToken)
   this.drawToken=0
   clearTimeout(this.timer)
   this.root.remove()
   this.canvas.width=this.canvas.height=1
   this.root=this.canvas=this.left=this.summary=this.sheet=this.controls=this.toggle=this.tip=this.message=null
   this.searchBox=this.searchInput=this.blocked=null
   this.actions=this.points=this.lookup=this.categoryMap=this.highlight=this.cluster=this.hover=this.circles=null
 }
 dispose(){
   this.close()
   this.land?.dispose()
   this.land=this.sim=null
 }

 layout(){
   if(!this.opened)return
   const v=this.view,root=this.root
   const w=root.clientWidth,h=root.clientHeight
   if(!w||!h)return
   this.compact=w<720||h<465
   root.classList.toggle('ta-compact',this.compact)
   const area=this.left.getBoundingClientRect()
   const narrow=this.compact&&!(w>=535&&w>h&&h<465)
   const inset=narrow?15:area.right-root.getBoundingClientRect().left+(this.compact?8:26)
   const top=narrow?78:18
   const right=narrow?15:this.compact?65:77
   const bottom=narrow?173:this.compact?20:78
   const width=w-inset-right,height=Math.max(142,h-top-bottom)
   const wasFit=v.k&&v.k<=v.fit+.00001
   v.fit=Math.min(width,height)/(WORLD*.965)
   v.ox=inset+width*.5;v.oy=top+height*.5;v.w=w;v.h=h
   this.dirty=true
   if(wasFit)v.k=v.fit
   else if(v.k){
     v.k=clamp(v.k,v.fit,3.8)
   }else{
     v.k=clamp(narrow?Math.min(width/3100,height/4410):Math.min(width/6460,height/4840),v.fit,1.1)
     const focus=this.sim.focus
     v.x=narrow&&Math.abs(focus.x)>1000?focus.x*.82:-20
     v.z=focus.z>960?focus.z*.77:narrow?-230:-1120
   }
   this.draw()
 }
 // Keep map lettering and icon clusters clear of all overlaid controls.
 coverage(){
   if(this.dirty){
     const root=this.root.getBoundingClientRect()
     const boxes=[]
     for(const el of this.root.querySelectorAll('.ta-brand,.ta-exit,.ta-sheet,.ta-summary,.ta-find,.ta-footer,.ta-layer,.ta-controls')){
       const box=el.getBoundingClientRect()
       if(!box.width||!box.height)continue
       boxes.push([box.left-root.left-4,box.top-root.top-4,box.right-root.left+4,box.bottom-root.top+4])
     }
     if(!this.compact){
       const {w,h}=this.view
       boxes.push([w-90,84,w-24,167],[w-174,h-62,w-22,h-18])
     }
     this.blocked=boxes
     this.dirty=false
   }
   return this.blocked
 }
 queue(){
   if(!this.drawToken&&this.opened)this.drawToken=requestAnimationFrame(()=>{
     this.drawToken=0;this.draw()
   })
 }
 project(p){
   const {ox,oy,x,z,k}=this.view
   return [ox+(p.x-x)*k,oy+(p.z-z)*k]
 }
 projectBack(u,v){
   const {ox,oy,x,z,k}=this.view
   return {x:x+(u-ox)/k,z:z+(v-oy)/k}
 }
 moveMap(x,z,k=this.view.k){
   const v=this.view
   v.x=clamp(x,-MAX,MAX);v.z=clamp(z,-MAX,MAX);v.k=clamp(k,v.fit,3.8)
   this.tip.hidden=true
   this.queue()
 }
 zoom(factor,u=this.view.ox,v=this.view.oy){
   const before=this.projectBack(u,v),view=this.view
   const k=clamp(view.k*factor,view.fit,3.8)
   if(k<=view.fit+.00001&&factor<1){this.moveMap(0,0,view.fit);return}
   this.moveMap(before.x-(u-view.ox)/k,before.z-(v-view.oy)/k,k)
 }
 fitPoints(list){
   if(!list.length){this.moveMap(0,0,this.view.fit);return}
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
   for(const p of list){
     if(!pointInMap(p))continue
     left=Math.min(left,p.x);top=Math.min(top,p.z);right=Math.max(right,p.x);bottom=Math.max(bottom,p.z)
   }
   if(!Number.isFinite(left))return
   const v=this.view
   const k=Math.min(1.05,Math.max(1,v.w-v.ox-(this.compact?64:100))*1.85/(right-left+120),Math.max(1,v.oy-(this.compact?94:51))*1.8/(bottom-top+120))
   this.moveMap((left+right)*.5,(bottom+top)*.5,k)
 }
 pointTo(p){
   if(!p)return
   const v=this.view
   if(p.job?.path?.length){this.fitPoints(p.job.path);return}
   if(p.active||p.gps){this.fitPoints(this.sim.route.length?this.sim.route:[p,this.sim.focus]);return}
   this.moveMap(p.x,p.z,Math.max(v.k,p.key==='tape'||p.key==='service'?.72:.43))
 }
 gpsPOI(){
   const p=this.sim.save.waypoint
   if(!p)return null
   return {...p,id:'manual',key:'manual',name:'Eigen bestemming',caption:'Routepunt',icon:'pin',color:AQUA,priority:99,gps:true,dist:distance(p,this.sim.focus)}
 }
 activePOI(){
   const task=this.sim.jobs.task
   if(!task)return null
   return this.lookup.get(task.id)||null
 }
 draw(){
   if(!this.opened)return
   const sim=this.sim,v=this.view
   const {x,z,ox,oy,w,h,k}=v
   if(!k||!w||!h)return
   const c=canvasSize(this.canvas,w,h,Math.min(window.devicePixelRatio||1,2))
   const r=Math.hypot(Math.max(ox,w-ox),Math.max(oy,h-oy))/k+8
   c.save()
   c.translate(ox,oy);c.scale(k,k);c.translate(-x,-z)
   this.land.paint(c,k,x,z,r,false)
   drawRoute(c,sim,k,false,this.highlight)
   c.restore()
   const [px,py]=this.project(sim.focus)
   const goal=sim.objective
   const manual=this.gpsPOI()
   const hlt=this.highlight
   const source=this.filter==='all'?this.points:this.categoryMap[this.filter]
   const visible=[]
   const overview=this.filter==='all'||(this.filter==='search'&&!this.searchInput.value.trim())
   for(const p of source){
     if(p.active&&goal)continue
     if(overview&&p!==hlt){
       if(p.key==='area')continue
       if(p.key==='story'&&!p.current&&!p.active)continue
       if(p.key==='vehicle'&&!p.special&&k<.55)continue
       if(p.key==='radar'&&k<.32)continue
       if(p.key==='photo'&&k<.235)continue
       if(p.key==='service'&&p.priority<17&&k<.215)continue
       if(p.key==='tape'&&k<.22)continue
       if(p.locked&&k<.31)continue
     }
     visible.push(p)
   }
   if(hlt&&!hlt.gps&&!hlt.active&&!visible.includes(hlt))visible.push(hlt)
   visible.sort((a,b)=>(b===hlt?100:b.priority)-(a===hlt?100:a.priority))
   const active=this.activePOI(),marker=sim.jobs.marker
   if(active&&marker)visible.unshift({...active,x:marker.x,z:marker.z,icon:'goal',color:GOLD,target:true})
   if(manual)visible.unshift(manual)
   const circles=[],blocked=this.coverage()
   const size=this.compact?12:clamp(11.9+w/1250,12,16)
   const gap=size*(overview&&k<.22?3.75:2.55)
   for(const p of visible){
     const [a,b]=this.project(p)
     if(a<-18||a>w+18||b<-18||b>h+18)continue
     const selected=p.id===hlt?.id,priority=selected||p.target||p.gps
     const radius=priority?size+2.35:size
     if(!priority&&blocked.some(box=>a>=box[0]-5&&b>=box[1]-5&&a<=box[2]+5&&b<=box[3]+5))continue
     const group=circles.find(g=>(g.a-a)**2+(g.b-b)**2<(gap+(g.priority?6:1))**2)
     if(group&&!priority&&(!group.priority||overview)){
       if((!overview||k>=.246||p.key===group.p.key)&&!group.list.some(other=>other.id===p.id))group.list.push(p)
       continue
     }
     let u=a,j=b
     const open=(x,y)=>(x-px)**2+(y-py)**2>(priority?39:gap+3)**2&&!circles.some(g=>(x-g.u)**2+(y-g.v)**2<(gap+(g.priority?6:1))**2)
     if(!open(u,j)){
       if(overview&&!priority&&k<.24)continue
       let found=false
       for(let s=0;s<8;s++){
         const angle=s*Math.PI/4
         const X=a+Math.sin(angle)*(gap+9),Y=b-Math.cos(angle)*(gap+9)
         if(X>12&&Y>12&&X<w-12&&Y<h-12&&open(X,Y)){u=X;j=Y;found=true;break}
       }
       if(!found&&!priority){
         const nearest=circles.find(g=>(g.u-a)**2+(g.v-b)**2<(gap+8)**2)
         if(nearest)nearest.list.push(p)
         continue
       }
     }
     circles.push({u,v:j,a,b,r:radius,p,priority,selected,list:[p]})
   }
   for(const g of circles)g.count=g.list.length>1&&!g.priority&&(!overview||k>.24||g.list.length>=3)
   this.circles=circles
   labelPlaces(c,v,[...circles,{u:px,v:py,r:16}],blocked)
   for(const g of circles){
     if(g.u===g.a&&g.v===g.b)continue
     c.beginPath();c.moveTo(g.u,g.v);c.lineTo(g.a,g.b)
     c.lineWidth=2;c.strokeStyle='#071223';c.stroke()
     c.lineWidth=1;c.strokeStyle=g.p.color;c.stroke()
     disk(c,g.a,g.b,2.1,g.p.color,INK)
   }
   for(let i=circles.length-1;i>=0;i--){
     const {u,v:y,p,r,list,selected}=circles[i]
     if(p.target||p.gps){
       disk(c,u,y,r+8,p.color+'30',p.color,1.6)
     }
     const color=p.locked?'#aec2cd':p.color
     badge(c,u,y,p.icon,color,r,selected,p.done&&list.length===1)
     if(circles[i].count){
       const ax=u+r*.86,ay=y-r*.8
       disk(c,ax,ay,list.length>=10?9:7.8,INK,WHITE,1)
       c.font='700 11px barlow,sans-serif';c.textAlign='center';c.textBaseline='middle'
       c.fillStyle=WHITE;c.fillText(list.length,ax,ay+.2)
     }
   }
   if(this.keyboard){
     c.strokeStyle=WHITE;c.lineWidth=1.5
     c.beginPath()
     for(const side of [-1,1]){
       c.moveTo(ox+5*side,oy);c.lineTo(ox+14*side,oy)
       c.moveTo(ox,oy+5*side);c.lineTo(ox,oy+14*side)
     }
     c.stroke()
   }
   law(c,sim,p=>this.project(p),false)
   arrow(c,px,py,sim.focus.dir,22)
   if(!this.compact){
     compass(c,w-55,134,0)
     drawScale(c,k,sim.cfg.km,w-35,h-33)
   }
   this.controls.querySelector('[data-atlas="plus"]').disabled=k>=3.8
   this.controls.querySelector('[data-atlas="minus"]').disabled=k<=v.fit+.0001
 }
 pos(e){
   const r=this.canvas.getBoundingClientRect()
   return [e.clientX-r.left,e.clientY-r.top]
 }
 hit(x,y,touch=false){
   const extra=touch?9:4
   let near=null,dist=Infinity
   for(const g of this.circles){
     const d=(g.u-x)**2+(g.v-y)**2
     if(d<dist&&d<=(g.r+extra+(g.list.length>1?6:0))**2){dist=d;near=g}
   }
   return near
 }
 tooltip(u,v){
   const g=this.hit(u,v)
   this.canvas.style.cursor=g?'pointer':'crosshair'
   if(!g){this.tip.hidden=true;return}
   const extra=g.list.length>1?' · +'+(g.list.length-1):''
   this.tip.hidden=false
   this.tip.style.setProperty('--mark',g.p.color)
   this.tip.textContent=g.p.name+extra
   const width=this.tip.offsetWidth
   this.tip.style.left=clamp(g.u-width*.5,8,this.view.w-width-8)+'px'
   this.tip.style.top=(g.v<60?g.v+25:g.v-56)+'px'
 }
 down(e){
   if(e.button!==0)return
   e.preventDefault()
   this.tip.hidden=true
   this.keyboard=false
   this.canvas.focus({preventScroll:true})
   this.canvas.setPointerCapture(e.pointerId)
   const [x,y]=this.pos(e)
   this.drag.set(e.pointerId,{x,y,x0:x,y0:y})
   this.gesture=this.drag.size>1
   this.canvas.style.cursor='grabbing'
 }
 move(e){
   const [x,y]=this.pos(e)
   const p=this.drag.get(e.pointerId)
   if(!p){if(e.pointerType!=='touch'&&!this.drag.size)this.tooltip(x,y);return}
   const v=this.view
   if(this.drag.size>1){
     const q=Array.from(this.drag.values()).find(item=>item!==p)
     const before=this.projectBack((p.x+q.x)/2,(p.y+q.y)/2)
     const zoom=Math.hypot(q.x-x,q.y-y)/Math.max(1,Math.hypot(q.x-p.x,q.y-p.y))
     const k=clamp(v.k*zoom,v.fit,3.8)
     this.moveMap(before.x-((x+q.x)/2-v.ox)/k,before.z-((y+q.y)/2-v.oy)/k,k)
   }else if(this.gesture||(x-p.x0)**2+(y-p.y0)**2>DRAG*DRAG){
     this.gesture=true
     this.moveMap(v.x-(x-p.x)/v.k,v.z-(y-p.y)/v.k)
   }else return
   p.x=x;p.y=y
 }
 cancelDrag(e){
   if(!this.drag?.has(e.pointerId))return
   this.drag.delete(e.pointerId)
   this.gesture=true
   if(!this.drag.size)this.canvas.style.cursor='crosshair'
 }
 up(e){
   if(!this.drag.has(e.pointerId))return
   const wasPan=this.gesture
   this.cancelDrag(e)
   if(wasPan)return
   const [x,y]=this.pos(e)
   if(this.compact&&this.root.classList.contains('ta-expanded')){
     this.expand(false);return
   }
   const g=this.hit(x,y,e.pointerType==='touch')
   if(g){
     this.cluster=g.list.length>1?g.list:null
     this.select(g.p,false)
     if(this.cluster)this.expand(true)
   }else{
     const [u,v]=this.project(this.sim.focus)
     if((u-x)**2+(v-y)**2<16**2)this.command('focus')
     else this.plot(this.projectBack(x,y),false)
   }
 }

 hint(text){
   this.message.textContent=text;this.message.hidden=false
   clearTimeout(this.timer)
   this.timer=setTimeout(()=>{if(this.message)this.message.hidden=true},2600)
 }
 sound(name='tick'){this.actions?.sound?.(name)}
 expand(show){
   this.dirty=true
   this.root.classList.toggle('ta-expanded',show)
   this.toggle.setAttribute('aria-expanded',String(show))
   this.toggle.innerHTML=show?svg('close')+'<span>Sluiten</span>':svg('list')+'<span>Legenda</span>'
 }
 panel(){
   this.dirty=true
   this.message.hidden=true
   const sim=this.sim,o=sim.focus,s=sim.save,job=sim.jobs.task
   const goal=sim.objective,chosen=this.highlight,km=sim.cfg.km
   let state='',title='',copy='',action='',meta='',tint=AQUA,icon='focus'
   const active=this.activePOI()
   if(chosen){
     const p=chosen
     tint=p.color;title=p.name;icon=p.icon
     state=p.caption
     meta=placeName(p.x,p.z)+' · '+distanceText(p.dist,km)
     const current=p.active&&sim.jobs.marker
     const near=p.dist<14
     const route=near?'':tapAction('route','route','Route')
     if(p.gps){
       title=placeName(p.x,p.z)
       meta=distanceText(sim.routeLeft,km)+' · Eigen route'
       action=tapAction('resume','route','Volg route',true)+tapAction('clear','close','Wissen')
     }else if(p.job){
       const j=p.job
       const record=s.jobs[j.id]
       if(p.active){
         state='Huidige opdracht'
         copy=sim.jobs.stage.title
         if(current&&!s.waypoint)meta=placeName(p.x,p.z)+' · '+distanceText(sim.routeLeft,km)
         action=tapAction('task','goal','Hervatten',true)
       }else{
         const tags=[money(j.reward)]
         if(j.race)tags.unshift(distanceText(j.dist,km))
         if(j.key)tags.push(VEHICLES[j.key].name)
         if(j.race&&record?.best)tags.push('Beste tijd '+fmtTime(record.best))
         else if(record?.count)tags.push('Voltooid')
         copy=tags.join(' · ')
         action=tapAction('job',p.icon,'Opdracht',true)+route
       }
     }else if(p.place){
       const locked=!ready(sim,p.place)
       if(locked)copy='Bezoek deze plek om de snelreis vrij te spelen.'
       else if(!sim.canTravel)copy='Snelreizen kan na je opdracht of achtervolging.'
       else action=tapAction('travel','travel','Snelreis',true)
       action+=route
     }else{
       if(p.site)copy='Doel '+speedText(p.site.goal,km)+(p.best?' · Record '+speedText(p.best,km):'')
       if(p.service)copy='Gebruik '+keyLabel(sim.cfg.bindings?.use||'KeyE')+' bij de ingang.'
       if(p.vehicle)copy='Stap in met '+keyLabel(sim.cfg.bindings?.enter||'KeyF')+'.'
       if(p.area){
         meta=distanceText(p.dist,km)
         copy=p.done?'Je hebt dit gebied al ontdekt.':'Blijf hier twee seconden om het gebied te ontdekken.'
         if(p.area==='arc'||p.area==='deep')copy+=' Neem een boot of helikopter.'
       }
       action=near?tapAction('resume','check','Ter plaatse',true):tapAction('route','route','Route instellen',true)
     }
     if(!action)action=tapAction('resume','check','Ter plaatse',true)
   }else if(s.waypoint){
     state='Eigen route';title=placeName(s.waypoint.x,s.waypoint.z)
     icon='pin';meta=distanceText(sim.routeLeft,km)
     action=tapAction('objective','focus','Toon route')+tapAction('clear','close','Wissen')
   }else if(job){
     tint=GOLD;icon='goal'
     state='Huidige opdracht'
     title=job.title
     copy=sim.jobs.stage?.title||''
     if(goal)meta=distanceText(sim.routeLeft,km)
   }else{
     state='Mijn positie';title=placeName(o.x,o.z)
     const road=sim.roads.nearest(o.x,o.z,30)
     copy=road?.e.name||''
     meta=Object.keys(districts).filter(id=>s.visited.includes(id)).length+' / '+Object.keys(districts).length+' gebieden ontdekt'
   }
   this.summary.style.setProperty('--mark',tint)
   this.searchBox.hidden=this.filter!=='search'
   const drill=!chosen&&(goal||active)
   this.summary.innerHTML=`
     <div class="ta-overline">${svg(icon)} <span>${esc(state)}</span>${!chosen&&goal?`<b>${esc(meta)}</b>`:''}</div>
     ${chosen?tapButton('dismiss','close','Selectie sluiten','ta-dismiss'):''}
     <h3>${esc(title)}</h3>
     ${copy?`<p>${esc(copy)}</p>`:''}
     ${meta&&(chosen||!goal)?`<div class="ta-meta">${esc(meta)}</div>`:''}
     ${action?`<div class="ta-actions">${action}</div>`:''}
     ${!chosen&&!action?`<button type="button" class="ta-cover" data-atlas="${drill?'objective':'focus'}" aria-label="${drill?'Bekijk de huidige opdracht':'Toon mijn positie'}"></button>`:''}`
   this.legend()
 }
 legend(){
   const sim=this.sim,s=sim.save,selected=this.highlight,km=sim.cfg.km
   const filter=this.filter
   const group=groups[filter]
   const list=this.cluster||this.categoryMap[filter]
   const main=filter==='all'&&!this.cluster
   const title=this.cluster?'In de buurt':main?'Legenda':filter==='search'?'Resultaten':group.title
   let body=''
   if(main){
     body=categories.slice(1).map(g=>{
       const count=this.categoryMap[g.key].length
       const locked=g.key==='tape'&&!s.perks.tracker
       let value=String(count)
       if(g.key==='travel')value=landings.filter(p=>ready(sim,p)).length+' / '+count
       if(g.key==='tape')value=s.found.length+' / '+sim.explore.tapes.length
       if(g.key==='area')value=this.categoryMap.area.filter(p=>p.done).length+' / '+count
       return `<button type="button" class="ta-entry" data-atlas="category" data-point="${g.key}" style="--mark:${g.color}">
         <i>${svg(g.icon)}</i><span>${g.title}</span><b>${locked?svg('lock'):value}</b>
       </button>`
     }).join('')
   }else{
     body=list.map(p=>{
       const done=p.done&&!p.locked
       const on=selected?.id===p.id
       return `<button class="ta-entry ta-dest${on?' ta-on':''}" type="button" data-atlas="dest" data-point="${esc(p.id)}" style="--mark:${p.color}">
       <i>${svg(done?'check':p.icon)}</i><span title="${esc(p.name)}">${esc(p.name)}</span><b>${distanceText(p.dist,km)}</b></button>`
     }).join('')
     if(!body){
       const locked=filter==='tape'&&!s.perks.tracker
       body=`<div class="ta-empty">${svg(locked?'lock':filter==='search'?'search':'check')}<p>${locked?
         'Koop de cassetteradar in een winkel voor '+money(perks.tracker.price)+' om de overgebleven cassettes te zien.':
         filter==='tape'?'Je hebt alle cassettes gevonden.':filter==='search'?'Geen locaties gevonden. Probeer een andere naam.':'Hier is nu niets beschikbaar.'}</p>${locked?tapAction('shop','shop','Winkels tonen'):''}</div>`
     }
   }
   const old=this.sheet.querySelector('.ta-scroll')
   const keep=old?.dataset.group===title?old.scrollTop:0
   this.sheet.innerHTML=`
     <div class="ta-strip">
       <strong>${title}</strong>
       ${main?tapButton('search','search','Zoeken (/)','ta-search'):''}
       ${main?`<span class="ta-switch"><button type="button" data-atlas="prev-category" aria-label="Vorige categorie"><kbd>Q</kbd></button><button type="button" data-atlas="next-category" aria-label="Volgende categorie"><kbd>E</kbd></button></span>`:
          `<button type="button" class="ta-return" data-atlas="legend">${svg('all')}Legenda</button>`}
     </div>
     <div class="ta-scroll" data-group="${title}">${body}</div>
     ${main?'':`<div class="ta-browse"><span>${list.length} ${list.length===1?'locatie':'locaties'}</span><span><kbd>[</kbd> <kbd>]</kbd> Kiezen</span></div>`}`
   const scroll=this.sheet.querySelector('.ta-scroll')
   scroll.scrollTop=keep
   const item=scroll.querySelector('.ta-on')
   if(item&&scroll.clientHeight){
     if(item.offsetTop<scroll.scrollTop||item.offsetTop+item.offsetHeight>scroll.scrollTop+scroll.clientHeight){
       scroll.scrollTop=Math.max(0,item.offsetTop-(scroll.clientHeight-item.offsetHeight)*.5)
     }
   }
 }
 select(p,recenter=true){
   if(!p)return
   this.keyboard=false
   this.highlight=p
   this.tip.hidden=true
   this.sound()
   this.panel()
   if(recenter)this.pointTo(p)
   else this.queue()
   if(this.compact&&recenter)this.expand(false)
 }
 category(key,focus=true){
   if(!groups[key])return
   this.highlight=null;this.cluster=null;this.keyboard=false
   this.filter=key
   this.panel()
   this.sound()
   this.expand(true)
   const list=this.categoryMap[key]
   if(key!=='all'&&list.length&&focus)this.fitPoints(list)
   else this.queue()
 }
 search(){
   this.filter='search'
   this.highlight=null;this.cluster=null;this.keyboard=false
   const q=fold(this.searchInput.value).trim()
   const tokens=q.split(/\s+/)
   const rank=p=>{
     const title=fold(p.name)
     return title===q?0:title.startsWith(q)?1:title.includes(q)?2:3
   }
   const list=this.categoryMap.search=this.points.filter(p=>tokens.every(t=>p.search.includes(t)))
   list.sort((a,b)=>(q?rank(a)-rank(b):0)||a.dist-b.dist)
   this.panel()
   this.sheet.querySelector('.ta-scroll').scrollTop=0
   if(q&&list.length)this.fitPoints(list)
   else this.queue()
 }
 switchCategory(dir){
   this.category(categories[mod(Math.max(0,categories.indexOf(groups[this.filter]))+dir,categories.length)].key)
 }
 stepPoint(dir){
   let list=this.cluster||this.categoryMap[this.filter]
   if(!list.length&&this.filter==='all')list=this.points
   if(!list.length)return
   const index=list.findIndex(p=>p.id===this.highlight?.id)
   this.select(list[index===-1?(dir>0?0:list.length-1):mod(index+dir,list.length)])
 }
 plot(p,resume){
   const sim=this.sim
   if(!pointInMap(p)){this.hint('Kies een plek binnen de stippellijn.');return}
   if(distance(p,sim.focus)<14){this.hint('Je bent al op deze plek.');return}
   sim.setWaypoint(p.x,p.z)
   sim.saveNow()
   this.sound('confirm')
   this.cluster=null;this.keyboard=false
   if(resume){this.actions.resume();return}
   this.highlight=this.gpsPOI()
   this.panel()
   this.expand(false)
   this.queue()
 }
 clear(){
   const sim=this.sim
   if(!sim.save.waypoint)return
   sim.setWaypoint(null)
   sim.saveNow()
   this.highlight=null;this.cluster=null
   this.panel();this.queue()
   this.sound('back')
   if(sim.jobs.marker)this.hint('Route naar je opdracht hersteld.')
 }
 command(action,id){
   const sim=this.sim,p=this.highlight
   switch(action){
     case 'back':this.actions.back();return
     case 'resume':this.actions.resume();return
     case 'task':
       if(sim.save.waypoint)this.clear()
       this.actions.resume();return
     case 'job':if(p?.job)this.actions.job(p.job.id);return
     case 'route':if(p)this.plot(p,true);return
     case 'travel':
       if(p?.place&&ready(sim,p.place)&&sim.canTravel&&sim.travel(p.place)){
         this.sound('confirm');this.actions.resume()
       }else if(p?.place){
         this.hint(!ready(sim,p.place)?'Bezoek deze plek eerst.':'Rond de opdracht of achtervolging eerst af.')
       }
       return
     case 'category':this.category(id);return
     case 'search':
       this.expand(true);this.search()
       this.searchInput.focus({preventScroll:true});this.searchInput.select()
       this.sound();return
     case 'prev-category':this.switchCategory(-1);return
     case 'next-category':this.switchCategory(1);return
     case 'shop':this.category('service');return
     case 'legend':this.category('all',false);return
     case 'dismiss':
       this.highlight=null;this.cluster=null
       this.panel();this.queue();this.sound();return
     case 'dest':{
       const item=this.cluster?.find(p=>p.id===id)||this.lookup.get(id)
       this.select(item)
       return
     }
     case 'clear':this.clear();return
     case 'toggle':
       this.expand(!this.root.classList.contains('ta-expanded'))
       this.sound();return
     case 'objective':{
       const target=this.gpsPOI()||this.activePOI()
       if(target)this.select(target)
       return
     }
     case 'plus':this.zoom(1.46);return
     case 'minus':this.zoom(1/1.46);return
     case 'focus':
       this.keyboard=false
       this.moveMap(sim.focus.x,sim.focus.z,Math.max(.56,this.view.k))
       this.sound();this.expand(false);return
     case 'fit':
       this.keyboard=false;this.moveMap(0,0,this.view.fit)
       this.sound();this.expand(false);return
   }
 }
 key(code){
   if(!this.opened)return false
   const v=this.view,dist=Math.min(v.w,v.h)*.105/v.k
   let dx=0,dz=0
   switch(code){
     case 'ArrowLeft':case 'KeyA':dx=-1;break
     case 'ArrowRight':case 'KeyD':dx=1;break
     case 'ArrowUp':case 'KeyW':dz=-1;break
     case 'ArrowDown':case 'KeyS':dz=1;break
     case 'NumpadAdd':case 'Equal':this.command('plus');return true
     case 'NumpadSubtract':case 'Minus':this.command('minus');return true
     case 'KeyQ':this.switchCategory(-1);return true
     case 'KeyE':this.switchCategory(1);return true
     case 'Slash':this.command('search');return true
     case 'BracketLeft':this.stepPoint(-1);return true
     case 'BracketRight':this.stepPoint(1);return true
     case 'Space':this.command('focus');return true
     case 'Home':this.command('fit');return true
     case 'End':this.command('objective');return true
     case 'KeyF':this.command('travel');return true
     case 'Delete':case 'Backspace':this.clear();return true
     case 'Enter':case 'NumpadEnter':{
       const btn=document.activeElement
       if(this.keyboard){
         const item=this.hit(v.ox,v.oy)
         this.keyboard=false
         if(item){
           this.cluster=item.list.length>1?item.list:null
           this.select(item.p,false)
         }else this.plot({x:v.x,z:v.z},false)
       }else if(btn?.tagName==='BUTTON'&&this.root.contains(btn))btn.click()
       else if(this.highlight)this.summary.querySelector('.ta-action')?.click()
       else if(this.filter!=='all')this.stepPoint(1)
       else if(this.gpsPOI()||this.activePOI())this.command('objective')
       else this.plot({x:v.x,z:v.z},false)
       return true
     }
     default:return false
   }
   this.keyboard=true
   this.expand(false)
   this.moveMap(v.x+dx*dist,v.z+dz*dist)
   return true
 }
}

