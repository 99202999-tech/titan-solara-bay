import {broadleaf,shrub} from './woodland.js'
import {washingtonia as fanPalm,cocos as coconut} from './palms.js'
/**
 * Solara Bay | Vegetation and geology
 * Build once per (species, detail, variant), then instance. Lengths in metres.
 * Seeded growth keeps major crowns in place as detail changes. Extra leaf
 * geometry is sampled independently of the main branches.
 */
export const FLORA = {
  palm:    {height: 14, radius: 7},
  fan:     {height: 17, radius: 3.8},
  pine:    {height: 14, radius: 3.6},
  cypress: {height: 10, radius: 1.9},
  oak:     {height: 9.5, radius: 6.1},
  bloom:   {height: 7.5, radius: 4.9},
  bush:    {height: 1.5, radius: 1.8},
  blossom: {height: 1.3, radius: 1.8},
  flowers: {height: .6, radius: .72},
  grass:   {height: .4, radius: .5},
  banana:  {height: 2.85, radius: 2.1},
  cactus:  {height: 3.6, radius: 1.4},
  rock:    {height: 1.6, radius: 2},
}

const TAU = Math.PI * 2
const GOLDEN = 2.39996323
const LEAF = 16
const STONE = 24
const BARK = 27  // Share the rough plaster grain and normal map.
const {cos, sin, sqrt, abs, max, min} = Math
const mix = (a,b,t) => a+(b-a)*t
const clamp = x => max(0,min(1,x))
const offset = (p,x,y,z) => [p[0]+x,p[1]+y,p[2]+z]
const point = (p,q,t) => [mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)]

// Horizontal cylindrical coordinates with an optional lateral displacement.
function radial(p,angle,reach,y=0,side=0) {
  const x = cos(angle), z = sin(angle)
  return [p[0]+x*reach-z*side,p[1]+y,p[2]+z*reach+x*side]
}

function randomStream(seed) {
  let s = Math.imul((seed | 0) ^ 0x7d614699, 0x45d9f3b)
  return (a=0,b=1) => {
    s ^= s<<13
    s ^= s>>>17
    s ^= s<<5
    return mix(a,b,(s>>>0)/4294967296)
  }
}

function tone(c,level) {
  const r=min(255,Math.round((c>>16)*level))
  const g=min(255,Math.round(((c>>8)&255)*level))
  const b=min(255,Math.round((c&255)*level))
  return (r<<16)|(g<<8)|b
}

function blend(c,d,t) {
  t=clamp(t)
  const r=Math.round(mix(c>>16,d>>16,t))
  const g=Math.round(mix((c>>8)&255,(d>>8)&255,t))
  const b=Math.round(mix(c&255,d&255,t))
  return (r<<16)|(g<<8)|b
}

// Adjacent rings share their vertices, including packed normals and colour.
// Canopy UVs start near 32. The integer offset selects foliage shading
// without shifting the repeating pattern in the grain texture.
function vertex(m,p,n,c,mat=LEAF,ao=1,u=0,v=0) {
  const scale=1/sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])
  return m.vert(p[0],p[1],p[2],n[0]*scale,n[1]*scale,n[2]*scale,c,mat,u,v,ao)
}
function direction(a,r=1,y=0,side=0) {
  const x=cos(a),z=sin(a)
  return [r*x-side*z,y,r*z+side*x]
}
function join(m,a,b,n=a.length) {
  for(let i=0;i<n;i++) {
    const j=(i+1)%a.length
    m.index(a[i],b[i],b[j]).index(a[i],b[j],a[j])
  }
}
function seal(m,line,tip,lower=false) {
  for(let i=0;i<line.length;i++) {
    const j=(i+1)%line.length
    if(lower)m.index(line[j],tip,line[i])
    else m.index(line[i],tip,line[j])
  }
}

