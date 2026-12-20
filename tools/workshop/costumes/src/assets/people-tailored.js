// TITAN • Solara, summer 1989. Patterns are drafted in millimetres. UVs,
// positions and joint distances are expressed in metres at the renderer.
// The cutscene rig keeps the original bone lengths and actor transitions.
import {clamp, ease, lerp, shade, mixColor, unit, apply, transform} from '../core/math.js'
import {sides, sweep, dot} from './people-form.js'
import {accessories} from './people-accessories.js'

const {sin, cos, sqrt, abs, atan2, exp, hypot, min, max, floor, ceil, PI}=Math
const TAU=2*PI
const CLOTH=11, DYE=12, METAL=2, LEATHER=10, SKIN=0
const ochre=0xc99d55,steel=0xa3937d,ink=0x2a292b,denim=0x343b40
const tint=(c,v)=>v<0?shade(c,1+v):mixColor(c,0xffeed9,v)
const bell=x=>exp(-x*x)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(p,n,s)=>[p[0]+s*n[0],p[1]+s*n[1],p[2]+s*n[2]]
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const aim=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t),lerp(p[2],q[2],t)]
const axis=s=>s===1?'R':'L'

// C1 interpolation in physical height. A local limiter protects the
// narrow radius changes at a cuff or fastening from spline overshoot.
function cut(rows,h){
  let j=1
  while(j<rows.length-1&&h>rows[j][0])j++
  const a=rows[j-2]||rows[j-1],b=rows[j-1],c=rows[j],d=rows[j+1]||c
  const w=c[0]-b[0],u=clamp((h-b[0])/w),result=[]
  for(let i=1;i<b.length;i++){
    const diff=c[i]-b[i],lo=min(0,3*diff),hi=max(0,3*diff)
    const p=clamp((c[i]-a[i])*w/(c[0]-a[0]),lo,hi)
    const q=clamp((d[i]-b[i])*w/(d[0]-b[0]),lo,hi)
    result.push(b[i]+u*(p+u*(3*diff-2*p-q+u*(p+q-2*diff))))
  }
  return result
}

// Continuous grid normals across a duplicated UV seam. The two triangles
// of each cell share the same diagonal used later by the pattern sampler.
// A sample is [x,y,z,optional colour,AO,U,V]. Subtle cavity shading is
// independent of light direction and follows the actual shape of the folds.
function weave(m,across,up,point,color,material=CLOTH,flip=false,closed=false,cavity=0){
  const grid=[],base=m.count,stride=across+1,sign=flip?-1:1
  for(let j=0;j<=up;j++){
    const row=[]
    for(let i=0;i<=across;i++)row.push(point(i/across,j/up,i,j))
    grid.push(row)
  }
  let v=0
  for(let j=0;j<=up;j++){
    const row=grid[j],bottom=grid[j-1]||row,top=grid[j+1]||row
    let u=0
    if(j)v+=dist(row[across>>1],bottom[across>>1])*.001
    for(let i=0;i<=across;i++){
      const p=row[i],l=row[i-1]||(closed?row[across-1]:p),r=row[i+1]||(closed?row[1]:p)
      const n=cross(sub(top[i],bottom[i]),sub(r,l))
      const inv=sign/(sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])||1)
      let ao=p[4]??1
      if(cavity){
        let curve=0
        for(let k=0;k<3;k++)curve+=(l[k]+r[k]+top[i][k]+bottom[i][k]-4*p[k])*n[k]*inv
        ao*=1-cavity*clamp(curve/4.5)
      }
      if(i)u+=dist(p,l)*.001
      let nx=n[0]*inv,ny=n[1]*inv,nz=n[2]*inv
      // Only the upper neck shares a normal field with a separate asset.
      if(p[7]){
        const a=p[7],w=p[8]
        const q=unit([lerp(nx,a[0],w),lerp(ny,a[1],w),lerp(nz,a[2],w)])
        nx=q[0];ny=q[1];nz=q[2]
      }
      const k=m.vert(p[0]*.001,p[1]*.001,p[2]*.001,nx,ny,nz,
        p[3]??color,material,p[5]??u,p[6]??v,clamp(ao,.1,1))
      if(i&&j){
        const a=k-stride-1,b=k-1,d=k-stride
        if(flip)m.index(a,k,b).index(a,d,k)
        else m.index(a,b,k).index(a,k,d)
      }
    }
  }
  function pick(u,v){
    const x=clamp(u)*across,y=clamp(v)*up,i=min(across-1,floor(x)),j=min(up-1,floor(y))
    const t=x-i,w=y-j,a=grid[j][i],c=grid[j+1][i+1],b=t<w?grid[j+1][i]:grid[j][i+1]
    const q=1-max(t,w),r=min(t,w),s=abs(t-w)
    return [q*a[0]+s*b[0]+r*c[0],q*a[1]+s*b[1]+r*c[1],q*a[2]+s*b[2]+r*c[2]]
  }
  return pick
}

function ring(m,segments,rows,fn,c,mat=CLOTH,cavity=0){
  return weave(m,segments,rows,(u,v,i,j)=>fn(TAU*(u-.5),v,i,j),c,mat,false,true,cavity)
}
function hems(m,rows,c,mat=CLOTH,n=22){
  // Height, width, depth, centre z, centre x, optional occlusion.
  return ring(m,n,rows.length-1,(a,v,i,j)=>{
    const [y,rx,rz,z=0,x=0,ao=1]=rows[j]
    return [x+sin(a)*rx,y,z-cos(a)*rz,c,ao,rx*a*.001,y*.001]
  },c,mat)
}

function filament(m,path,r,c,mat=METAL,n=5){
  sweep(m,path.map(p=>[p[0],p[1],p[2],r,r,c,mat,p[4]??1]),c,n,[0,0,1],mat)
}
function sample(n,fn){
  return Array.from({length:n+1},(_,i)=>fn(i/n,i))
}
// Individual straight lockstitches, cut along the panel rather than painted.
// Their top surface follows the cloth. Distances are in millimetres.
function stitches(m,at,length,c,width=.84,pitch=5.4){
  const count=max(1,floor(length/pitch))
  for(let i=0;i<count;i++){
    const a=at((i+.11)/count),b=at((i+.74)/count)
    const span=hypot(a[0]-b[0],a[1]-b[1])||1
    const x=(a[1]-b[1])*width*.46/span,y=(b[0]-a[0])*width*.46/span
    const base=m.count
    for(const [p,d] of [[a,1],[b,1],[b,-1],[a,-1]]){
      m.vert((p[0]+x*d)*.001,(p[1]+y*d)*.001,(p[2]-.26)*.001,0,0,-1,c,CLOTH,p[0]*.001,p[1]*.001,.88)
    }
    m.index(base,base+1,base+2).index(base,base+2,base+3)
  }
}

// Bilinear fitting of the panel's outline and exact triangle sampling of
// the underlying cloth let stitching, pockets and lapels ride over creases.
function patch(m,at,lines,c,k=CLOTH,cols=5,side=-1,pad=2.2,custom){
  const low=lines[0][0],high=lines.at(-1)[0],height=high-low
  const rows=max(lines.length-1,min(48,ceil(height/5.6)))
  const flip=(lines[0][2]-lines[0][1])*side>0
  return weave(m,cols,rows,(u,v)=>{
    const y=low+v*height,[a,b]=cut(lines,y)
    const p=at(lerp(a,b,u),y,side,pad)
    if(custom)custom(p,u,v)
    p[5]=.001*p[0];p[6]=.001*p[1]
    return p
  },c,k,flip)
}

function look(s,id,skin){
  const lead=s.hero,cab=id===12,f=s.female,worker=id===8,officer=id===4
  const studio=id===9,sports=id===10||id===6,supervisor=s.role==='office'
  const short=cab||sports||id===5||id===13||officer
  const skinTone=skin??(cab?0xb27e5f:id===0?0xb87d66:studio?0xbc8261:s.skin)
  const shell=lead?[0xb3e3ed,0xe9c1bb,0xe3dae8,0xd3cfc5][id]:
    cab?0xdddfef:studio?0x456889:worker?0xbcd8d7:sports?0xbdb6b4:0xd9d4db
  const color=lead?0x402c29:cab?0x765741:studio?0x273b4d:supervisor?shade(s.denim,1.05):0x343438
  return {s,id,lead,cab,f,worker,studio,sports,officer,supervisor,short,skin:skinTone,shell,color,
    fabric:studio?CLOTH:DYE,
    woven:lead?0xd4c09c:cab?0xc0a580:studio?0xd4c19e:mixColor(s.trim,0xaa9885,.39),
    thread:lead?0xbd916c:cab?0xead6ac:studio?0xbba686:mixColor(s.trim,0xad977f,.37),
    flash:studio?0xc86350:mixColor(s.flash,0x443f39,.39),width:f?.91:1,depth:f?.93:1,
    sleeve:f?.894:1}
}


