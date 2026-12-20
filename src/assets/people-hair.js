// Separate silhouettes around a shared scalp. Locks are swept ellipses with
// a wide root and a tapered tip, including at the nape, facing the game camera.
import {finishing,gleam} from './people-groom.js'
import {TAU,unit,shade,mixColor} from '../core/math.js'
import {sides,ink,dot,loft,surface,sweep,smooth} from './people-form.js'

const {cos,sin,abs}=Math

// Groom only the actors seen in close-up. The ridges use the normals of
// each guide surface, so flyaways run over the crown and around each curl
// instead of crossing the interior of a lock.
function highlights(m,s,rows,color,step=2){
  const n=rows.length-1,count=rows[0].length
  const silver=s.slot===12||s.slot===14
  for(let j=0;j<count-1;j+=step){
    const value=sin(14.86*j+.14*count)
    const glint=silver&&j%6===2?mixColor(color,0xfff0df,.61):
      value>-.21?gleam(s,color,.25+.237*value):shade(color,.74+.164*value)
    const strand=[]
    for(let i=0;i<=n;i++){
      const point=rows[i][j],next=rows[i][j+1]
      const a=rows[i-1]?.[j]||point,b=rows[i+1]?.[j]||point
      const x=next[0]-point[0],y=next[1]-point[1],z=next[2]-point[2]
      const gx=b[0]-a[0],gy=b[1]-a[1],gz=b[2]-a[2]
      const normal=unit([gy*z-gz*y,gz*x-gx*z,gx*y-gy*x])
      const w=sin(Math.PI*(i+.61)/(n+1.22))**.59
      const size=Math.hypot(x,y,z),half=Math.min(.227,(.81+.35*value)/(size||1))*w
      const t=.51+.234*sin(4.11*i/n+8.84*j)
      const band=[t-half,t+half].map((u,v)=>{
        const lift=.91+.51*v*w
        return [point[0]+x*u+normal[0]*lift,point[1]+y*u+normal[1]*lift,
          point[2]+z*u+normal[2]*lift,mixColor(color,glint,.22+.714*w)]
      })
      strand.push(band)
    }
    surface(m,strand,glint)
  }
}

function groom(m,s,coarse,loop=false,cap=0){
  if(!s.film)return surface(m,coarse,s.hair,0,loop,null,cap)
  const strips=coarse.map(r=>smooth(r,loop))
  const columns=strips[0].map((_,j)=>smooth(strips.map(row=>row[j])))
  const rows=columns[0].map((_,j)=>columns.map(col=>col[j]))
  for(let i=0;i<rows.length;i++){
    for(let j=0;j<rows[i].length;j++){
      const p=rows[i][j]
      const ripple=.068*sin(j*4.728+i*.296)+.084*cos(j*1.661-.084*i)
      p[3]=shade(p[3]??s.hair,1+ripple)
      if(loop&&s.slot===10){
        const distance=(rows[i].length-j-4.3-i*.13)/1.22
        p[3]=mixColor(p[3],0xdfa671,.69*Math.exp(-distance*distance))
      }
    }
  }
  surface(m,rows,s.hair,0,loop,null,cap)
  highlights(m,s,rows,s.hair)
}