// Tapered bark and spreading roots. A coarse ridged normal and the fine
// mineral grain in the shared atlas work together at walking distance.
function timber(m,lod,pivot,height,radius,bark,v,roots=5) {
  const rand=randomStream(4642+v)
  const n=[10,5,3][lod]
  const steps=[[-.48,0,.26,.72,height*.49,height*.74,height],[-.48,.41,height],[-.48,height]][lod]
  let last
  for(const y of steps) {
    const t=max(0,y/height)
    const r=radius*(1-.82*t)*(y<=0?1.54:y<.38?1.17:1)
    const row=[]
    for(let i=0;i<n;i++) {
      const a=i*TAU/n+v+t*.24
      const k=sin(i*7.83+v)
      const normal=direction(a,1,y<.5 ? .24:.08,k*.19)
      const q=radial(pivot(y),a,r*(1+k*.12))
      const color=tone(bark,(.91+.14*k)*rand(.91,1.08)*(y<.38 ? .72:1))
      row.push(vertex(m,q,normal,color,BARK,y<=.26 ? .68:.96))
    }
    if(last)join(m,last,row)
    last=row
  }
  if(lod===0)for(let i=0;i<roots;i++) {
    const a=TAU*i/roots+rand(-.23,.23)
    const p=pivot(0)
    const inside=radial(p,a,radius*.66,radius*rand(1.38,2.4))
    const knee=radial(p,a,radius*rand(1.49,2.01),.31*radius)
    const toe=radial(p,a,radius*rand(2.4,3.8),-.23)
    const l=radial(p,a,radius*1.25,-.2,-radius*.73)
    const r=radial(p,a,radius*1.25,-.2,radius*.76)
    const i0=vertex(m,inside,direction(a),bark,BARK)
    const i1=vertex(m,knee,direction(a,.53,1),tone(bark,.85),BARK)
    const i2=vertex(m,toe,direction(a,.5,1),tone(bark,.49),BARK)
    const iL=vertex(m,l,direction(a,.68,.32,-1),tone(bark,.68),BARK)
    const iR=vertex(m,r,direction(a,.68,.32,1),tone(bark,.68),BARK)
    m.index(i0,iL,i1).index(i0,i1,iR)
    m.index(i1,iL,i2).index(i1,i2,iR)
  }
}

// Continuous branch cross-sections rotate in the radial plane along a bent
// limb so the inner and outer bark meet at the elbow.
function limb(m,path,a,width,bark,n) {
  let last
  for(let i=0;i<path.length;i++) {
    const p=path[i],l=path[max(0,i-1)],r=path[min(path.length-1,i+1)]
    const run=(r[0]-l[0])*cos(a)+(r[2]-l[2])*sin(a)
    const pitch=Math.atan2(run,r[1]-l[1])
    const t=i/(path.length-1)
    const k=width*(1-.79*t)
    const row=[]
    for(let j=0;j<n;j++) {
      const b=j*TAU/n
      const norm=direction(a,cos(pitch)*cos(b),-sin(pitch)*cos(b),sin(b))
      const q=offset(p,k*norm[0],k*norm[1],k*norm[2])
      row.push(vertex(m,q,norm,tone(bark,.82-.23*t+.12*sin(b)),BARK,.81))
    }
    if(last)join(m,last,row)
    last=row
  }
}

