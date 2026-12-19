import {Mesh} from '../core/mesh.js'
import {PI,TAU,lerp,clamp,hash,shade,mixColor} from '../core/math.js'
import {tileID,tilePos,TILE,EDGE,block,district} from './geo.js'
import {SIDE,STEP,tunnelY} from './terrain.js'
import {buildRoad,bridgeTower,tunnelGate} from './streets.js'
import {buildHouse,sign} from './architecture.js'

function terrainTile(m,t,i,j,lod){
 const x0=i*TILE,z0=j*TILE
 const city=block(i,j),atPortal=(i===-1||i===0)&&(j===-14||j===-20)
 const res=city?1:atPortal||lod===0?24:lod===1?12:6
 const count=res+1,unit=TILE/res,step=unit/STEP
 const offset=(x0+EDGE)/STEP+(z0+EDGE)/STEP*SIDE
 const highX=x0+TILE,highZ=z0+TILE
 let min=1e6,max=-1e6
 const base=m.count
 if(city){
  m.quad([x0,5,highZ],[highX,5,highZ],[highX,5,z0],[x0,5,z0],0xa9a59e,26)
  return [5,5]
 }
 const data=t.data
 for(let v=0;v<=res;v++)for(let u=0;u<=res;u++){
   const k=offset+step*(u+v*SIDE)
   min=Math.min(min,data[k]);max=Math.max(max,data[k])
 }
 if(max>-2.25){
   for(let v=0;v<=res;v++)for(let u=0;u<=res;u++){
     const x=x0+u*unit,z=z0+v*unit
     const k=offset+step*(u+v*SIDE),h=data[k]
     const a=(data[k-1]??h)-(data[k+1]??h),b=(data[k-SIDE]??h)-(data[k+SIDE]??h)
     const len=Math.sqrt(a*a+b*b+100),nx=a/len,ny=10/len,nz=b/len
     const d=hash(x,z,245)
     const red=x>1200&&z<-600,beach=h<3.8||z>=735&&x>-985&&x<970
     let mat=22,col=0x8db070
     if(beach){col=h<0?0xc2b089:0xedd19a;mat=23}
     else if(x>990&&x<2510&&z>-520&&z<730){col=x<1900?0x98948d:0x9ba06d;mat=x<1900?26:22}
     else if(red){col=ny<.81?0xa8664e:0xcb9964;mat=ny<.81?24:23}
     else if(ny<.83||h>211){col=h>306?0xaba7a7:ny<.69?0x897976:0x928e7d;mat=24}
     else if(z<-850){col=h>112?0x788859:0x629169}
     else if(z>1100){col=0x84b076}
     else if(x<-1830){col=0x96a35c}
     const visible=shade(col,.937+d*.115)
     m.vert(x,h,z,nx,ny,nz,visible,mat,x/5,z/5)
   }
   for(let v=0;v<res;v++)for(let u=0;u<res;u++){
     const a=base+u+v*count,b=a+1,c=a+count,d=c+1
     if(atPortal){
       const x=x0+u*unit,z=z0+v*unit
       if(x>=-10&&x<10&&(z===-1575||z===-2330))continue
     }
     m.index(a,c,b).index(b,c,d)
   }
   // Dropped seams hide edge gaps between differently sampled height grids.
   if(max-min>.2)for(let k=0;k<4;k++){
    const stepper=k%2===0?1:count,first=base+(k===2?count*res:k===3?res:0)
    for(let i=0;i<res;i++){
     const b=(first+i*stepper)*7,a=b+stepper*7
     const f=m.f
     if(Math.min(f[a+2],f[b+2])<=-1568&&Math.max(f[a+2],f[b+2])>=-2332&&Math.min(Math.abs(f[a]),Math.abs(f[b]))<12)continue
     const color=(m.b[b*4+16]<<16)|(m.b[b*4+17]<<8)|m.b[b*4+18]
     if(f[b+1]>-2||f[a+1]>-2)m.quad([f[b],f[b+1],f[b+2]],[f[a],f[a+1],f[a+2]],[f[a],f[a+1]-23,f[a+2]],[f[b],f[b+1]-23,f[b+2]],color,24)
    }
   }
 }
 if(min<=.8){
   if(max< -13){
    const uv=[[20,0],[20,0],[20,0],[20,0]]
    m.quad([x0,0,highZ],[highX,0,highZ],[highX,0,z0],[x0,0,z0],0x219ca8,25,uv)
   }else{
    const base=m.count
    for(let v=0;v<=res;v++)for(let u=0;u<=res;u++){
      const k=offset+step*(u+v*SIDE)
      m.vert(x0+u*unit,0,z0+v*unit,0,1,0,0x2196ac,25,-data[k],0)
    }
    for(let v=0;v<res;v++)for(let u=0;u<res;u++){
      const a=base+u+v*count,b=a+1,c=a+count,d=c+1
      m.index(a,c,b).index(b,c,d)
    }
   }
 }
 return [min,max]
}

function feature(m,o,lod,t){
 const {type,x,y,z,w,d,h,rot,col,extra}=o
 const near=lod<2,full=lod===0
 switch(type){
  case 'block':{
    m.box(x,y+.035,z,w,.314,d,0xcac8c0,26)
    m.box(x,y+.147,z,w-8.5,.12,d-8.5,col,extra.park?22:26)
    if(near){
      for(const s of [-1,1]){
        m.box(x+s*(w*.5-.14),y+.123,z,.29,.198,d,0xebe0ce,26)
        m.box(x,y+.123,z+s*(d*.5-.14),w,.198,.29,0xebe0ce,26)
        if(full)for(let i=-1;i<=1;i++){
          m.box(x+s*(w*.5+.02),y+.16,z+i*21,.16,.12,5,0xf1ba4a,18)
          m.box(x+i*21,y+.16,z+s*(d*.5+.02),6,.12,.16,0xef8752,18)
        }
      }
    }
    break
  }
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
    if(!near)break
    m.box(x,y+2.67,z,.18,5.34,.18,0x4c5153,2)
    m.box(x,y+4.4,z,.7,1.97,.45,0x161e29,0,0,rot)
    m.box(x,y+2.55,z,.55,.44,.28,0xffb340,0,0,rot)
    if(full)m.box(x,y+.48,z,.33,.96,.33,0x9a9e9a,2)
    break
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
