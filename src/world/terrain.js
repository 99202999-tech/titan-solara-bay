import {clamp,lerp,noise,ease,projectSegment,hash} from '../core/math.js'
import {EDGE} from './geo.js'
import {roadY} from './roads.js'
export const STEP=5, SIDE=EDGE*2/STEP+1
const sq=x=>x*x
const ellipse=(x,z,a,b)=>1-Math.sqrt(sq(x/a)+sq(z/b))
const bell=(x,z,a,b)=>Math.max(0,1-sq(x/a)-sq(z/b))**2
const coast=(t,h,r)=>lerp(-17,h,ease(-.095,.072,t+r))
const rect=(x,z,x0,z0,x1,z1)=>Math.min(x-x0,x1-x,z-z0,z1-z)
export const isTunnel=(x,z)=>Math.abs(x)<9.2&&z<-1570&&z>-2330
export const tunnelY=z=>23+(-1570-z)*15/760+roadY
export const islands=[
  [-1710,1630,310,350,55],[-2020,1980,163,211,38],[-1260,1880,175,125,17],
  [-690,2350,460,380,112],[-395,2620,178,230,18],[150,1870,255,170,28],
  [770,2270,380,535,64],[1220,1920,225,230,17],[1670,1680,340,455,84],
  [2020,1510,187,154,33],[2170,2220,214,119,24],[2710,2860,430,365,109],
  [-3110,2030,120,190,20],[-2410,-2570,290,450,135],[-2780,-2690,150,270,60]
]
function initial(x,z) {
 // Fast ocean rejection. The water mesh needs a little depth variation only near coasts.
 if(z>3350||z<-3670||x<-3490||x>3500)return -31
 if(x>-977&&x<980&&z>-857&&z<740)return 5
 if(z>1290||(z>1120&&x>-1750)||(x<-1660&&z<-1480)){
   let h=-27
   for(let i=0;i<islands.length;i++){
    const [cx,cz,a,b,height]=islands[i]
    if(Math.abs(x-cx)>a*1.35||Math.abs(z-cz)>b*1.35)continue
    const d=ellipse(x-cx,z-cz,a,b)+(noise(x/80,z/80,5)-.5)*.24
    const k=height*(.45+.76*noise(x/125,z/125,63))
    h=Math.max(h,lerp(-15,3,ease(-.16,.11,d))+k*ease(.08,1.05,d))
   }
   return h
 }
 if(z>1050&&x>-1600)return -26
 if(x<-1650&&(z<-1430||x<-3270&&Math.abs(z)>770))return -27
 if(x< -1400&&z<-2800)return -25
 const n=noise(x/230,z/230,6)-.5,s=noise(x/74,z/74,11)-.5
 const rock=noise(x/38,z/38,27)-.5
 const edgeNoise=n*.132+s*.054+rock*.017
 if(x<-1620){
   const d=ellipse(x+2480,z+88,820,1240)+edgeNoise
   const c=bell(x+2520,z+520,590,570)
   const central=rect(x,z,-2600,45,-1940,755)
   const height=8+Math.max(0,22+n*40+12*s)*ease(.04,.44,d)+c*(190+85*n+30*s+8*rock)
   let h=coast(d,height,0)
   h=lerp(h,8,ease(-116,5,central))
   if(z>825)h=lerp(h,8,ease(-100,0,rect(x,z,-2640,870,-2180,950)))
   return h
 }
 let h=-24
 if(z<-500&&x>-1550){
   const k=ellipse(x-760,z+1620,2180,1830)
   const m=bell(x+215,z+2060,1020,1020)
   const a=bell(x+690,z+1800,720,880)
   const b=bell(x-520,z+2290,590,730)
   const d=bell(x-1260,z+2280,620,740)
   const mtn=Math.max(0,338*m+94*a+158*b+118*d)
   const potential=11+ease(0,.27,k)*Math.max(0,27+36*n+10*s)+mtn*(.96+noise(x/360,z/360,25)*.21+s*.18+rock*.042)
   h=coast(k,potential,edgeNoise)
   const red=ellipse(x-2400,z+1430,865,1070)
   h=Math.max(h,coast(red,17+12*n+86*bell(x-2950,z+1600,370,740)*(1+n+s*.4),edgeNoise))
   h=lerp(h,24,ease(-176,16,rect(x,z,1590,-2130,2600,-1250)))
   const lake=ellipse(x-846,z+1510,260,229)
   if(lake>-.36)h=lerp(h,-8,ease(-.34,.16,lake+.32*edgeNoise))
 }
 // Flat city cap, beaches and container terminal seawalls.
 const urban=rect(x,z,-994,-866,1100,751)
 const coastRange=z>700?148:97
 if(urban> -coastRange-52){
   const outside=ease(-coastRange,2,urban+Math.min(1,Math.max(0,-urban/80))*(n*58+s*16))
   const shelf=z>700?-9:-15
   h=lerp(Math.max(shelf,h),5,outside)
 }
 const wharf=rect(x,z,934,-375,1830,544)
 if(wharf> -100)h=lerp(h,5,ease(-63,0,wharf))
 const airport=rect(x,z,1860,-589,2490,713)
 if(airport> -160)h=lerp(h,6,ease(-150,-8,airport))
 const suburb=rect(x,z,1010,-850,2000,235)
 if(suburb>-115&&z<280)h=lerp(h,11+5*n,ease(-110,5,suburb)*(1-ease(-140,0,Math.max(wharf,airport,urban))))
 if(z<-780&&x>-1040&&x<1130)h=lerp(5,h,ease(-845,-1060,z))
 return h
}
// On a tight Y-junction the shoulders can meet again beyond the initial
// tangent. Compare the next few actual spline chords and extend the trim to
// a point where both outer edges have cleared one another.
function clearFork(n){
 const extend=arm=>{
   const out=[]
   for(let l=arm;l&&out.length<5;l=l.to.links.find(q=>q.e!==l.e)){
     out.push(l)
     if(l.to.junction||l.to.grid)break
   }
   return out
 }
 const arms=n.links.filter(l=>!l.e.grid&&!l.e.bridge&&!l.e.tunnel)
 for(const a of arms)for(const b of arms){
   if(a===b||a.sign*b.sign*(a.e.tx*b.e.tx+a.e.tz*b.e.tz)<.58)continue
   const other=extend(b),p={}
   for(const {e,sign} of extend(a)){
     const key=sign===1?'trimA':'trimB'
     const start=e[key]||0
     for(let k=0;k<16;k++){
       const t=1-k/16
       if(t<=start)break
       const u=sign===1?t:1-t
       const x=lerp(e.a.x,e.b.x,u),z=lerp(e.a.z,e.b.z,u)
       if(!other.some(({e:f})=>{
         projectSegment(x,z,f.a,f.b,p)
         return p.dist2<sq(e.half+f.half+3.45)
       }))continue
       e[key]=Math.min(1,t+1/16)
       break
     }
   }
 }
}