// A tapering centre carries irregular whorls. Drooping branchlets fork away
// from the central rib and curl up slightly at their sunlit tips.
function pine(m,lod,v) {
  const height=[13.85,13.4,12.82][v]
  const spread=[3.09,2.53,3.16][v]
  const low=[2.45,3.1,2.24][v]
  const bark=[0x77523b,0x76584c,0x684a40][v]
  const dark=[0x163c31,0x173f3b,0x284735][v]
  const light=[0x588851,0x518875,0x71914b][v]
  const lean=[.12,.55,-.33][v]
  const pivot=y=>[lean*(y/height)**2,y,.1*sin(y*.49)]
  const outer=t=>spread*(1-t)**.76
  timber(m,lod,pivot,lod===2?height*.4:height*.98,.273,bark,v)
  if(lod===2) {
    // At long range retain gaps between the uneven whorls on the skyline.
    const n=7
    for(let i=0;i<6;i++) {
      const t=i/6,y=mix(low,height,t)
      const points=[]
      const rand=randomStream(79+v*153+i)
      const green=blend(dark,light,.17+.58*t)
      for(let j=0;j<n;j++) {
        const a=i*GOLDEN+TAU*j/n
        const reach=outer(t)*rand(.85,1.035)
        const q=radial(pivot(y),a,reach,rand(-.48,.33))
        points.push(vertex(m,q,direction(a,1,.41),tone(green,rand(.82,1.07))))
      }
      const top=min(height,y+height*(.35-.13*t))
      seal(m,points,vertex(m,pivot(top),[0,1,0],blend(green,light,.66)))
      if(!i)seal(m,points,vertex(m,pivot(y-.57),[0,-1,0],dark,LEAF,.61),true)
    }
    return
  }
  const needles=(p,n,c,ao=1)=>vertex(m,p,n,c,LEAF,ao,32+p[0]*.47,p[2]*.47+p[1]*.16)
  const layers=9,n=6
  let last
  for(let i=0;i<layers;i++) {
    const t=i/layers
    const radius=outer(t)
    const y=mix(low,height,t)
    const phase=i*GOLDEN+v*.93
    const rotation=Math.round(phase*n/TAU)
    const core=blend(dark,light,t*.64)
    const row=[]
    for(let j=0;j<n;j++) {
      const rand=randomStream(i*37+j+v*153+39)
      const a=phase+TAU*j/n+rand(-.16,.16)
      const reach=radius*rand(.83,1.08)
      const shift=rand(-.59,.48)*(1-.66*t)
      const tint=tone(blend(core,light,.41),rand(.82,1.12))
      const q=pivot(y+shift)
      const r=reach*(lod===1 ? .79:.7)
      const node=radial(q,a,r,rand(-.24,.32))
      const slot=(j+rotation)%n
      const u=32+5*(a/TAU-Math.floor((j+rotation)/n))
      const add=x=>vertex(m,node,direction(a,1,.48),core,LEAF,.73+.2*t,x,node[1]*.43)
      row[slot]=add(u)
      if(!slot)row[n]=add(u+5)
      if(j>=n-Math.floor(t*2.7))continue
      const root=pivot(min(height,y+shift+1.93-t*.79))
      const side=rand(-.11,.12)
      const width=reach*rand(.28,.44)+.13
      const tip=radial(q,a,reach,rand(-.04,.39),side)
      const ridge=radial(q,a,reach*.64,.91-.41*t,side*.73)
      const normal=(s=0)=>direction(a,.54,.85,s)
      const i0=needles(root,normal(),tone(core,.69),.63)
      const i1=needles(ridge,normal(),tint)
      const end=needles(tip,normal(),blend(tint,light,.46))
      if(i<2&&lod===0) {
        const joint=radial(q,a,reach*.52,.51)
        limb(m,[pivot(y+shift+.42),joint],a,.066,bark,3)
      }
      for(const sign of [-1,1]) {
        const branch=(f,h,w)=>radial(q,a,reach*f,h,side*f+sign*width*w)
        const elbow=branch(.56,.15,lod===1?1.07:.86)
        const c0=tone(tint,rand(.69,.88))
        const wing=needles(elbow,normal(sign*.76),c0)
        m.index(i0,wing,i1)
        if(lod===1) {
          m.index(i1,wing,end)
          continue
        }
        const outer=needles(branch(.86,.06,.52),normal(sign*.57),tint)
        m.index(wing,outer,i1).index(i1,outer,end)
        const rootlet=needles(branch(.31,.43,.65),normal(sign),tone(core,.78),.74)
        m.index(i0,rootlet,wing)
        let prev=rootlet
        for(let k=0;k<3;k++) {
          const f=.55+.19*k
          const d=[1.11,1.02,.58][k]
          const h=rand(-.29,.17)-k*.085
          const child=needles(branch(f+.09,h,d),normal(sign*.82),blend(c0,tint,.61))
          const turn=needles(branch(f,.26-t*.3,d*.93),normal(sign*.56),tone(tint,1.12))
          const next=[wing,outer,end][k]
          m.index(prev,turn,next).index(turn,child,next)
          prev=next
        }
        const low=needles(branch(.79,-.23,.42),normal(sign),tone(core,.86))
        m.index(wing,outer,low).index(outer,end,low)
        m.index(i1,low,wing)
      }
    }
    // Re-index the whorls to align their UV seam despite the branch rotation.
    if(last)join(m,last,row,n)
    else seal(m,row.slice(0,n),needles(pivot(y-.55),[0,-1,0],dark,.52),true)
    last=row
  }
  seal(m,last.slice(0,n),needles(pivot(height),[0,1,0],light))
}