// Gravity drags the open fronts down. The trapped cloth at the waistband
// and the shoulder seams gathers into broad compression folds. Stress
// lines meet the armhole and turn into softer diagonals over the chest.
function drape(a,h,mode){
  const u=sin(a),v=cos(a),x=abs(u),side=u<0?-1:1
  const p=1.28*side+.0082*h
  const waist=bell((h-(mode.lead?151:123))/68)
  const field=bell((h-270)/126)
  const chest=bell((h-421)/105)
  const outer=ease(.09,.77,x)
  const belly=mode.cab?3.7*field:0
  const b=h+14*sin(4.2*a)-21*x+9*sin(6.23*a+h*.007)
  const crush=5.8*sin(b*.091+.46*side)+2.8*sin(b*.149+.75*p)+1.4*cos(.196*b)
  const loose=2.53*cos(16*a+p*.86+.46*sin(.037*h+5*a))+1.33*sin(25.71*a-.026*h)+.83*sin(36.3*a+.032*h)
  const diagonal=h-274-129*x+28*x*x-14*sin(x*2.7+side*.36)+6*side
  const fan=(6.3*bell((diagonal-19)/16)-4.5*bell(diagonal/11)+
    4.7*bell((diagonal-71)/18)-3.4*bell((diagonal-54)/12))
  const tension=cos(17.2*a-.014*h+sin(.02*h+a)*1.1)*3.2+
     1.14*sin(29*a+h*.028)+2.46*cos(9.4*a-.014*h+side)
  const surface=waist*crush*(.32+.79*outer)+(field*.93+waist*.61)*loose+
    chest*(fan*outer+tension*(.31+.93*outer))+belly
  return surface*(mode.lead?.838:.924)*ease(605,549,h)
}
function neckband(o,u,v,offset){
  const gap=o.lead?.834:.866,scale=o.f?.917:1
  const a=lerp(gap,TAU-gap,u),cx=sin(a),cz=cos(a)
  // The collar’s leading edge opens farther at the mandible. Leave
  // room for an open mouth at full head tilt while retaining the stand
  // behind the ears and the rolled binding on the courier coat.
  // The dockmaster's protective jacket opens wider at the sideburns.
  const taper=o.worker?17*ease(-.154,.335,cz):(o.lead?9:o.f?18:12)*ease(-.02,.37,cz)
  const drop=ease(.09,.87,cz),fall=taper*lerp(.36,1,v)
  const y=565+v*(o.lead?40:38)-drop*(23+v*5)-fall
  const w=o.lead?100:91,r=o.lead?92:84
  const radius=sin(v*PI)*2.1-9*v
  const band=o.lead?0x36393b:shade(o.shell,.93)
  return [cx*(w+radius+offset)*scale,y,-6-(r+radius+offset)*cz*scale,
    shade(band,.86+.13*sin(v*PI)+.019*sin(146*a)),.81+.16*v,a*.087,.001*y]
}

function dress(m,o){
  m.labelSection?.('Outer shell')
  const {f,lead,cab,width:w,depth:z}=o
  const base=lead?96:o.studio?89:43,top=600,extra=lead?7:cab?4:0
  const levels=[
    [base,174,121,5],[base+9,179,125,4],[base+31,175,122,4],
    [151,171,119,1],[212,cab?173:159,cab?125:114,-3],[270,cab?171:165,cab?124:114,-2],
    [334,179,119,-4],[384,189,f?133:125,-7],[421,193,f?139:126,f?-13:-9],
    [448,192,f?138:123,-6],[484,186,118,-4],[526,194,108,-1],[553,198,98,1],
    [570,181,91,2],[584,144,82,1],[596,94,72,0],[top,74,63,-4]
  ]
  const gap=cab?[[41,1.5],[353,1.5],[378,5],[436,27],[497,55],[557,73],[582,78],[600,69]]:
    o.sports?[[44,1],[428,1],[470,5],[518,36],[580,74],[600,68]]:
    [[43,1.5],[398,1.5],[415,5],[467,28],[509,49],[569,77],[588,76],[600,69]]
  const spans=82,sections=96
  // Each cross section has its own front opening. Both edges share a
  // narrow facing further down the coat, over an opaque inner placket.
  const shape=sample(sections,t=>{
    const y=lerp(base,top,t),[x,r,c]=cut(levels,y)
    const cinch=(lead?13.5:o.short?0:6.5)*bell((y-112)/63)
    const rx=(x+extra-cinch)*w,rz=(r+.56*extra)*z
    const width=cut(gap,y)[0]*w
    return [y,rx,rz,c,Math.asin(clamp(width/rx))]
  })
  const cloth=weave(m,spans,sections,(u,v,i,j)=>{
    const [y,rx,rz,c,opening]=shape[j]
    const a=lerp(opening,TAU-opening,u),sx=sin(a),cz=cos(a)
    const across=abs(sx),t=min(u,1-u)*spans
    const soften=.27+.73*ease(0,4,t)
    const fold=drape(a,y,o)*soften+1.12*bell((t-.97)/.69)
    const chest=ease(329,400,y)*ease(520,434,y)
    const underarm=bell((y-413)/78)*ease(.57,.98,across)
    const flap=1.9*bell((t-.35)/.8)-2.34*bell((t-1.6)/.79)
    const curve=sx*sx*cz
    let x=sx*(rx+fold+flap)
    let zc=c-cz*(rz+fold+flap)-curve*(15+10*chest)
    if(f)zc-=bell((abs(x)-77)/54)*bell((y-406)/49)*8*max(0,cz)
    // Gentle front-panel curl, asymmetrical pulls at the buttonholes.
    if(cab)zc-=cz*bell(t/4.2)*(1.26+sin(.094*y+a))*(.85+.29*sx)
    const pocket=cab&&x>0&&cz>0?bell((x-91)/56)*bell((y-375)/72):0
    zc-=2.2*pocket
    const shadeEdge=bell((t-.6)/.78)*.105+bell((y-base)/14)*.09
    const shadow=.2*underarm+.095*bell((y-554)/48)*bell((abs(x)-76)/52)*max(0,cz)
    const ao=.99-shadow-shadeEdge-.043*pocket-.065*clamp(-fold*.21)
    const wear=.033*sin(2*a+.021*y)+.015*sin(14*a+.012*y)+.0055*fold
    const vertical=cab?.022*(sin(32*a)+.39*sin(47*a)):.012*cos(17*a)
    const tone=shade(o.shell,.968+wear+vertical)
    // Seat the shoulder seam directly in the collar. Only the throat
    // opening falls towards the breast. The shoulder stays full under
    // the gathered sleeve and the shell stays outside the dark lining.
    let rise=y
    if(y>500){
      const p=neckband(o,u,.68,.28)
      const band=ease(564,600,y)
      const drop=574-74*ease(.04,.77,cos(lerp(.834,TAU-.834,u)))
      rise=lerp(y,y+p[1]-600,ease(drop,600,y))
      x=lerp(x,p[0],band)
      zc=lerp(zc,p[2],band)
    }
    return [x,rise,zc,tone,ao,(a-PI)*.157,rise*.001]
  },o.shell,o.fabric,false,false,.127)
  function at(x,y,side=-1,pad=2.3){
    const t=clamp((y-base)/(top-base)),d=x<0?-1:1
    const v=t*sections,k=min(sections-1,floor(v))
    const a=lerp(shape[k][4],shape[k+1][4],v-k)
    const edge=(PI*.5-a)/(TAU-2*a)
    const left=side<0?0:edge,right=side<0?edge:.5
    let lo=left,hi=right
    for(let i=0;i<11;i++){
      const u=(lo+hi)*.5
      const p=cloth(d===1?u:1-u,t)
      if((p[0]*d-abs(x))*side>0)lo=u
      else hi=u
    }
    const p=cloth(d===1?(lo+hi)*.5:1-(lo+hi)*.5,t)
    p[2]+=pad*side
    return p
  }
  // Following the leading edge by parametric distance avoids introducing
  // a stitch-shaped gap where the right and left fronts diverge.
  at.edge=(d,y,w=0,pad=0)=>{
    const t=(y-base)/(top-base),u=w/(884-76*ease(482,592,y))
    const p=cloth(d===1?u:1-u,t)
    p[2]-=pad
    return p
  }
  at.top=u=>cloth(u,1)
  at.base=base
  return at
}

function undershirt(m,o){
  const {f,width:w,depth:z}=o
  const inner=o.cab?0xcbbba1:o.lead?0xb5b5a8:o.studio?0xdbcdb1:o.sports?denim:0xc2b59e
  m.labelSection?.('Ribbed undershirt')
  const shirt=[[298,153,95,-7],[364,168,104,-9],[422,174,f?122:111,f?-14:-9],
    [461,174,108,-9],[505,169,102,-9],[538,151,98,-6],[574,111,85,-2],[595,83,68,-5]]
  function point(a,v,pad){
    const cz=cos(a),sx=sin(a),y=lerp(291,551-(o.cab?48:24)*max(0,cz)**2.4,v)
    const [x,r,c]=cut(shirt,y)
    const ripple=(1.74*sin(19*a+.013*y)+1.16*sin(29*a-.009*y))*ease(315,475,y)
    const t=abs(sx)
    // Roll the hidden jersey edge under the lapel. The wider shoulders
    // of the courier, driver and studio jackets already cover the ribbing.
    const tuck=o.lead||o.cab||o.studio?0:19*ease(.235,.508,t)*ease(466,529,y)*ease(-.12,.4,cz)
    return [sx*(x*w+pad),y,c-(r*z+ripple+pad-tuck)*cz-13*sx*sx*cz,inner,
      .93-.28*ease(.17,.48,t)-.12*bell((v-.97)/.031),a*.123,.001*y]
  }
  ring(m,48,20,(a,v)=>point(a,v,0),inner,CLOTH,.097)
  weave(m,32,5,(u,v)=>{
    const a=(u-.5)*2.7
    const p=point(a,.947+v*.056,1.5+1.2*sin(PI*v))
    p[3]=tint(inner,.07*sin(PI*v))
    p[4]=.94-.08*abs(2*v-1)
    return p
  },inner)
  for(const d of sides){
    const path=sample(16,t=>point(t*1.18*d,.958,2.1))
    filament(m,path,.86,shade(inner,.79),CLOTH,4)
  }
}

