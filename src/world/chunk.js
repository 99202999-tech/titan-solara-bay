import {cityBlock,signalPole} from './road-detail-city.js'
import {Mesh} from '../core/mesh.js'
import {PI,TAU,lerp,clamp,hash,shade,mixColor} from '../core/math.js'
import {tileID,tilePos,TILE,EDGE,block,district} from './geo.js'
import {SIDE,STEP,tunnelY,roadBed} from './terrain.js'
import {buildRoad,bridgeTower,tunnelGate} from './streets.js'
import {buildHouse,sign} from './architecture.js'

function terrainTile(m,t,i,j,lod){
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
   if(beach){col=y<0?0xbca77e:y<1.6?0xd4b983:0xefd6a4;mat=23}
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
   const value=m.vert(x0+u*STEP,0,z0+v*STEP,0,1,0,0x2196ac,25,-h[k],0)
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
 const triangle=(a,b,c)=>{
   if(Math.max(h[a],h[b],h[c])> -2.25){
     const x=ground(a),y=ground(b),z=ground(c)
     const p=m.b[x*28+19],q=m.b[y*28+19],r=m.b[z*28+19]
     if(p===q&&p===r)m.index(x,y,z)
     else{
       const id=q===r?q:p
       m.index(withMaterial(x,id),withMaterial(y,id),withMaterial(z,id))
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
 const {type,x,y,z,w,d,h,rot,col,extra}=o
 const near=lod<2,full=lod===0
 switch(type){
  case 'block':
    cityBlock(m,o,lod);break
  case 'lot':{
    m.box(x,y-.02,z,w,.052,d,0x686b72,17)
    if(near)for(let i=3;i<w-2;i+=5.5)for(const s of [-1,1])m.box(x-w*.5+i,y+.018,z+s*(d*.5-2.7),.12,.014,5,0xffdb94,18)
    break
  }
  case 'park':
    m.box(x,y,z,8,.03,d,0xe5c993,23);m.box(x,y-.008,z,w,.03,8,0xe5c993,23);break
  case 'yard':
    if(near){
     m.box(x,y,z,w,.015,d,0x76a368,22)
     m.box(x+w*.255,y+.02,z+d*.33*rot,5.5,.02,d*.34,0xb6b0a4,26)
     if(full)for(let i=0;i<3;i++)m.box(x,y+.02,z+rot*(d*.5-1.6+i*.63),2.7,.015,.42,0xd3c0b0,26)
    }
    break
  case 'boardwalk':
    m.box(x,y-.13,z,w,.34,d,0xc9b492,26)
    for(const s of [-1,1])m.box(x,y+.02,z+s*(d*.5-.26),w,.26,.56,0xefc791,26)
    break
  case 'signal':
    signalPole(m,o,lod);break
  case 'bridgeTower':
    bridgeTower(m,x,y,z,lod);break
  case 'quay':
  case 'pier':
    m.box(x,y-.29,z,w,.58,d,type==='pier'?0xa68062:0xb1a897,type==='pier'?29:26)
    for(const s of [-1,1])for(let i=-d*.49;i<d*.5;i+=12){
     const x1=x+(w*.5-.44)*s
     m.box(x1,y*.5-2,z+i,.58,y+4,.58,0x6a4940)
     if(near)m.box(x1,y+.19,z+i,.47,.38,.47,0xe2be7e)
    }
    if(full)for(let j=0;j<d;j+=2.4)m.box(x,y+.003,z-d*.5+j,w,.013,.046,0x604841)
    break
  case 'farm':
    for(let i=0;i<w;i+=6.5){
      const x1=x-w*.5+i
      for(let j=0;j<d;j+=15){
        const z1=z-d*.5+j
        m.box(x1,t.at(x1,z1),z1,4,1.1,14.8,(i%2===0?0xc8aa48:0x9a9844),22)
      }
    }
    break
  case 'helipad':
    m.box(x,y-.033,z,w,.072,d,0x404c57,17)
    for(let i=0;i<24;i++){
      const theta=TAU*i/24
      m.box(x+Math.cos(theta)*9,y+.025,z+Math.sin(theta)*9,.43,.037,2.44,0xffbe48,18,0,-theta)
      if(i%3===0&&near)m.box(x+Math.cos(theta)*10.7,y+.14,z+Math.sin(theta)*10.7,.32,.28,.32,0x31ffcf,5)
    }
    m.box(x,y+.037,z,6,.05,1,0xffffff,18)
    for(const s of [-1,1])m.box(x+3*s,y+.037,z,1.08,.05,8,0xffffff,18)
    break
  case 'gantry':
    for(const s of [-1,1])m.box(x+s*w*.5,y+h*.5,z,.6,h,.6,0x65768b,2)
    m.box(x,y+h,z,w,2.65,1,0x0f2239)
    for(const side of [-1,1])sign(m,x,y+h,z+side*.51,11.8,2.49,extra,side)
    break
  case 'runway':
    m.box(x,y-.08,z,w,.16,d,0x414759,17)
    for(const s of [-1,1]){
     m.box(x+s*(w*.5-2.1),y+.01,z,.55,.025,d,0xeceadf,18)
     for(let k=-6;k<=6;k++)m.box(x+k*4.85,y+.012,z+s*(d*.5-25),2.7,.027,30,0xf0edde,18)
    }
    for(let i=0;i<34;i++)m.box(x,y+.015,z-538+32*i,1,.031,17,0xf6f1db,18)
    break
 }
}
export function generateChunk(plan,key,lod=0){
 const {i,j}=tilePos(key)
 if(i< -32||j< -32||i>=32||j>=32)throw Error('Tile outside bay '+i+'/'+j)
 const m=new Mesh(lod?512:2600)
 let [min,h]=terrainTile(m,plan.terrain,i,j,lod)
 const tile=plan.tiles.get(key)
 let max=Math.max(h,0)
 const roads=plan.roads.drawCells.get(key)
 if(roads)for(const e of roads){buildRoad(m,e,lod);min=Math.min(min,e.a.y-2,e.b.y-2);max=Math.max(max,e.a.y+(e.bridge?96:10))}
 if(i===0&&(j===-14||j===-20)){
    const z=j===-14?-1570:-2330
    tunnelGate(m,z,tunnelY(z),j===-14?1:-1)
 }
 if(tile){
   for(const f of tile.objects){
      feature(m,f,lod,plan.terrain)
      max=Math.max(max,f.y+f.h+4)
   }
   for(const b of tile.houses){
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