function cypress(m,lod,v) {
  const height=[9.7,8.35,9.43][v]
  const spread=[1.04,1.12,.85][v]
  const bottom=[.84,.48,1.53][v]
  const dark=[0x153831,0x263e2b,0x183f38][v]
  const light=[0x5b8948,0x768640,0x538966][v]
  const lean=[.13,-.28,.32][v]
  const pivot=y=>[lean*y/height,y,.14*sin(y*.67)]
  const pole=t=>pivot(mix(bottom,height,t))
  const outer=t=>spread*max(0,sin(Math.PI*t**.74))**.61
  timber(m,lod,pivot,3.18,.173,0x665145,v,4)
  const n=[9,7,5][lod],layers=[11,7,5][lod]
  let last
  for(let i=0;i<layers;i++) {
    const t=(i+.41)/(layers+.05)
    const p=pole(t)
    const r=outer(t)*[.94,1.13,1.21][lod]+.084
    const col=blend(dark,light,t*.89)
    const row=[]
    for(let j=0;j<n;j++) {
      const rand=randomStream(6157+v*67+i*19+j)
      const a=TAU*j/n-i*.27+rand(-.11,.12)
      const q=radial(p,a,r*rand(.88,1.12),rand(-.18,.18))
      const face=direction(a,1,t-.29)
      const c=tone(col,rand(.82,1.17))
      const spray=(p,n,c,ao=1,wrap=0)=>{
        const u=(p[2]*cos(a)-p[0]*sin(a))*.53
        return vertex(m,p,n,c,LEAF,ao,32+3*a/TAU+u+wrap,p[1]*.54)
      }
      const node=spray(q,face,c,.78+.19*t)
      row[j]=node
      if(j===0)row[n]=spray(q,face,c,.78+.19*t,3)
      if(lod===2||i===layers-1)continue
      const goal=min(.986,t+rand(.086,.21))
      const top=radial(pole(goal),a,outer(goal)*rand(.91,1.08))
      const taper=1-.56*clamp((t-.72)/.28)
      const mid=radial(point(q,top,.49),a,rand(.18,.31)*taper)
      const tint=blend(c,light,.53)
      const tip=spray(top,direction(a,1,.48),tint)
      if(lod===1) {
        const side=spray(radial(mid,a,-.11,0,.39),direction(a,.82,.16,.53),c)
        m.index(node,tip,side)
        continue
      }
      const ridge=spray(mid,face,tone(tint,1.11))
      for(const sign of [-1,1]) {
        const s=spray(radial(mid,a,-.22,-.11,.37*sign*taper),direction(a,.81,.24,sign),c)
        m.index(node,ridge,s).index(s,ridge,tip)
        const limb=radial(mid,a,.09,rand(.19,.42),.19*sign*taper)
        const shoulder=spray(limb,direction(a,.86,.27,.54*sign),tone(tint,1.14))
        m.index(s,ridge,shoulder).index(s,shoulder,tip)
        const leaf=spray(radial(mid,a,.13,.12,.37*sign*taper),direction(a,.75,.19,sign),tint)
        m.index(s,shoulder,leaf)
      }
    }
    if(last)join(m,last,row,n)
    else seal(m,row.slice(0,n),vertex(m,pivot(bottom-.27),[0,-1,0],dark,LEAF,.61,33,0),true)
    last=row
  }
  seal(m,last.slice(0,n),vertex(m,pole(1),[0,1,0],light,LEAF,1,32,height*.54))
}

// A curved kite with a dark base, two differently oriented flanks and a
// translucent-looking tip. The base coincides with a crown surface vertex.
function leaflet(m,base,p,a,reach,rise,width,tint,roll) {
  const mid=radial(p,a,reach*.59,rise*.52+reach*.17)
  const tip=radial(p,a,reach,rise,roll*reach*.33)
  const left=radial(mid,a,0,-width*roll,-width)
  const right=radial(mid,a,0,width*roll,width)
  const slant=-rise/(reach+.03)
  const l=vertex(m,left,direction(a,slant,1,-.38-roll),tone(tint,.81))
  const r=vertex(m,right,direction(a,slant,1,.48-roll),tint)
  const t=vertex(m,tip,direction(a,slant+.48,1),blend(tint,0xc0c863,.16))
  m.index(base,l,r).index(l,t,r)
}

// Five cupped petals around a golden centre. Small three-petal clusters
// occupy the same attachment points when individual petals are sub-pixel.
function corolla(m,p,a,size,col,lod,heart=0xffbe53,mat=LEAF) {
  const face=direction(a,.72,1)
  const hub=vertex(m,p,face,lod===0?heart:tone(col,.93),mat)
  const petal=(t,r,bend)=>{
    const x=r*cos(t),z=r*sin(t)
    return radial(p,a,(x*.8+.6*bend)*size,(bend*.8-.6*x)*size,z*size)
  }
  const n=lod===0?5:3
  for(let i=0;i<n;i++) {
    const t=i*TAU/n
    const l=vertex(m,petal(t-2.7/n,.85,.39),face,tone(col,1.08),mat)
    const r=vertex(m,petal(t+2.7/n,.83,.44),face,tone(col,.81),mat)
    m.index(hub,l,r)
    if(lod===0) {
      const tip=vertex(m,petal(t,1.12,.47),direction(a,.4,1,-sin(t)*.32),blend(col,0xffdbcd,.31),mat)
      m.index(l,tip,r)
    }
  }
}