// A single continuous surface runs from the hidden ribcage to the skull.
// Head-local section heights also anchor the matching portrait transition.
// Under the jaw a shared contact gradient joins both lighting models.
function throat(m,o){
  m.labelSection?.('Clavicles and throat')
  const {skin,f,cab}=o,k=f?.933:1
  const rows=[[-193,143,-81,116],[-142,116,-77,102],[-116,109,-76,99],
    [-89,86,-69,81],[-70,66,-54,69],[-55,54,-47,58],[-40,52,-46,56],
    [-25,51,-44,55],[-12,51,-42,55],[0,49,-39,53],[10,45,-34,49],[22,34,-23,41]]
  ring(m,48,43,(a,v)=>{
    const y=lerp(-193,22,v),[radius,front,back]=cut(rows,y)
    const t=sin(a),h=cos(a),px=t*(radius+(cab?2.5:0))*k
    const collar=3.33*bell((y+95-.117*abs(px))/7.3)
    const hollow=2.74*bell(px/20)*bell((y+85)/21)
    const path=.425+.00284*(y+64)
    const tendon=bell((abs(t)-path)/.149)*bell((y+62)/43)
    const larynx=bell((y+48)/10)*bell(t/.218)*(f?1.32:2.46)
    const base=lerp(front,back+(cab?1:0),.5-.5*h)
    const contour=max(0,h)*(collar+1.79*tendon+larynx-hollow)
    const z=(base-contour)*k
    const grad=y<-40?lerp(.887,.945,clamp((-40-y)/30)):
      y<-20?lerp(.852,.887,(-20-y)/20):lerp(.852,.834,clamp((20+y)/23))
    const shadeJaw=.055*ease(4,-25,z)*ease(-75,-45,y)
    const ao=grad-shadeJaw-.062*bell((y+106)/23)-.031*hollow
    const c=tint(skin,.011*tendon*ease(-25,-75,y))
    const q=.5*(back+(cab?1:0)-front)*k
    const normal=y>-71?unit([t/((radius+(cab?2.5:0))*k),.00095,(z-front*k-q)/(q*q)]):null
    return [px,y,z,c,ao,.057*a,.001*y,normal,.947*ease(-71,-44,y)]
  },skin,SKIN)
}

function fastener(m,p,r,c,thread=true){
  // Turned rim and a slightly recessed centre. The X thread is visible
  // on the larger horn buttons, even from a low camera angle.
  const [x,y,z]=p
  dot(m,p,[r,r,r*.44],shade(c,.54),thread?0:METAL,12,5)
  dot(m,[x,y,z-.21*r],[.93*r,.93*r,.31*r],c,thread?0:METAL,12,5)
  if(thread){
    for(const d of sides){
      const holes=[]
      for(const s of sides){
        const q=[x+.205*r*s,y+.18*r*s*d,z-.507*r]
        dot(m,q,[r*.139,r*.139,r*.067],0x39271f,0,6,3)
        holes.push(q)
      }
      filament(m,holes,.56,0xb99875,CLOTH,4)
    }
  }
}

function collar(m,at,o){
  m.labelSection?.('Standing collar')
  const {lead,cab,f,color,woven,thread}=o
  const gap=lead?.834:.866
  const scale=f?.917:1
  const band=lead?0x36393b:shade(o.shell,.93)
  const mat=lead||o.sports?CLOTH:o.fabric
  // A shaped neckband curves lower at the throat. The inside and the
  // crease under the stand are real surfaces, visible over the shoulder.
  const rim=(u,v,offset)=>neckband(o,u,v,offset)
  weave(m,54,8,(u,v)=>rim(u,v,1),band,mat)
  function lining(u,v){
    const p=rim(u,v,-4.7),t=(1-v)**2
    p[0]*=1-.133*t
    p[1]-=11.2*t
    p[2]=lerp(p[2],-12,.12*t)
    p[3]=shade(band,.68-.078*t)
    p[4]=.64
    return p
  }
  weave(m,54,4,lining,band,mat,true)
  weave(m,54,4,(u,v)=>{
    const p=rim(u,1,lerp(1,-4.7,v))
    p[1]+=2.78*sin(v*PI)
    p[3]=shade(band,1+.064*sin(v*PI))
    return p
  },band,mat)
  // Close the standing collar all the way around the neck. The inner
  // facing is continuous under the top rolled edge and along the opening.
  weave(m,82,5,(u,v)=>{
    const p=aim(at.top(u),rim(u,.44,-1.7),v)
    p[1]-=.87*sin(PI*v)
    p[3]=shade(band,.69+.13*v)
    p[4]=.59+.14*v
    return p
  },band,mat)
  for(const d of sides){
    const t=d===1?0:1
    weave(m,3,7,(u,v)=>{
      const p=aim(rim(t,v,1),lining(t,v),u)
      p[3]=shade(band,.83-.13*u)
      return p
    },band,mat,d>0)
    weave(m,5,12,(u,v)=>{
      const p=aim(at.edge(d,523+77*v,1.3,-1.2),rim(t,.11+.67*v,-2.16),u)
      // A tiny rolled gusset keeps the inside edge smooth where the
      // turned binding and the two plackets meet below the jaw.
      const roll=sin(PI*u)
      p[0]+=d*roll;p[1]+=roll;p[2]-=roll
      p[3]=shade(band,.76-.17*sin(PI*u))
      p[4]=.79-.19*sin(PI*u)
      return p
    },band,mat,d>0)
  }
  if(lead)for(const y of [.757,.842]){
    filament(m,sample(55,t=>rim(t,y,1.33)),y<.8?1.8:1.04,y<.8?woven:o.flash,CLOTH)
  }
  if(o.sports)return
  for(const d of sides){
    m.labelSection?.('Turned lapel')
    const pattern=lead?[[482,46,49],[515,44,74],[553,64,101],[571,68,101],[583,69,87]]:
      [[456,66,71],[475,56,89],[511,51,116],[553,57,124],[575,63,107],[587,68,82]]
    const lapelColor=lead?shade(o.shell,.96):shade(o.shell,.993)
    function lapel(u,v,distance=0){
      const y=lerp(pattern[0][0],pattern.at(-1)[0],v)
      const [a,b]=cut(pattern,y)
      const x=d*lerp(a,b,u)*scale
      const roll=4*sin(PI*u)+7.3*bell((u-.158)/.224)
      const lift=2.1+(lead&&f?lerp(4.5,roll,ease(3,18,b-a)):roll)+6.8*bell((v-.23)/.17)
      const p=at(x,y,-1,lift+distance+6.6*max(0,1-v*1.72))
      p[0]=x
      // Return the top into the stand. The cloth disappears under its
      // turned edge rather than ending on an exposed horizontal cut.
      const turn=ease(.804,1,v)
      const turnAngle=gap+.137+.226*u
      const position=(turnAngle-gap)/(TAU-gap*2)
      const stand=rim(d===1?position:1-position,.72,1.3)
      p[0]=lerp(p[0],stand[0],turn)
      p[1]=lerp(p[1],stand[1],turn)
      p[2]=lerp(p[2],stand[2]-distance,turn)
      p[3]=shade(lapelColor,.97+.049*sin(PI*u))
      p[4]=.96-.087*bell(u/.183)-.082*ease(.71,1,v)
      p[5]=.001*x;p[6]=.001*y
      return p
    }
    weave(m,9,23,(u,v)=>lapel(u,v),lapelColor,o.fabric,d<0)
    for(const e of [0,1]){
      weave(m,2,23,(u,v)=>{
        const p=lapel(e,v,-u*2.7)
        p[3]=shade(lapelColor,1-.34*u)
        return p
      },lapelColor,o.fabric,(d===1)===(e===0))
      const hem=t=>lapel(e===1?.93:.077,t,.85)
      filament(m,sample(24,t=>lapel(e,t,.28)),.94,lead?0x643329:o.studio?o.color:0xab8b64,CLOTH)
      stitches(m,hem,pattern.at(-1)[0]-pattern[0][0],thread,.86,4.76)
    }
    if(!lead)fastener(m,lapel(.49,.115,1.76),4.1,0xc0ad8e,false)
  }
}
function facing(m,at,o){
  m.labelSection?.('Facing and plackets')
  const {lead,sports,cab}=o
  const base=at.base,stop=lead?406:373
  // An opaque inner facing bridges the closed part. Front edges remain
  // three-dimensional, with two narrow returns along the exposed lining.
  weave(m,5,52,(u,v)=>{
    const y=lerp(base,stop+18,v),p=at.edge(-1,y,9),q=at.edge(1,y,9)
    const r=aim(p,q,u)
    r[2]+=.84+1.86*ease(.81,1,v)
    r[4]=.78
    return r
  },lead||o.studio?0x232327:cab?o.woven:shade(o.shell,.43),cab||lead||o.studio?CLOTH:o.fabric)
  for(const d of sides){
    const canZip=lead||o.worker||o.studio||sports
    const strip=canZip?0x393435:o.shell
    const material=canZip?LEATHER:DYE
    const height=585-base
    weave(m,6,68,(u,v)=>{
      const y=base+height*v
      const p=at.edge(d,y,u*(canZip?12:19),2+sin(u*PI)*1.12)
      p[3]=shade(strip,.9+.114*sin(u*PI));p[4]=.91-.17*bell(u/.14)
      p[5]=u*.016;p[6]=y*.001
      return p
    },strip,material,d<0)
    weave(m,3,68,(u,v)=>{
      const y=base+height*v
      const p=at.edge(d,y,0,lerp(-8,2,u))
      p[3]=shade(strip,.64+.24*u);p[4]=.83
      p[0]-=d*1.37*sin(PI*u)
      return p
    },strip,material,d<0)
    stitches(m,v=>at.edge(d,base+v*height,canZip?9:15,3.8),height,
      canZip?0x988674:o.thread,.86,5.1)
    if(canZip){
      // Offsetting the rows by half a tooth makes them interlock.
      for(let y=base+2.7+d*1.06;y<537;y+=5.8){
        const q=at.edge(d,y,0,3.2)
        const x=q[0]-d*(y<stop?1.32:.3)
        const z=q[2]
        const col=shade(steel,.79+.13*sin(.37*y))
        const b=m.count
        for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
          m.vert(.001*(x+u*2.46),.001*(y+v*1.56),.001*(z+u*d*.67),-.12*d,.24,-.963,col,METAL,y*.001,v*.002,.82)
        }
        m.index(b,b+1,b+2).index(b,b+2,b+3)
      }
    }
  }
  if(lead||o.worker||o.studio||sports){
    m.labelSection?.('Zip hardware')
    const p=at.edge(1,stop,0,6),z=p[2]
    dot(m,[0,stop,z],[7.8,11,5.2],steel,METAL,9,5)
    filament(m,[[0,stop+2,z-3],[0,stop,z-9],[-1,stop-6,z-10],[-2,stop-10,z-3]],2.25,steel,METAL,7)
    const loop=[[-2,-8],[-7,-11],[-8,-24],[-6,-30],[3,-31],[6,-26],[5,-11],[1,-8],[-2,-8]]
    filament(m,loop.map(([x,y])=>[x,stop+y,z-8-.17*y]),1.91,steel,METAL,7)
    filament(m,[[-7,stop-26,z-4],[5,stop-26,z-4]],2.43,o.flash,CLOTH,6)
  }else{
    m.labelSection?.('Horn buttons')
    for(let i=0;i<5;i++){
      const y=92+i*67,p=at.edge(1,y,0,5.3)
      p[0]=1.7
      fastener(m,p,6.34,cab?0x855339:0x9d8b72)
    }
  }
}