function scalp(m,s){
  const cut=s.cut
  const soft=cut==='tail'||cut==='bob',fade=cut==='fade'
  const crop=cut==='cap'||cut==='helmet',bob=cut==='bob'
  const w=s.female?.955:1,close=fade&&s.role==='runner'
  const hairline=[147,151,145,131,112,92,55,31,20,16,13]
  const rows=Array.from({length:6},()=>[])
  const n=fade?30:bob?16:20
  for(let i=0;i<n;i++){
    const t=i*TAU/n,x=sin(t),z=-cos(t),k=Math.round((i<=n/2?i:n-i)*20/n)
    const y=hairline[k]+(i%3)*1.5+(soft?5:0)-(crop?5:0)
    const scratch=fade?sin(11*t)*1.67+cos(7*t)*1.2:0
    const base=fade?mixColor(s.hair,s.skin,.21):shade(s.hair,.78)
    rows[0].push([x*(k>6?65:86)*w,y,z*(k>6?79:104),base,.63])
    rows[1].push([x*89*w,.75*y+41,z*(k>6?101:109),base,.85])
    rows[2].push([x*(bob?99:91)*w,.45*y+101,z*112,s.hair])
    rows[3].push([x*(fade?92+scratch:86)*w,168+scratch-z*9,z*(105+scratch),shade(s.hair,1+.036*scratch)])
    rows[4].push([x*(fade?77+scratch:69)*w,(fade&&!close?204:191)+scratch,z*(fade&&!close?91+scratch:82)+2,shade(s.hair,1.08+.048*scratch)])
    rows[5].push([x*38*w,(fade&&!close?223:207)+scratch,z*47+7,shade(s.hair,1.12)])
  }
  if(s.film&&!crop){
    const dome=fade&&!close?232:216
    rows.push(rows[5].map(([x,y,z,c])=>[.46*x,dome-.33*(dome-y),.44*z+4,c]))
    rows.push(rows[5].map(([x,y,z,c])=>[.17*x,dome,.16*z+5,c]))
  }
  groom(m,s,rows,true,2)
  for(const d of sides){
    const temple=[[d*68*w,148,-51,23,17],[d*79*w,101,-45,15,12],
      [d*78*w,74,-36,10,7],[d*76*w,59,-33,3,3]]
    if(s.film)temple.unshift([d*52*w,151,-42,10,9])
    sweep(m,s.film?smooth(temple,false,5):temple,s.hair,s.film?8:5,[0,0,1])
  }
}

// Fit locks to a quadratic guide with rounded changes of direction. Only
// the visible sweeps need interpolated rings. The scalp remains a single shell.
function lock(m,s,knots,color,n=5,axis=[1,0,0]){
  const path=[knots[0]]
  for(let i=1;i<knots.length-1;i++){
    const current=knots[i],prev=knots[i-1],next=knots[i+1]
    for(const neighbour of [prev,next]){
      path.push(current.map((v,k)=>v*.73+(neighbour[k]??neighbour[3])*.27))
    }
  }
  path.push(knots[knots.length-1])
  if(!s.film)return sweep(m,path,color,n,axis)
  const guide=path.map(([x,y,z,rx,ry=rx])=>[x,y,z,rx,ry])
  const curve=smooth(guide,false,5)
  const rows=sweep(m,curve,color,n+4,axis)
  highlights(m,s,rows,color,2)
}

function quiff(m,s){
  const silver=s.role==='casual',neat=s.role==='office'
  const light=shade(s.hair,silver?1.08:1.37),mid=shade(s.hair,1.14)
  // A continuous curved crown with ridges flowing from hairline to nape.
  // [elevation, depth, width, comb, fall, ripple]. Ends tuck into the scalp.
  const path=[
    [139,-85,63,13,16,1],[153,-111,70,19,21,2.2],[179,-120,77,18,29,3.8],
    [202,-103,82,9,38,4.2],[219,-67,87,-3,44,4.6],[226,-26,86,-16,48,3.8],
    [220,25,82,-23,41,3.3],[199,72,76,-24,36,2.9],[164,103,71,-20,33,1.9],
    [123,95,58,-14,24,1]
  ]
  const rows=[]
  for(let i=0;i<path.length;i++){
    const [y,z,r,comb,drop,ripple]=path[i]
    const row=[]
    for(let j=0;j<=16;j++){
      const u=(j-8)/8,sq=u*u,part=cos(j*2.48+.25*i)
      const strand=part*ripple
      const x=u*r+comb*(1-sq)
      const depth=z*(1-(silver?.48:.69)*sq)+u*8+strand*z*.006
      const h=y-drop*sq+(s.hero?u*8:0)+strand
      const height=s.hero?h:h-(silver?19:12)*sin(3.14*i/9)+(s.film&&silver&&i<5?(5-i)*2.87:0)
      const tint=shade(s.hair,1+.083*part+.04*sin(j*6-i))
      row.push([x,height,depth,tint])
    }
    rows.push(row)
  }
  groom(m,s,rows)
  if(silver||neat){
    for(const d of sides){
      lock(m,s,[[61*d,157,-61,13,7],[79*d,152,-39,18,11],[81*d,130,19,14,9],
        [73*d,101,63,2]],silver?light:mid,5,[0,1,0])
    }
    if(neat)lock(m,s,[[39,186,-64,21,16],[13,174,-107,17,11],[-26,144,-105,9,6],[-55,121,-94,1]],
      light,5,[0,1,0])
    return
  }
  lock(m,s,[[26,171,-94,18,14],[6,150,-113,12,9],[-6,124,-106,5,4],[1,112,-103,1]],mid)
  lock(m,s,[[-11,191,-82,19,16],[-58,158,-101,21,14],[-77,127,-72,9,8],[-71,97,-63,1]],light,5,[0,1,0])
  lock(m,s,[[31,204,-65,11],[14,176,-120,10],[-18,155,-113,6],[-32,128,-102,1]],light,4)
}

