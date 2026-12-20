// Separate silhouettes around a shared scalp. Locks are swept ellipses with
// a wide root and a tapered tip, including at the nape, facing the game camera.
import {TAU,shade,mixColor} from '../core/math.js'
import {sides,ink,dot,loft,surface,sweep} from './people-form.js'

const {cos,sin,abs}=Math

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
  surface(m,rows,s.hair,0,true,null,2)
  for(const d of sides){
    sweep(m,[[d*68*w,148,-51,23,17],[d*79*w,101,-45,15,12],[d*78*w,74,-36,10,7],[d*76*w,59,-33,3,3]],s.hair,5,[0,0,1])
  }
}

// Fit locks to a quadratic guide with rounded changes of direction. Only
// the visible sweeps need interpolated rings. The scalp remains a single shell.
function lock(m,knots,color,n=5,axis=[1,0,0]){
  const path=[knots[0]]
  for(let i=1;i<knots.length-1;i++){
    const current=knots[i],prev=knots[i-1],next=knots[i+1]
    for(const neighbour of [prev,next]){
      path.push(current.map((v,k)=>v*.73+(neighbour[k]??neighbour[3])*.27))
    }
  }
  path.push(knots[knots.length-1])
  sweep(m,path,color,n,axis)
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
      const height=s.hero?h:h-(silver?19:12)*sin(3.14*i/9)
      const tint=shade(s.hair,1+.083*part+.04*sin(j*6-i))
      row.push([x,height,depth,tint])
    }
    rows.push(row)
  }
  surface(m,rows,s.hair)
  if(silver||neat){
    for(const d of sides){
      lock(m,[[61*d,157,-61,13,7],[79*d,152,-39,18,11],[81*d,130,19,14,9],
        [73*d,101,63,2]],silver?light:mid,5,[0,1,0])
    }
    if(neat)lock(m,[[39,186,-64,21,16],[13,174,-107,17,11],[-26,144,-105,9,6],[-55,121,-94,1]],
      light,5,[0,1,0])
    return
  }
  lock(m,[[26,171,-94,18,14],[6,150,-113,12,9],[-6,124,-106,5,4],[1,112,-103,1]],mid)
  lock(m,[[-11,191,-82,19,16],[-58,158,-101,21,14],[-77,127,-72,9,8],[-71,97,-63,1]],light,5,[0,1,0])
  lock(m,[[31,204,-65,11],[14,176,-120,10],[-18,155,-113,6],[-32,128,-102,1]],light,4)
}

function crop(m,s){
  const close=s.role==='runner'
  if(close){
    // A pair of clipped lines above Luz's left ear.
    for(const h of [0,7])sweep(m,[[-84,113+h,-45,1.65],[-93,126+h,-7,1.85],[-86,128+h,29,1.35]],
      mixColor(s.hair,s.skin,.6),4,[0,1,0])
  }else{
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
    lock(m,[[14*d,160,-82,24,19],[38*d,164,-92,26,18],[75*d,143,-64,17,13],[71*d,86,-66,1]],s.hair,5)
    lock(m,[[19*d,163,-90,12,9],[50*d,139,-95,8,6],[51*d,114,-94,1.2]],light,4)
    if(student)lock(m,[[55*d,148,-65,11],[69*d,110,-69,10],[60*d,67,-85,8],[67*d,29,-67,1]],light,5)
  }
  if(s.hero){
    lock(m,[[-29,162,-91,11,8],[-7,159,-114,7,6],[13,148,-103,1]],light,5,[0,1,0])
  }
  sweep(m,[[-6,150,81,39,37],[0,185,121,42,38],[1,177,154,38,34]],s.hair,6)
  sweep(m,[[0,184,117,43,41],[1,185,140,41,38]],s.flash,10,[1,0,0],11)
  const low=s.role==='runner'?52:student?-42:0
  lock(tail,[[1,178,132,34,32],[8,184,191,56,48],[9,115,223,56,46],
    [1,49+low*.33,220,43,40],[-24,-16+low*.71,213,34,21],[-20,-62+low,239,14,12],[-3,-78+low,244,1]],s.hair,7)
  lock(tail,[[-17,185,157,18,12],[-35,152,196,24,16],[-34,62,204,21,17],[-59,-31+low,214,11,7],[-42,-68+low,238,1]],light,5)
  sweep(tail,[[28,181,160,20,15],[46,123,211,23,17],[38,48,224,19,12],[10,-5+low,252,1]],shade(s.hair,1.17),5)
}

function bob(m,s){
  const mature=s.role==='office',beach=s.role==='tourist'
  const dark=shade(s.hair,.78),light=shade(s.hair,1.18),mid=shade(s.hair,1.08)
  const low=mature?23:beach?-33:2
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
  surface(m,rows,s.hair)
  for(const d of sides){
    const c=d===1?mid:s.hair
    const end=low-14+4*d
    lock(m,[[35*d,189,-67,23,21],[70*d,145,-70,24,21],[85*d,89,-48,20,17],
      [88*d,27+low*.3,-56,19,12],[73*d,end,-76,1]],c,5,[0,0,1])
    if(mature)lock(m,[[64*d,162,-73,5],[81*d,96,-65,4],[87*d,32,-66,1]],0x907f82,4)
    if(beach)lock(m,[[56*d,153,-65,16],[83*d,115,-68,12],[63*d,32,-84,11],[93*d,-26,-68,8],[94*d,-53,-44,1]],light,5)
  }
  if(beach){
    lock(m,[[29,171,-57,16,12],[32,187,-89,26,19],[-6,162,-112,22,12],[-59,144,-94,12,8],[-77,109,-66,1]],light,6,[0,1,0])
    lock(m,[[21,169,-59,18,13],[53,177,-92,21,16],[77,118,-70,10,7],[64,88,-85,1]],mid,6)
  }else{
    lock(m,[[-49,178,-59,22,19],[-5,189,-106,28,19],[37,160,-103,18,12],[64,137,-86,9,6],[69,103,-69,1]],light,5,[0,1,0])
    sweep(m,[[-30,168,-81,14],[-4,148,-109,12,8],[22,136,-107,6,4],[43,117,-98,1]],s.hair,5,[0,1,0])
    lock(m,[[-20,180,-82,19,15],[-47,149,-95,17,12],[-69,120,-78,9,8],[-65,98,-82,1]],mid,5)
  }
}


function cap(m,s){
  const helmet=s.cut==='helmet',patrol=s.role==='patrol'
  const hat=patrol?ink:s.trim
  loft(m,14,[[116,99,117],[127,101,119],[145,100,118],[177,98,114],
    [204,80,89],[216,49,57],[221,14,21]],hat,helmet?0:11,2)
  dot(m,[0,120,-94],[93,8,91],hat,11,12,3)
  if(helmet){
    loft(m,14,[[111,114,133],[118,117,137],[124,103,122]],hat,0,0)
    sweep(m,[[0,204,-84,11,7],[0,221,-44,11,8],[0,225,12,10,7],[0,211,71,11,7]],hat,5)
  }else if(patrol){
    loft(m,14,[[129,102,120],[136,102,120]],s.trim,2,0)
    dot(m,[0,163,-115],[20,24,7],s.trim,2)
  }else dot(m,[0,162,-115],[22,17,6],s.flash,11,8)
}
export function haircut(m,s,tail=m){
  scalp(m,s)
  if(s.cut==='sweep')quiff(m,s)
  else if(s.cut==='tail')ponytail(m,s,tail)
  else if(s.cut==='fade')crop(m,s)
  else if(s.cut==='bob')bob(m,s)
  else cap(m,s)
}