function cabPockets(m,at,o){
  // The left pocket has a closed pen slot, reinforced corners and a
  // separate, turned-down hem. The right welt holds a folded trip slip.
  m.labelSection?.('Chest pocket')
  const lines=[[313,55,119],[327,36,142],[377,39,144],[439,47,146]]
  const panel=patch(m,at,lines,o.shell,DYE,12,-1,2.4,(p,u,v)=>{
    p[2]-=1.6+3.4*sin(PI*u)*sin(v*PI)+1.4*bell((u-.814)/.12)
    p[4]=.956-.09*bell(v/.071)-.131*bell((v-.82)/.066)
    p[3]=shade(o.shell,.976+.029*sin(12*u+4*v))
  })
  for(const x of [.048,.83,.948]){
    const thread=v=>plus(panel(x,v),[0,0,-1],.91)
    stitches(m,thread,124,o.thread,.86,4.1)
  }
  const cap=patch(m,at,[[418,44,145],[433,46,147],[441,47,147]],o.shell,DYE,12,-1,6.4,(p,u,v)=>{
    p[2]-=sin(PI*v)*1.5
    p[3]=shade(o.shell,1.025)
    p[4]=.96
  })
  stitches(m,t=>plus(cap(t,.21),[0,0,-1],.75),104,o.thread,1.03,4.4)
  // Old brass pen cap, tip of the clip tucked into the outer fold.
  m.labelSection?.('Pen')
  const tip=at(134,449,-1,8)
  const [x,y,z]=tip
  filament(m,[[x-3,y-15,z+1],[x,y+10,z]],4.02,0x353639,LEATHER,10)
  filament(m,[[x,y+8,z],[x+.25,y+9,z-4],[x-.72,y+6,z-6],[x-3,y-19,z-4]],1.54,ochre,METAL)
  dot(m,[x,y+9,z],[4.3,1.96,4],ochre,METAL,8,4)
  // A small woven red tag. No lettering baked into the model.
  m.labelSection?.('Taxi slip and welt')
  patch(m,at,[[389,142,151],[405,144,153]],0x77403b,CLOTH,3,-1,5.3)
  patch(m,at,[[403,-141,-50],[419,-140,-51]],0x422e24,CLOTH,12,-1,2.71)
  patch(m,at,[[406,-128,-65],[433,-126,-64]],0xd9cdae,CLOTH,7,-1,4.41)
  for(const y of [424,427])patch(m,at,[[y,-124,-67],[y+1,-124,-67]],0x84615a,CLOTH,6,-1,5.13)
  patch(m,at,[[391,-140,-49],[409,-142,-51]],o.shell,DYE,10,-1,6.3)
  // A rubbed brass St Elmo medallion. The chain descends by gravity.
  m.labelSection?.('Medallion')
  for(const d of sides){
    const links=[[0,12,491,-120],[.17,28,505,-116],[.48,42,536,-103],[.71,51,557,-87],[.88,56,568,-66],[1,58,576,-36]]
    const path=sample(16,t=>{
      const [x,y,z]=cut(links,t)
      return [d*(x-12*bell(t/.16)),y,z,undefined,.87]
    })
    filament(m,path,1.23,ochre,METAL,6)
    for(let i=1;i<path.length-1;i+=2)dot(m,path[i].slice(0,3),[1.52,2.04,1.61],0xb58a50,METAL,5,3)
  }
  dot(m,[0,489,-120.4],[3.3,4.4,2.4],ochre,METAL,8,4)
  dot(m,[0,477,-121],[10.92,12.41,3.76],0xb68b53,METAL,14,6)
  dot(m,[0,477,-123.9],[8.65,10.31,1.93],0x7d492d,0,13,5)
  for(const d of sides)filament(m,[[0,483,-126.2],[d*4.7,475,-126.2],[0,472,-126.2]],.84,ochre,METAL)
}

function racing(m,at,o){
  const {width:w,depth:z,woven,flash}=o
  m.labelSection?.('Ribbed waistband')
  hems(m,[[42,171*w,119*z,4],[49,173*w,120*z,4],[91,165*w,121*z,5],[109,166*w,123*z,5]],denim,CLOTH,40)
  for(const [y,c] of [[60,woven],[67,flash]]){
    hems(m,[[y,171.9*w,121.6*z,4],[y+3.7,171.6*w,121.6*z,4]],c,CLOTH,40)
  }
  for(const d of sides){
    m.labelSection?.('Yoke stripe')
    for(const [v,h,c] of [[0,33,woven],[-8,4,flash]]){
      weave(m,21,h>10?8:2,(u,t)=>{
        const x=lerp(36+.27*(v+t*h),185,u)*w*d
        const y=458+v+t*h-25.7*u*u+1.6*sin(PI*u)
        const p=at(x,y,-1,3.8)
        p[3]=tint(c,.038*sin(PI*t)+.023*sin(3*PI*u))
        p[4]=.976-.06*bell((t-.91)/.083)
        p[5]=.001*x;p[6]=.001*y
        return p
      },c,CLOTH,d<0)
    }
    const edge=t=>at(d*w*lerp(116,155,t),lerp(275,518,t),-1,4.36)
    filament(m,sample(25,edge),1.37,0x583028,CLOTH)
    stitches(m,t=>at(d*w*lerp(112,151,t),lerp(275,518,t),-1,5.1),242,o.thread,.87,5)
    m.labelSection?.('Zipped pocket')
    const pocket=[[160,72*d*w,88*d*w],[217,93*d*w,112*d*w],[279,119*d*w,136*d*w]]
    const opening=patch(m,at,pocket,0x322c2b,LEATHER,5,-1,2.4,(p,u,v)=>{p[4]=.72})
    const welts=pocket.map(([y,x1,x2])=>[y,x1+d*8,x2+d*9])
    patch(m,at,welts,o.shell,DYE,4,-1,4.9,(p,u,v)=>{
      p[2]-=sin(u*PI)*2.78
      p[4]=.94-.073*bell(u/.132)
    })
    stitches(m,t=>plus(opening(.34,t),[0,0,-1],.83),129,0x927057,.98,5.13)
  }
  // Cotton twill fleet patch with a rising sun and three swept wings.
  function badge(x,y,c,r){
    const p=at(x,y,-1,6)
    dot(m,p,[r,r,5],c,CLOTH,18,6)
    dot(m,[x,y,p[2]-2.9],[r*.824,r*.824,3.8],0x334645,CLOTH,16,6)
    dot(m,[x,y+2,p[2]-5.47],[r*.397,r*.37,2],0xcc8e52,CLOTH,12,5)
    for(let i=0;i<3;i++){
      const width=r*(.87-.191*i),h=y-3.54*i
      filament(m,[[-width+x,h,p[2]-7.03],[x,h-.77,p[2]-7.91],[width+x,h,p[2]-7.03]],1.12,woven,CLOTH)
    }
  }
  m.labelSection?.('Courier insignia')
  badge(91*w,413,woven,19.5)
  patch(m,at,[[398,-109*w,-47*w],[418,-109*w,-47*w]],denim,CLOTH,7,-1,3.14)
  for(let i=0;i<3;i++){
    const x=(-106+i*13)*w
    patch(m,at,[[402,x,x+5],[414,x+6,x+11]],i?o.woven:flash,CLOTH,2,-1,4.3)
  }
  // Back yoke and seam across the shoulder blades.
  m.labelSection?.('Back yoke')
  patch(m,at,[[457,-166,166],[482,-165,165]],woven,CLOTH,28,1,3.5)
  for(const d of sides){
    for(let i=0;i<3;i++){
      const y=392-i*14
      patch(m,at,[[y,d*13,d*(87-i*12)],[y+8,d*11,d*(98-i*12)]],woven,CLOTH,9,1,4.33)
    }
  }
  patch(m,at,[[356,-6,6],[405,-9,9]],flash,CLOTH,3,1,3.5)
}

