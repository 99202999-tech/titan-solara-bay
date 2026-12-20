import {terrainMask} from './road-detail-trim.js'
import {parkingLot,parkPath,runway,finishGantry,landingPad} from './road-detail-lots.js'
import {promenade,beachTile,pier} from './road-detail-coast.js'
import {whiteRelay} from './road-detail-span.js'
import {foundation,furrows,verge} from './road-detail-land.js'
import {cityBlock,signalPole,streetPlantings} from './road-detail-city.js'
import {Mesh} from '../core/mesh.js'
import {hash,shade,noise} from '../core/math.js'
import {tileID,tilePos,TILE,block} from './geo.js'
import {SIDE,STEP,tunnelY,roadBed} from './terrain.js'
import {buildRoad,bridgeTower,tunnelGate} from './streets.js'
import {buildHouse} from './architecture.js'

function terrainTile(m,t,i,j,lod,mask=null){
 const x0=i*TILE,z0=j*TILE,size=TILE/STEP,side=size+1
 if(block(i,j)){
   m.quad([x0,5,z0+TILE],[x0+TILE,5,z0+TILE],[x0+TILE,5,z0],[x0,5,z0],0xa9a59e,26)
   return [5,5]
 }
 const {base,heights:h,protectedLane}=roadBed(t,x0,z0,size,t.roads.cells.get(tileID(i,j)))
 let min=Infinity,max=-Infinity
 for(let k=0;k<h.length;k++){min=Math.min(min,h[k]);max=Math.max(max,h[k])}
 if(max < -13){
   m.quad([x0,0,z0+TILE],[x0+TILE,0,z0+TILE],[x0+TILE,0,z0],[x0,0,z0],0x219ca8,25,[[24,0],[24,0],[24,0],[24,0]])
   return [min,max]
 }
 const atPortal=(i===-1||i===0)&&(j===-14||j===-20)
 const land=new Uint16Array(h.length),sea=min<=.8?new Uint16Array(h.length):null
 const data=t.data
 const ground=k=>{
   if(land[k])return land[k]-1
   const u=k%side,v=(k-u)/side,idx=base+u+v*SIDE
   const x=x0+u*STEP,z=z0+v*STEP,y=h[k]
   const a=(data[idx-1]??y)-(data[idx+1]??y),b=(data[idx-SIDE]??y)-(data[idx+SIDE]??y)
   const len=Math.sqrt(a*a+b*b+100),nx=a/len,ny=10/len,nz=b/len
   const d=hash(x,z,245)
   const red=x>1200&&z<-600,beach=y<3.8||z>=735&&x>-985&&x<970
   let mat=22,col=0x94a474
   if(beach){col=y<.7?0xae9974:y<1.6?0xc1a478:0xd9be92;mat=23}
   else if(x>1138&&x<1850&&z>-545&&z< -417){col=0x9b8659;mat=23}
   else if(x>980&&x<2510&&z>-520&&z<730){col=x<1900?0x99938c:0x9ca16d;mat=x<1900?26:22}
   else if(red){col=ny<.81?0xa8664e:0xcb9964;mat=ny<.81?24:23}
   else if(ny<.83||y>211){col=y>306?0xaca9a3:ny<.69?0x85756b:0x938776;mat=24}
   else if(z<-850){col=y>112?0x82835a:0x6a855c}
   else if(z>1100){col=0x86a56b}
   else if(x<-1830){col=0x939d5a}
   const value=m.vert(x,y,z,nx,ny,nz,shade(col,.948+d*.103),mat,x/5,z/5)
   land[k]=value+1
   return value
 }
 const water=k=>{
   if(sea[k])return sea[k]-1
   const u=k%side,v=(k-u)/side
   const x=x0+u*STEP,z=z0+v*STEP
   const tide=Math.abs(h[k])<.9?(1-Math.abs(h[k])/.9)*.39*(noise(x*.104,z*.097,62)-.5):0
   const value=m.vert(x,0,z,0,1,0,0x2196ac,25,-h[k]+tide,0)
   sea[k]=value+1
   return value
 }
 // Material is a floating point varying in both renderers. Sharing vertices
 // across e.g. grass (22) and concrete (26) used to interpolate water (25)
 // on dry land. Keep the colour gradient, split only the material seam.
 let twins
 const withMaterial=(n,id)=>{
   if(m.b[n*28+19]===id)return n
   if(!twins)twins=new Map()
   const key=n*32+id,found=twins.get(key)
   if(found!==undefined)return found
   const v=m.vert(0,0,0,0,1,0,0)
   m.b.copyWithin(v*28,n*28,n*28+28)
   m.b[v*28+19]=id
   twins.set(key,v)
   return v
 }
 const draw=mask||((a,b,c)=>m.index(a,b,c))
 const triangle=(a,b,c)=>{
   if(Math.max(h[a],h[b],h[c])> -2.25){
     const x=ground(a),y=ground(b),z=ground(c)
     const p=m.b[x*28+19],q=m.b[y*28+19],r=m.b[z*28+19]
     if(p===q&&p===r)draw(x,y,z)
     else{
       const id=q===r?q:p
       draw(withMaterial(x,id),withMaterial(y,id),withMaterial(z,id))
     }
   }
   if(sea&&Math.min(h[a],h[b],h[c])<=.14)m.index(water(a),water(b),water(c))
 }
 // The outer ring always uses the same five-metre samples. Interior cells
 // split when coastlines, a road cut or height error require more precision.
 // Both LOD neighbours therefore meet without vertical skirts or T-junctions.
 const stride=lod===2?8:1<<lod
 const corners=new Uint8Array(h.length),split=new Uint8Array(h.length)
 for(let u=0;u<=size;u++)corners[u]=corners[u+size*side]=corners[u*side]=corners[u*side+size]=1
 const threshold=lod===1?.58:2.1
 function refine(k,n){
   const b=k+n,c=k+n*side,d=c+n
   corners[k]=corners[b]=corners[c]=corners[d]=1
   if(n===1)return
   const ay=h[k],by=h[b],cy=h[c],dy=h[d]
   let more=false
   if(atPortal){
     const u=k%side,x=x0+u*STEP,z=z0+(k-u)/side*STEP,p=j===-14?-1575:-2330
     more=x<=10&&x+n*STEP>=-10&&z<=p&&z+n*STEP>=p
   }
   for(let v=0;v<=n&&!more;v++)for(let u=0;u<=n;u++){
     const a=k+v*side+u,y=h[a]
     const q=u+v<=n?ay+((by-ay)*u+(cy-ay)*v)/n:dy+((cy-dy)*(n-u)+(by-dy)*(n-v))/n
     const tol=protectedLane[a]?.018:y<1.4&&y>-2.5?.22:threshold
     if(Math.abs(q-y)>tol){more=true;break}
   }
   if(more){
     split[k]|=n
     const r=n>>1
     refine(k,r);refine(k+r,r);refine(k+r*side,r);refine(k+r*side+r,r)
   }
 }
 function emit(k,n){
   const half=n>>1
   if(split[k]&n){
     emit(k,half);emit(k+half,half);emit(k+half*side,half);emit(k+half*side+half,half)
     return
   }
   if(atPortal&&n===1){
     const u=k%side,x=x0+u*STEP,z=z0+(k-u)/side*STEP
     if(x>=-10&&x<10&&(z===-1575||z===-2330))return
   }
   const b=k+n,c=k+n*side,d=c+n
   if(n===1||!(corners[k+half]||corners[k+half*side]||corners[c+half]||corners[b+half*side])){
     triangle(k,c,b);triangle(b,c,d)
     return
   }
   const centre=k+half*(side+1)
   const edge=(start,step)=>{
     let prev=start
     for(let q=1;q<=n;q++){
       const next=start+q*step
       if(corners[next]){triangle(prev,next,centre);prev=next}
     }
   }
   edge(k,side);edge(c,1);edge(d,-side);edge(b,-1)
 }
 if(lod)for(let v=0;v<size;v+=stride)for(let u=0;u<size;u+=stride)refine(u+v*side,stride)
 for(let v=0;v<size;v+=stride)for(let u=0;u<size;u+=stride)emit(u+v*side,stride)
 return [min,max]
}