function grass(m,lod,v) {
  const dark=[0x304c2e,0x645c37,0x2d523a][v]
  const light=[0x99b54b,0xd4b867,0x78a758][v]
  const count=[21,13,9][lod]
  for(let i=0;i<count;i++) {
    const rand=randomStream(v*277+i*29+332)
    const a=GOLDEN*i
    const base=radial([0,-.074,0],a,rand(.01,.22))
    const h=rand(.24,.45), d=rand(.05,.24)
    const w=rand(.012,.029)*[1,1.87,2.52][lod]
    const col=blend(dark,light,rand(.63,.98))
    const l=radial(base,a,0,0,-w), r=radial(base,a,0,0,w)
    const end=radial(base,a,d,h,rand(-.08,.14))
    const tip=vertex(m,end,direction(a,-.52,1),col)
    const knee=radial(base,a,d*.23,h*.53)
    const p=radial(knee,a,0,0,-w*.65)
    const q=radial(knee,a,0,0,w*.65)
    const u=vertex(m,p,direction(a,-.86,.6,-.46),tone(col,.93))
    const t=vertex(m,q,direction(a,-.86,.6,.46),tone(col,.75))
    if(lod===0) {
      const iL=vertex(m,l,direction(a,-1,.21,-.37),dark,LEAF,.59)
      const iR=vertex(m,r,direction(a,-1,.21,.37),dark,LEAF,.59)
      m.index(iL,iR,u).index(u,iR,t)
    } else m.index(vertex(m,base,direction(a,-1,.21),dark,LEAF,.58),u,t)
    m.index(u,t,tip)
  }
}

function flowers(m,lod,v) {
  const dark=[0x3e6730,0x467c42,0x376543][v]
  const green=[0x71a44a,0x839d45,0x61a366][v]
  const petals=[0xff5882,0xffd251,0xf5ebff][v]
  const heart=[0xffd454,0xaf552d,0xffa245][v]
  for(let i=0;i<6;i++) {
    const rand=randomStream(6241+v*113+i*47)
    const a=GOLDEN*i+v
    const base=radial([0,-.064,0],a,i===0?0:rand(.16,.33))
    const flower=radial(base,a,rand(.03,.16),rand(.35,.54),.06)
    const color=tone(petals,rand(.91,1.06))
    const size=rand(.083,.12)*[1,1.19,1.31][lod]
    if(lod===0)m.tube(base,flower,.011,3,dark,LEAF,.006,false)
    else {
      const w=lod===1 ? .018:.023
      m.tri(radial(base,a,-w),radial(base,a,w),flower,dark,LEAF)
    }
    for(let j=0;j<[5,4,2][lod];j++) {
      const theta=a+GOLDEN*j
      const root=point(base,flower,rand(.24,.68))
      const id=vertex(m,root,direction(theta,-.64,1),dark)
      leaflet(m,id,root,theta,rand(.087,.15),rand(.051,.139),rand(.035,.056),green,rand(-.41,.63))
    }
    corolla(m,flower,a,size,color,lod,heart)
  }
}