// Mira's faded twill broadcast jacket. Warm canvas yokes, contrasting
// coral piping, folded pocket welts and a small embroidered waveform.
function broadcast(m,at,o){
  const {thread,woven,flash,color}=o
  const pad=0x304860
  m.labelSection?.('Broadcast yokes')
  for(const d of sides){
    const yoke=(u,v,pad)=>{
      const x=d*lerp(49+32*v,161+5*sin(PI*v)-13*v**4,u)
      const y=lerp(449-17.8*sin(u*PI)+8.4*u,545,v)
      return at(x,y,-1,pad)
    }
    weave(m,22,17,(u,v)=>{
      const p=yoke(u,v,4.24)
      p[3]=tint(woven,.016*cos(8*u+.3)-.066*bell(v/.071))
      return p
    },woven,CLOTH,d<0)
    filament(m,sample(29,t=>yoke(t,.004,4.93)),2.73,flash,CLOTH,7)
    stitches(m,u=>yoke(u,.081,5.1),121,thread,.78,4.2)
  }
  m.labelSection?.('Radio badge')
  const badge=patch(m,at,[[385,-118,-67],[389,-127,-57],[416,-127,-57],[421,-120,-65]],
    pad,CLOTH,12,-1,5.4)
  for(const t of [.078,.892])stitches(m,u=>plus(badge(u,t),[0,0,-1],.94),62,thread,.78,3.84)
  for(let i=0;i<9;i++){
    const x=-114+i*5.58,r=[2.5,4,8.2,6.1,2.4,6.6,10.1,5.1,2.2][i]
    const path=sample(4,t=>at(x,403+lerp(-r,r,t),-1,7.92))
    filament(m,path,1.08,i===6?flash:woven,CLOTH,5)
  }
  m.labelSection?.('Welt pockets')
  for(const d of sides){
    const seam=[[175,d*63,d*74],[221,d*81,d*95],[282,d*118,d*127]]
    const welts=seam.map(([y,x1,x2])=>[y,d*6+x1,d*11+x2])
    patch(m,at,seam,color,CLOTH,5,-1,2.26,(p,u,v)=>{p[4]=.64})
    const strip=patch(m,at,welts,o.shell,CLOTH,6,-1,5.42,(p,u,v)=>{
      p[2]-=1.95*sin(PI*u)
      p[3]=shade(o.shell,.93+.086*sin(PI*u))
      p[4]=.963-.21*bell(u/.143)
    })
    for(const u of [.112,.828])stitches(m,v=>plus(strip(u,v),[0,0,-1],.78),121,
      u<.4?thread:color,.79,4.76)
    const p=strip(.63,.91)
    fastener(m,plus(p,[0,0,-1],1.6),4.15,ochre,false)
  }
  m.labelSection?.('Waist binding')
  hems(m,[[35,148,108,4],[41,152,110,4],[69,154,112,6],[83,155,113,6],[96,152,109,6]],
    pad,CLOTH,40)
  hems(m,[[52,154,112,5],[56,154.6,112.5,5]],flash,CLOTH,40)
  hems(m,[[61,155,112.7,6],[65,155.34,113.1,6]],woven,CLOTH,40)
  m.labelSection?.('Jade pendant')
  jadeDrop(m,0)
  monitor(m,at,o)
}

// The necklace follows the chest underneath the opening. The centre of
// an open jacket lies between its lapels, so it has no outer cloth sample.
function jadeDrop(m,drop){
  const front=drop*.22
  for(const d of sides){
    const points=[[0,0,489-drop,-116-front],[.21,21,501-.75*drop,-113-front],
      [.48,34,521-.4*drop,-105],[.72,42,548,-89],[.86,49,561,-72],[1,56,573,-42]]
    filament(m,sample(21,v=>{
      const [x,y,z]=cut(points,v)
      return [x*d,y,z]
    }),1.06,ochre,METAL,5)
  }
  dot(m,[0,478-drop,-117.8-front],[10.61,12.46,3.29],ochre,METAL,16,6)
  dot(m,[0,478-drop,-119.6-front],[8.46,9.96,2.89],0x36726d,LEATHER,16,6)
  dot(m,[-1.41,480-drop,-122-front],[2.25,2.88,.96],0x91b6a2,METAL,8,4)
}

// The two monitor cups are tilted out from the chest. The padding, driver,
// jack, suspension fork and strap are separate objects in the Blender file.
function monitor(m,at,o){
  const pad=0x272426,caseColor=0x353434,rubber=0x212226,alloy=0x998e7e
  const accent=o.flash
  m.labelSection?.('Headphone bridge')
  const rails=[[-134,562,-62],[-132,563,-53],[-130,566,-39],
    [-115,580,-16],[-100,593,16],[-80,597,51],[-49,599,74],
    [0,601,86],[49,599,74],[80,597,51],[100,593,16],[115,580,-16],
    [130,566,-39],[132,563,-53],[134,562,-62]]
  const arch=t=>cut(rails.map(([x,y,z],i)=>[i,x,y,z]),14*t)
  sweep(m,sample(44,(t,i)=>{
    const [x,y,z]=arch(t),r=sin(PI*t)
    return [x,y,z,5.45+5.88*r,3.53+3.46*r,pad,LEATHER,.96]
  }),pad,10,[0,1,0],LEATHER,3)
  for(const k of sides){
    const rail=t=>{
      const [x,y,z]=arch(t)
      return [x*1.017,y+k*(3.68+4.49*sin(PI*t)),z*1.021]
    }
    sweep(m,sample(31,t=>{
      const p=rail(t)
      return [...p,1.28,1.69,alloy,METAL,.93]
    }),alloy,6,[0,1,0],METAL,3)
  }

  const cup=(d,t,x=0,y=0)=>{
    const n=unit([.358*d,-.105,-1]),u=unit([1,0,.358*d]),v=cross(u,n)
    return plus(plus(plus([89*d,516,-107],n,t),u,x),v,y)
  }
  function shell(d,rows,color,mat,n=34,pleats=false){
    ring(m,n,rows.length-1,(a,v,i,j)=>{
      const [t,r,h,k=1]=rows[j]
      const ridge=pleats?.63*cos(21*a+.16*t)*sin(v*PI):0
      const p=cup(d,t,sin(a)*(r+ridge),-cos(a)*(h+ridge))
      p[3]=shade(color,.973+.088*ridge+.032*cos(a*3.1))
      p[4]=k;p[5]=.036*a;p[6]=.001*t
      return p
    },color,mat)
  }
  for(const d of sides){
    m.labelSection?.('Circumaural cushion')
    shell(d,[[-5,7,9,.61],[-5,25,29,.77],[-3,31,34,.79],
      [1,35.6,40,.87],[7,38,43],[12,37.4,42.5],[17,34.7,40.5],
      [19,28,32,.78]],pad,LEATHER,48,true)
    m.labelSection?.('Monitor housing')
    shell(d,[[14,31,36,.75],[16,34.5,39.6],[18,37,41.5],
      [21,37.7,42.5],[22,36.4,41.3]],caseColor,LEATHER)
    shell(d,[[21.7,36.2,41.1],[23,37,42],[25,37.2,42],[26,36.6,41.6]],
      alloy,METAL)
    shell(d,[[25,34,39,.81],[27,37.4,41.8],[31,37.4,41.9],
      [36,36.1,40.2],[39,32.6,36],[40,29,32],[40,26,29],[38,23,26]],
      rubber,LEATHER)
    shell(d,[[28,37.5,42.1],[29.8,37.6,42.2]],accent,CLOTH)
    const pivot=cup(d,24,d*37,2)
    const arm=[[128*d,570,-41],[134*d,562,-62],[140*d,556,-82],
      [143*d,551,-94],[143*d,544,-102],[142*d,534,-110],pivot]
    sweep(m,arm.map(p=>[...p,4.38,4.82]),alloy,7,[0,1,0],METAL,3)
    const channel=arm.map(([x,y,z])=>[x+3.1*d,y,z-2.7])
    filament(m,channel,1.56,0x514b44,LEATHER,5)
    const link=[134*d,561,-62]
    sweep(m,[[link[0]-d*2.7,link[1]+4,link[2]+10,6.12,7.6],
      [link[0],link[1],link[2],6.92,7.7],[link[0]+d*2.86,link[1]-3,link[2]-10.43,6.12,7.5]],
      caseColor,8,[0,1,0],LEATHER,3)
    dot(m,pivot,[8.77,10.24,10.1],caseColor,LEATHER,13,6)
    dot(m,[pivot[0]+7*d,pivot[1],pivot[2]],[3.16,6.26,6.26],alloy,METAL,10,5)
  }
  m.labelSection?.('Studio cable')
  const start=cup(1,28,1,-41),q=cup(1,28,1,-54)
  sweep(m,[[...start,4.33],[...q,3.91]],rubber,8,[1,0,0],LEATHER,3)
  for(let i=0;i<3;i++){
    const low=aim(start,q,.21+i*.23),high=aim(start,q,.31+i*.23)
    sweep(m,[[...low,4.58],[...high,4.63]],caseColor,7,[1,0,0],LEATHER)
  }
  const route=[[0,...q],[.13,100,429,-156],[.31,90,379,-158],
    [.54,68,335,-137],[.72,61,277,-124],[.88,77,239,-109],[1,94,222,-78]]
  const path=sample(38,t=>{
    const [x,y,z]=cut(route,t)
    const stop=at(x,y,-1,4.76)
    const drop=ease(.872,1,t)
    const d=lerp(min(z,stop[2]),z,drop)
    return [x,y,d,2.16,2.16,rubber,LEATHER,.963]
  })
  sweep(m,path,rubber,7,[1,0,0],LEATHER)

  // A complete fallback grille is available even before the optional
  // turned aluminium trim and the raised station logos have streamed.
  m.labelSection?.('Driver grilles')
  for(const d of sides){
    shell(d,[[37,24,28],[39,27,30],[41,26,29],[42,24,27]],
      alloy,METAL,28)
    shell(d,[[41,24,27],[42.2,23,26],[42.7,7,8],[42.73,.17,.19]],
      caseColor,LEATHER,30)
    for(let i=0;i<7;i++){
      const x=(i-3)*4.84,y=[3.6,6.9,11,7,13.4,8.5,4.2][i]
      const line=[cup(d,43.2,x,-y),cup(d,43.2,x,y)]
      filament(m,line,1.27,i===4?accent:o.woven,CLOTH,5)
    }
  }
}