function crop(m,s){
  const close=s.role==='runner'
  if(close){
    // Two shaved lines above the left ear.
    for(const h of [0,7])sweep(m,[[-84,113+h,-45,1.65],[-93,126+h,-7,1.85],[-86,128+h,29,1.35]],
      mixColor(s.hair,s.skin,.6),4,[0,1,0])
  }else if(s.film)curls(m,s)
  else{
    for(let i=0;i<10;i++){
      const t=i*.628
      dot(m,[63*sin(t),205+3*sin(7*t),-72*cos(t)],[24,17,25],
        shade(s.hair,1.06+.11*sin(t*4)),0,6,3)
    }
  }
}


function ponytail(m,s,tail){
  const light=shade(s.hair,1.43)
  const student=s.role==='casual'
  for(const d of sides){
    lock(m,s,[[14*d,160,-82,24,19],[38*d,164,-92,26,18],[75*d,143,-64,17,13],[71*d,86,-66,1]],s.hair,5)
    lock(m,s,[[19*d,163,-90,12,9],[50*d,139,-95,8,6],[51*d,114,-94,1.2]],light,4)
    if(student)lock(m,s,[[55*d,148,-65,11],[69*d,110,-69,10],[60*d,67,-85,8],[67*d,29,-67,1]],light,5)
  }
  if(s.hero){
    lock(m,s,[[-29,162,-91,11,8],[-7,159,-114,7,6],[13,148,-103,1]],light,5,[0,1,0])
  }
  sweep(m,[[-6,150,81,39,37],[0,185,121,42,38],[1,177,154,38,34]],s.hair,6)
  sweep(m,[[0,184,117,43,41],[1,185,140,41,38]],s.flash,10,[1,0,0],11)
  const low=s.role==='runner'?52:student?-42:0
  lock(tail,s,[[1,178,132,34,32],[8,184,191,56,48],[9,115,223,56,46],
    [1,49+low*.33,220,43,40],[-24,-16+low*.71,213,34,21],[-20,-62+low,239,14,12],[-3,-78+low,244,1]],s.hair,7)
  lock(tail,s,[[-17,185,157,18,12],[-35,152,196,24,16],[-34,62,204,21,17],[-59,-31+low,214,11,7],[-42,-68+low,238,1]],light,5)
  sweep(tail,[[28,181,160,20,15],[46,123,211,23,17],[38,48,224,19,12],[10,-5+low,252,1]],shade(s.hair,1.17),5)
}

