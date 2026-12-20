// TITAN / Solara Bay. Offline studio portrait renderer.
// Run 'node scripts/render-portraits.mjs' to rebuild all transparent portraits.
// Pass a list of zero-based outfit numbers to re-render a subset.
// This script uses the playable meshes, a directional shadow map and a small
// supersampled CPU rasterizer. No canvas, browser, GPU or image library needed.
import {mkdirSync,writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {apply,unit,clamp} from '../src/core/math.js'
import {Mesh} from '../src/core/mesh.js'
import {STYLES,person,pose} from '../src/assets/people.js'

const {sin,cos,sqrt,exp,max,min,abs,round,ceil,floor}=Math
const size=512, ss=3, width=size*ss, range=.58, scale=width/range
const lightSize=1024, lightScale=lightSize/.87
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const key=unit([.53,.61,.58]), rim=unit([-.88,.37,-.4])
const lightX=unit(cross([0,1,0],key)), lightY=cross(key,lightX)
const dest=new URL('../public/art/people/',import.meta.url)

function geometry(style){
  const actor=STYLES[style],parts=person(new Mesh(),style,-1)
  const phase=2.89+.31*cos(style*2.7)
  const bones=pose(style,-1,'portrait',phase)
  const az=2.544+.085*sin(style*2.4),el=.027+.04*sin(style*1.6)
  const right=[cos(az),0,-sin(az)]
  const up=[-sin(az)*sin(el),cos(el),-cos(az)*sin(el)]
  const eye=[sin(az)*cos(el),sin(el),cos(az)*cos(el)]
  const view=p=>[dot(p,right),dot(p,up),dot(p,eye)]
  const center=view(apply(bones.body,[0,.621,0]))
  const toCamera=p=>view(p).map((v,i)=>v-center[i])
  const eyeLine=toCamera(apply(bones.head,[0,.088,-.106]))[1]
  const triangles=[]
  for(const {id,mesh:m} of parts){
    const verts=[]
    for(let i=0;i<m.count;i++){
      const k=i*7,j=i*28
      const p=toCamera(apply(bones[id],[m.f[k],m.f[k+1],m.f[k+2]]))
      const n=unit(view(apply(bones[id],[m.n[j+12],m.n[j+13],m.n[j+14]],0)))
      const material=m.b[j+19],mul=material===12 ? actor.accent : 0xffffff
      const red=m.b[j+16]*(mul>>16)/255
      const green=m.b[j+17]*((mul>>8)&255)/255
      const blue=m.b[j+18]*(mul&255)/255
      const paint=(material<<24)|(round(red)<<16)|(round(green)<<8)|round(blue)
      const pixel=[width*.5+scale*p[0],width*.5-scale*p[1],p[2]]
      const shadow=[lightSize*.5+lightScale*dot(lightX,p),lightSize*.5-lightScale*dot(lightY,p),dot(key,p)]
      verts.push({pixel,shadow,n,paint})
    }
    for(let j=0;j<m.length;j+=3){
      const a=verts[m.indices[j]],b=verts[m.indices[j+1]],c=verts[m.indices[j+2]]
      if(min(a.pixel[1],b.pixel[1],c.pixel[1])<width+.1*scale)triangles.push([a,b,c])
    }
  }
  return {triangles,eyeLine}
}

// Orthographic projection for the portrait and for the light. The camera
// pass stores a colour/material ID and the interpolated surface normal.
function raster(triangles,shadowPass){
  const w=shadowPass ? lightSize : width
  const depth=new Float32Array(w*w).fill(-10)
  const normal=shadowPass ? null : new Float32Array(w*w*3)
  const color=shadowPass ? null : new Uint32Array(w*w)
  const coords=shadowPass ? 'shadow' : 'pixel'
  for(const [a,b,c] of triangles){
    const [xa,ya,za]=a[coords],[xb,yb,zb]=b[coords],[xc,yc,zc]=c[coords]
    const left=max(0,floor(min(xa,xb,xc))),right=min(w-1,ceil(max(xa,xb,xc)))
    const top=max(0,floor(min(ya,yb,yc))),bottom=min(w-1,ceil(max(ya,yb,yc)))
    const det=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc)
    if(abs(det)<1e-8)continue
    const facing=det<0 ? 1 : -1
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const u=((yb-yc)*(x+.5-xc)+(xc-xb)*(y+.5-yc))/det
      const v=((yc-ya)*(x+.5-xc)+(xa-xc)*(y+.5-yc))/det
      const r=1-u-v
      if(u<0||v<0||r<0)continue
      const i=y*w+x,z=u*za+v*zb+r*zc
      if(z<=depth[i])continue
      depth[i]=z
      if(shadowPass)continue
      // A face uses continuous skin tone, cheek colour and stubble painted
      // at each vertex. Interpolate in sRGB, matching the in-game shaders.
      const ca=a.paint,cb=b.paint,cc=c.paint
      color[i]=ca===cb&&ca===cc?ca:(ca&0xff000000)
        |(round(u*((ca>>16)&255)+v*((cb>>16)&255)+r*((cc>>16)&255))<<16)
        |(round(u*((ca>>8)&255)+v*((cb>>8)&255)+r*((cc>>8)&255))<<8)
        |round(u*(ca&255)+v*(cb&255)+r*(cc&255))
      for(let j=0;j<3;j++)normal[i*3+j]=facing*(u*a.n[j]+v*b.n[j]+r*c.n[j])
    }
  }
  return {depth,normal,color}
}

