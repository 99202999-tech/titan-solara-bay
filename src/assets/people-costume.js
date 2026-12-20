// Solara Bay, late summer 1989. Patterns are cut on the actual curved panels
// so the coloured piping, transfers and pockets stay sewn to the garment.
import {lerp,clamp,shade} from '../core/math.js'
import {loft,smooth,surface,sides,tri,quad,sweep,dot,ink,cream,chrome,black,cloth,dye,white} from './people-form.js'

import {accessories} from './people-accessories.js'

const {sin,cos,abs,PI}=Math
const trainer=s=>s.role==='runner'
const holiday=s=>s.role==='tourist'
const shorts=s=>trainer(s)||holiday(s)
const shortSleeve=s=>shorts(s)||s.role==='patrol'||s.role==='casual'
const shell=[
  [0,-1],[.53,-.90],[.901,-.592],[1,.018],[.902,.657],[.523,.936],
  [0,1],[-.523,.936],[-.902,.657],[-1,.018],[-.901,-.592],[-.53,-.90]
]

// Find the front (side -1) or back (+1) of an interpolated garment section.
// Vertices interpolate on the edges, including through z-offsets at the waist.
function tailor(rows){
  const n=rows[0].length
  function at(x,y,side=-1,pad=1.9){
    let i=1
    while(i<rows.length-1&&rows[i][0][1]<y)i++
    const a=rows[i-1],b=rows[i],u=clamp((y-a[0][1])/(b[0][1]-a[0][1]))
    // Match the exact diagonal used by surface(), including where one
    // corner lies on a different fabric section. Linear interpolation of
    // radii alone leaves triangular holes on fitted shirts.
    const start=side===-1?-n/4:n/4
    for(let k=0;k<n/2;k++){
      const j=(start+k+n)%n,t=(j+1)%n
      const x0=lerp(a[j][0],b[j][0],u),x1=lerp(a[t][0],b[t][0],u)
      if((x-x1)*side<0&&k<n/2-1)continue
      const mid=lerp(a[j][0],b[t][0],u),zMid=lerp(a[j][2],b[t][2],u)
      const left=(x-mid)*side>0
      const p=left?x0:x1,q=left?j:t
      const z=lerp(zMid,lerp(a[q][2],b[q][2],u),clamp((x-mid)/(p-mid||1)))
      return [x,y,z+side*pad]
    }
  }
  at.levels=rows.map(r=>r[0][1])
  return at
}

function panel(m,at,lines,c,k=cloth,n=2,side=-1,pad=2.2){
  const rows=[]
  for(let i=0;i<lines.length;i++){
    const [y,left,right]=lines[i]
    const strip=(h,a,b)=>Array.from({length:n+1},(_,j)=>at(lerp(a,b,j/n),h,side,pad))
    if(i>0){
      const [prev,l,r]=lines[i-1]
      for(const h of at.levels){
        if(h<=prev||h>=y)continue
        const t=(h-prev)/(y-prev)
        rows.push(strip(h,lerp(l,left,t),lerp(r,right,t)))
      }
    }
    rows.push(strip(y,left,right))
  }
  if((lines[0][2]-lines[0][1])*side>0)rows.reverse()
  surface(m,rows,c,k)
}

function emblem(m,s,at){
  // Horizon Courier • a sun above three winged speed lines and a T.
  const v=(x,y)=>at(x,y,1,3.8)
  const base=v(0,387),c=s.trim
  for(let i=0;i<10;i++){
    const a=PI*i/10,b=PI*(i+1)/10
    tri(m,base,v(61*cos(a),387+54*sin(a)),v(61*cos(b),387+54*sin(b)),c)
  }
  for(const d of sides){
    for(let i=0;i<3;i++){
      const left=21*d,right=(118-16*i)*d,mid=(right+left)*.5
      const y=370-24*i
      const a=v(left,y),b=v(mid,y+9.5),e=v(mid,y-3.5)
      quad(m,a,b,e,v(left,y-14),c)
      quad(m,b,v(right,y+19),v(right-10*d,y+4),e,c)
    }
  }
  quad(m,v(-15,372),v(15,372),v(15,310),v(-15,310),s.flash)
  tri(m,v(-15,310),v(15,310),v(0,294),s.flash)
}