// Bird of paradise. The bright midrib is integrated into the folded blade,
// so a wind gust cannot open a gap or reveal a second coplanar surface.
function banana(m,lod,v) {
  const greens=[
    [0x20533a,0x33864e,0x6da84c],
    [0x235340,0x328461,0x61a461],
    [0x20543b,0x507e3d,0x85a743]
  ][v]
  const stem=greens[0]
  const n=13
  for(let i=0;i<n;i++) {
    const rand=randomStream(219+v*127+i)
    const a=i*GOLDEN+rand(-.18,.18)
    const t=i/n
    const p=radial([0,-.11,0],a,.12)
    const root=radial(p,a,rand(.14,.37),.46+t*.53)
    const reach=rand(1.09,1.51)*(1-t*.76)
    const arc=rand(.34,.69)*(1-.65*t)
    const rise=rand(-.25,.16)+1.98*t
    const w=rand(.23,.36)*[1,1.05,1.26][lod]
    const col=blend(greens[0],greens[2],.14+t*.86)
    const axis=(f,side=0)=>radial(root,a,reach*f,rise*f+4*f*(1-f)*arc,side)
    if(lod===0)m.tube(p,root,.033,4,stem,LEAF,.018,false)
    else m.tri(p,root,radial(p,a,.05,0,.073),stem,LEAF)
    const normal=(f,s=0)=>direction(a,-(rise+4*arc*(1-2*f)),reach,s*.65)
    const base=vertex(m,root,normal(0),stem)
    const end=vertex(m,axis(1),normal(1),blend(col,0xc6ce50,.22))
    if(lod===2) {
      const l=vertex(m,axis(.44,-w),normal(.44,-1),col)
      const q=vertex(m,axis(.44,w),normal(.44,1),greens[1])
      m.index(base,l,q).index(l,end,q)
      continue
    }
    const parts=lod===0?7:3
    const vein=blend(greens[2],0xffed96,.26)
    const twist=rand(-.26,.24)
    let last
    for(let j=1;j<parts;j++) {
      const f=j/parts
      const radius=w*sin(Math.PI*f)**.57
      const strip=[]
      const mid=vertex(m,axis(f),normal(f),lod===0?vein:col)
      for(const s of [-1,1]) {
        const c=tone(col,s<0?1.09:.89)
        const edge=(u,k)=>{
          const q=axis(u,s*radius*k)
          q[1]-=radius*(.37+s*twist)*k*k
          return vertex(m,q,normal(u,s*k),tone(c,.74+.38*f))
        }
        const leaf=edge(f,rand(.91,1.04))
        const flank=lod===0?edge(f,.09):mid
        if(!last) {
          if(lod===0)m.index(base,mid,flank)
          m.index(base,flank,leaf)
        } else {
          const prev=last[s<0?0:1]
          if(lod===0)m.index(prev.mid,prev.flank,mid).index(mid,prev.flank,flank)
          m.index(prev.flank,prev.blade,flank).index(flank,prev.blade,leaf)
        }
        const split=lod===0&&j>1&&j<parts-1&&rand()<.34
        const blade=split?edge(f+.026,.95):leaf
        strip.push({mid,flank,blade})
        if(j===parts-1) {
          if(lod===0)m.index(mid,flank,end)
          m.index(flank,blade,end)
        }
      }
      last=strip
    }
  }

  for(let i=0;i<(lod===2?1:3);i++) {
    const a=i*GOLDEN+.36+v*.45
    const p=radial([0,-.06,0],a,.1)
    const b=radial(p,a,.65+.13*i,1.76-i*.29)
    const q=radial(b,a,.52,.11)
    const upper=offset(b,0,.06,0)
    if(lod===0)m.tube(p,b,.024,4,stem,LEAF,.017,false)
    else m.tri(p,radial(p,a,.035,0,.061),b,stem,LEAF)
    const blue=0x516a94, orange=0xff722d
    m.tri(b,upper,q,blue,LEAF)
    if(lod===2) {
      m.tri(upper,offset(upper,0,.29,0),q,orange,LEAF)
      continue
    }
    const spathe=radial(b,a,.25,-.041,-.044)
    m.tri(b,q,spathe,0x396b57,LEAF)
    m.tri(b,spathe,upper,0x6566aa,LEAF)
    for(let j=0;j<4;j++) {
      const pos=point(upper,q,.062+j*.101)
      const tip=radial(pos,a,-.064+j*.072,.38-j*.05,.03*j)
      const edge=radial(pos,a,.076,.133,-.02)
      const col=[0xffbd3c,orange,0xff5620,0xf99d31][j]
      m.tri(pos,tip,edge,col,LEAF)
      if(lod===0) {
        const side=radial(pos,a,.006,.136,.049)
        m.tri(pos,side,tip,tone(col,.82),LEAF)
        m.tri(tip,side,edge,col,LEAF)
      }
    }
    m.tri(upper,radial(upper,a,.32,.24),spathe,0x4c429a,LEAF)
  }
}