const samples=Array.from({length:18},(_,i)=>{
  const length=(.002+.027*(i/17)**1.5)*scale
  const x=round(cos(i*2.39996)*length),y=round(sin(i*2.39996)*length)
  return [x,y,x/scale,-y/scale,(x*x+y*y)/(scale*scale)]
})
function contacts(x,y,i,depth,nx,ny,nz){
  let sum=0
  for(let k=0;k<samples.length;k++){
    const a=samples[k]
    if(x+a[0]<0||x+a[0]>=width||y+a[1]<0||y+a[1]>=width)continue
    const dz=depth[i+a[0]+a[1]*width]-depth[i]
    if(abs(dz)>.055)continue
    const dist=sqrt(a[4]+dz*dz)
    if(!dist)continue
    sum+=max(0,(nx*a[2]+ny*a[3]+nz*dz)/dist-.055)*max(0,1-dist/.055)
  }
  return max(.59,1-sum*.073)
}

// A small contact-hardening area light. Estimate the blocker distance
// near each receiver and expand the sample disk with that distance. This
// gives the glasses, visor and hair a penumbra rather than stamping hard
// lines across the face. Correct for receiver slope in the light's frame.
const area=Array.from({length:20},(_,radius)=>Array.from({length:17},(_,j)=>{
  const t=2.39996*j,r=radius*sqrt(j/16)
  const x=round(cos(t)*r),y=round(sin(t)*r)
  return [x+y*lightSize,x,y]
}))
function shadows(x,y,z,shade,d,nx,ny,nz){
  const u=round(lightSize*.5+lightScale*(lightX[0]*x+lightX[1]*y+lightX[2]*z))
  const v=round(lightSize*.5-lightScale*(lightY[0]*x+lightY[1]*y+lightY[2]*z))
  const center=v*lightSize+u
  const p=key[0]*x+key[1]*y+key[2]*z+.00088+.00097*sqrt(max(0,1-d*d))/max(.05,d)
  const gradient=1/(lightScale*max(.36,d))
  const dx=-gradient*(nx*lightX[0]+ny*lightX[1]+nz*lightX[2])
  const dy=gradient*(nx*lightY[0]+ny*lightY[1]+nz*lightY[2])
  const blocker=max(shade[center],shade[center-4]+4*dx,shade[center+4]-4*dx,
    shade[center-4*lightSize]+4*dy,shade[center+4*lightSize]-4*dy)-p
  if(blocker<-.0016)return 1
  const taps=area[min(19,max(2,round(1.7+.236*lightScale*blocker)))]
  let count=0
  for(let i=0;i<taps.length;i++){
    const t=taps[i]
    if(shade[center+t[0]]>p+dx*t[1]+dy*t[2])count++
  }
  return 1-count/taps.length
}