function body(m,o){
  undershirt(m,o)
  const at=dress(m,o)
  facing(m,at,o)
  collar(m,at,o)
  if(o.studio)broadcast(m,at,o)
  else if(o.lead)racing(m,at,o)
  else if(o.cab)cabPockets(m,at,o)
  else{
    const detail={6:'Lifeguard whistle',7:'Pilot wings',8:'Pocket radio',
      10:'Racing number',11:'Camera and strap',14:'Family locket'}[o.id]
    if(detail)m.labelSection?.(detail)
    if(o.id===14)jadeDrop(m,14)
    else accessories(m,o.s,o.id,at,patch,false)
  }
}


// Limb axes are local -Y. The side seam is behind the elbow so the wearer
// can reach forward without exposing the inside of a sleeve.
function skinLimb(m,o,d,fore){
  m.labelSection?.('Arm')
  const k=o.sleeve,skin=o.skin
  const rows=fore?
    [[-273,19,24,-2],[-251,23.8,31,-1],[-231,24,32,-1],[-197,27,34,0],
      [-141,33,39,2],[-88,41,46,3],[-59,43,47,3],[-18,40,44,2],[4,37,41,3],[21,28,30,3]]:
    [[-328,27,32,1],[-304,39,43,1],[-281,42,45,1],[-239,43,49,-2],
      [-195,50,54,-3],[-163,53,56,-1],[-132,46,48,1]]
  const low=rows[0][0],high=rows.at(-1)[0]
  return ring(m,27,fore?34:24,(a,v)=>{
    const y=lerp(low,high,v),[x,r,c]=cut(rows,y)
    const sx=sin(a)*d,cz=cos(a)
    const radial=fore?bell((y+83)/67):bell((y+212)/56)
    const muscle=fore?2.54*bell((sx-.52+.0017*y)/.47)*radial:
      (2.21*cz+1.91*bell((sx-.23)/.33))*radial
    const tendon=fore?1.52*bell((cz-.19-.35*sin(.015*y))/.139)*max(0,sx)*ease(-63,-174,y):0
    const vein=fore?bell((cz+.029+.227*sin(.028*y+d))/.066)*ease(.31,.9,sx)*bell((y+149)/126):0
    const crease=bell((y+(fore?15:284)+3.6*sx)/4.3)*max(0,cz)
    const fold=muscle+tendon+vein*(o.cab?1.3:.56)-1.4*crease
    const tone=tint(skin,.032*sx-.051*cz-.061*crease-.026*vein+.016*sin(7*a+.047*y))
    const color=mixColor(tone,0x805047,.153*bell((y+(fore?0:301))/47))
    const light=fore?.968:.97-.239*ease(-223,-178,y)
    // Each end runs out tangent to the shared articular surface. Let a
    // short return continue under it so an extreme flex cannot open a hole.
    const elbowDistance=fore?-y:y+301
    const wristDistance=fore?y+259:100
    const join=ease(32,0,min(elbowDistance,wristDistance))
    const gap=min(elbowDistance,wristDistance)
    const radius=elbowDistance<wristDistance?42.3:26.3
    const jointRadius=radius-.2*bell(gap/8)-.023*min(0,gap)**2
    const toneAtJoint=mixColor(skin,0x874732,elbowDistance<wristDistance?.116:.02)
    return [sin(a)*lerp(x+fold,jointRadius,join)*k,y,
      (c*(1-join)-lerp(r+fold,jointRadius,join)*cz)*k,mixColor(color,toneAtJoint,join),
      lerp(light-.125*crease,.963,join),a*.045,.001*y]
  },skin,SKIN,.096)
}

function armhole(m,o,d,fore){
  m.labelSection?.('Sleeve')
  const {sleeve:k,lead,cab,short}=o
  const cuff=short?-196:-334
  const pattern=fore?[
    [-225,44,45,-1,0],[-208,52,54,-1,0],[-194,55,57,-1,0],[-157,52,57,-2,0],
    [-106,58,60,-2,0],[-72,58,63,0,0],[-46,57,58,1,0],[-13,54,56,1,0],
    [5,51,54,1,0],[24,43,47,2,0],[37,28,35,3,0]]:
    [[-334,26,34,3,0],[-318,46,49,3,0],[-297,51,56,1,0],[-273,55,58,0,0],
    [-225,58,61,-2,0],[-193,63,67,-1,0],[-173,65,68,0,0],[-151,68,72,1,0],
    [-109,69,76,1,0],[-67,71,79,0,-1],[-28,74,79,2,-3],[-3,71,77,2,-5],
    [19,62,69,1,-10],[36,54,56,1,-18],[49,39,42,0,-25],[59,20,23,0,-31],[64,7,9,0,-36]]
  const low=fore?-225:cuff,high=pattern.at(-1)[0]
  const count=fore?32:38
  const length=fore?37:short?41:55
  const pull=fore?-193:short?-165:-251
  const surface=ring(m,count,length,(a,v)=>{
    const y=lerp(low,high,v),[x,r,c,q]=cut(pattern,y)
    const t=sin(a)*d,h=cos(a)
    const cap=fore?1:ease(55,5,y)
    const seam=bell((t+.562)/.085)*max(0,-h)
    const bunch=bell((y-pull)/(fore?39:62))
    const crease=bell((y+(fore?44:262))/57)
    const field=y-13*h+12*t+3.1*cos(5*a+.038*y)
    const tight=sin(.16*field+d)+.47*cos(.237*field+1.2*t)
    const bias=sin(9*a+.019*y+.31*cos(.02*y))+sin(15*a-.026*y)*.43
    const join=ease(32,0,fore?-y:y+301)
    const cuff=fore?ease(-196,-224,y):0
    const ridge=cap*(1.41*bias+bunch*2.35*tight+crease*3.34*sin(.123*field+.38)+1.2*seam)*(1-.83*join)*(1-.68*cuff)
    const hollow=ease(-.46,-1,t)*bell((y+76)/73)
    const ao=.984-.159*hollow-.091*bell((t+.49)/.077)*max(0,-h)-.052*clamp(-ridge*.21)
    const col=shade(o.shell,.962+.026*h+.017*cos(5.62*a+.013*y)+ridge*.0077)
    const inner=fore?(7.3*bell((y+102)/48)+6.4*bell((y+174)/38))*ease(-.4,-1,t):0
    const boundary=53.63-.019*min(0,fore?-y:y+301)**2
    const rx=lerp(x+ridge-inner,boundary,join)
    const rz=lerp(r+ridge,boundary,join)
    return [(sin(a)*rx+d*q)*k,y,(c*(1-join)-h*rz)*k,mixColor(col,shade(o.shell,.962),join),
      lerp(ao,.965,join),a*.061,.001*y]
  },o.shell,o.fabric,.151)
  const point=(u,y,r=0)=>{
    const a=TAU*(u-.5),p=surface(u,(y-low)/(high-low))
    p[0]+=sin(a)*r
    p[2]-=cos(a)*r
    return p
  }
  const band=(y0,y1,color,mat,depth=1.94,n=4)=>{
    ring(m,count,n,(a,v)=>{
      const y=lerp(y0,y1,v),p=point(.5+a/TAU,y,depth+.53*sin(v*PI))
      p[3]=tint(color,.043*sin(PI*v))
      p[4]=.93+.055*sin(PI*v)
      p[5]=.061*a;p[6]=.001*y
      return p
    },color,mat)
    if(!short)for(const edge of [0,1]){
      ring(m,count,1,(a,v)=>{
        const offset=edge?1-v:v
        const y=(edge?y1:y0)+(edge?1:-1)*.44*(1-offset)
        const p=point(.5+a/TAU,y,lerp(-.89,depth,offset))
        p[3]=shade(color,.74+.21*offset)
        return p
      },color,mat)
    }
  }
  if(!fore){
    // Close the gathered sleeve crown, also visible on a high-angle shot.
    const p=surface(.5,1),q=surface(0,1)
    const v=m.vert(.0005*(p[0]+q[0]),.001*(high+.92),.0005*(p[2]+q[2]),0,1,0,
      shade(o.shell,.97),o.fabric,0,.001*high)
    for(let i=0;i<=count;i++){
      const a=surface(i/count,1)
      const j=m.vert(a[0]*.001,a[1]*.001,a[2]*.001,0,1,0,shade(o.shell,.97),
        o.fabric,.061*TAU*(i/count-.5),.001*high)
      if(i)m.index(j-1,v,j)
    }
  }
  const seamU=.5-d*.387
  filament(m,sample(29,t=>point(seamU,lerp(low+6,high-27,t),.73)),.84,shade(o.color,.83),CLOTH,4)
  if(fore){
    m.labelSection?.('Knit cuff')
    const rows=[[-259,33,38],[-253,37,40],[-243,38,41],[-219,45,46],[-212,47,48],[-207,46,49]]
    const knit=ring(m,54,9,(a,v)=>{
      const y=lerp(-259,-207,v),[x,r]=cut(rows,y)
      const ridge=.63*cos(26*a)
      const c=shade(denim,1+.11*ridge)
      return [k*(x+ridge)*sin(a),y,-k*(r+ridge)*cos(a),c,.87+.11*sin(PI*v),a*.038,y*.001]
    },denim,CLOTH)
    // Keep both facing stripes parallel to the ribbing. Sampling from
    // the triangulated cuff avoids the broken line of an intersecting ring.
    const facing=(y0,y1,color)=>ring(m,54,2,(a,v)=>{
      const y=lerp(y0,y1,v),p=knit(.5+a/TAU,(y+259)/52)
      return [p[0]+sin(a)*.58,y,p[2]-cos(a)*.58,
        shade(color,.971+.051*cos(26*a)),.963,a*.038,y*.001]
    },color,CLOTH)
    facing(-248,-244,o.woven)
    if(d===1||!lead)facing(-241,-238,o.flash)
    hems(m,[[-258,33.2*k,38.4*k],[-257,25*k,30*k]],ink,CLOTH,25)
  }else if(short){
    m.labelSection?.('Turned sleeve cuff')
    band(-195,-158,o.shell,DYE,2.77,7)
    band(-192,-189,o.woven,CLOTH,4.4,1)
    band(-164,-160,cab?0x967456:o.flash,CLOTH,4.68,1)
    // Turn the cuff back into the sleeve and close its lining. The
    // underarm stays covered when the camera is below the reaching hand.
    ring(m,count,4,(a,v)=>{
      const p=point(.5+a/TAU,-187-v*7,lerp(-18,2.84,v))
      p[1]-=3.33*sin(PI*v)
      p[4]=.53+.47*v
      return p
    },o.woven,CLOTH)
  }else if(o.studio){
    m.labelSection?.('Varsity sleeve')
    band(-101,-76,o.woven,CLOTH,1.56,4)
    band(-111,-106,o.flash,CLOTH,1.75,2)
  }else if(lead||o.worker){
    m.labelSection?.('Arm stripe')
    band(-86,-52,o.woven,CLOTH)
    band(-95,-91,o.flash,CLOTH,2.2,2)
  }
  if(!fore){
    // Topstitching follows the sleeve's crown rather than forming a
    // horizontal ring at the shoulder joint.
    for(const offset of [0,4]){
      filament(m,sample(41,t=>{
        const a=d*(t*4.64-.74),u=(a/TAU+1.5)%1
        const y=-31+47*sin(a)*d+5*cos(2*a)-offset
        return point(u,y,1.21)
      }),offset?.51:.69,offset?o.thread:shade(o.color,1.31),CLOTH,4)
    }
  }
}