function bob(m,s){
  const mature=s.role==='office',beach=s.role==='tourist'
  const dark=shade(s.hair,.78),light=shade(s.hair,1.18),mid=shade(s.hair,1.08)
  const low=s.slot===14?43:mature?23:beach?-33:2
  const rows=Array.from({length:7},()=>[])
  for(let i=0;i<=16;i++){
    const t=.993+(TAU-1.986)*i/16
    const x=sin(t),z=-cos(t),p=abs(i-8),wave=sin(5*t)
    const c=shade(s.hair,1+.082*cos(7*t))
    const y=low-14+24*z+(beach?11:5)*cos(i*3)
    const q=p===8?8:0
    const flare=beach?13*cos(t*6):0
    rows[0].push([x*(91+flare),y,z*121+10-q,dark,.72])
    rows[1].push([x*(103+flare),y+12,z*128+9-q,mid])
    rows[2].push([x*(111+4*wave),y+42,z*133+7-q,c])
    rows[3].push([x*(107+5*wave),89,z*122+8-q,c])
    rows[4].push([x*101,135,z*121+6-q,s.hair])
    rows[5].push([x*86,177,z*105+2,s.hair])
    rows[6].push([x*47,205,z*72-3,s.hair])
  }
  groom(m,s,rows)
  for(const d of sides){
    const c=d===1?mid:s.hair
    const end=low-14+4*d
    const root=s.film?[[27*d,181,-53,12,10],[53*d,169,-70,22,17]]:[[35*d,189,-67,23,21]]
    lock(m,s,[...root,[70*d,145,-70,24,21],[85*d,89,-48,20,17],
      [88*d,27+low*.3,-56,19,12],[73*d,end,-76,1]],c,5,[0,0,1])
    if(mature)lock(m,s,[[64*d,162,-73,5],[81*d,96,-65,4],[87*d,32,-66,1]],0x907f82,4)
    if(beach)lock(m,s,[[56*d,153,-65,16],[83*d,115,-68,12],[63*d,32,-84,11],[93*d,-26,-68,8],[94*d,-53,-44,1]],light,5)
  }
  if(beach){
    lock(m,s,[[29,171,-57,16,12],[32,187,-89,26,19],[-6,162,-112,22,12],[-59,144,-94,12,8],[-77,109,-66,1]],light,6,[0,1,0])
    lock(m,s,[[21,169,-59,18,13],[53,177,-92,21,16],[77,118,-70,10,7],[64,88,-85,1]],mid,6)
  }else{
    lock(m,s,[[-49,178,-59,22,19],[-5,189,-106,28,19],[37,160,-103,18,12],[64,137,-86,9,6],[69,103,-69,1]],light,5,[0,1,0])
    sweep(m,[[-30,168,-81,14],[-4,148,-109,12,8],[22,136,-107,6,4],[43,117,-98,1]],s.hair,5,[0,1,0])
    lock(m,s,[[-20,180,-82,19,15],[-47,149,-95,17,12],[-69,120,-78,9,8],[-65,98,-82,1]],mid,5)
  }
}


function cap(m,s){
  const helmet=s.cut==='helmet',patrol=s.role==='patrol'
  const hat=patrol?ink:s.trim
  loft(m,s.film?28:14,[[116,99,117],[127,101,119],[145,100,118],[177,98,114],
    [204,80,89],[216,49,57],[221,14,21]],hat,helmet?0:11,2)
  dot(m,[0,120,-94],[93,8,91],hat,11,s.film?26:12,s.film?5:3)
  if(helmet){
    loft(m,s.film?28:14,[[111,114,133],[118,117,137],[124,103,122]],hat,0,0)
    sweep(m,[[0,204,-84,11,7],[0,221,-44,11,8],[0,225,12,10,7],[0,211,71,11,7]],hat,5)
    if(s.film){
      for(const d of sides)sweep(m,[[32*d,199,-81,5.5],[39*d,212,-43,6.1],
        [38*d,217,14,5.6],[27*d,202,76,5.1]],shade(hat,1.05),7)
      loft(m,28,[[129,102,120],[138,102,120]],s.flash,11,0)
      dot(m,[0,164,-118],[23,23,5],ink,10,14,5)
      dot(m,[0,164,-121],[18,18,4],s.flash,2,14,4)
      sweep(m,[[0,154,-125,2.1],[0,175,-125,2.1]],ink,5)
      sweep(m,[[-9,163,-125,1.9],[9,163,-125,1.9]],ink,5,[0,1,0])
      sweep(m,[[-11,160,-125,2],[-8,156,-125,2],[0,154,-125,2],
        [8,156,-125,2],[11,160,-125,2]],ink,5,[0,0,1])
    }
  }else if(patrol){
    loft(m,s.film?28:14,[[129,102,120],[136,102,120]],s.trim,2,0)
    dot(m,[0,163,-115],[20,24,7],s.trim,2)
  }else dot(m,[0,162,-115],[22,17,6],s.flash,11,8)
}