function shadePicture({triangles,eyeLine}){
  const {depth,normal,color}=raster(triangles,false)
  const shade=raster(triangles,true).depth
  const out=Buffer.alloc(size*size*4)
  const edges=[-2,2,-2*width,2*width]
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    let red=0,green=0,blue=0,alpha=0
    for(let j=0;j<ss;j++)for(let k=0;k<ss;k++){
      const x=col*ss+k,y=row*ss+j,i=y*width+x,z=depth[i]
      const near=max(depth[i+edges[0]]??-10,depth[i+edges[1]]??-10,depth[i+edges[2]]??-10,depth[i+edges[3]]??-10)
      if(z<-1){
        if(near>-1){red+=22;green+=21;blue+=44;alpha++}
        continue
      }
      const xx=(x+.5-width*.5)/scale,yy=(width*.5-y-.5)/scale
      // Interpolating unit normals shortens them along a curved surface.
      const ax=normal[3*i],ay=normal[3*i+1],az=normal[3*i+2]
      const inv=1/(sqrt(ax*ax+ay*ay+az*az)||1)
      const nx=ax*inv,ny=ay*inv,nz=az*inv
      const base=color[i],mat=base>>>24
      const edge=near-z>.016 ? .67 : 1
      const ao=contacts(x,y,i,depth,nx,ny,nz)
      const facing=max(0,key[0]*nx+key[1]*ny+key[2]*nz)
      const direct=facing>0 ? facing*shadows(xx,yy,z,shade,facing,nx,ny,nz) : 0
      const sun=max(0,rim[0]*nx+rim[1]*ny+rim[2]*nz)
      const glow=sun*sun*(.23+1.41*max(0,1-nz)**2)*ao
      const fill=max(0,-.7*nx+.35*ny+.46*nz)
      const ambient=(.538+.079*ny+.119*fill+.089*max(0,nz))*ao
      const spec=max(0,nx*.312+ny*.35+nz*.883)**25
      const hard=mat===2 ? 128 : mat===10 ? 15 : mat===0 ? 18 : 8
      let r=((base>>16)&255)*(ambient+.548*direct+.28*glow)+135*glow+hard*spec
      let g=((base>>8)&255)*(ambient+.453*direct+.088*glow)+57*glow+.84*hard*spec
      let b=(base&255)*(ambient+.108+.329*direct)+29*glow+.72*hard*spec
      const bounce=max(0,nx*.77-ny*.44-nz*.18)**3
      r+=4*bounce;g+=55*bounce;b+=64*bounce
      // A sliver of direct edge light helps the dark hair read clearly on
      // midnight menus. Fade it out over the first few pixels of a contour.
      const left=.48*clamp((z-depth[i-4]-.03)*12)+.32*clamp((z-depth[i-7]-.03)*12)+.2*clamp((z-depth[i-12]-.05)*12)
      const right=.51*clamp((z-depth[i+4]-.03)*12)+.49*clamp((z-depth[i+8]-.04)*12)
      const top=y<10 ? 1 : clamp((z-depth[i-7*width]-.03)*12)
      const sunset=(.77*left+.36*top)*ao
      r+=153*sunset+1*right
      g+=53*sunset+47*right
      b+=18*sunset+61*right
      if(mat===3){
        const h=yy-eyeLine-.055*xx
        const flare=exp(-((h-.008)**2)*56000)
        const sky=clamp(.46+24*h)
        r+=63*flare+10*sky;g+=34*flare+54*sky;b+=26*flare+69*sky
      }
      red+=min(255,r*edge)
      green+=min(255,g*edge)
      blue+=min(255,b*edge)
      alpha++
    }
    if(alpha){
      const n=4*(row*size+col)
      out[n]=round(red/alpha);out[n+1]=round(green/alpha);out[n+2]=round(blue/alpha)
      out[n+3]=round(255*alpha/(ss*ss))
    }
  }
  return out
}

// Emit an RGBA PNG with a horizontal difference filter.
function png(path,rgba){
  const table=new Uint32Array(256)
  for(let i=0;i<256;i++){
    let n=i
    for(let j=0;j<8;j++)n=n&1 ? 0xedb88320^(n>>>1) : n>>>1
    table[i]=n
  }
  function chunk(name,body){
    const data=Buffer.concat([Buffer.from(name),body])
    let crc=-1
    for(const x of data)crc=(crc>>>8)^table[(crc^x)&255]
    const bytes=Buffer.alloc(data.length+8)
    bytes.writeUInt32BE(body.length)
    data.copy(bytes,4)
    bytes.writeUInt32BE((~crc)>>>0,4+data.length)
    return bytes
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6
  const b=Buffer.alloc((4*size+1)*size)
  for(let y=0;y<size;y++){
    const row=(4*size+1)*y
    b[row]=1
    for(let i=0;i<4*size;i++){
      const k=4*y*size+i
      b[1+row+i]=rgba[k]-(i<4 ? 0 : rgba[k-4])
    }
  }
  writeFileSync(path,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',header),chunk('IDAT',deflateSync(b,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}

mkdirSync(dest,{recursive:true})
const ids=process.argv.slice(2).map(Number)
for(const id of ids.length?ids:STYLES.keys()){
  if(!STYLES[id])throw new RangeError('Unknown style '+id)
  const output=new URL(id+'.png',dest)
  png(output,shadePicture(geometry(id)))
  console.log(id,STYLES[id].label)
}