function feature(m,o,lod,t){
 const {type,x,y,z,w,d,rot}=o
 const near=lod<2,full=lod===0
 switch(type){
  case 'block':
    cityBlock(m,o,lod);break
  case 'lot':
    parkingLot(m,o,lod);break
  case 'park':
    parkPath(m,o,lod);break
  case 'yard':
    if(near){
     m.box(x,y,z,w,.015,d,0x76a368,22)
     m.box(x+w*.255,y+.02,z+d*.33*rot,5.5,.02,d*.34,0xb6b0a4,26)
     if(full)for(let i=0;i<3;i++)m.box(x,y+.02,z+rot*(d*.5-1.6+i*.63),2.7,.015,.42,0xd3c0b0,26)
    }
    break
  case 'boardwalk':
    promenade(m,o);break
  case 'signal':
    signalPole(m,o,lod);break
  case 'bridgeTower':
    bridgeTower(m,x,y,z,lod);break
  case 'quay':
  case 'pier':
    pier(m,o,t,lod);break
  case 'farm':
    furrows(m,o,t,lod);break
  case 'helipad':
    landingPad(m,o,lod);break
  case 'gantry':
    finishGantry(m,o,lod);break
  case 'runway':
    runway(m,o);break
 }
}
export function generateChunk(plan,key,lod=0){
 const {i,j}=tilePos(key)
 if(i< -32||j< -32||i>=32||j>=32)throw Error('Tile outside bay '+i+'/'+j)
 const m=new Mesh(lod?512:2600)
 let [min,h]=terrainTile(m,plan.terrain,i,j,lod,terrainMask(m,plan,i,j))
 const tile=plan.tiles.get(key)
 beachTile(m,plan.terrain,tile,i,j,lod)
 let max=Math.max(h,0)
 const roads=plan.roads.drawCells.get(key)
 if(roads)for(const e of roads){
   buildRoad(m,e,lod)
   if(lod===0)verge(m,e,plan.terrain)
   min=Math.min(min,e.a.y-2,e.b.y-2)
   max=Math.max(max,e.a.y+(e.bridge?96:10))
 }
 if(i===0&&(j===-14||j===-20)){
    const z=j===-14?-1570:-2330
    tunnelGate(m,z,tunnelY(z),j===-14?1:-1,lod)
 }
 if(tile){
   if(lod<2&&i===10&&j===5)for(const ship of tile.decor){
     if(ship.key==='cargo')whiteRelay(m,ship.x+33.8*ship.s,ship.y+19.95*ship.s,ship.z,.57)
   }
   for(const f of tile.objects){
      feature(m,f,lod,plan.terrain)
      if(f.type==='block')streetPlantings(m,tile,f,lod)
      max=Math.max(max,f.y+f.h+4)
   }
   for(const b of tile.houses){
      if(!block(i,j))foundation(m,b,plan.terrain,lod)
      buildHouse(m,b,lod)
      max=Math.max(max,b.y+b.h*1.14+(b.style==='spire'?96:16))
   }
 }
 return {key,lod,min,max,...m.freeze()}
}
export function majorFeatures(plan){
 const m=new Mesh(512)
 for(const o of plan.major)feature(m,o,0,plan.terrain)
 return m.freeze()
}