function sportsJacket(m,s,at,sections,film){
  const double=s.cut==='bob'
  // Metal pull, contrast piping, diagonal pocket openings, race insignia.
  for(const [w,c,mat,pad] of [[8,ink,cloth,2],[1.8,chrome,2,2.7]]){
    panel(m,at,sections.slice(1).map(([y])=>[y,-w,w]),c,mat,1,-1,pad)
  }
  const pull=at(0,530,-1,8)
  dot(m,pull,[7,14,4],chrome,2,5,3)
  dot(m,[0,pull[1]-14,pull[2]-5],[8.5,7,5],s.flash,cloth,5,2)
  for(const d of sides){
    const l=79*d,r=128*d,p=(l+r)/2
    panel(m,at,[[166,l-6,l+6],[214,p-6,p+6],[263,r-6,r+6]],ink,cloth,1)
    if(double){
      panel(m,at,[[439,37*d,69*d],[480,40*d,73*d],[529,43*d,77*d],[561,45*d,78*d]],
        s.trim,cloth,1,-1,3)
      panel(m,at,[[439,79*d,91*d],[480,83*d,95*d],[529,87*d,99*d],[561,88*d,100*d]],
        s.flash,cloth,1,-1,4.2)
    }
  }
  if(!double){
    panel(m,at,[[417,-94,-57],[428,-108,-48],[440,-109,-48]],s.trim,cloth,2,-1,2.7)
    panel(m,at,[[421,-93,-58],[426,-101,-53]],s.flash,cloth,1,-1,3.8)
  }
  const edge=s.female?87:93
  loft(m,film?24:12,[[564,edge-4,75,-3],[594,edge+3,84,-1],[607,edge+5,84,-1],
    [614,edge+4,83,-1,s.trim],[620,edge,81,0]],ink,cloth,2)
  emblem(m,s,at)
}