// Uphill branches used to diverge in elevation at their shared node. A
// vehicle crossing the angle bisector would instantly gain or lose up to
// 1.97 metres. Level the overlapping carriageways, then ease their vertical
// profiles back to the authored spline. The worker and the simulation both
// construct a RoadNet, so both apply the same deterministic node adjustment.
const graded=new WeakMap()
function gradeForks(roads){
 if(graded.has(roads))return graded.get(roads)
 const changed=new Set()
 graded.set(roads,changed)
 const proposals=new Map()
 for(const n of roads.junctions){
   if(n.links.every(l=>l.e.grid)||n.links.some(l=>l.e.type==='bridge'||l.e.tunnel))continue
   clearFork(n)
   const grade=Math.max(...n.links.map(l=>Math.abs(l.to.y-n.y)/l.e.len))
   if(grade<.012)continue
   for(const arm of n.links){
     let flat=n.half+.55
     for(const other of n.links){
       if(arm===other)continue
       const cos=arm.sign*other.sign*(arm.e.tx*other.e.tx+arm.e.tz*other.e.tz)
       if(cos<=0)continue
       // Distance along this arm before its outer edge clears the other.
       const overlap=(other.e.half+.8+(arm.e.half+.8)*cos)/Math.sqrt(Math.max(.04,1-cos*cos))
       flat=Math.max(flat,Math.min(overlap+.35,26))
     }
     let link=arm,total=0,level=0
     for(let j=0;j<14&&link;j++){
       const {e,to,sign}=link
       if(to.junction||e.tunnel||e.type==='bridge'||e.grid)break
       total+=e.len
       const extension=Math.max(91,level*3.85)
       if(level&&total>=level+extension)break
       let target=n.y
       if(!level){
         const key=sign===1?'trimA':'trimB'
         e[key]=Math.max(e[key]||0,clamp((flat-total+e.len)/e.len))
         if(total>=flat-.45)level=total
       }else{
         const offset=level*(1-ease(level,level+extension,total))
         target=lerp(n.y,to.y,1-offset/total)
       }
       if(!proposals.has(to)||proposals.get(to).dist>total)proposals.set(to,{target,dist:total})
       link=to.links.find(l=>l.e!==e)
     }
   }
 }
 for(const [node,{target}] of proposals){
   if(Math.abs(node.y-target)<.00001)continue
   node.formation=node.y
   node.y=target
   for(const link of node.links)changed.add(link.e)
 }
 return changed
}

