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

// Shared ring topology: packed normals and vertex colour keep rounded surfaces
// economical. Each vertex is written once even where two triangles meet.
function vertex(m,p,n,c,mat=LEAF,ao=1) {
  const scale=1/sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])
  return m.vert(...p,n[0]*scale,n[1]*scale,n[2]*scale,c,mat,0,0,ao)
}
function direction(a,r=1,y=0,side=0) {
  return [r*cos(a)-side*sin(a),y,r*sin(a)+side*cos(a)]
}
function join(m,a,b) {
  const n=a.length
  for(let i=0;i<n;i++) {
    const j=(i+1)%n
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

// Palm bark changes width, albedo and normal across the old frond scars.
// They are part of the continuous surface, never floating decals.
function palmTrunk(m,lod,v,fan) {
  const rand=randomStream(v+207*(1+Number(fan)))
  const height=(fan?13.85:10.85)*[1,.965,.91][v]
  const lean=(fan ? .3:1.55)*[.53,1.05,-.91][v]
  const tilt=rand(-.32,.32), sweep=fan ? .08:rand(.16,.42)
  const center=t=>[lean*t*(1.9-.94*t),t*height,t*tilt+sweep*sin(t*Math.PI)]
  const base=(fan ? .28:.213)*rand(.91,1.11)
  const radius=t=>base*(1.04-.37*t+.74*Math.exp(-32*abs(t))+.19*max(0,t-.86)*7)
  const bark=[0x967965,0x897368,0x9b775e][v]
  const n=[9,6,4][lod]
  let last
  function section(t,w,k,edge=0,phase=0) {
    const next=[], p=center(t)
    const r=radius(t)*w
    const light=k*(t<.06?.76:t>.87?.82:1)
    for(let i=0;i<n;i++) {
      const a=i*TAU/n+.16
      const ridge=sin(5*a+v+t)*.032
      const y=lod===0?.033*cos(a+phase)+.013*sin(3*a+t*31):0
      const q=radial(p,a,r*(1+ridge),y)
      const normal=direction(a,1,edge-.16*lean*(1-t)*cos(a))
      const c=tone(bark,light*(1+ridge)*rand(.93,1.06))
      next.push(vertex(m,q,normal,c,27,t<.05 ? .68:.96))
    }
    if(last)join(m,last,next)
    last=next
  }
  section(-.048,1.48,.57)
  if(lod===0) {
    section(0,1,.75,.3)
    const scars=fan?15:14
    for(let i=0;i<scars;i++) {
      const t=.027+i*.91/scars+rand(-.009,.009)
      const phase=rand(0,TAU)
      section(t,1.055,.78,-.13,phase)
      section(t+.005,1.02,1.06,.19,phase)
    }
  } else {
    for(const t of lod===1?[.037,.31,.59,.873]:[.45])section(t,1.05,.94)
  }
  section(1,1.02,.72)
  return center(1)
}

// The fronds share their nodes across LODs. A thin curving rachis supports
// wind-swept, tapering leaflets. At distance the folds merge into ribbons.
function coconut(m,lod,v) {
  const crown=palmTrunk(m,lod,v,false)
  const greens=[
    [0x39563e,0x38734d,0x639846,0x92ad4d],
    [0x335844,0x357855,0x588f4c,0x8db455],
    [0x506039,0x517641,0x739449,0xaab558]
  ][v]
  const groups=[
    // Count, reach, end rise, lift, leaflet length, divisions
    [6,3.55,-2.62,1.31,.76,12],
    [6,4.76,-.88,1.52,.83,15],
    [4,3.35,1.36,1.48,.69,11],
    [2,1.66,2.52,.61,.41,7]
  ]
  for(let tier=0;tier<groups.length;tier++) {
    const [count,span,drop,arch,width,divisions]=groups[tier]
    for(let j=0;j<count;j++) {
      const rand=randomStream(780+j+31*tier+601*v)
      const a=j*TAU/count+tier*.59+v*.19+rand(-.18,.18)
      const len=span*rand(.88,1.07), rise=drop+rand(-.37,.35)
      const lift=arch*rand(.91,1.14), w=width*rand(.91,1.1)
      const skew=rand(-.48,.46)
      const col=tone(greens[tier],rand(.85,1.08))
      const twist=rand(-.32,.29)
      const stem=(t,side=0,fall=0)=>radial(crown,a,
        len*t*(1.34-.34*t),rise*t+4*lift*t*(1-t)-fall,t*t*skew+side)
      const open=t=>w*max(0,sin(Math.PI*t))**.61
      const face=(t,side=0)=>direction(a,-(rise+4*lift*(1-2*t))/len,1,side)
      const shoot=(t,s,edge)=>{
        const lift=.48+.32*t+s*twist
        return stem(t,s*edge,edge*lift)
      }
      const root=vertex(m,crown,face(0),tone(col,.55),LEAF,.52)
      const tip=vertex(m,stem(1),face(1),blend(col,0xc6bb65,.37))
      if(lod===2) {
        const p=vertex(m,shoot(.4,-1,w*.94),face(.4,-.54),col)
        const q=vertex(m,shoot(.48,1,w*.97),face(.48,.54),tone(col,1.09))
        m.index(root,p,q).index(p,tip,q)
        continue
      }
      let l=root,r=root
      const steps=lod===0?divisions:tier<3?5:3
      for(let i=1;i<=steps;i++) {
        const t=i/steps,u=(i-1)/steps
        const hue=blend(col,0xbbbd64,t*.24)
        const c=tone(hue,.68+.46*sin(2.42*t))
        const size=open(t)
        const inner=lod===0?size*rand(.136,.22):size*.74
        const p=i===steps?tip:vertex(m,shoot(t,-1,inner),face(t,-.5),tone(c,.94))
        const q=i===steps?tip:vertex(m,shoot(t,1,inner),face(t,.5),tone(c,1.08))
        if(i>1)m.index(l,p,r)
        if(i<steps)m.index(r,p,q)
        for(const s of [-1,1]) {
          if(lod===1 && (i<=1||i>=steps))continue
          const a0=s<0?l:r,a1=s<0?p:q
          const f=(t+u)*.5
          const length=open(f)*rand(.84,1.08)
          const rake=min(.96,f+(.077+rand(.02,.091))*sin(Math.PI*f))
          const tint=tone(c,rand(.88,1.14))
          const end=stem(rake,s*length,length*(rand(.45,.86)+s*twist))
          const edge=vertex(m,end,face(rake,s*1.04),blend(tint,0xdbc266,.18))
          if(lod===0) {
            const knee=stem(mix(u,rake,.45),s*length*.72,length*(.26+s*twist*.5))
            const curve=vertex(m,knee,face(f,s*.7),tint)
            m.index(a0,curve,a1).index(curve,edge,a1)
          } else m.index(a0,edge,a1)
        }
        l=p;r=q
      }
    }
  }
  skirt(m,lod,v,crown,false)
}

function fanPalm(m,lod,v) {
  const crown=palmTrunk(m,lod,v,true)
  const greens=[
    [0x315e45,0x477f4d,0x719b52],
    [0x305e4d,0x468356,0x70a059],
    [0x485d3e,0x657d49,0x90a255]
  ][v]
  for(let i=0;i<22;i++) {
    const tier=i<9?0:i<17?1:2
    const rand=randomStream(3157+v*173+i)
    const a=GOLDEN*i+v*.42+rand(-.09,.09)
    const elev=-.58+1.96*i/21+rand(-.14,.12)
    const stemLen=rand(.83,1.42),leafLen=rand(1.42,1.87)
    const base=radial(crown,a,stemLen*cos(elev),stemLen*sin(elev))
    const col=tone(greens[tier],rand(.87,1.08))
    const pitch=elev-.85+.93*i/21+rand(-.14,.26)
    const roll=rand(-.48,.49)
    const ray=(t,r,bend)=>{
      const theta=t*1.3, d=cos(theta)*r*leafLen
      const side=sin(theta)*r*leafLen
      return radial(base,a,cos(pitch)*d,sin(pitch)*d-.24*r*r-bend+roll*side,side*.8)
    }
    const face=(t,r)=>direction(a,-sin(pitch)+r*.53,cos(pitch),t*.71-roll)
    const root=vertex(m,crown,face(0,0),tone(col,.43),LEAF,.58)
    if(lod===2) {
      const left=vertex(m,ray(-.71,.96,.08),face(-.71,.84),col)
      const right=vertex(m,ray(.71,.96,.08),face(.71,.84),col)
      const tip=vertex(m,ray(0,1.04,.28),face(0,1),tone(col,1.17))
      m.index(root,left,right).index(left,tip,right)
      continue
    }
    const joint=vertex(m,base,face(0,0),tone(col,.72),LEAF,.77)
    const spine=vertex(m,radial(crown,a,0,.03,.17),face(0,0),tone(col,.87))
    m.index(root,spine,joint)
    if(lod===0) {
      const heel=vertex(m,offset(crown,0,.19,0),face(0,0),tone(col,.65))
      m.index(root,heel,joint)
    }
    const ribs=lod===0?11:4
    let l
    for(let k=0;k<=ribs;k++) {
      const t=k*2/ribs-1
      const r=rand(.51,.68)+(lod===1?.12:0)
      const right=vertex(m,ray(t,r,.04),face(t,r),tone(col,rand(.78,.97)))
      if(k>0) {
        const mid=t-1/ribs
        const tip=vertex(m,ray(mid,rand(.93,1.1),rand(.18,.37)),face(mid,1),blend(col,0xb8b767,.3))
        if(lod===0) {
          const crease=vertex(m,ray(mid,.74,-.034),face(mid,.7),tone(col,rand(1.03,1.23)))
          m.index(joint,l,crease).index(joint,crease,right)
          m.index(l,tip,crease).index(crease,tip,right)
        } else m.index(joint,l,right).index(l,tip,right)
      }
      l=right
    }
  }
  skirt(m,lod,v,crown,true)
}

// A tapered crown and trailing, drying sheaths at the base of the live fronds.
function skirt(m,lod,v,crown,fan) {
  const n=[10,6,4][lod],r=fan?.89:.39
  const shoulder=offset(crown,0,-r*.51,0)
  const collar=[]
  const green=0x5c6e38,wood=0x785538
  const rand=randomStream(2391+v)
  for(let i=0;i<n;i++) {
    const a=TAU*i/n
    collar.push(vertex(m,radial(shoulder,a,r),direction(a),tone(wood,rand(.62,1))))
  }
  seal(m,collar,vertex(m,offset(crown,0,r*(fan?1.8:1.27),0),[0,1,0],green))
  seal(m,collar,vertex(m,offset(crown,0,-2.42*r,0),[0,-1,0],tone(wood,.63)),true)
  if(lod===2)return
  const count=fan?18:8
  for(let i=0;i<count;i++) {
    const a=GOLDEN*i
    const top=radial(crown,a,r*.54,-.05)
    const outer=radial(crown,a,r*rand(1.11,1.44),r*rand(-.87,-.57))
    const end=radial(outer,a,r*rand(-.44,.15),r*rand(-2.08,-1.23))
    const col=tone(0xa97b4c,rand(.69,1.09))
    const left=vertex(m,radial(outer,a,(lod===1?-.68:-.2)*r,0,-r*.31),direction(a,1,0,-.7),col)
    const right=vertex(m,radial(outer,a,-.2*r,0,r*.31),direction(a,1,0,.7),tone(col,.8))
    const tip=vertex(m,end,direction(a,1,-.41),tone(col,.61))
    if(lod===1)m.index(left,tip,right)
    else {
      const base=vertex(m,top,direction(a,1,.68),tone(col,.73))
      const ridge=vertex(m,outer,direction(a),tone(col,1.17))
      m.index(base,left,ridge).index(base,ridge,right)
      m.index(left,tip,ridge).index(ridge,tip,right)
    }
  }
  if(!fan&&lod===0)for(let i=0;i<4;i++) {
    const p=radial(shoulder,i*GOLDEN,.36,rand(-.26,-.04))
    m.ellipsoid(p,[.145,.19,.145],5,3,tone(0xa39941,rand(.74,1.05)),LEAF)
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
      const normal=direction(a,1,y<.5?.24:.08,k*.19)
      const q=radial(pivot(y),a,r*(1+k*.12))
      const color=tone(bark,(.91+.14*k)*rand(.91,1.08)*(y<.38?.72:1))
      row.push(vertex(m,q,normal,color,27,y<=.26?.68:.96))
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
    const i0=vertex(m,inside,direction(a),bark,27)
    const i1=vertex(m,knee,direction(a,.53,1),tone(bark,.85),27)
    const i2=vertex(m,toe,direction(a,.5,1),tone(bark,.49),27)
    const iL=vertex(m,l,direction(a,.68,.32,-1),tone(bark,.68),27)
    const iR=vertex(m,r,direction(a,.68,.32,1),tone(bark,.68),27)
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
      row.push(vertex(m,q,norm,tone(bark,.82-.23*t+.12*sin(b)),27,.81))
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
  const layers=lod===2?5:9
  const n=lod===2?5:6
  let last
  for(let i=0;i<layers;i++) {
    const t=i/layers
    const radius=outer(t)
    const y=mix(low,height,t)
    const phase=i*GOLDEN+v*.93
    const core=blend(dark,light,t*.64)
    const row=[]
    for(let j=0;j<n;j++) {
      const rand=randomStream(i*37+j+v*153+39)
      const a=phase+TAU*j/n+rand(-.16,.16)
      const reach=radius*rand(.83,1.08)
      const shift=rand(-.59,.48)*(1-.66*t)
      const tint=tone(blend(core,light,.41),rand(.82,1.12))
      const q=pivot(y+shift)
      const r=reach*(lod===2?1.035:.7)
      const node=radial(q,a,r,rand(-.24,.32))
      const col=lod===2?blend(core,tint,.62):core
      row.push(vertex(m,node,direction(a,1,.48),col,LEAF,.73+.2*t))
      if(lod===2||j>=n-Math.floor(t*2.7))continue
      const root=pivot(min(height,y+shift+1.93-t*.79))
      const side=rand(-.11,.12)
      const width=reach*rand(.28,.44)+.13
      const tip=radial(q,a,reach,rand(-.04,.39),side)
      const ridge=radial(q,a,reach*.64,.91-.41*t,side*.73)
      const normal=(s=0)=>direction(a,.54,.85,s)
      const i0=vertex(m,root,normal(),tone(core,.69),LEAF,.63)
      const i1=vertex(m,ridge,normal(),tint)
      const end=vertex(m,tip,normal(),blend(tint,light,.46))
      if(i<2&&lod===0) {
        const joint=radial(q,a,reach*.52,.51)
        limb(m,[pivot(y+shift+.42),joint],a,.066,bark,3)
      }
      for(const sign of [-1,1]) {
        const branch=(f,h,w)=>radial(q,a,reach*f,h,side*f+sign*width*w)
        const elbow=branch(.56,.15,.86)
        const c0=tone(tint,rand(.69,.88))
        const wing=vertex(m,elbow,normal(sign*.76),c0)
        m.index(i0,wing,i1)
        if(lod===1) {
          m.index(i1,wing,end)
          continue
        }
        const outer=vertex(m,branch(.86,.06,.52),normal(sign*.57),tint)
        m.index(wing,outer,i1).index(i1,outer,end)
        const rootlet=vertex(m,branch(.31,.43,.65),normal(sign),tone(core,.78),LEAF,.74)
        m.index(i0,rootlet,wing)
        let prev=rootlet
        for(let k=0;k<3;k++) {
          const f=.55+.19*k
          const d=[1.11,1.02,.58][k]
          const h=rand(-.29,.17)-k*.085
          const child=vertex(m,branch(f+.09,h,d),normal(sign*.82),blend(c0,tint,.61))
          const turn=vertex(m,branch(f,.26-t*.3,d*.93),normal(sign*.56),tone(tint,1.12))
          const next=[wing,outer,end][k]
          m.index(prev,turn,next).index(turn,child,next)
          prev=next
        }
        const low=vertex(m,branch(.79,-.23,.42),normal(sign),tone(core,.86))
        m.index(wing,outer,low).index(outer,end,low)
        m.index(i1,low,wing)
      }
    }
    // Neighbouring whorls are re-indexed before joining to avoid twisting.
    const delta=Math.round(phase*n/TAU)%n
    const aligned=row.slice(n-delta).concat(row.slice(0,n-delta))
    if(last)join(m,last,aligned)
    else seal(m,aligned,vertex(m,pivot(y-.55),[0,-1,0],dark,LEAF,.52),true)
    last=aligned
  }
  seal(m,last,vertex(m,pivot(height),[0,1,0],light))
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
      const a=TAU*j/n-i*.27
      const q=radial(p,a,r*rand(.88,1.12),rand(-.18,.18))
      const face=direction(a,1,t-.29)
      const c=tone(col,rand(.82,1.17))
      const node=vertex(m,q,face,c,LEAF,.78+.19*t)
      row.push(node)
      if(lod===2||i===layers-1)continue
      const goal=min(.986,t+rand(.086,.21))
      const top=radial(pole(goal),a,outer(goal)*rand(.91,1.08))
      const mid=radial(point(q,top,.49),a,.31)
      const tint=blend(c,light,.53)
      const tip=vertex(m,top,direction(a,1,.48),tint)
      if(lod===1) {
        const side=vertex(m,radial(mid,a,-.11,0,.39),direction(a,.82,.16,.53),c)
        m.index(node,tip,side)
        continue
      }
      const ridge=vertex(m,mid,face,tone(tint,1.11))
      for(const sign of [-1,1]) {
        const s=vertex(m,radial(mid,a,-.22,-.11,.37*sign),direction(a,.81,.24,sign),c)
        m.index(node,ridge,s).index(s,ridge,tip)
        const limb=radial(mid,a,.09,rand(.16,.41),.23*sign)
        const shoulder=vertex(m,limb,direction(a,.86,.27,.54*sign),tone(tint,1.14))
        m.index(s,ridge,shoulder).index(s,shoulder,tip)
        const leaf=vertex(m,radial(mid,a,.14,.12,.43*sign),direction(a,.75,.19,sign),tint)
        m.index(s,shoulder,leaf)
      }
    }
    if(last)join(m,last,row)
    else seal(m,row,vertex(m,pivot(bottom-.27),[0,-1,0],dark,LEAF,.61),true)
    last=row
  }
  seal(m,last,vertex(m,pole(1),[0,1,0],light))
}

// A curved kite with a dark base, two differently oriented flanks and a
// translucent-looking tip. Sprays share the actual surface vertex of a crown.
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

// Five cupped petals around a golden centre. Small four-vertex clusters
// occupy the same attachment points when individual petals are sub-pixel.
function corolla(m,p,a,size,col,lod) {
  const face=direction(a,.72,1)
  const hub=vertex(m,p,face,lod===0?0xffbe53:tone(col,.93))
  const petal=(t,r,bend)=>{
    const x=r*cos(t),z=r*sin(t)
    return radial(p,a,(x*.8+.6*bend)*size,(bend*.8-.6*x)*size,z*size)
  }
  const n=lod===0?5:3
  for(let i=0;i<n;i++) {
    const t=i*TAU/n
    const l=vertex(m,petal(t-2.7/n,.85,.39),face,tone(col,1.08))
    const r=vertex(m,petal(t+2.7/n,.83,.44),face,tone(col,.81))
    m.index(hub,l,r)
    if(lod===0) {
      const tip=vertex(m,petal(t,1.12,.47),direction(a,.4,1,-sin(t)*.32),blend(col,0xffdbcd,.31))
      m.index(l,tip,r)
    }
  }
}

// Overlapping crowns use offset rings. Their normals describe the volume,
// while scalloped edges and leaf sprays break up the silhouette.
function clump(m,p,w,h,d,dark,light,seed,n,layers,angle,leaves,buds,ground=false,limit=Infinity) {
  const rand=randomStream(seed),detail=randomStream(seed+4129)
  const phase=rand(0,TAU)
  const bottom=offset(p,0,-h*(ground?1.42:.89),0)
  const base=vertex(m,bottom,[0,-1,0],tone(dark,.73),LEAF,.52)
  let last
  for(let k=0;k<layers;k++) {
    const t=(k+1)/(layers+1)
    const row=[]
    for(let i=0;i<n;i++) {
      const a=i*TAU/n+phase-k*Math.PI/n+rand(-.081,.081)
      const u=Math.PI*t
      const r=sin(u)**.86*rand(.91,1.08)
      let y=-cos(u)+rand(-.094,.088)
      if(ground&&k===0)y=min(y,-p[1]/h-.31)
      const q=offset(p,cos(a)*r*w,y*h,sin(a)*r*d)
      const normal=direction(a,r,y*.75,rand(-.23,.23))
      const mixLight=clamp(.45+.46*y+rand(-.19,.15))
      const c=tone(blend(dark,light,mixLight),rand(.84,1.13))
      const idx=vertex(m,q,normal,c,LEAF,.56+.42*mixLight)
      row.push(idx)
      if(!leaves&&!buds)continue
      const visible=cos(a-angle)
      if(visible<-.26&&y<.49||ground&&k===0)continue
      const scale=min(w,h,d)
      if(leaves) {
        const green=blend(c,light,.57)
        for(let j=0;j<leaves;j++) {
          const theta=a+detail(-.45,.45)+(j%2?-.81:.84)
          const length=scale*detail(.21,.41)
          const lift=min(limit-q[1]-.015,scale*detail(-.24,.4)+y*.104)
          const width=scale*detail(.081,.16)
          leaflet(m,idx,q,theta,length,lift,width,tone(green,detail(.81,1.22)),detail(-.79,.81))
        }
      }
      if(buds&&k===layers-1&&visible>-.24&&i%2===0) {
        corolla(m,q,a,scale*(leaves?.18:.23),tone(buds,detail(.9,1.13)),leaves?0:1)
      }
    }
    if(!last)seal(m,row,base,true)
    else join(m,last,row)
    last=row
  }
  const head=offset(p,rand(-.21,.21)*w,h,rand(-.21,.21)*d)
  const tip=vertex(m,head,[0,1,0],light)
  seal(m,last,tip)
  if(leaves) {
    for(let j=0;j<3;j++) {
      const a=j*GOLDEN+phase
      leaflet(m,tip,head,a,w*.27,min(h*detail(-.09,.12),limit-head[1]),w*.1,light,detail(-.65,.71))
    }
  }
}

function shrub(m,lod,v,flowering=false) {
  const scale=flowering ? .83:.97
  const dark=[0x224734,0x354727,0x244a40][v]
  const light=[0x73a44e,0x8caa4a,0x58996a][v]
  const flower=flowering?[0xe94261,0xff8d49,0xc66fe4][v]:0
  const rand=randomStream(948+v)
  if(lod===2) {
    // At street distance keep an uneven multi-peaked hedge and a dark skirt
    // extending into the soil even on curbs, instead of a floating polygon.
    const n=7,bottom=[],rim=[],tops=[]
    const foot=vertex(m,[0,-.48,0],[0,-1,0],dark,LEAF,.45)
    const head=vertex(m,[.11,1.35*scale,.04],[0,1,0],light)
    for(let i=0;i<n;i++) {
      const a=i*TAU/n+v
      const r=rand(1.09,1.38)
      const low=radial([0,-.26,0],a,r*.92)
      const side=radial([0,scale*rand(.37,.73),0],a,r)
      const top=radial([0,scale*rand(.75,1.25),0],a+.28,r*rand(.51,.89))
      const tint=blend(dark,light,rand(.21,.56))
      const col=flower&&i%3===0?blend(light,flower,.49):tone(light,rand(.78,1.09))
      bottom.push(vertex(m,low,direction(a,1,-.51),tone(dark,.68),LEAF,.54))
      rim.push(vertex(m,side,direction(a),tint,LEAF,.78))
      tops.push(vertex(m,top,direction(a,.57,.84),col))
      if(i%2===0) {
        const tip=radial(side,a,.19,.15,.13)
        m.index(rim[i],tops[i],vertex(m,tip,direction(a,.96,.46),col))
      }
    }
    seal(m,bottom,foot,true)
    join(m,bottom,rim)
    join(m,rim,tops)
    seal(m,tops,head)
    return
  }
  for(let i=0;i<7;i++) {
    const a=GOLDEN*i
    const y=scale*(i===0 ? .73:rand(.31,.65))
    const r=i===0?0:rand(.58,.87)
    const p=radial([0,y,0],a,r)
    const w=rand(.53,.71)
    const h=scale*rand(.55,.74)
    const c=tone(light,rand(.84,1.07))
    const shade=blend(dark,c,i===0?.34:.01)
    const seed=5382+v*87+i
    clump(m,p,w,h,w*.92,shade,c,seed,lod===0?7:4,lod===0?4:3,a,lod===0?2:0,flower,i>0,1.49*scale)
  }
}


function broadleaf(m,lod,v,flowering=false) {
  const scale=flowering ? .78:1
  const bark=[0x715048,0x806253,0x725244][v]
  const dark=[0x224e39,0x2d5539,0x295344][v]
  const light=[0x799747,0x96a549,0x5d9866][v]
  const flowers=flowering?[0xf27382,0xb378e3,0xff9f55][v]:0
  const tint=flowers||light
  const lean=[.61,-.37,.2][v]
  const pivot=y=>[lean*y*y*.026/scale,y,-.145*sin(y*.96)]
  const treeBase=[5.55,5.25,5.68][v]*scale
  const low=treeBase-.71*scale
  const high=treeBase+1.9*scale
  timber(m,lod,pivot,treeBase,.38*scale,bark,v)
  if(lod===2) {
    const shade=flowering?blend(dark,tint,.37):dark
    clump(m,pivot(treeBase+.49*scale),4.56*scale,2.95*scale,4.23*scale,shade,tint,v+421,9,3,0,0,0)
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
    const w=scale*main(1.46,2.1),h=main(1.2,1.74)*scale,d=w*main(.81,1.07)
    const k=axis ? .83:main(.27,.58)+i*.034
    const local=randomStream(753*v+i+42)
    const shade=blend(dark,tint,(flowering?.27:.02)+.26*k)
    const sun=blend(dark,tint,(flowering?.76:.59)+.31*k)
    const seed=233+v*153+i*51
    if(!axis) {
      const fork=radial(point(start,elbow,.47),a,-.27*scale,.19*scale,.18*scale)
      const path=lod===0?[start,fork,elbow,top]:[start,top]
      limb(m,path,a,scale*(.218-.01*i),bark,lod===0?5:3)
    }
    const size=lod===0?1:1.16
    clump(m,top,w*size,h,d*size,shade,sun,seed,lod===0?8:4,3,a,lod===0?2:0,lod===0?flowers:0)
    if(lod===1)continue
    for(const s of [-1,1]) {
      const tip=radial(top,a,local(-.37,.43)*w,local(-.53,.57)*h,w*s*.86)
      const radius=w*local(.45,.71)
      const hue=tone(sun,local(.79,1.13))
      const outside=a+s*1.14
      clump(m,tip,radius,h*.72,radius*.85,shade,hue,seed+s,4,2,outside,0,0)
      if(!axis)limb(m,[point(elbow,top,.26),tip],outside,.086*scale,bark,3)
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