function civilian(m,s,at,film){
  const role=s.role
  if(role==='office'){
    // A linen shirt, tapered lapels and either a silk scarf or a tie.
    panel(m,at,[[326,-7,7],[417,-49,49],[480,-69,69],[561,-85,85],[584,-68,68]],s.trim,cloth,4)
    for(const d of sides){
      panel(m,at,[[337,6*d,9*d],[417,36*d,65*d],[480,57*d,114*d],
        [492,62*d,88*d],[513,68*d,126*d],[562,71*d,86*d]],
        shade(s.denim,1.33),cloth,3,-1,6.1)
      panel(m,at,[[471,37*d,39*d],[535,17*d,74*d],[568,31*d,64*d]],cream,cloth,2,-1,8)
    }
    if(s.female)panel(m,at,[[421,-8,13],[464,-17,18],[508,-48,32],[539,-64,51]],s.flash,cloth,3,-1,5.5)
    else panel(m,at,[[341,-1,1],[368,-23,23],[418,-19,19],[485,-10,10],[526,-23,23]],s.flash,cloth,1,-1,6)
    panel(m,at,[[405,-141,-90],[422,-141,-90]],s.denim,cloth,2,-1,5)
    panel(m,at,[[419,-135,-94],[429,-121,-96]],s.trim,cloth,2,-1,6.1)
  }else if(role==='worker'){
    for(const d of sides){
      panel(m,at,[[216,-146,146],[250,-145,145]],s.flash,cloth,10,d,3.8)
      for(const k of sides)panel(m,at,[[254,78*k,116*k],[335,82*k,120*k],[409,85*k,123*k],
        [483,91*k,129*k],[558,89*k,124*k]],s.trim,cloth,2,d)
    }
    panel(m,at,[[101,-11,11],[250,-13,13],[407,-13,13],[550,-13,13]],ink,10,1)
  }else if(role==='patrol'){
    for(const d of sides){
      panel(m,at,[[350,54*d,121*d],[423,55*d,121*d]],0x243b62,cloth,2)
      panel(m,at,[[409,55*d,122*d],[427,55*d,122*d]],s.flash,cloth,2,-1,4)
    }
    dot(m,at(-91,463,-1,4),[19,23,6],s.trim,2,7)
    panel(m,at,[[351,-123,123],[407,-126,126]],ink,cloth,5,1,4)
    for(let i=-2;i<=2;i++)panel(m,at,[[366,36*i-9,36*i+9],[396,36*i-9,36*i+9]],s.trim,cloth,1,1,6)
  }else if(holiday(s)||role==='casual'&&!s.female){
    panel(m,at,[[392,-2,2],[480,-47,47],[529,-67,67],[581,-74,74]],cream,cloth,4)
    for(const d of sides){
      panel(m,at,[[457,68*d,70*d],[505,34*d,104*d],[564,42*d,87*d],[583,47*d,75*d]],s.trim,cloth,2,-1,6)
    }
    for(const y of [159,222,285,348])dot(m,at(0,y,-1,4),[5.5,5.5,3],s.trim,0,4,2)
    if(holiday(s)){
      for(const side of sides)for(const d of sides)for(let i=0;i<4;i++){
        const x=d*(65+37*(i%2)),y=182+69*i
        const base=at(x,y,side,4)
        for(let j=0;j<5;j++){
          const a=j*1.257+d*.43
          tri(m,base,at(x+18*cos(a),y+18*sin(a),side,4),
            at(x+16*cos(a+.94),y+16*sin(a+.94),side,4),i%2?s.trim:s.flash)
        }
      }
    }
  }else{
    for(const side of sides){
      panel(m,at,[[383,-136,136],[416,-138,138]],s.trim,cloth,10,side,3.8)
      panel(m,at,[[424,-138,138],[435,-139,139]],s.flash,cloth,10,side,3.8)
    }
    loft(m,film?24:12,[[548,72,69],[586,81,72],[597,77,69]],s.trim,cloth,2)
  }
}

// Round the shoulder without moving the original stripes and seams.
// Extra sections inherit the fabric on the upper edge of each interval.
function rounded(sections,from=-Infinity){
  const curve=smooth(sections.map(([y,w,r,z=0,c,k,x=0])=>[y,w,r,z,x]),false,5)
  const out=[]
  for(let i=0;i<sections.length;i++){
    const row=sections[i]
    if(i>0&&row[0]>from){
      const [y,w,r,z,x]=curve[i*2-1]
      out.push([y,w,r,z,row[4],row[5],x,((row[7]??1)+(sections[i-1][7]??1))*.5])
    }
    out.push(row)
  }
  return out
}

// Keep the level of each pattern section fixed. All sewn-on panels can
// then reuse the deformed cloth, including the small folds near the underarm.
function drape(p,u,v){
  const y=p[1],waist=clamp(1-abs(y-227)/133),sleeve=clamp(1-abs(y-455)/117)
  const amount=clamp((abs(u)-.12)/.51)
  const fold=waist*(2.5*sin(18.9*u+y/91)+1.2*sin(36.76*u-y/47))+
    sleeve*(3.48*cos(21.3*u-y/63)+1.73*cos(42.4*u+y/24))
  p[2]+=v*fold*amount
  p[4]*=clamp(1+.024*fold*amount)
}