// Saguaros. The elbow is a true quarter circle wider than the stem. Its
// inner and outer ribs remain separate as the tangent turns through 90°.
function cactus(m,lod,v) {
  const green=[0x679456,0x459577,0x8eaa57][v]
  const flower=[0xff783d,0xf74571,0xffcb5b][v]
  const height=[3.36,3.05,3.23][v]
  const width=[.246,.212,.278][v]
  const origin=[0,0,0]
  const arms=[
    [[.11,1.31,.84,2.77],[3.38,.83,.68,2.08]],
    [[-.42,.78,.62,1.67],[2.65,1.14,.86,2.66],[.83,1.65,.53,2.32]],
    [[.35,.86,.97,2.44],[3.64,1.65,.73,2.72]]
  ][v]
  for(let i=0;i<=arms.length;i++) {
    const main=i===0
    const [a,y,d,top]=main?[0,0,0,height]:arms[i-1]
    const r=main?width:width*.76
    // Offset, elevation, relative radius, tilt from vertical, dome angle.
    const path=[]
    if(main) {
      path.push([0,-.31,1.08,0])
      if(lod<2)path.push([0,.27,.99,0])
      if(lod===0)path.push([0,top*.47,1.02,0])
    } else {
      const bend=r*1.67
      path.push([0,y,.87,Math.PI*.5])
      if(lod===0)path.push([d-bend,y,.95,Math.PI*.5])
      if(lod===2)path.push([d-.07,y+.066,.96,Math.PI*.25])
      const steps=[3,2,0][lod]
      for(let j=1;j<=steps;j++) {
        const angle=j*Math.PI*.5/steps
        path.push([d-bend*(1-sin(angle)),y+bend*(1-cos(angle)),1,Math.PI*.5-angle])
      }
    }
    if(lod<2)path.push([d,top-r,.91,0])
    if(lod===0)path.push([d,top-r*.48,.81,0,.53])
    path.push([d,top-r*.14,lod===2 ? .79:.46,0,.97])
    const n=main?[18,8,4][lod]:[12,5,3][lod]
    const rand=randomStream(919+v*389+i*101)
    const col=tone(green,rand(.91,1.08))
    let last,previous
    for(const [x,h,size,tilt,dome=0] of path) {
      const row=[],positions=[]
      const p=radial(origin,a,x,h)
      for(let j=0;j<n;j++) {
        const t=TAU*j/n
        const ridge=lod===0&&j%2===1
        const radius=r*size*(ridge ? .88:lod===2?1.09:1)
        const normal=direction(a,cos(t)*cos(tilt),sin(dome)-cos(t)*sin(tilt),sin(t))
        const q=offset(p,normal[0]*radius,-radius*cos(t)*sin(tilt),normal[2]*radius)
        const base=main&&h<.28
        const hue=blend(col,0xc3bb5c,.13*dome)
        const c=tone(hue,(ridge ? .71:1)*(base ? .72:1)*rand(.96,1.05))
        positions.push(q)
        row.push(vertex(m,q,normal,c,0,base ? .6:ridge ? .81:1))
        if(lod===0&&last&&!ridge&&!tilt&&!dome) {
          const start=previous[j],gap=q[1]-start[1]
          for(let u=.09;u<gap-.04;u+=.235) {
            const pointA=point(start,q,u/gap)
            const tip=radial(pointA,a+t,.039,.037)
            const side=radial(pointA,a+t,.007,-.021,.009)
            m.tri(pointA,side,tip,0xe5cc90)
          }
        }
      }
      if(last)join(m,last,row)
      last=row
      previous=positions
    }
    const apex=radial(origin,a,d,top)
    seal(m,last,vertex(m,apex,[0,1,0],tone(col,1.13),0))
    if(lod<2&&i!==1) {
      for(let j=0;j<3;j++) {
        const theta=TAU*j/3+v
        const p=radial(apex,theta,r*.34,-.025)
        corolla(m,p,theta,r*.46,tone(flower,rand(.9,1.12)),lod,0xffbe53,0)
      }
    }
  }
}

