import {TILE,chunkAt,tileRange,cityWidth,horizNames,vertNames} from './geo.js'
import {clamp,lerp,heading,projectSegment,distance,hash} from '../core/math.js'
export const STREET=5.6
export const roadY=.085
const types={
  street:[5.6,15], avenue:[9,21], highway:[11.8,30], pass:[5.2,17], coast:[6.5,23],
  bridge:[11.8,31], viaduct:[7,23], tunnel:[7,27], circuit:[8.6,37], gravel:[4.4,14]
}
// Cubic interpolation through art-directed control points. Chords are sampled
// at no more than 18 m. Junctions share actual nodes, also used by routing.
function spline(points,loop=false){
 const list=[]
 const N=points.length,last=loop?N:N-1
 const get=i=>loop?points[(i+N)%N]:points[clamp(i,0,N-1)]
 for(let i=0;i<last;i++){
   const a=get(i-1),b=get(i),c=get(i+1),d=get(i+2)
   const steps=Math.max(2,Math.ceil(Math.hypot(b[0]-c[0],b[1]-c[1])/16))
   for(let j=0;j<steps;j++){
     const t=j/steps,t2=t*t,t3=t*t2
     list.push(b.map((v,k)=>(2*v+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t2+(-a[k]+3*v-3*c[k]+d[k])*t3)*.5))
   }
 }
 list.push(get(last))
 return list
}
export class RoadNet {
 constructor(){
  this.nodes=[];this.edges=[];this.nodeMap=new Map()
  this.cells=new Map();this.drawCells=new Map()
  this.paths={};this.junctions=[]
  for(let i=-8;i<=8;i++)for(let j=-7;j<=6;j++){
    const x=i*TILE,z=j*TILE,p=[x,z,5]
    if(i<8)this.grid(p,[x+TILE,z,5],cityWidth(j,'x'),horizNames[j+7])
    if(j<6)this.grid(p,[x,z+TILE,5],cityWidth(i,'z'),vertNames[i+8])
  }
  this.outside()
  for(const n of this.nodes){
   if(n.links.length>=3){
    n.junction=true;this.junctions.push(n)
    if(n.grid&&n.links.some(l=>l.e.half>=9)){
      n.signal=true;n.phase=Math.floor(hash(n.x,n.z)*17)
    }
   }
   if(!n.grid&&n.links.length===2){
    const a=n.links[0].to,b=n.links[1].to
    const l=distance(a,b)||1
    n.tx=(b.x-a.x)/l;n.tz=(b.z-a.z)/l
   }
  }
  // Clip shoulders and road paint back from forks, including the next
  // spline chord when the last one is shorter than the intersection.
  for(const node of this.junctions)for(const link of node.links){
     if(link.e.grid)continue
     let cut=node.half*1.65+3,curr=node,next=link
     for(let i=0;i<4&&next&&cut>0;i++){
       const edge=next.e,k=curr===edge.a?'trimA':'trimB'
       edge[k]=Math.max(edge[k]||0,Math.min(1,cut/edge.len))
       cut-=edge.len;curr=next.to
       if(curr.links.length!==2)break
       next=curr.links.find(q=>q.e!==edge&&!q.e.grid)
     }
  }
  this.seen=0
 }
 getNode(x,z,y=5){
  const key=Math.round(x*20)+','+Math.round(z*20)
  let n=this.nodeMap.get(key)
  if(n)return n
  n={id:this.nodes.length,x,z,y,links:[],half:0}
  this.nodeMap.set(key,n);this.nodes.push(n)
  return n
 }
 grid(a,b,width,name){
  this.line(name,width>10?'highway':width>7?'avenue':'street',[a,b],true)
 }
 line(name,type,points,grid=false){
  const [half,speed]=types[type]
  const nodes=points.map(p=>this.getNode(...p))
  let before=null
  for(let i=0;i<nodes.length-1;i++){
    const a=nodes[i],b=nodes[i+1]
    if(a===b||a.links.some(l=>l.to===b))continue
    const len=distance(a,b),tx=(b.x-a.x)/len,tz=(b.z-a.z)/len
    const e={id:this.edges.length,a,b,len,tx,tz,dir:heading(a,b),half,type,speed,name,grid,
      bridge:type==='bridge'||type==='viaduct',tunnel:type==='tunnel',offset:before?before.offset+before.len:0}
    a.half=Math.max(half,a.half);b.half=Math.max(half,b.half)
    if(grid)a.grid=b.grid=true
    a.links.push({e,to:b,sign:1});b.links.push({e,to:a,sign:-1})
    this.edges.push(e)
    before=e
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
    tileRange(x,z,len*.5+half+16,key=>{
     if(!this.cells.has(key))this.cells.set(key,[])
     this.cells.get(key).push(e)
    })
    const key=chunkAt(x,z)
    if(!this.drawCells.has(key))this.drawCells.set(key,[])
    this.drawCells.get(key).push(e)
  }
  return nodes
 }
 outside(){
  const route=(name,type,points,loop=false)=>this.line(name,type,spline(points,loop))
  const p=this.paths
  // Western strait, long suspension crossing and the high northern causeway.
  p.sun=this.line('Puente del Sol','bridge',Array.from({length:61},(_,i)=>[-960-i*16,120,5+2*i/60+18*Math.sin(Math.PI*i/60)**2]))
  p.arc=route('Puente Arco','viaduct',[[-960,-720,5],[-1180,-754,13],[-1500,-890,17],[-1810,-968,16],[-2040,-960,10]])
  p.island=route('Ruta Brisa','coast',[[-1920,120,7],[-1900,450,10],[-2060,710,12],[-2330,900,8],[-2540,900,8],[-2810,743,12],[-3040,550,18],[-3180,210,29],[-3140,-180,34],[-3030,-520,27],[-2840,-830,37],[-2580,-1070,25],[-2300,-1120,13],[-2040,-960,10],[-1920,-725,13],[-1930,-270,10]],true)
  p.isleway=route('Avenida Brisa','avenue',[[-1920,120,7],[-2200,120,8],[-2440,120,9],[-2670,120,14],[-2870,160,20],[-3180,210,29]])
  route('Ronda de Caleta','street',[[-2200,120,8],[-2200,390,8],[-2250,685,8],[-2330,900,8]])
  route('Vía de la Playa','street',[[-2440,120,9],[-2440,390,8],[-2500,685,8],[-2540,900,8]])
  route('Paseo Brisa','street',[[-1900,450,10],[-2200,390,8],[-2440,390,8],[-2810,390,13],[-3040,550,18]])
  route('Camino del Pico','pass',[[-2440,120,9],[-2440,-170,22],[-2310,-303,42],[-2410,-410,61],[-2640,-390,82],[-2750,-510,97],[-2600,-630,116],[-2330,-625,125],[-2410,-725,144],[-2670,-730,154],[-2770,-650,163]])
  route('Paseo del Mar','pass',[[-1930,-270,10],[-2170,-235,15],[-2440,-170,22]])
  // Coastal port district, freight highway and airfield approach.
  p.port=route('Vía Cobre','highway',[[960,120,5],[1200,120,5],[1440,120,5],[1680,120,5],[1920,120,6],[2030,120,6]])
  for(const x of [1200,1440,1680])route('Muelle '+(x/240-4),'street',[[x,-240,5],[x,120,5],[x,480,5]])
  route('Camino de la Aduana','avenue',[[960,-240,5],[1200,-240,5],[1440,-240,5],[1680,-240,5],[1910,-240,6],[2030,-240,6]])
  route('Paseo de la Dársena','avenue',[[960,480,5],[1200,480,5],[1440,480,5],[1680,480,5],[1870,480,6]])
  route('Vía Aeropuerto','street',[[2030,-540,6],[2030,-240,6],[2030,-96,6],[2030,120,6],[2020,390,6],[1870,480,6]])
  route('Vía de Servicio','street',[[960,720,5],[1080,620,5],[1200,480,5]])
  // The main island ring. All junctions are explicit to permit both AI and GPS.
  p.east=route('Autovía del Este','highway',[[960,-840,5],[1350,-840,12],[1620,-870,17],[1910,-725,9],[2030,-540,6]])
  p.ringE=route('Carretera del Valle','coast',[[2030,-540,6],[2350,-710,9],[2620,-895,15],[2750,-1220,21],[2800,-1550,31],[2650,-1980,26],[2330,-2380,20],[1890,-2690,23],[1450,-2920,33],[1040,-3000,28],[550,-3050,16],[240,-3040,14]])
  p.ringW=route('Paseo del Norte','coast',[[240,-3040,14],[-125,-3240,8],[-480,-3200,14],[-845,-2910,24],[-1160,-2580,22],[-1310,-2170,19],[-1250,-1880,29],[-1140,-1600,38],[-1030,-1290,23],[-960,-840,5]])
  // Túnel Azul under the main ridge, with a second route over the summit.
  p.valley=route('Autovía Azul','avenue',[[0,-840,5],[0,-1100,10],[0,-1370,20],[0,-1570,23]])
  p.tunnel=this.line('Túnel Azul','tunnel',Array.from({length:41},(_,i)=>[0,-1570-19*i,23+i*.375]))
  p.tunnelExit=route('Autovía Azul','avenue',[[0,-2330,38],[0,-2550,34],[140,-2780,22],[240,-3040,14]])
  p.ridge=route('Camino de las Nubes','pass',[[-480,-840,5],[-482,-1080,16],[-615,-1255,25],[-855,-1430,37],[-1140,-1600,38]])
  p.peak=route('Puerto Cobalto','pass',[[-855,-1430,37],[-958,-1655,65],[-776,-1770,89],[-466,-1660,118],[-290,-1750,139],[-450,-1854,160],[-838,-1910,199],[-962,-2044,210],[-780,-2110,228],[-484,-2006,254],[-295,-2056,270],[-298,-2188,286],[-525,-2250,274],[-790,-2247,246],[-898,-2320,235],[-727,-2414,216],[-441,-2364,188],[-235,-2488,156],[-438,-2594,126],[-854,-2526,86],[-1020,-2430,62],[-1160,-2580,22]])
  route('Forest Trail','gravel',[[-1250,-1880,29],[-1130,-2000,44],[-1150,-2220,42],[-1310,-2170,19]])
  p.lagoon=route('Ruta Laguna','pass',[[0,-1100,10],[290,-1190,23],[548,-1230,32],[868,-1120,25],[1135,-1290,22],[1350,-1350,22],[1520,-1170,18],[1620,-870,17]])
  route('Ruta de los Molinos','pass',[[548,-1230,32],[428,-1510,55],[475,-1730,81],[713,-1890,103],[860,-2065,106],[864,-2300,84],[1070,-2660,48],[1040,-3000,28]])
  route('Acceso Centella','street',[[1350,-1350,22],[1500,-1530,23],[1710,-1710,24]])
  p.track=route('Circuito Centella','circuit',[[1710,-1710,24],[1710,-1930,24],[1800,-2050,24],[2050,-2050,24],[2210,-1960,24],[2280,-1800,24],[2420,-1790,24],[2530,-1680,24],[2450,-1450,24],[2240,-1390,24],[2080,-1550,24],[1940,-1500,24],[1790,-1460,24],[1710,-1520,24]],true)
  route('Ruta Roja','gravel',[[2800,-1550,31],[3050,-1620,38],[3130,-1410,41],[3020,-1150,38],[2750,-1220,21]])
  route('Pista Norte','gravel',[[1450,-2920,33],[1470,-2690,43],[1270,-2510,60],[1070,-2660,48]])
 }
 // Nearest road with a fast small-radius path for physics and many NPCs.
 nearest(x,z,max=Infinity,out={}){
  let best=max*max,win=null
  const proj={},test=e=>{
    projectSegment(x,z,e.a,e.b,proj)
    if(proj.dist2>=best)return
    best=proj.dist2;win=e
    out.x=proj.x;out.z=proj.z;out.t=proj.t
  }
  if(max<=16){
    const list=this.cells.get(chunkAt(x,z));if(list)for(const e of list)test(e)
  }else if(max<180){
    const counter=++this.seen
    tileRange(x,z,max,key=>{
      const list=this.cells.get(key)
      if(list)for(const e of list)if(e.last!==counter){e.last=counter;test(e)}
    })
  }else for(const e of this.edges)test(e)
  if(!win)return null
  out.e=win;out.dist2=best;out.dist=Math.sqrt(best)
  out.y=lerp(win.a.y,win.b.y,out.t)+roadY
  out.side=(x-out.x)*(-win.tz)+(z-out.z)*win.tx
  out.dir=win.dir
  return out
 }
 nodeAt(x,z){
  const res=this.nearest(x,z)
  return res.t<.5?res.e.a:res.e.b
 }
 isRed(n,dir,clock){
   if(!n.signal)return false
   const phase=(clock+n.phase)%18
   return Math.abs(Math.cos(dir))>.7?phase>=7.8:phase<9||phase>=16.8
 }
 route(start,end,byTime=false){
   const from=this.nearest(start.x,start.z),to=this.nearest(end.x,end.z)
   const a=from.t<.5?from.e.a:from.e.b,b=to.t<.5?to.e.a:to.e.b
   if(from.e===to.e)return [from,to]
   const cost=new Float64Array(this.nodes.length).fill(Infinity)
   const prev=new Int32Array(this.nodes.length).fill(-1)
   const list=[{n:a,d:0}],closed=new Uint8Array(this.nodes.length)
   cost[a.id]=0
   while(list.length){
     let at=0
     for(let i=1;i<list.length;i++)if(list[i].d<list[at].d)at=i
     const {n}=list[at]
     list[at]=list[list.length-1];list.pop()
     if(closed[n.id])continue
     closed[n.id]=1
     if(n===b)break
     for(const link of n.links){
       const {e,to:k}=link
       const v=cost[n.id]+e.len*(byTime?37/e.speed:1)
       if(v>=cost[k.id])continue
       prev[k.id]=n.id;cost[k.id]=v
       list.push({n:k,d:v+distance(k,b)})
     }
   }
   if(!Number.isFinite(cost[b.id]))return []
   const path=[]
   for(let i=b.id;i!==-1;i=prev[i])path.push(this.nodes[i])
   path.reverse()
   if(path[1]&&(path[1]===from.e.a||path[1]===from.e.b))path.shift()
   const last=path.at(-2)
   if(last&&(last===to.e.a||last===to.e.b))path.pop()
   return [from,...path,to].filter((v,i,arr)=>!i||distance(v,arr[i-1])>.01)
 }
}