export function jacket(m,s,slot=-1){
  const film=slot>=0
  const f=s.female,h=s.hero,sport=trainer(s)
  const w=(f?.908:1)*(sport?.953:1),v=f?136:151
  const trim=h&&s.cut!=='bob',band=h&&s.cut==='fade'?ink:s.trim
  const rim=h?ink:white,rimMat=h?cloth:dye
  const fit=h?11:holiday(s)?7:sport?-7:0
  const hem=f&&h?90:64
  const sections=[
    [10,v-8,90,2,ink,cloth,0,.7],
    [hem,v+4,102,3,ink,cloth,0,.73],
    [hem+9,v+6,106,2,rim,rimMat,0,.82],
    [hem+15,v+7,107,2,h?s.trim:white,h?cloth:dye],
    [hem+34,v+10,107,1,rim,rimMat],
    [142,v+7+fit,107+fit*.6],
    [179,v+4+fit,102+fit*.68],
    [261,v+4+fit,101+fit*.6,-1],
    [334,178*w+fit,f?118:112,-3],
    [377,193*w+fit,f?130:119,f?-11:-6],
    [417,197*w+fit,f?135:123,f?-12:-8],
    [452,196*w+fit,f?131:122,-6],
    [461,196*w+fit,126,-5,trim?s.flash:white,trim?cloth:dye],
    [480,195*w+fit,121,-2],
    [529,202*w+fit,105,1,trim?s.trim:white,trim?cloth:dye],
    [561,194*w+fit*.73,91,2,h&&s.cut==='fade'?band:white,h&&s.cut==='fade'?cloth:dye],
    [581,141*w,78,3],[596,75,63,0]
  ]
  // Shorter patterns omit the extra ribbing sections at the waist.
  if(!h)sections.splice(2,2)
  if(!trim)sections.splice(sections.findIndex(row=>row[0]===461),1)
  const fitRows=film?rounded(sections,529):sections
  const rows=loft(m,film?smooth(shell,true,2):shell,fitRows,white,dye,2,film?drape:null)
  const at=tailor(rows)
  const r=f?53:59
  loft(m,film?24:12,[[536,r+16,r+13,6],[586,r+3,r+5,1],[630,r-4,r-3,-8,undefined,0,0,.88],
    [667,r,r+2,-12,undefined,0,0,.76],[704,r+1,r+6,-9,undefined,0,0,.72]],
    s.skin,0,0,film?(p,x,z)=>{
      const h=(p[1]-598)*.01
      const tendon=Math.exp(-((abs(x)-.29-.53*h)**2)*26)
      if(z<0)p[2]-=tendon*3.47
      p[3]=shade(s.skin,.938+.067*tendon-.038*h)
    }:null)
  if(h)sportsJacket(m,s,at,sections,film)
  else civilian(m,s,at,film)
  if(film)accessories(m,s,slot,at,panel)
}

export function hips(m,s){
  const w=s.female?179:182
  const kit=s.hero||s.role==='patrol'
  // The waistband tapers under the shirt like a fitted pair of trousers.
  // Leave clearance for counter-rotation during a stride. A cylinder with
  // a constant waist lets the two moving hems cut through one another.
  const waist=s.female?129:143
  loft(m,10,[[-68,103,76,15,s.denim,cloth,0,.89],[-37,w-12,99,10],[-8,w,115,8],
    [24,w-4,115,6],[45,w-18,104,4],[67,waist,80,2],[80,waist-19,71]],s.denim,cloth,3)
  if(!kit)return
  loft(m,10,[[22,w,119,5],[54,w-21,113,3]],ink,10,0)
  quad(m,[-28,23,-117],[28,23,-117],[29,55,-113],[-29,55,-113],chrome,2)
  quad(m,[-19,29,-118],[19,29,-118],[20,49,-115],[-20,49,-115],ink,10)
  // Soft dispatch bag with rounded gussets. One narrow contrast zipper.
  loft(m,8,[[-31,54,18,118,ink,10,53],[-16,77,30,123,ink,10,56],
    [39,78,34,124,0x354158,cloth,57],[46,77,34,124,s.flash,cloth,57],
    [66,67,23,115,ink,10,56]],ink,10,3)
}