// Weathered boulder groups. Every LOD samples the same radial profile,
// tilt and strata. A deep foot on each stone hides its underside on slopes.
function rock(m,lod,v,arid=false) {
  const shade=(arid?[0x946852,0x9d7157,0x886553]:[0x817565,0x857867,0x706c67])[v]
  const warm=(arid?[0xe5ad77,0xd7a170,0xd69667]:[0xbca996,0xc0ad8e,0xb2aca3])[v]
  const count=[8,4,1][lod]
  for(let j=0;j<count;j++) {
    const rand=randomStream(374+v*92+j)
    const a=GOLDEN*j+.34*v
    const large=j===0
    const span=large?[1.34,1.46,1.24][v]:j<4?rand(.56,.81):rand(.26,.46)
    const h=large?[1.31,1.17,1.48][v]:span*rand(.55,1.14)
    const p=radial([0,0,0],a,large?0:j<4?rand(.72,1.01):rand(1.09,1.41))
    const tilt=rand(-.21,.19)
    const phase=rand(0,TAU)
    const n=large?[13,9,7][lod]:j<4?(lod===0?7:5):5
    const col=tone(shade,rand(.94,1.06))
    const profile=[
      [-.73,.63,-.49,.54],
      [.07,.965,-.12,.78],
      [.38,.995,.17,.92],
      [.665,.813,.61,1],
      [.88,.515,.97,1.05]
    ]
    const rows=lod===2?[0,2,4]:lod===1||j>=4?[0,2,3,4]:large?[0,1,2,3,4]:[0,2,3,4]
    let last
    for(const k of rows) {
      const [y,scale,ny,tint]=profile[k]
      const row=[]
      for(let i=0;i<n;i++) {
        const theta=a+TAU*i/n-y*.23
        const ridge=sin(3*theta+phase)+.47*sin(5*theta+phase)
        const radius=span*scale*(1+.095*ridge+.042*cos(k*4+theta*3))*(lod===2?1.09:1)
        const x=cos(theta)*radius, z=sin(theta)*radius*.81
        const slope=y<0?0:tilt*cos(theta)*.71+.077*sin(4*theta+phase+k*.84)
        const level=y+slope
        const q=offset(p,x+tilt*span*max(0,y),level*h,z)
        const normal=direction(theta,1-.34*ny,ny+.11*ridge,.21*cos(theta*3+phase))
        normal[2]*=1.19
        const color=blend(col,warm,clamp(level*.73))
        const pigment=tint*(1+.065*sin(theta*5+k*.15)+ridge*.043)
        row.push(vertex(m,q,normal,tone(color,pigment),STONE,.55+.44*clamp(level+.16)))
      }
      if(last)join(m,last,row)
      else seal(m,row,vertex(m,offset(p,0,-h*.986,0),[0,-1,0],tone(col,.55),STONE,.45),true)
      last=row
    }
    const tip=offset(p,tilt*span,h,0)
    seal(m,last,vertex(m,tip,[0,1,0],warm,STONE))
  }
  // Gravel and small tussocks follow the same fitted plane as the outcrop,
  // so their bases are buried even on the steep grade by Túnel Azul.
  if(lod===2)return
  const rng=randomStream(142564+v)
  for(let i=0;i<(lod===0?19:7);i++){
     const a=GOLDEN*i+v*1.17
     const ctr=radial([0,0,0],a,rng(1.05,1.53))
     const r=rng(.074,.247),cap=offset(ctr,r*.18,rng(.105,.22),r*.13)
     const n=lod===0?6:4,shade2=tone(shade,rng(.82,1.04)),ring=[]
     for(let j=0;j<n;j++){
        const w=a+j*TAU/n
        const base=radial(ctr,w,r*(1+.19*sin(3*w+a)),-.12)
        ring.push(vertex(m,base,direction(w,.87,.36),shade2,STONE,.72))
     }
     seal(m,ring,vertex(m,cap,[0,1,0],warm,STONE,.91))
     if(i%3===0){
        const leaves=lod===0?11:5,grass=arid?0xb18755:v===0?0x787748:0x747c4b
        const h=rng(.22,.38)
        for(let l=0;l<leaves;l++){
           const t=a+GOLDEN*l,c=cos(t),s=sin(t),r=rng(.065,.19)
           const root=radial(ctr,t,r*.32,-.064)
           const ltip=radial(ctr,t,r*1.52,h*(1.16-r*1.9))
           const n=direction(t,.47,.77)
           m.index(vertex(m,offset(root,s*.019,0,-c*.019),n,tone(grass,.61),22,.57),
             vertex(m,ltip,n,tone(grass,rng(1,1.48)),22,1),
             vertex(m,offset(root,-s*.019,0,c*.019),n,grass,22,.58))
        }
     }
  }
}

const makers = {
  palm:coconut, fan:fanPalm, pine, cypress,
  oak:broadleaf, bloom:(m,l,v)=>broadleaf(m,l,v,true),
  bush:shrub, blossom:(m,l,v)=>shrub(m,l,v,true),
  flowers, grass, banana, cactus, rock
}

/** Append once to an empty mesh. Detail 0 is near, 1 is midrange, and 2 is distant. */
export function plant(m,key,lod=0,variant=0,arid=false) {
  if(!Object.hasOwn(makers,key))throw new RangeError('Onbekende plant: '+key)
  makers[key](m,max(0,min(2,lod|0)),abs(variant|0)%3,arid)
  return m
}