function elbow(m,o,d){
  const k=o.sleeve,naked=o.short
  const color=naked?o.skin:o.shell
  if(naked){
    ring(m,34,22,(a,v)=>{
      const latitude=(v-.5)*3.117
      const u=sin(a)*d,z=cos(a),y=42.62*sin(latitude)
      const tip=bell((y+1.3)/12)*max(0,-z)**3
      const radius=k*(42.62+1.47*tip)*cos(latitude)
      const tone=tint(mixColor(color,0x874732,.116),.014*tip)
      return [sin(a)*radius,y,-z*radius,tone,.963,a*.043,.001*y]
    },color,SKIN)
    return
  }
  ring(m,31,21,(a,v)=>{
    const b=(v-.5)*3.11
    const y=54*sin(b)
    const gather=1.36*max(0,-cos(a))*sin(.17*y+2*sin(a)*d)
    const radius=(54.13+gather)*cos(b)*k
    return [sin(a)*radius,y,-cos(a)*radius,shade(color,.962+.0083*gather),.965,a*.054,.001*y]
  },color,o.fabric)
}

function wristwatch(m,o,d){
  const k=o.sleeve
  const {cab,lead}=o
  if(!cab&&!lead&&o.id!==7&&o.id!==14)return
  m.labelSection?.('Wristwatch')
  const y=lead?-231:-222,r=lead?42:28.5,z=lead?45:35.4
  const leather=cab?0x4c3021:0x282725
  const metal=cab?ochre:0x989d99
  hems(m,[[y-12,(r-1)*k,(z-1)*k],[y-11,r*k,z*k],[y+11,(r+1)*k,(z+1)*k],[y+12,r*k,z*k]],leather,LEATHER,27)
  for(const s of sides)hems(m,[[y+8*s,(r+1.24)*k,(z+1.33)*k],[y+8*s+1,(r+1.23)*k,(z+1.31)*k]],0x94714f,LEATHER,27)
  const x=d*k*r
  for(const [w,r,h,col,mat] of [[2.4,19,6,metal,METAL],[7,17,3.8,0x1e2526,0],[9,14,2.1,0x3e4543,0]]){
    dot(m,[x+d*w,y,0],[h,r,r],col,mat,16,6)
  }
  for(let i=0;i<12;i++){
    const a=i/6*PI
    dot(m,[x+d*11.05,y+12.7*cos(a),12.7*sin(a)],[.48,1.1,1.1],0xcfbb97,METAL,5,3)
  }
  for(const [dz,dy] of [[8,1.57],[-2,10]]){
    filament(m,[[x+d*11.12,y,0],[x+d*11.12,y+dy,dz]],.84,0xebdaa8,METAL)
  }
  dot(m,[x+d*3.6,y-2,18.3],[2.5,2.7,2.2],metal,METAL,8,4)
}


// The hand is in the rig's relaxed, palm-in orientation. +X is the back
// of the right hand, -Z the thumb side. The two sides are actual mirrors,
// including the opposed thumb, nail beds and the curve of the knuckles.
function palm(m,o,d){
  m.labelSection?.('Palm')
  const k=o.sleeve,glove=o.lead||o.worker,c=glove?0x393435:o.skin
  const rows=[
    [-106,3,13,3,-4],[-101,8,24,1,-3],[-93,14,39,-.5,-1],[-82,18,42,0,0],
    [-66,21.8,43.8,-1,-1],[-47,27,42,-3,-1],[-29,26.8,37,-3,-1],
    [-9,24.1,32,0,-1],[7,22.4,31,0,0],[24,18.1,23,0,0],[29,7,9,0,0]
  ]
  const outer=ring(m,34,32,(a,v)=>{
    const y=lerp(-106,29,v),[x,r,q,z0]=cut(rows,y)
    const t=sin(a)*d,h=cos(a),z=z0-r*h
    const dorsal=max(0,t),inside=max(0,-t)
    let ridge=0
    for(let i=0;i<4;i++){
      const n=(i-1.5)*20.05,dy=[91,95,89,82][i]
      const path=(.43+.64*ease(-8,-86,y))*n
      const tendon=bell((z-path)/4.3)*bell((y+54)/34)
      const joint=bell((z-n)/9.6)*bell((y+dy)/9.43)
      ridge+=tendon*(o.cab?2.12:1.6)+joint*2.7
    }
    const pad=4.3*bell((z+17)/18)*bell((y+42)/25)+2.4*bell((z-16)/15)*bell((y+62)/37)
    const hollow=2.36*bell(z/13)*bell((y+63)/18)
    const wrinkle=bell((y+65-.397*z)/2.3)+bell((y+77+.15*z)/2)+bell((y+6-.09*z)/3.3)
    const volume=dorsal*ridge+inside*(pad-hollow-.96*wrinkle)
    const x0=sin(a)*(x+volume+1.64*h*h+(glove?1.57:0))+d*q
    const warm=inside*(.089-.057*wrinkle)+.019*ridge-.047*bell((y+82)/21)
    const tone=glove?shade(c,.91+.045*ridge+.06*sin(4*a+.12*y)):tint(c,warm)
    const reach=glove?0:ease(-25,-1,y),rJoint=26.23-.031*max(0,y)**2
    const knuckles=(5.4*h*h+4.3*max(0,-h)+1.4*cos(.285*z))*ease(-72,-98,y)
    return [k*lerp(x0,sin(a)*rJoint,reach),k*(y+knuckles),k*lerp(z-.83*h*ridge,-h*rJoint,reach),
      mixColor(tone,mixColor(c,0x874732,.02),reach),
      lerp(.976-.082*wrinkle*inside-.13*ease(-87,-103,y),.963,reach),a*.034,.001*y]
  },c,glove?LEATHER:SKIN,.091)
  if(o.short){
    ring(m,25,15,(a,v)=>{
      const b=(v-.5)*3.108,r=26.58*k
      return [r*cos(b)*sin(a),r*sin(b),-r*cos(b)*cos(a),mixColor(c,0x874732,.02),.963]
    },c,SKIN)
  }
  if(glove){
    m.labelSection?.('Glove strap')
    const y=2*k
    hems(m,[[-18*k,26.3*k,33.5*k],[-15*k,28*k,35.6*k],[y,27.5*k,34*k],
      [6*k,24*k,32*k]],ink,LEATHER,27)
    for(const edge of [0,1]){
      const line=sample(16,t=>outer(.5+d*(.046+t*.384),.573+.104*edge+.031*t))
      filament(m,line.map(p=>[p[0]+d*1.16,p[1],p[2]]),.864,edge?0x211e1d:0x9d8163,LEATHER)
    }
    dot(m,[28*d*k,-24*k,-8*k],[3.3*k,6.1*k,6.1*k],steel,METAL,9,5)
    for(let i=0;i<3;i++){
      const z=16*(i-1)*k
      dot(m,[d*25.4*k,-67*k,z],[1.84*k,4.4*k,3.54*k],0x211e1f,LEATHER,7,4)
    }
  }
}