export function upperArm(m,s,d,film=false){
  const r=s.female?.905:1
  const bare=shortSleeve(s),vest=trainer(s)
  const stripe=s.hero||s.role==='worker',c=bare?s.skin:white,k=bare?0:dye
  const sections=[
    [-339,27,30,1,c,k,0,.84],[-311,50*r,53*r,2],
    [-211,59*r,65*r,2],
    [-177,68*r,71*r],[-163,69*r,72*r,0,stripe?s.flash:c,stripe?cloth:k],
    [-140,69*r,72*r],[-84,73*r,76*r,1,stripe?s.trim:white,stripe?cloth:dye],
    [-36,77*r,76*r,1,white,dye],[8,71*r,72*r,1,white,dye],
    [39,51*r,54*r,0,white,dye,-17*d],[47,27*r,29*r,0,white,dye,-35*d]
  ]
  if(vest){
    sections.splice(4,2)
    for(const row of sections){
      row[1]*=.907;row[2]*=.914;row[4]=s.skin;row[5]=0
    }
  }else if(bare){
    sections[3][1]+=5
    sections[4][4]=s.trim;sections[4][5]=cloth
    sections[5][4]=white;sections[5][5]=dye
  }
  loft(m,film?16:8,film?rounded(sections):sections,c,k,3)
}

export function lowerArm(m,s,d){
  const r=s.female?.909:1,bare=shortSleeve(s)
  if(bare){
    loft(m,8,[[-273,25*r,32*r],[-231,30*r,36*r],[-174,35*r,40*r],
      [-104,44*r,49*r],[-66,47*r,52*r],[-21,45*r,49*r],[10,40*r,44*r],[27,26*r,31*r]],s.skin,0,2)
  }else{
    loft(m,8,[[-261,37*r,40*r],[-237,39*r,42*r,0,ink],[-228,40*r,42*r,0,s.trim],
      [-211,42*r,44*r,0,ink],[-190,53*r,54*r,0,white,dye],
      [-113,59*r,60*r,0,white,dye],[-79,56*r,58*r,-2,white,dye],[-48,59*r,60*r,0,white,dye],
      [0,51*r,54*r,0,white,dye],[26,28*r,32*r,1,white,dye]],ink,cloth,3)
  }
  if(d===-1&&(s.hero||trainer(s))){
    loft(m,8,[[-247,41*r,43*r],[-218,45*r,47*r]],black,10,0)
    dot(m,[-42*r,-232,0],[10,20,19],chrome,2,6)
    dot(m,[-48*r,-232,0],[6,15,14],ink,10,6)
  }
}

export function hand(m,s,d){
  const glove=s.hero||s.role==='worker',c=glove?ink:s.skin,k=glove?10:0
  const r=s.female?.918:1
  loft(m,6,[[-98*r,17*r,38*r,2],[-78*r,25*r,46*r],[-48*r,29*r,47*r,-3],
    [-11*r,26*r,39*r], [16*r,24*r,34*r]],c,k,1)
  // Relaxed metacarpals and staggered fingertips. The short gloves expose
  // the last two phalanges. -X on the right hand points into the palm.
  for(let i=0;i<4;i++){
    const z=(i-1.5)*20*r,knuckle=abs(i-1),len=([151,160,151,134][i])*r
    sweep(m,[
      [8*d,-81*r,z,11*r,12*r],
      [10*d,-105*r+knuckle*3,z,11*r,10.8*r],
      [-2*d,-len+13,z-2,9.1*r,9.4*r,s.skin,0],
      [-19*d,-len,z-4,5.1*r,7.4*r,s.skin,0]
    ],c,4,[0,0,1],k,2)
  }
  sweep(m,[[-8*d,-31*r,-27*r,16,19],[-26*d,-64*r,-41*r,15,14],
    [-34*d,-89*r,-37*r,12,12,s.skin,0],[-34*d,-102*r,-29*r,6,6,s.skin,0]],c,5,[1,0,0],k,2)
  if(s.hero)quad(m,[27*d,-42*r,-14],[26*d,-50*r,-14],[26*d,-54*r,16],[27*d,-46*r,16],s.flash,cloth)
}