// Keep the original slopes, landmarks and vegetation outside the shoulder.
// Only grid samples within seven metres of a modified road need regrading.
function gradeShoulders(data,roads){
 const seen=new Set(),changed=gradeForks(roads)
 for(const e of changed){
   const pad=e.half+7
   const x0=Math.floor((Math.min(e.a.x,e.b.x)-pad)/STEP),x1=Math.ceil((Math.max(e.a.x,e.b.x)+pad)/STEP)
   const z0=Math.floor((Math.min(e.a.z,e.b.z)-pad)/STEP),z1=Math.ceil((Math.max(e.a.z,e.b.z)+pad)/STEP)
   for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
     const idx=(j+EDGE/STEP)*SIDE+i+EDGE/STEP
     if(seen.has(idx))continue
     seen.add(idx)
     const near=roads.nearest(i*STEP,j*STEP,16)
     if(!near||near.e.bridge||near.e.tunnel||!changed.has(near.e))continue
     const d=near.dist-near.e.half
     if(d<7)data[idx]=lerp(near.y-roadY,data[idx],ease(.9,7,d))
   }
 }
}

export function generateHeight(roads) {
 const data=new Float32Array(SIDE*SIDE)
 for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++)data[i+j*SIDE]=initial(i*STEP-EDGE,j*STEP-EDGE)
 const delta=new Float32Array(data.length).fill(1e6)
 const levels=new Float32Array(data.length)
 const tmp={}
 for(const e of roads.edges){
   if(e.grid||e.tunnel)continue
   const {a,b,half}=e
   const reach=half+(e.bridge?36:78)
   const loX=Math.max(0,Math.floor((Math.min(a.x,b.x)-reach+EDGE)/STEP))
   const hiX=Math.min(SIDE-1,Math.ceil((Math.max(a.x,b.x)+reach+EDGE)/STEP))
   const loZ=Math.max(0,Math.floor((Math.min(a.z,b.z)-reach+EDGE)/STEP))
   const hiZ=Math.min(SIDE-1,Math.ceil((Math.max(a.z,b.z)+reach+EDGE)/STEP))
   for(let i=loX;i<=hiX;i++)for(let j=loZ;j<=hiZ;j++){
     const x=i*STEP-EDGE,z=j*STEP-EDGE,index=i+j*SIDE
     if(e.bridge){
       if(e.type==='bridge'&&x<-983&&x>-1894)continue
       if(e.type==='viaduct'&&x<-988&&x>-2010)continue
     }
     projectSegment(x,z,a,b,tmp)
     const d=Math.sqrt(tmp.dist2)-half
     if(d>=delta[index])continue
     delta[index]=d
     levels[index]=lerp(a.formation??a.y,b.formation??b.y,tmp.t)
   }
 }
 for(let i=0;i<data.length;i++){
   const k=delta[i]
   if(k<76){
     const reach=Math.abs(levels[i]-data[i])>50?75:45
     data[i]=lerp(levels[i],data[i],ease(9,reach,k))
   }
 }
 // Grade the earth around mountain passes. A pair of distance sweeps
 // propagates lower and upper constraints from the road cut, avoiding
 // vertical walls on the inside of a switchback.
 for(let sign of [1,-1]){
   const limit=new Float32Array(data.length).fill(1e6)
   for(let j=40;j<(SIDE>>1)-110;j++)for(let i=40;i<SIDE-40;i++){
     const k=i+j*SIDE
     if(delta[k]<10)limit[k]=sign*levels[k]
   }
   for(const dir of [1,-1]){
     for(let j=dir>0?40:(SIDE>>1)-107;j>=40&&j<(SIDE>>1)-106;j+=dir)for(let i=dir>0?40:SIDE-40;i>=40&&i<SIDE-39;i+=dir){
       const k=i+j*SIDE
       const adj=k-SIDE*dir
       limit[k]=Math.min(limit[k],Math.min(limit[k-dir],limit[adj])+3.4,Math.min(limit[adj-1],limit[adj+1])+4.81)
     }
   }
   for(let j=40;j<(SIDE>>1)-111;j++)for(let i=40;i<SIDE-40;i++){
     const k=i+j*SIDE
     if(delta[k]<=9||data[k]<0)continue
     const v=sign*data[k]
     if(v>limit[k]){
       const wave=noise(i/14,j/14,82)*.08
       data[k]=sign*(limit[k]+Math.min(14,(v-limit[k])*wave))
     }
   }
 }
 // Preserve a real second surface above the tunnel. Vertical portal walls
 // span the single row between the mountain and the flattened approach.
 for(let z=-2390;z<=-1510;z+=STEP)for(let x=-32*STEP;x<=32*STEP;x+=STEP){
    const idx=(z+EDGE)/STEP*SIDE+(x+EDGE)/STEP
    const dist=Math.min(-1570-z,z+2330)
    if(dist>0){
      const blend=ease(90,15,Math.abs(x))*ease(0,5,dist)
      data[idx]=lerp(data[idx],Math.max(data[idx],tunnelY(z)+13+ease(5,98,dist)*39),blend)
    }else if(dist===0&&Math.abs(x)<=14)data[idx]=tunnelY(z)-roadY
 }
 // Straight, accessible piers and beach. At arbitrary coastal points the
 // natural slopes still let a swimmer return to shore.
 for(let z=735;z<=990;z+=STEP)for(let x=-940;x<=980;x+=STEP){
   const i=(z+EDGE)/STEP*SIDE+(x+EDGE)/STEP
   const d=rect(x,z,-930,730,942,930)
   const j=lerp(5,-3,ease(745,891+12*Math.sin(x*.012),z))
   data[i]=lerp(data[i],j,ease(-15,19,d)*ease(966,924,z))
 }
 gradeShoulders(data,roads)
 return data
}
export class Terrain {
 constructor(roads,data){
   gradeForks(roads)
   this.roads=roads;this.data=data||generateHeight(roads)
   this.surfaces=new Map()
 }
 at(x,z){
   const u=(x+EDGE)/STEP,v=(z+EDGE)/STEP
   const i=Math.floor(u),j=Math.floor(v)
   if(i<0||j<0||i>=SIDE-1||j>=SIDE-1)return -40
   const k=i+j*SIDE,h=this.data
   const a=u-i,b=v-j
   if(a+b<1)return h[k]+(h[k+1]-h[k])*a+(h[k+SIDE]-h[k])*b
   return h[k+1+SIDE]+(h[k+SIDE]-h[k+1+SIDE])*(1-a)+(h[k+1]-h[k+1+SIDE])*(1-b)
 }
 // Additional surfaces are small enough to stay entirely inside their indexed tiles.
 addDeck(x,z,w,d,y,slope=0,axis=0,name='deck'){
   const r=(w+d)*.5
   const value={x,z,w:w*.5,d:d*.5,y,slope,axis,name}
   for(let i=Math.floor((x-r)/60);i<=Math.floor((x+r)/60);i++)for(let j=Math.floor((z-r)/60);j<=Math.floor((z+r)/60);j++){
     const key=i*512+j
     if(!this.surfaces.has(key))this.surfaces.set(key,[])
     this.surfaces.get(key).push(value)
   }
 }
 deck(x,z,y=Infinity){
   const list=this.surfaces.get(Math.floor(x/60)*512+Math.floor(z/60))
   if(!list)return -Infinity
   let high=-Infinity
   for(const p of list)if(Math.abs(p.x-x)<p.w&&Math.abs(p.z-z)<p.d){
     const h=p.y+((p.axis?x-p.x:z-p.z))*p.slope
     if(y>=h-1.6)high=Math.max(high,h)
   }
   return high
 }
 ground(x,z,y=Infinity,near=this.roads.nearest(x,z,16)){
   const d=this.deck(x,z,y)
   if(near&&near.dist<near.e.half+.8){
      if(near.e.bridge){
        if(y>near.y-2.8)return Math.max(d,near.y)
      }else if(!near.e.tunnel||y<near.y+8.8)return Math.max(d,near.y)
   }
   if(isTunnel(x,z)&&y<tunnelY(z)+8.8)return tunnelY(z)
   return Math.max(this.at(x,z),d)
 }
 normal(x,z,step=5){
  const nx=this.at(x-step,z)-this.at(x+step,z),nz=this.at(x,z-step)-this.at(x,z+step)
  const len=Math.hypot(nx,nz,step*2)||1
  return [nx/len,step*2/len,nz/len]
 }
}