function finger(m,o,d,index){
  const thumb=index===4,glove=o.lead||o.worker,k=o.sleeve
  const z0=[-30.6,-10.2,10.2,29.3,0][index]
  const root=[76,79,75,71,0][index]
  const length=[100,108,104,83,0][index]
  const scale=[1.012,1.043,.975,.854,1.187][index]
  const size=[[0,8.8,9.34],[.11,11.02,11.12],[.2,10.18,10.24],[.31,9.84,9.76],
    [.48,8.62,9.09],[.541,9.36,9.36],[.61,8.69,8.5],[.718,7.76,7.67],
    [.763,8.28,7.89],[.81,7.76,7.61],[.901,7.14,7.35],[.952,6.11,6.24],
    [.978,4.62,4.83],[1,1.01,1.02]]
  const thumbPath=[[0,-9,-18,-17,13,16],[.09,-13,-30,-24,18,18.5],
    [.27,-21,-48,-32,17.4,16.3],[.458,-30,-62,-41,13.6,13.5],
    [.588,-36,-73,-44,11.7,11.6],[.698,-39,-82,-44,11.2,11.9],
    [.81,-41,-91,-42,10.26,10.22],[.896,-41,-96,-39,9.39,9.87],
    [.959,-41,-100,-36,8.1,7.4],[.983,-41,-102.3,-35,5.02,4.9],[1,-41,-103,-34,1,1]]
  const count=21,segments=14
  const centres=sample(count,t=>{
    if(thumb){
      const [x,y,z,r,w]=cut(thumbPath,t)
      return [d*k*x,y*k,z*k,r*k,w*k]
    }
    const [r,w]=cut(size,t)
    const curl=31+4.3*index
    const x=5.1+2.56*sin(t*PI)-4.96*t-curl*(.34*t*t+.66*t**3)
    const y=-root-t*length+(11+1.4*index)*t**4
    const z=z0+(index-1.42)*2.46*t+1.18*sin(t*PI)*Math.sign(z0)
    return [d*k*x,y*k,z*k,r*scale*k,w*scale*k]
  })
  const bases=centres.map((p,j)=>{
    const t=unit(sub(centres[j+1]||p,centres[j-1]||p))
    const across=unit(cross(thumb?[-d*.48,0,-1]:[d,0,0],t))
    return [cross(t,across),across]
  })
  const skin=o.skin,leather=0x383435
  const grid=ring(m,segments,count,(a,t,i,j)=>{
    const p=centres[j],[U,V]=bases[j],q=cos(a)
    const joint=bell((t-(thumb?.713:.537))/.031)+bell((t-.771)/.024)
    const pad=bell((t-.873)/.081)*max(0,-q)
    const inset=joint*max(0,-q)*.87
    const A=q*(p[3]+pad-inset),B=sin(a)*p[4]
    const pt=plus(plus(p,U,A),V,B)
    const warm=.071*max(0,-q)+.055*pad-.059*joint-.019*sin(PI*t+.8)
    pt[3]=tint(skin,warm)
    pt[4]=.98-.18*joint*max(0,-q)-.14*ease(.315,.12,t)
    pt[5]=.01*a;pt[6]=.103*t
    return pt
  },skin,SKIN,.077)
  if(glove){
    const edge=thumb?.638:.354+.011*index
    ring(m,segments,8,(a,v)=>{
      const u=.5+a/TAU,t=v*edge
      const p=grid(u,t)
      const axis=unit(sub(p,centres[Math.round(t*count)]))
      const q=plus(p,axis,1.56+.61*bell((v-.884)/.09))
      q[3]=shade(leather,.94+.139*bell((v-.921)/.073))
      q[4]=.95-.17*bell((v-.68)/.145)
      return q
    },leather,LEATHER,.039)
  }
  // Close the pad with a gently domed fingertip and add an oval nail
  // with a warm, translucent-looking bed and a lighter distal edge.
  const end=centres.at(-1),v=unit(sub(end,centres.at(-2)))
  const apex=plus(end,v,.28)
  const tip=m.vert(apex[0]*.001,apex[1]*.001,apex[2]*.001,...v,tint(skin,.056),SKIN)
  for(let i=0;i<segments;i++){
    const a=grid(i/segments,1),b=grid((i+1)/segments,1)
    const prev=m.vert(...a.slice(0,3).map(n=>n*.001),...v,tint(skin,.043),SKIN)
    const next=m.vert(...b.slice(0,3).map(n=>n*.001),...v,tint(skin,.043),SKIN)
    m.index(prev,tip,next)
  }
  const nail=mixColor(skin,0xf5c1a8,.48)
  weave(m,6,6,(u,v)=>{
    const a=(u-.5)*1.48*(.83+.18*sin(PI*v))
    const t=lerp(thumb?.777:.824,.943,v)-.025*a*a*(2*v-1)
    const p=grid(a/TAU+.5,t)
    const q=plus(p,bases[Math.round(t*count)][0],.49+.26*sin(v*PI))
    q[3]=mixColor(nail,0xffdbbe,.35*ease(.79,1,v))
    q[4]=.95-.12*bell(v/.17)
    return q
  },nail,SKIN)
}


/** Add the chest, neck and both arms to a close-up rig. Keep the existing
 * pelvis, head and leg builders. All cloth is self-contained and static. */
export function cinematicCostume(add,s,style,skinOverride){
  const o=look(s,style,skinOverride)
  body(add('body'),o)
  throat(add('nape'),o)
  for(const d of sides){
    const l=axis(d)
    const upper=add('arm'+l),fore=add('fore'+l)
    if(o.short){
      skinLimb(upper,o,d,false)
      skinLimb(fore,o,d,true)
    }else armhole(fore,o,d,true)
    armhole(upper,o,d,false)
    if(d===-1)wristwatch(fore,o,d)
    elbow(add('elbow'+l),o,d)
    palm(add('hand'+l),o,d)
    const group=add('grip'+l)
    for(let i=1;i<=3;i++)finger(group,o,d,i)
    finger(add('index'+l),o,d,0)
    finger(add('thumb'+l),o,d,4)
  }
}

// Mid-joint frames take up the small gap created by the rigid segments
// during deep bends. Re-orthogonalise to preserve volume at the elbow.
function blend(out,key,a,b,t){
  const m=out[key]??(out[key]=new Float32Array(16))
  const x=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t),z=lerp(a[2],b[2],t)
  const rx=lerp(a[4],b[4],t),ry=lerp(a[5],b[5],t),rz=lerp(a[6],b[6],t)
  const n=1/(sqrt(rx*rx+ry*ry+rz*rz)||1)
  const ux=rx*n,uy=ry*n,uz=rz*n
  const vx=y*uz-z*uy,vy=z*ux-x*uz,vz=x*uy-y*ux
  const r=1/(sqrt(vx*vx+vy*vy+vz*vz)||1)
  m[0]=(uy*vz-uz*vy)*r;m[1]=(uz*vx-ux*vz)*r;m[2]=(ux*vy-uy*vx)*r
  m[4]=ux;m[5]=uy;m[6]=uz
  m[8]=vx*r;m[9]=vy*r;m[10]=vz*r
  m[12]=b[12];m[13]=b[13];m[14]=b[14];m[15]=1
  return m
}
const jointTmp=new Float32Array(16)
function flex(out,key,hand,x,y,z,rx,ry,rz){
  const m=out[key]??(out[key]=new Float32Array(16))
  const a=transform(0,0,0,rx,ry,rz,1,1,1,jointTmp)
  for(let i=0;i<3;i++){
    const u=hand[i],v=hand[i+4],w=hand[i+8]
    m[i]=u*a[0]+v*a[1]+w*a[2]
    m[i+4]=u*a[4]+v*a[5]+w*a[6]
    m[i+8]=u*a[8]+v*a[9]+w*a[10]
    m[i+12]=hand[i+12]+x*(u-m[i])+y*(v-m[i+4])+z*(w-m[i+8])
  }
  m[15]=1
}

/** Apply once after pose and aimGaze. This does not mutate any of their
 * bone matrices. The coarse street and vehicle rigs need no new work. */
export function costumePose(frames,action='idle',phase=0,speed=0,speaking){
  const h=frames.head,b=frames.body
  // A small fraction of the gaze rotates about the base of the neck.
  // This keeps the clavicles inside the shirt and preserves the jawline.
  const neck=blend(frames,'nape',b,h,.19)
  for(let i=0;i<3;i++)neck[12+i]+=.059*(neck[i+4]-b[i+4])
  // The cut edge under the skull moves rearward on a deep nod. Counter
  // the pitch around the pit of the throat. Clavicles stay inside the
  // undershirt while the rear opening remains covered during a reach.
  const pitch=h[4]*b[8]+h[5]*b[9]+h[6]*b[10]
  const roll=h[4]*b[0]+h[5]*b[1]+h[6]*b[2]
  const weight=1-.77*clamp((pitch+.11)/.11)
  const angle=-.34*pitch*weight,s=sin(angle),c=cos(angle)
  for(let col=0;col<12;col+=4){
    const x=neck[col],y=neck[col+1],z=neck[col+2]
    const vy=x*b[4]+y*b[5]+z*b[6],vz=x*b[8]+y*b[9]+z*b[10]
    const dy=(c-1)*vy-s*vz,dz=s*vy+(c-1)*vz
    for(let i=0;i<3;i++){
      const delta=dy*b[4+i]+dz*b[8+i]
      neck[col+i]+=delta
      if(col===4)neck[12+i]+=.137*delta-.016*pitch*weight*b[8+i]-.034*roll*b[i]
    }
  }
  const voice=Number.isFinite(speaking)?clamp(speaking):Number(action==='talk')
  for(const d of sides){
    const l=axis(d),arm=frames['arm'+l],fore=frames['fore'+l],hand=frames['hand'+l]
    blend(frames,'elbow'+l,arm,fore,.5)
    const reach=action==='reach'&&d===(speed<0?-1:1)?ease(0,1,phase):0
    const gesture=voice*ease(-.79,.93,d*sin(phase-.24))
    const point=gesture*ease(.08,.99,sin(phase*2+.57*d))
    const drift=.016*sin(phase*2+d*.54)*(1-reach)
    const pick=reach*ease(.63,.99,phase)
    const width=abs((arm[12]-b[12])*b[0]+(arm[13]-b[13])*b[1]+(arm[14]-b[14])*b[2])
    const k=width<.177?.894:1
    flex(frames,'index'+l,hand,.003*k*d,-.088*k,-.029*k,
      -.076*point+.052*pick,0,d*(.32*point+.155*reach-.133*pick+.04*gesture+drift))
    flex(frames,'grip'+l,hand,.006*k*d,-.084*k,.009*k,
      .057*gesture,-.051*d*gesture,d*(-.116-.273*point-.092*pick+.17*gesture+drift))
    flex(frames,'thumb'+l,hand,-.011*k*d,-.032*k,-.022*k,
      -.16*gesture+.37*pick,d*(.05*gesture+.21*reach),d*(.019*gesture+.212*pick-.04*reach))
  }
  return frames
}