export function upperLeg(m,s,d){
  const short=shorts(s),w=s.female?.949:1
  const c=short?s.skin:s.denim,k=short?0:cloth
  const sections=[[-485,27*w,30*w,3],[-467,53*w,55*w,-1],[-436,65*w,68*w,-4],
    [-385,62*w,71*w,-4],[-352,66*w,73*w,2],[-318,72*w,80*w,3],[-241,80*w,91*w,2],
    [-157,90*w,103*w,-3],[-75,97*w,108*w,3],[6,98*w,105*w,12],[55,71*w,78*w,9]]
  if(short){
    const row=trainer(s)?7:5
    sections[row][1]+=7
    sections[row][2]+=8
    sections.splice(row+1,0,[sections[row][0]+15,sections[row][1],sections[row][2],0,s.trim,cloth])
    for(let i=row+2;i<sections.length;i++){sections[i][4]=s.denim;sections[i][5]=cloth}
  }
  loft(m,8,sections,c,k,3)
  if(!short){
    const seam=shade(c,s.role==='patrol'?1.78:1.26)
    const edge=sections.slice(3,10).map(([y,r,,z=0])=>[[d*(r+1),y,z-3],[d*(r+1),y,z+3]])
    surface(m,edge,seam,cloth)
    if(s.hero&&d===1){
      // A low-profile zip pocket sewn along just one side.
      const x=w*92
      quad(m,[x+3,-106,-36],[x+5,-106,42],[x-8,-205,38],[x-9,-205,-33],shade(c,1.21),cloth)
      quad(m,[x+5,-121,-30],[x+6,-121,35],[x+5,-127,35],[x+4,-127,-30],s.flash,cloth)
    }
  }
}

export function lowerLeg(m,s){
  const short=shorts(s),w=s.female?.94:1
  const c=short?s.skin:s.denim,k=short?0:cloth
  const cuff=short?cream:shade(s.denim,1.14)
  loft(m,8,[[-425,49*w,52*w],[-381,51*w,53*w,0,cuff,cloth],
    [-372,52*w,54*w,0,short?s.flash:shade(c,.84),cloth],[-351,54*w,56*w,2,cuff,cloth],
    [-295,(short?38:47)*w,51*w,6],
    [-142,63*w,76*w,17],[-93,62*w,71*w,14],[-37,58*w,64*w,4],
    [3,59*w,63*w,-3],[31,39*w,44*w,-1]],c,k,2)
}

const sole=[[0,-1],[.81,-.95],[1,-.61],[.84,.12],[.77,.84],[0,1],
  [-.77,.84],[-.84,.12],[-1,-.61],[-.81,-.95]]
export function trainingShoe(m,s){
  const smart=s.role==='office',boot=s.role==='patrol'||s.role==='worker'
  const color=smart?0x37282d:boot?0x171d2b:cream
  const stripe=s.hero?white:s.flash,k=s.hero?dye:cloth
  loft(m,sole,[[-81,59,133,-61],[-72,61,136,-61,black,10],
    [-52,62,136,-61,color,10],[-45,61,134,-60,stripe,k],
    [-24,59,131,-58],[-9,55,115,-43],[8,56,86,-16],[39,61,66,-2],
    [53,58,62,-4,ink,10]],color,cloth,3)
  if(!boot&&!smart){
    for(const d of sides){
      quad(m,[d*54,-31,2],[d*59,-26,-55],[d*55,-11,-42],[d*51,-8,8],stripe,k)
    }
    quad(m,[-14,42,60],[14,42,60],[14,-22,72],[-14,-22,72],s.flash,cloth)
  }
  for(let i=0;i<3;i++){
    const y=1+i*10,z=-121+i*13
    quad(m,[-25,y,z],[25,y,z],[25,y+5,z+5],[-25,y+5,z+5],smart?ink:shade(color,.74),cloth)
  }
}