// Miter the two unit normals. Road shoulders, lane markings and the
// clearance calculation use identical offsets at the end of each chord.
export function roadOffset(e,n){
 const {tx,tz}=e
 if(n.links.length!==2||n.grid)return [-tz,tx]
 const link=n.links[0].e===e?n.links[1]:n.links[0]
 const dir=(n===e.a?-1:1)*link.sign
 const x=link.e.tx*dir,z=link.e.tz*dir
 const denom=Math.max(.65,1+tx*x+tz*z)
 // Let a narrow feeder taper out to the full width of a wider road.
 // A tunnel instead terminates against its fixed-width portal.
 const scale=e.tunnel?1:n.half/e.half
 return [-(tz+z)*scale/denom,(tx+x)*scale/denom]
}

// Render a local copy of the physics height field. Every vertex of a five
// metre triangle which can touch a road must stay below that road, including
// the triangles at a sharp bend and where two different gradients meet.
// The authoritative height field stays intact for players, props and AI.
export function roadBed(terrain,x0,z0,size,links){
 const side=size+1,source=terrain.data
 const base=(x0+EDGE)/STEP+(z0+EDGE)/STEP*SIDE
 const heights=new Float32Array(side*side),protectedLane=new Uint8Array(side*side)
 for(let row=0;row<side;row++){
   const k=base+row*SIDE
   heights.set(source.subarray(k,k+side),row*side)
 }
 // The adjacent urban tiles have a flat, five-metre foundation. Match
 // their four edges even where an outer road climbs away from the city.
 for(const limit of [-960,960])if(limit>=x0&&limit<=x0+size*STEP){
   for(let j=0;j<=size;j++)if(z0+j*STEP>=-840&&z0+j*STEP<=720)heights[(limit-x0)/STEP+j*side]=5
 }
 for(const limit of [-840,720])if(limit>=z0&&limit<=z0+size*STEP){
   for(let i=0;i<=size;i++)if(Math.abs(x0+i*STEP)<=960)heights[i+(limit-z0)/STEP*side]=5
 }
 const reach=STEP*Math.SQRT2+.06
 if(links)for(const e of links){
   if(e.grid||e.tunnel)continue
   const {a,b,tx,tz,len,half}=e
   const turn=n=>{const [x,z]=roadOffset(e,n);return Math.abs(x*tx+z*tz)}
   const shift=half*Math.max(turn(a),turn(b))
   const grade=(b.y-a.y)/len
   const margin=half+reach,tail=reach+shift,pad=margin+shift
   const minX=Math.max(0,Math.floor((Math.min(a.x,b.x)-x0-pad)/STEP))
   const maxX=Math.min(size,Math.ceil((Math.max(a.x,b.x)-x0+pad)/STEP))
   const minZ=Math.max(0,Math.floor((Math.min(a.z,b.z)-z0-pad)/STEP))
   const maxZ=Math.min(size,Math.ceil((Math.max(a.z,b.z)-z0+pad)/STEP))
   for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
     const x=x0+i*STEP,z=z0+j*STEP,dx=x-a.x,dz=z-a.z
     if((z< -1570&&z> -2330&&Math.abs(x)<24)||(Math.abs(x)<=960&&z>=-840&&z<=720))continue
     const along=tx*dx+tz*dz,cross=tx*dz-tz*dx
     if(along < -tail||along>len+tail||Math.abs(cross)>margin)continue
     const k=i+j*side
     const limit=a.y+roadY+along*grade-.045-Math.abs(grade)*shift
     if(heights[k]>limit)heights[k]=limit
     // The river bed is independent of the bridge above it.
     if(!e.bridge||heights[k]>limit-2)protectedLane[k]=1
   }
 }
 return {heights,protectedLane,base}
}