function curls(m,s){
  // The cut has a close taper at the temples and short interlocking curls
  // over the crown. Each coil follows the tangent to the skull.
  for(const [count,rx,rz,h,r] of [[18,80,93,183,8.5],[21,75,85,198,10.8],[16,57,62,211,11.3],[9,27,34,220,10.5]]){
    for(let i=0;i<count;i++){
      const theta=(i+.063*count+.117*sin(29.3*i))*TAU/count
      const x=sin(theta),z=-cos(theta)
      const wave=sin(i*37.42+count*.42)
      const lift=3.5*sin(theta*2.87)+3.6*cos(theta*5.82+.87*count)
      const path=[]
      for(let j=0;j<=7;j++){
        const f=j/7,a=TAU*(f*.829-.087)+wave*.36
        const rise=sin(a)*r,t=(cos(a)+.41*(f-.5))*r
        const push=(f-.5)*17+3.16*sin(i*4.86-count*.39)
        const width=7.6+3.46*sin(f*3.14)+.82*wave
        path.push([(rx+push)*x-t*z,h+rise+4.1*wave+lift,(rz+push)*z+t*x,
          width,width*1.14,shade(s.hair,1.06+.19*wave+.15*sin(a))])
      }
      sweep(m,path,s.hair,6,[x,0,z],0,3)
    }
  }
}

function trimHair(m,s){
  if(s.slot===6){
    // Wicking hairband tied behind the left ear.
    const wrap=[123,127,137,142].map((h,i)=>Array.from({length:34},(_,j)=>{
      const t=TAU*j/34
      return [(90+2.6*sin(i))*sin(t),h-12*cos(t)+6.7*sin(t),
        -(109+3.1*sin(i))*cos(t)]
    }))
    surface(m,wrap,s.flash,11,true,[[],[s.trim],[s.flash],[s.trim]])
    dot(m,[-77,118,53],[22,14,12],s.flash,11,8,4)
    for(const d of sides)lock(m,s,[[-73,122,57,6,6],[-86,94+10*d,64,8,5],
      [-80+7*d,71+11*d,68+5*d,3,2]],s.flash,4)
  }
  if(s.slot===3||s.slot===14){
    const metal=s.slot===3?0xffce68:0xc2d5d9
    for(const y of [0,7])sweep(m,[[55,138+y,-96,1.76],[68,141+y,-91,1.88],
      [79,146+y,-81,1.91],[84,152+y,-72,1.31]],metal,6,[0,1,0],2,3)
  }
  if(s.slot===9||s.slot===14){
    const dye=s.slot===14?0xe1ccad:shade(s.hair,1.22)
    const h=s.slot===14?46:0
    if(!h)lock(m,s,[[29,168,-64,10,9],[41,194,-75,18,14],[67,162,-81,14,9],
      [76,122,-81,6,4],[73,84,-77,.82,.59]],shade(s.hair,1.07),5,[0,1,0])
    lock(m,s,[[-47,164,-76,8,4],[-76,129,-84,6,5],[-69,92,-89,4,3],
      [-76,48+h*.31,-84,2,2],[-61,-9+h,-90,.61,.59]],dye,4,[0,0,1])
    lock(m,s,[[25,167,-101,7,5],[58,149,-98,7,5],[76,108,-81,4,2],
      [63,76,-88,.6,.54]],shade(s.hair,.86),4)
  }
}


export function haircut(m,s,tail=m,slot=-1){
  if(slot>=0)s={...s,slot,film:true}
  scalp(m,s)
  if(s.cut==='sweep')quiff(m,s)
  else if(s.cut==='tail')ponytail(m,s,tail)
  else if(s.cut==='fade')crop(m,s)
  else if(s.cut==='bob')bob(m,s)
  else cap(m,s)
  if(s.film){
    trimHair(m,s)
    finishing(m,s)
  }
}
