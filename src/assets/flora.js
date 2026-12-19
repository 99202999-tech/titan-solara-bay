/**
 * Solara Bay | Vegetation and geology
 * Build once per (species, detail, variant), then instance. Lengths in metres.
 * The same branching pattern is used at every detail level. Detail-only
 * randomness is isolated so dropping geometry never rearranges a crown.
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
  const r=Math.round(mix(c>>16,d>>16,t))
  const g=Math.round(mix((c>>8)&255,(d>>8)&255,t))
  const b=Math.round(mix(c&255,d&255,t))
  return (r<<16)|(g<<8)|b
}

// Small pointed volumes. Adjacent angular rings can be joined directly,
// avoiding caps, cracks and coplanar faces at segmented trunks and stems.
function ring(p,n,r,phase=0) {
  return Array.from({length:n},(_,i)=>radial(p,phase+TAU*i/n,r))
}

function connect(m,low,high,col,mat=0) {
  for (let j=0;j<low.length;j++) {
    const k=(j+1)%low.length
    m.quad(low[j],high[j],high[k],low[k],col,mat)
  }
}

function cap(m,a,tip,col,mat=0,reverse=false) {
  for (let j=0;j<a.length;j++) {
    const k=(j+1)%a.length
    if(reverse) m.tri(a[k],tip,a[j],col,mat)
    else m.tri(a[j],tip,a[k],col,mat)
  }
}

// Coconut palms bend downwind near the base, then recover towards the sun.
// Fan palms stand taller, with a much straighter line and a retained skirt.
function palmTrunk(m,lod,v,fan) {
  const rand=randomStream(v+207*(1+Number(fan)))
  const height=(fan?13.85:10.85)*[1,.965,.91][v]
  const lean=(fan ? .3:1.55)*[.53,1.05,-.91][v]
  const tilt=rand(-.32,.32), sweep=fan ? .08:rand(.16,.42)
  const center=t=>[
    lean*t*(1.9-.94*t),
    t*height,
    t*tilt+sweep*sin(t*Math.PI)
  ]
  const base=(fan ? .28:.213)*rand(.91,1.11)
  const radius=t=>base*(1.04-.37*t+.74*Math.exp(-32*abs(t))+.19*max(0,t-.86)*7)
  const rings=[
    [-.045,0,.026,.053,.105,.17,.245,.324,.41,.49,.58,.67,.75,.83,.91,.963,1],
    [-.045,.056,.39,.73,1],
    [-.045,1]
  ][lod]
  const n=[8,5,3][lod]
  const bark=[0x9a735c,0x806964,0xa17660][v]
  let last
  for (let i=0;i<rings.length;i++) {
    const t=rings[i], p=center(t)
    const next=ring(p,n,radius(t),.16)
    if(last) {
      const col=tone(bark,(t<.06 ? .77:t>.87 ? .82:1)*rand(.89,1.09))
      connect(m,last,next,col)
    }
    last=next
  }
  if(lod===0) {
    // Leaf-scar ridges on the sun-worn trunk, wider towards the foot.
    for(let i=0;i<13;i++) {
      const t=.047+i*.064+rand(-.009,.009)
      const phase=rand(0,TAU)
      const scar=u=>radial(center(t+.0015*sin(u+phase)),u,radius(t)*1.045)
      const color=tone(bark,rand(.48,.72))
      for(let j=0;j<4;j++) {
        const a=phase+TAU*j/n, b=a+TAU/n
        const l=scar(a),r=scar(b)
        m.quad(l,offset(l,0,.026,0),offset(r,0,.038,0),r,color)
      }
    }
  }
  return center(1)
}

// The two halves of each pinnate frond each have individual tapered blades.
// A curved, continuous strip remains at the centre to carry the silhouette
// through the next two LODs, even in a shallow view from street level.
function coconut(m,lod,v) {
  const crown=palmTrunk(m,lod,v,false)
  const greens=[
    [0x41674a,0x3f925c,0x79ae4b,0x8dbd5b],
    [0x376755,0x398661,0x65a55b,0x96c665],
    [0x526d3e,0x558e45,0x81b44d,0xb0cb54]
  ][v]
  const groups=[
    // count, reach, end rise, lift, leaflet length
    [6,3.55,-2.62,1.38,.69],
    [6,4.76,-.88,1.56,.76],
    [4,3.35,1.36,1.55,.61],
    [2,1.66,2.52,.68,.39]
  ]
  for(let tier=0;tier<groups.length;tier++) {
    const [count,span,drop,arch,width]=groups[tier]
    for(let j=0;j<count;j++) {
      if(lod===2 && ((tier===0&&j%2) || (tier===2&&j%2) || tier===3)) continue
      const rand=randomStream(780+j+31*tier+601*v)
      const a=j*TAU/count+tier*.59+v*.19+rand(-.18,.18)
      const len=span*rand(.88,1.07), rise=drop+rand(-.37,.35)+(lod===2&&tier===2 ? .37:0)
      const lift=arch*rand(.91,1.14), w=width*rand(.91,1.1)
      const skew=rand(-.48,.46)
      const col=tone(greens[tier],rand(.85,1.08))
      const stem=(t,side=0,fall=0)=>radial(crown,a,
        len*t*(1.34-.34*t),
        rise*t+4*lift*t*(1-t)-fall,
        t*t*skew+side)
      const open=t=>w*max(0,sin(Math.PI*t))**.61
      if(lod===0) {
        const count=[15,16,12,8][tier]
        for(const sign of [-1,1]) {
          const tint=tone(col,sign<0 ? .94:1.035)
          const line=(t,side)=>stem(t,sign*side*.36,side*.095)
          for(let i=0;i<count;i++) {
            const t=i/count, u=(i+1)/count
            const l=stem(t), r=stem(u)
            const c=rand(.9,1.1)*(.78+.36*t)
            const edge=blend(tint,0xabc959,t*.13)
            const p=line(t,open(t)),q=line(u,open(u))
            const body=tone(edge,c)
            if(i!==0) m.tri(l,p,q,body,LEAF)
            if(i!==count-1) m.tri(l,q,r,body,LEAF)
            const f=(t+u)*.5
            const length=open(f)*rand(.86,1.1)
            const end=min(1,f+(.087+rand(0,.056))*sin(Math.PI*f))
            const blade=stem(end,sign*length*.86,length*rand(.53,.85))
            m.tri(p,blade,q,tone(edge,c*1.08),LEAF)
          }
        }
      } else {
        const segments=lod===1?(tier===3?3:4):3
        const edge=(t,s)=>{
          const w=open(t)
          return lod===2?stem(t,w*s*1.21,w*(.38+s*.38)):stem(t,w*s*.86,w*(.48+s*.21))
        }
        if(lod===1) {
          for(const s of [-1,1]) {
            for(let i=0;i<segments;i++) {
              const t=i/segments, u=(i+1)/segments
              const l=stem(t), r=stem(u)
              const p=edge(t,s), q=edge(u,s)
              if(i!==0)m.tri(l,p,q,col,LEAF)
              if(i!==segments-1)m.tri(l,q,r,col,LEAF)
              if(i===1 && tier<3) {
                const end=stem(.55,s*w*1.1,w*.62)
                m.tri(p,end,q,tone(col,1.14),LEAF)
              }
            }
          }
        } else {
          const left=edge(.37,-1), right=edge(.37,1)
          const next=edge(.73,-1), last=edge(.73,1), tip=stem(1)
          m.tri(crown,left,right,col,LEAF)
          m.quad(left,next,last,right,col,LEAF)
          m.tri(next,tip,last,col,LEAF)
        }
      }
    }
  }
  if(lod<2) {
    const base=offset(crown,0,-.17,0)
    const n=lod===0?10:5
    const collar=ring(base,n,.39)
    cap(m,collar,offset(crown,0,.48,0),0x6b833e,LEAF)
    cap(m,collar,offset(crown,0,-.78,0),0x714e36,0,true)
    if(lod===0) {
      const rand=randomStream(930+v)
      for(let i=0;i<12;i++) {
        const a=GOLDEN*i
        const end=radial(crown,a,rand(.44,.9),rand(-1.38,-.4))
        const col=tone(0x98633b,rand(.65,1.14))
        const b=radial(crown,a,.48,-.13)
        m.tri(collar[i%n],b,end,col,LEAF)
        m.tri(b,radial(crown,a,.35,-.18,.12),end,tone(col,.82),LEAF)
      }
      for(let i=0;i<5;i++) {
        const center=radial(base,i*GOLDEN,.42,rand(-.45,-.08))
        const edge=ring(center,5,.15)
        const col=tone(0xa69b42,rand(.72,1.08))
        cap(m,edge,offset(center,0,.18,0),col)
        cap(m,edge,offset(center,0,-.19,0),tone(col,.8),0,true)
      }
    }
  }
}

function fanPalm(m,lod,v) {
  const crown=palmTrunk(m,lod,v,true)
  const greens=[
    [0x3b7550,0x57a15c,0x8abc5d],
    [0x337365,0x449564,0x79b86a],
    [0x456944,0x638d4f,0x9fb858]
  ][v]
  for(let i=0;i<22 && lod!==2;i++) {
    const tier=i<9?0:i<17?1:2
    const rand=randomStream(3157+v*173+i)
    const a=GOLDEN*i+v*.42+rand(-.09,.09)
    const elev=-.58+1.96*i/21+rand(-.14,.12)
    const stemLen=rand(.83,1.42)
    const leafLen=rand(1.42,1.87)
    const base=radial(crown,a,stemLen*cos(elev),stemLen*sin(elev))
    const col=tone(greens[tier],rand(.83,1.09))
    const pitch=elev-.85+.93*i/21+rand(-.14,.26)
    const roll=rand(-.48,.49)

    const ray=(t,r,bend)=>{
      const theta=t*1.33
      const d=cos(theta)*r*leafLen
      const lift=sin(theta)*r*leafLen
      return radial(base,a,cos(pitch)*d,sin(pitch)*d-.24*r*r-bend+roll*lift,lift*.8)
    }
    const root=radial(crown,a,0,.06,.12)
    if(lod===0) {
      m.tube(crown,base,.061,3,tone(col,.88),LEAF,.045,false)
      const count=11
      for(let j=0;j<count;j++) {
        const t=j/count*2-1,u=(j+1)/count*2-1
        const l=ray(t,.69,.08),r=ray(u,.69,.08)
        const ridge=ray((t+u)*.5,.72,-.03)
        const tip=ray((t+u)*.5,rand(.88,1.12),rand(.18,.34))
        const tint=tone(col,rand(.93,1.07))
        m.tri(base,l,ridge,tint,LEAF)
        m.tri(base,ridge,r,tone(tint,.81),LEAF)
        m.tri(l,tip,ridge,tone(tint,1.16),LEAF)
        m.tri(ridge,tip,r,tone(tint,1.02),LEAF)
      }
    } else if(lod===1) {
      m.tri(crown,base,root,tone(col,.8),LEAF)
      m.tri(crown,base,offset(crown,0,.24,0),col,LEAF)
      for(let j=0;j<4;j++) {
        const t=j*.5-1
        const p=ray(t,.9,.16),q=ray(t+.5,.9,.16)
        m.tri(base,p,q,tone(col,j%2 ? .94:1.09),LEAF)
        m.tri(p,ray(t+.25,1.05,.29),q,tone(col,1.12),LEAF)
      }
    }
  }
  if(lod===2) {
    // At long range retain separate hanging, spreading, and skyward blades.
    const bottom=offset(crown,0,-2.62,0)
    const lower=ring(offset(crown,0,-1.02,0),6,2.1)
    const top=offset(crown,0,2.7,0)
    const upper=ring(offset(crown,0,1.06,0),6,1.87,.31)
    cap(m,lower,bottom,greens[0],LEAF,true)
    connect(m,lower,upper,greens[1],LEAF)
    cap(m,upper,top,greens[2],LEAF)
    for(let i=0;i<6;i++) {
      const a=i*TAU/6
      const leaf=radial(crown,a,2.89,-.48+.85*sin(i*3.4))
      m.tri(lower[i],leaf,upper[i],greens[1],LEAF)
      m.tri(lower[(i+1)%6],leaf,upper[i],greens[1],LEAF)
    }
    return
  }
  // Inner unopened blades tie the fan stalks together at the growing point.
  const bud=ring(offset(crown,0,.61,0),6,.75)
  const budTip=offset(crown,0,1.83,0)
  cap(m,bud,budTip,greens[1],LEAF)
  cap(m,bud,crown,greens[0],LEAF,true)
  const shade=offset(crown,0,-.48,0)
  const n=[13,7,4][lod]
  const skirt=ring(shade,n,[.92,.88,.84][lod])
  const bottom=offset(crown,0,-2.21,0)
  cap(m,skirt,offset(crown,0,.68,0),0x677443,LEAF)
  cap(m,skirt,bottom,0x6d4b37,0,true)
  if(lod===0) {
    const rand=randomStream(2391+v)
    for(let i=0;i<25;i++) {
      const angle=GOLDEN*i
      const top=radial(crown,angle,.56,-.11)
      const outer=radial(crown,angle,rand(.95,1.33),rand(-.73,-.51))
      const l=radial(outer,angle,-.18,0,-.25)
      const r=radial(outer,angle,-.18,0,.25)
      const tip=radial(outer,angle,rand(-.56,.08),rand(-1.92,-.94))
      const col=tone(0xa57448,rand(.71,1.15))
      m.quad(l,top,r,outer,col,LEAF)
      m.tri(l,outer,tip,tone(col,.81),LEAF)
      m.tri(outer,r,tip,tone(col,.65),LEAF)
    }
  }
}

// Exposed roots and tapering trunk. A line of successive tilted centres
// also supports the windswept pines farther from the bay.
function timber(m,lod,pivot,height,radius,bark,v,roots=5) {
  const rand=randomStream(4642+v)
  const n=[8,5,3][lod]
  const steps=[[-.42,0,.25,1.3,height*.54,height],[-.42,.25,height],[-.42,height]][lod]
  let last
  for(const y of steps) {
    const t=max(0,y/height)
    const r=radius*(1-.83*t)
    const barkRing=ring(pivot(y),n,r*(y<=0?1.54:1),.28)
    if(last) {
      for(let j=0;j<n;j++) {
        const k=(j+1)%n
        const stripe=tone(bark,rand(.82,1.07)*(y<=.25 ? .75:1))
        m.quad(last[j],barkRing[j],barkRing[k],last[k],stripe)
      }
    }
    last=barkRing
  }
  if(lod===0) {
    for(let i=0;i<roots;i++) {
      const a=i*GOLDEN+rand(-.18,.18)
      const p=radial(pivot(0),a,radius*.92,0)
      const b=radial(p,a,0,radius*rand(1.1,2.1))
      const q=radial(p,a,radius*rand(1.8,3.8),-.08)
      const l=radial(p,a,.1,-.14,-radius*.68)
      const r=radial(p,a,.1,-.14,radius*.68)
      m.tri(l,b,q,bark)
      m.tri(q,b,r,tone(bark,.85))
    }
  }
}

function pine(m,lod,v) {
  const height=[13.85,13.4,12.82][v]
  const spread=[3.09,2.53,3.16][v]
  const low=[2.45,3.1,2.24][v]
  const bark=[0x77523b,0x76584c,0x684a40][v]
  const dark=[0x14453b,0x154e52,0x285742][v]
  const light=[0x428359,0x478b7d,0x67954a][v]
  const lean=[.12,.55,-.33][v]
  const pivot=y=>[lean*(y/height)**2,y,.1*sin(y*.49)]
  const outer=t=>spread*(1-t)**.76
  timber(m,lod,pivot,lod===2?height*.4:height*.98,.273,bark,v)
  if(lod===2) {
    // At skyline distances, stacked rims retain a serrated outer contour.
    const count=5
    for(let i=0;i<count;i++) {
      const t=i/count, y=mix(low,height,t)
      const n=7, col=blend(dark,light,.33+t*.55)
      const tip=pivot(min(height,y+height*(.39-.13*t)))
      const base=ring(pivot(y-.16),n,outer(t),i*.7)
      for(let j=0;j<n;j++) {
        const next=(j+1)%n
        m.tri(base[j],tip,base[next],col,LEAF)
      }
      if(i===0) cap(m,base,pivot(y-.75),dark,LEAF,true)
    }
    return
  }
  let lower=null
  const rings=lod===0?10:7
  for(let i=0;i<rings;i++) {
    const t=i/rings
    const radius=outer(t)
    const y=mix(low,height,t)
    const n=lod===0?9-Math.floor(4.7*t):6
    const phase=i*GOLDEN+v*.93
    const center=pivot(y)
    const start=pivot(min(height,y+mix(lod===0?2.16:3.18,lod===0?1.38:2.13,t)))
    const core=blend(dark,light,t*.89)
    const base=ring(center,n,radius*.61,phase)
    const inner=ring(center,6,radius*.73,t+v)
    if(lower)connect(m,lower,inner,tone(core,.89),LEAF)
    else cap(m,inner,pivot(y-.55),dark,LEAF,true)
    lower=inner
    for(let j=0;j<n;j++) {
      const rand=randomStream(i*37+j+v*153+39)
      const a=phase+TAU*j/n+rand(-.17,.17)
      const reach=radius*rand(.83,1.1)
      const tint=tone(core,rand(.9,1.17))
      const col=blend(tint,light,.36)
      const shift=rand(-.69,.75)*(1-.66*t)
      const p=offset(center,0,shift,0)
      const tip=radial(p,a,reach,rand(-.37,.46))
      const next=(j+1)%n
      const shadow=point(center,pivot(y-.81),.75)
      if(lod===1) {
        const l=radial(p,a,reach*.73,.11,-reach*.51)
        const r=radial(p,a,reach*.73,.22,reach*.49)
        const b=radial(p,a,reach*.66,.98)
        m.tri(start,l,b,tint,LEAF)
        m.tri(start,b,r,col,LEAF)
        m.tri(l,tip,b,col,LEAF)
        m.tri(r,b,tip,tint,LEAF)
        if(i===0)m.tri(l,shadow,r,core,LEAF)
        if(i===0) m.tri(l,r,tip,tint,LEAF)
        continue
      }
      m.tri(base[j],start,base[next],tone(core,.81),LEAF)
      if(i===0)m.tri(base[j],base[next],shadow,tone(core,.63),LEAF)
      const elbow=radial(p,a,reach*.5,1.08-.27*t)
      const shoulder=radial(p,a,reach*.81,.53-.16*t,.06*reach)
      const width=reach*rand(.21,.32)+.115
      for(const s of [-1,1]) {
        const c0=tone(tint,s===1 ? .92:1)
        const twig=(d,w,h)=>radial(p,a,reach*d,h,s*width*w)
        const b=twig(.34,.77,.32)
        const c=twig(.58,.88,.08)
        const d=twig(.81,.48,-.04)
        const tip1=twig(.62,1.35,rand(-.32,.08))
        const tip2=twig(.85,1.08,rand(-.41,-.09))
        const tip3=twig(.985,.49,rand(-.34,-.03))
        m.tri(start,elbow,b,c0,LEAF)
        m.tri(b,elbow,c,c0,LEAF)
        m.tri(c,elbow,shoulder,tint,LEAF)
        m.tri(c,shoulder,d,tone(col,.89),LEAF)
        m.tri(d,shoulder,tip,col,LEAF)
        m.tri(b,c,tip1,tint,LEAF)
        m.tri(c,d,tip2,tone(col,1.08),LEAF)
        m.tri(d,tip,tip3,tone(col,1.16),LEAF)
        m.tri(c,tip,shadow,tone(core,.72),LEAF)
      }
      if(i<2) m.tube(shadow,elbow,.072,3,bark,0,.037,false)
    }
  }
  cap(m,lower,pivot(height),light,LEAF)
  const n=lod===0?8:4
  const apex=ring(pivot(height-1.11),n,.43)
  cap(m,apex,pivot(height),light,LEAF)
  cap(m,apex,pivot(height-1.59),dark,LEAF,true)
}

function cypress(m,lod,v) {
  const height=[9.7,8.35,9.43][v]
  const spread=[1.04,1.12,.85][v]
  const bottom=[.84,.48,1.53][v]
  const dark=[0x163d3b,0x214936,0x164449][v]
  const light=[0x4e8a4c,0x708e42,0x449374][v]
  const lean=[.13,-.28,.32][v]
  const pivot=y=>[lean*y/height,y,.14*sin(y*.67)]
  const pole=t=>pivot(mix(bottom,height,t))
  const outer=t=>spread*max(0,sin(Math.PI*t**.7))**.61
  timber(m,lod,pivot,3.18,.173,0x665145,v,4)
  const n=[9,7,4][lod]
  const layers=[10,7,5][lod]
  let last
  for(let i=0;i<layers;i++) {
    const t=i/layers
    const p=pole(t)
    const r=outer(t)*[.87,1.08,1.24][lod]+.14
    const col=blend(dark,light,t*.89)
    const rand=randomStream(6157+v*67+i)
    const line=ring(p,n,r,t*.64)
    for(let j=0;j<n;j++) {
      const a=TAU*j/n
      line[j]=radial(line[j],a,rand(-.1,.12),rand(-.26,.28))
      if(i>0 && lod===0) {
        const base=radial(last[j],a,-.06,-.2)
        const goal=min(.978,t+rand(.06,.24))
        const top=radial(pole(goal),a,outer(goal)*rand(.91,1.07))
        const mid=radial(point(base,top,.49),a,.28)
        const l=radial(mid,a,-.24,-.11,-.33)
        const q=radial(mid,a,-.24,-.09,.34)
        const tint=tone(col,rand(.9,1.26))
        m.tri(base,l,mid,col,LEAF)
        m.tri(base,mid,q,tone(tint,.81),LEAF)
        m.tri(mid,l,top,tint,LEAF)
        m.tri(mid,top,q,tone(tint,.89),LEAF)
        m.tri(base,top,l,tone(col,.63),LEAF)
        m.tri(q,top,base,tone(col,.71),LEAF)
        for(const s of [-1,1]) {
          const side=s<0?l:q
          const end=radial(mid,a,.12,rand(.2,.8),.25*s)
          m.tri(base,end,side,tint,LEAF)
          m.tri(side,end,mid,tone(tint,1.18),LEAF)
          m.tri(end,top,mid,tone(tint,.8),LEAF)
        }
      }
      if(i>0 && lod===1) {
        const b=last[(j+1)%n]
        m.tri(b,line[j],radial(line[j],a,.21,.6),tone(col,rand(.91,1.36)),LEAF)
      }
    }
    if(last) {
      for(let j=0;j<n;j++) {
        const k=(j+1)%n
        m.tri(last[j],line[j],line[k],col,LEAF)
        m.tri(last[j],line[k],last[k],col,LEAF)
      }
    } else cap(m,line,pivot(bottom-.3),dark,LEAF,true)
    last=line
  }
  cap(m,last,pole(1),light,LEAF)
}

// Gently irregular crown volumes, with small outward-facing sprays attached
// directly to their rim. Colour darkens inside and below the outer foliage.
function crownMass(m,p,w,h,d,col,rand,n,rich=false,petals=0) {
  const phase=rand(0,TAU)
  const tip=offset(p,rand(-.18,.18)*w,h,rand(-.17,.17)*d)
  const foot=offset(p,0,-h*.77,0)
  const rim=[], upper=[]
  for(let i=0;i<n;i++) {
    const theta=i*TAU/n+phase
    const x=cos(theta)*w, z=sin(theta)*d
    const k=rand(.86,1.08)
    rim.push(offset(p,x*k,h*rand(-.29,.1),z*k))
    if(rich)upper.push(offset(p,x*rand(.55,.89),h*rand(.45,.83),z*rand(.63,.91)))
  }
  for(let i=0;i<n;i++) {
    const j=(i+1)%n
    const tint=tone(col,rand(.87,1.11))
    const lower=tone(tint,rich ? .68:.79)
    if(rich) {
      const a=point(rim[i],foot,.36), b=point(rim[j],foot,.36)
      a[1]-=.17*h
      b[1]-=.17*h
      m.quad(rim[i],rim[j],b,a,lower,LEAF)
      m.tri(a,b,foot,tone(lower,.91),LEAF)
    } else m.tri(rim[i],rim[j],foot,lower,LEAF)
    if(!rich) {
      m.tri(rim[i],tip,rim[j],tint,LEAF)
      continue
    }
    m.tri(rim[i],upper[i],rim[j],tone(tint,.87),LEAF)
    m.tri(upper[i],upper[j],rim[j],tint,LEAF)
    m.tri(upper[i],tip,upper[j],tone(tint,1.09),LEAF)
    const a=phase+i*TAU/n
    const bud=rand(.18,.27)*w
    const b=rand(.17,.34)*h
    const root=point(rim[i],upper[i],rand(.08,.51))
    const l=radial(root,a,bud*.29,-b*.1,-bud*.64)
    const r=radial(root,a,bud*.32,b*.14,bud*.72)
    const end=radial(root,a,bud,rand(-b,b))
    const leaf=tone(petals||tint,rand(.96,1.28))
    m.tri(rim[i],l,end,leaf,LEAF)
    m.tri(rim[i],end,r,tone(leaf,.85),LEAF)
    m.tri(l,upper[i],r,tint,LEAF)
    if(petals) {
      const flower=radial(root,a,bud*.74,b*.39)
      m.tri(l,flower,end,tone(leaf,1.16),LEAF)
      m.tri(r,end,flower,leaf,LEAF)
    }
  }
}

function midCrown(m,center,w,h,d,col,rand,n) {
  const lower=[],upper=[]
  const a=rand(0,TAU)
  for(let i=0;i<n;i++) {
    const t=i*TAU/n+a
    lower.push(offset(center,w*cos(t),h*rand(-.43,-.14),d*sin(t)))
    upper.push(offset(center,w*.84*cos(t+.28),h*rand(.27,.75),d*.84*sin(t+.28)))
  }
  cap(m,lower,offset(center,0,-h*.85,0),tone(col,.73),LEAF,true)
  connect(m,lower,upper,col,LEAF)
  cap(m,upper,offset(center,0,h*.95,0),tone(col,1.08),LEAF)
}

function broadleaf(m,lod,v,flowering=false) {
  const scale=flowering ? .78:1
  const bark=[0x715048,0x806253,0x725244][v]
  const dark=[0x1e563b,0x296948,0x285e4f][v]
  const light=[0x82ae50,0x9dba4d,0x58ab79][v]
  const flowers=flowering?[0xf27382,0xb378e3,0xff9f55][v]:0
  const tint=flowers||light
  const lean=[.61,-.37,.2][v]
  const pivot=y=>[lean*y*y*.026/scale,y,-.145*sin(y*.96)]
  const treeBase=[5.55,5.25,5.68][v]*scale
  const low=treeBase-.71*scale
  const high=treeBase+1.9*scale
  timber(m,lod,pivot,treeBase,.38*scale,bark,v)
  if(lod===2) {
    const lower=ring(pivot(low-.7*scale),7,3.8*scale,v)
    const upper=ring(pivot(high-.8*scale),7,3.36*scale,v+.37)
    const rand=randomStream(421+v)
    for(let i=0;i<7;i++) {
      lower[i][1]+=rand(-.74,.44)*scale
      upper[i][1]+=rand(-.36,.74)*scale
    }
    const mid=blend(dark,tint,flowering ? .79:.51)
    cap(m,lower,pivot(low-1.6*scale),blend(dark,mid,.55),LEAF,true)
    cap(m,upper,pivot(high+1.23*scale),tone(tint,.97),LEAF)
    for(let i=0;i<7;i++) {
      const outer=radial(point(lower[i],upper[i],.41),i*TAU/7+v,1.24*scale)
      m.tri(lower[i],outer,upper[i],mid,LEAF)
      m.tri(upper[(i+1)%7],outer,lower[(i+1)%7],mid,LEAF)
      m.tri(upper[i],outer,upper[(i+1)%7],tint,LEAF)
      m.tri(lower[i],lower[(i+1)%7],outer,mid,LEAF)
    }
    return
  }
  const main=randomStream(853+v)
  for(let i=0;i<10;i++) {
    const axis=i===9
    const a=i*GOLDEN+main(-.25,.25)
    const height=axis?high:low+main(-.75,.65)*scale+scale*i*.19
    const reach=axis?0:scale*main(2.28,3.3)*(1-.045*i)
    const start=pivot((2.01+i*.21)*scale)
    const elbow=radial(start,a,reach*.62,scale*main(.87,1.52),scale*main(-.31,.31))
    const top=radial(pivot(height),a,reach)
    const w=scale*main(1.46,2.1)
    const h=main(1.2,1.74)*scale
    const d=w*main(.81,1.07)
    const k=axis ? .83:main(.27,.58)+i*.034
    const col=blend(dark,tint,flowering ? .57+.39*k:k)
    const local=randomStream(753*v+i+42)
    if(!axis) {
      if(lod===0) {
        const c=tone(bark,local(.78,1.08))
        const thickness=scale*(.2-.01*i)
        m.tube(start,elbow,thickness,6,c,0,thickness*.64,false)
        m.tube(elbow,top,thickness*.71,5,c,0,.043*scale,false)
      } else {
        const end=point(start,top,.89)
        m.tube(start,end,.173*scale,3,bark,0,.063*scale,false)
      }
    }
    if(lod===1) {
      midCrown(m,top,w*1.1,h,d*1.19,col,local,5)
    } else {
      crownMass(m,top,w,h,d,col,local,8,true,flowers)
      for(const s of [-1,1]) {
        const tip=radial(top,a,local(-.37,.43)*w,local(-.53,.57)*h,w*s*.86)
        const size=w*local(.45,.71)
        const hue=blend(col,local()<.53?dark:tint,local(.16,.42))
        const c=tone(hue,local(.89,1.11))
        crownMass(m,tip,size,h*.72,size*.85,c,local,6)
        const b=point(elbow,top,.39)
        m.tube(b,tip,scale*.092,4,bark,0,scale*.029,false)
        const twig=radial(tip,a,size*.59,-h*.41,s*size*.35)
        m.tube(point(b,tip,.45),twig,scale*.038,3,bark,0,scale*.015,false)
        for(let j=0;j<4;j++) {
          const angle=local(0,TAU)
          const base=radial(tip,angle,size*.46,local(-.16,.22)*h)
          const bud=radial(base,angle,size*local(.61,.77),local(-.29,.44)*h)
          const edge=radial(base,angle,.17*size,.29*size,.24*size*s)
          m.tri(base,bud,edge,tone(leafTint(c,flowers),local(.91,1.17)),LEAF)
          m.tri(base,radial(base,angle,.3*size,-.28*size,-.13*size*s),bud,hue,LEAF)
        }
      }
    }
  }
}

function leafTint(c,flowers) {
  return flowers?blend(c,flowers,.77):blend(c,0xa9d468,.25)
}

function shrub(m,lod,v,flowering=false) {
  const scale=flowering ? .86:1
  const dark=[0x25664b,0x396231,0x24604f][v]
  const light=[0x6bab50,0x81ae45,0x4ca677][v]
  const flower=flowering?[0xed4764,0xff9659,0xc96eed][v]:0
  if(lod===2) {
    const rim=ring([0,.39*scale,0],7,1.36,v)
    const top=ring([0,1.06*scale,0],7,1.03,v+.25)
    cap(m,rim,[0,-.26,0],dark,LEAF,true)
    connect(m,rim,top,light,LEAF)
    cap(m,top,[0,1.28*scale,0],flower?blend(light,flower,.35):light,LEAF)
    return
  }
  const rand=randomStream(948+v)
  for(let i=0;i<7;i++) {
    const a=GOLDEN*i
    const y=scale*(i===0 ? .73:rand(.31,.65))
    const r=i===0?0:rand(.58,.87)
    const p=radial([0,y,0],a,r)
    const w=rand(.53,.71)
    const h=scale*rand(.55,.74)
    const col=blend(dark,light,clamp((y/scale-.05)*1.31))
    const local=randomStream(5382+v*87+i)
    if(lod===0)crownMass(m,p,w,h,w*.92,col,local,6,true)
    else midCrown(m,p,w,h,w*.92,col,local,4)
    if(i>0) {
      const top=radial(p,a,.1,.11)
      const bottom=radial(p,a,.26,-y-.07)
      const sides=ring(bottom,4,.28,a)
      cap(m,sides,top,dark,LEAF)
      if(lod===0) {
        const l=radial(p,a,.51,-.14,.3)
        const r=radial(p,a,.43,-.14,-.27)
        const bud=radial(p,a,.71,-y*.81)
        m.tri(l,top,bud,col,LEAF)
        m.tri(r,bud,top,tone(col,.75),LEAF)
        m.tri(l,bud,bottom,dark,LEAF)
        m.tri(r,bottom,bud,dark,LEAF)
      }
    }
    if(lod===0) {
      for(let j=0;j<6;j++) {
        const theta=GOLDEN*j+a
        const base=radial(p,theta,w*.53,h*.24)
        const tip=radial(base,theta,w*.61,h*local(.32,.68))
        const side=radial(base,theta,w*.51,h*.16,w*.19)
        m.tri(base,tip,side,light,LEAF)
        m.tri(base,radial(base,theta,.12,.08,-.09),tip,col,LEAF)
      }
    }
    if(flower) {
      for(let j=0;j<(lod===0?6:3);j++) {
        const theta=GOLDEN*j+a
        const pos=radial(p,theta,w*.71,h*local(.34,.66))
        const tip=radial(pos,theta,.089,.092)
        const color=tone(flower,local(.78,1.14))
        const left=radial(pos,theta,.052,.109,-.081)
        const right=radial(pos,theta,.052,.091,.088)
        const down=radial(pos,theta,.115,-.019)
        const raised=radial(pos,theta,0,.147)
        m.tri(left,right,down,color,LEAF)
        m.tri(p,left,down,tone(col,.9),LEAF)
        if(lod===0) {
          m.tri(left,tip,raised,tone(color,1.18),LEAF)
          m.tri(tip,right,raised,color,LEAF)
          m.tri(pos,left,down,tone(color,.77),LEAF)
          m.tri(pos,down,right,color,LEAF)
        }
      }
    }
  }
}

function grass(m,lod,v) {
  const dark=[0x3f7546,0x737342,0x2d764c][v]
  const light=[0x94b84a,0xd4b867,0x71b55d][v]
  const count=[17,13,9][lod]
  for(let i=0;i<count;i++) {
    const rand=randomStream(v*277+i*29+332)
    const a=GOLDEN*i
    const base=radial([0,-.045,0],a,rand(.01,.22))
    const h=rand(.21,.41), d=rand(.05,.24)
    const w=rand(.019,.046)*[1,1.49,1.99][lod]
    const col=blend(dark,light,rand(.16,.91))
    const l=radial(base,a,0,0,-w), r=radial(base,a,0,0,w)
    const end=radial(base,a,d,h,rand(-.08,.14))
    if(lod===0) {
      const knee=radial(base,a,d*.34,h*.56)
      const p=radial(knee,a,0,0,-w*.61)
      const q=radial(knee,a,0,0,w*.61)
      m.quad(l,r,q,p,tone(col,.72),LEAF)
      m.tri(p,q,end,tone(col,1.08),LEAF)
    } else {
      m.tri(l,r,end,col,LEAF)
    }
  }
}

function flowers(m,lod,v) {
  const dark=[0x397134,0x467c42,0x357455][v]
  const green=[0x70ac51,0x7da64c,0x5cbd6f][v]
  const petals=[0xff5882,0xffd251,0xf5ebff][v]
  const heart=[0xffd454,0xaf552d,0xffa245][v]
  const count=[6,6,5][lod]
  for(let i=0;i<count;i++) {
    const rand=randomStream(6241+v*113+i*47)
    const a=GOLDEN*i+v
    const base=radial([0,-.04,0],a,i===0?0:rand(.16,.33))
    const h=rand(.32,.54)
    const flower=radial(base,a,rand(.03,.16),h,.06)
    const color=tone(petals,rand(.91,1.06))
    const size=rand(.079,.117)*[1,1.06,1.24][lod]
    if(lod===0)m.tube(base,flower,.011,3,dark,LEAF,.006,false)
    else {
      const w=lod===1 ? .018:.023
      m.quad(radial(base,a,-w),radial(base,a,w),radial(flower,a,w*.55),radial(flower,a,-w*.55),dark,LEAF)
    }
    for(let j=0;j<[5,4,2][lod];j++) {
      const theta=a+GOLDEN*j
      const root=point(base,flower,rand(.06,.68))
      const tip=radial(root,theta,rand(.08,.14),rand(.07,.16))
      const left=radial(root,theta,.058,.027,.049)
      m.tri(root,left,tip,j%2?dark:green,LEAF)
      if(lod===0 || j===0) {
        const right=radial(root,theta,.055,.05,-.038)
        m.tri(root,tip,right,green,LEAF)
      }
    }
    const n=[7,5,4][lod]
    const tilt=rand(-.26,.46)
    const petal=(t,r,d)=>radial(flower,a,r*cos(t),d-tilt*r*cos(t),r*sin(t))
    const phase=rand(0,TAU)
    for(let j=0;j<n;j++) {
      const theta=TAU*j/n+phase
      const p=petal(theta,size,rand(.008,.045))
      const l=petal(theta-2.8/n,size*.71,.018)
      const r=petal(theta+2.8/n,size*.71,.021)
      const c=tone(color,rand(.91,1.1))
      if(lod===0) {
        const q=petal(theta,size*.52,.012)
        m.tri(flower,l,q,c,LEAF)
        m.tri(flower,q,r,tone(c,.87),LEAF)
        m.tri(l,p,q,tone(c,1.09),LEAF)
        m.tri(q,p,r,c,LEAF)
      } else {
        const left=petal(theta-3.1/n,size,.024)
        const right=petal(theta+3.1/n,size,.027)
        m.tri(flower,left,right,c,LEAF)
      }
    }
    if(lod!==2) {
      const top=offset(flower,0,.034,0)
      const rim=ring(offset(flower,0,.006,0),lod===0?7:4,size*.29)
      cap(m,rim,top,heart,LEAF)
    }
  }
}

// Bird of paradise. Each folded blade follows one stalk, with radial splits
// opening out towards the tip. Bright crests emerge from a blue-grey spathe.
function banana(m,lod,v) {
  const greens=[
    [0x1e654b,0x339758,0x63b94c],
    [0x236652,0x30936f,0x5ab96f],
    [0x196248,0x518f42,0x81b748]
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
    else {
      m.tri(p,root,radial(p,a,.05,0,.073),stem,LEAF)
    }
    if(lod===2) {
      const left=axis(.44,-w),right=axis(.44,w)
      m.tri(root,left,right,col,LEAF)
      m.tri(left,axis(1),right,greens[1],LEAF)
      continue
    }
    const strips=lod===0?6:3
    for(const s of [-1,1]) {
      const tint=tone(col,s<0?1.12:.9)
      const edge=(f,shift)=>{
        const radius=w*max(0,sin(Math.PI*f))**.45
        return offset(axis(f+shift,radius*s),0,-radius*.38,0)
      }
      for(let j=0;j<strips;j++) {
        const f=j/strips,g=(j+1)/strips
        const split=lod===0&&j>0&&rand()<.49
        const b=axis(f),c=axis(g)
        const outer=edge(f,split ? .064:0)
        const next=edge(g,0)
        if(j>0)m.tri(b,outer,next,tint,LEAF)
        if(j<strips-1)m.tri(b,next,c,tone(tint,1.03),LEAF)
        if(lod===0) {
          const vein=blend(greens[2],0xffed96,.26)
          m.quad(axis(f),axis(f,s*.012),axis(g,s*.008),axis(g),vein,LEAF)
        }
      }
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
      const pos=radial(upper,a,.03+j*.051,.015)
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

// Saguaros are lofted along a curved meridian. A rotating frame carries the
// flutes all the way around each elbow to its vertical tip.
function cactus(m,lod,v) {
  const green=[0x4a9764,0x378b77,0x78a248][v]
  const flower=[0xff783d,0xf74571,0xffcb5b][v]
  const height=[3.36,3.05,3.23][v]
  const width=[.246,.212,.278][v]
  const origin=[0,0,0]
  const arms=[
    [[.11,1.31,.84,2.77],[3.38,.83,.68,2.08]],
    [[-.42,.78,.62,1.67],[2.65,1.14,.86,2.66],[.83,1.65,.53,2.32]],
    [[.35,.86,.97,2.44],[3.64,1.65,.73,2.72]]
  ][v]
  for(let i=0;i<=min(arms.length,lod===2?2:3);i++) {
    const main=i===0
    const [a,y,d,top]=main?[0,0,0,height]:arms[i-1]
    const r=main?width:width*.76
    const path=main?
      [[0,-.26,1.08,0],[0,.12,1.02,0],[0,top*.47,.94,0]]:
      [[0,y,1,1.57],[d-.22,y,1,1.57],[d-.06,y+.06,1,.785],[d,y+.22,.985,0]]
    path.push([d,top-r,.9,0],[d,top-r*.28,.69,0])
    const steps=lod===0?path:lod===1?path.filter((_,j)=>j!==1):main?
      [path[0],path[path.length-1]]:
      [path[0],[d,y+.03,1,.785],path[path.length-1]]
    const n=main?[20,8,4][lod]:[14,6,3][lod]
    const rand=randomStream(919+v*389+i*101)
    const col=tone(green,rand(.91,1.08))
    const get=(step,j,scale=1)=>{
      const [x,pY,size,tilt]=step
      const t=TAU*j/n
      const radius=r*size*(lod===0&&j%2 ? .84:lod===2?1.12:1)*scale
      return radial(origin,a,x+radius*cos(t)*cos(tilt),pY-radius*cos(t)*sin(tilt),radius*sin(t))
    }
    let last
    for(let k=0;k<steps.length;k++) {
      const row=[]
      for(let j=0;j<n;j++)row.push(get(steps[k],j))
      if(last) {
        for(let j=0;j<n;j++) {
          const next=(j+1)%n
          const color=tone(col,(j%2 ? .85:1.04)*(main&&k===1&&lod!==2 ? .7:1))
          m.quad(last[j],row[j],row[next],last[next],color)
          if(lod===0 && j%2===0 && k!==steps.length-1) {
            const gap=steps[k][1]-steps[k-1][1]
            for(let u=.071;u<gap-.02;u+=.24) {
              const pointA=point(last[j],row[j],u/gap)
              const tip=radial(pointA,a+TAU*j/n,.047,.052)
              const side=radial(pointA,a+TAU*j/n,.006,-.028,.018)
              m.tri(pointA,side,tip,0xe5cc90)
            }
          }
        }
      }
      last=row
    }
    const apex=radial(origin,a,d,top)
    cap(m,last,apex,tone(col,1.08))
    if(lod<2 && i!==1) {
      const n=lod===0?5:3
      for(let j=0;j<n;j++) {
        const theta=GOLDEN*j
        const base=radial(apex,theta,r*.5,-.05)
        if(lod===0) {
          const center=offset(base,0,.052,0)
          const tips=ring(center,5,.066,j)
          const lower=offset(center,0,-.08,0)
          cap(m,tips,lower,flower,LEAF,true)
          cap(m,tips,offset(center,0,.08,0),tone(flower,1.21),LEAF)
        } else {
          m.tri(apex,base,radial(base,theta,.06,.147),flower,LEAF)
        }
      }
    }
  }
}

function rock(m,lod,v) {
  const stone=24
  const shade=[0x84716a,0xb87e58,0x646371][v]
  const warm=[0xbba797,0xd7a170,0x9796a1][v]
  const layers=lod===0?8:lod===1?4:1
  for(let j=0;j<layers;j++) {
    const rand=randomStream(374+v*92+j)
    const a=GOLDEN*j+.34*v
    const large=j===0
    const span=large?[1.34,1.46,1.24][v]:j<4?rand(.56,.81):rand(.26,.46)
    const h=large?[1.31,1.17,1.48][v]:span*rand(.55,1.14)
    const p=radial([0,0,0],a,large?0:j<4?rand(.72,1.01):rand(1.09,1.41))
    const tilt=rand(-.21,.19)
    const n=large?[9,7,6][lod]:j<4?6:5
    const base=[], ridge=[],upper=[],capRing=[]
    const col=tone(shade,rand(.88,1.06))
    for(let i=0;i<n;i++) {
      const theta=a+TAU*i/n
      const r=span*rand(.86,1.14)*(lod===2?1.062:1)
      const near=cos(theta)*r
      const depth=sin(theta)*r*.78
      base.push(offset(p,near,-h*.43,depth))
      ridge.push(offset(p,near*1.04,h*rand(.19,.42),depth*1.04))
      upper.push(offset(p,near*rand(.61,.91)+tilt*span,h*rand(.53,.87),depth*.83))
      capRing.push(offset(p,near*.45+tilt*span,h*rand(.84,.98),depth*.48))
    }
    const tip=offset(p,tilt*span,h,.06*span)
    for(let i=0;i<n;i++) {
      const k=(i+1)%n
      const face=tone(col,rand(.82,1.1))
      const top=tone(blend(col,warm,.36),rand(.93,1.09))
      if(lod===2) {
        m.quad(base[i],upper[i],upper[k],base[k],face,stone)
        m.tri(upper[i],tip,upper[k],top,stone)
        continue
      }
      m.quad(base[i],ridge[i],ridge[k],base[k],tone(face,.76),stone)
      m.tri(ridge[i],upper[i],ridge[k],face,stone)
      m.tri(ridge[k],upper[i],upper[k],tone(face,1.09),stone)
      if(lod===0 && j<4) {
        m.tri(upper[i],capRing[i],upper[k],top,stone)
        m.tri(upper[k],capRing[i],capRing[k],tone(top,.92),stone)
        m.tri(capRing[i],tip,capRing[k],top,stone)
      } else {
        m.tri(upper[i],tip,upper[k],top,stone)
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
export function plant(m,key,lod=0,variant=0) {
  if(!Object.hasOwn(makers,key))throw new RangeError('Onbekende plant: '+key)
  makers[key](m,max(0,min(2,lod|0)),abs(variant|0)%3)
  return m
}
