// Separate silhouettes around a shared scalp. Locks are swept ellipses with
// a wide root and a tapered tip, including at the nape, facing the game camera.
import {TAU,shade,mixColor} from '../core/math.js'
import {sides,ink,dot,loft,surface,sweep} from './people-form.js'

const {cos,sin,abs}=Math

function scalp(m,s){
  const cut=s.cut
  const soft=cut==='tail'||cut==='bob',fade=cut==='fade'
  const crop=cut==='cap'||cut==='helmet',bob=cut==='bob'
  const w=s.female?.955:1
  const hairline=[147,151,145,131,112,92,55,31,20,16,13]
  const rows=Array.from({length:6},()=>[])
  const n=fade?28:20
  for(let i=0;i<n;i++){
    const t=i*TAU/n,x=sin(t),z=-cos(t),k=Math.round((i<=n/2?i:n-i)*20/n)
    const y=hairline[k]+(i%3)*1.5+(soft?5:0)-(crop?5:0)
    const scratch=fade?(i%2?-1:1)*2.6:0
    const base=fade?mixColor(s.hair,s.skin,.21):shade(s.hair,.78)
    rows[0].push([x*(k>6?65:86)*w,y,z*(k>6?79:104),base,.63])
    rows[1].push([x*89*w,.75*y+41,z*(k>6?101:109),base,.85])
    rows[2].push([x*(bob?99:91)*w,.45*y+101,z*112,s.hair])
    rows[3].push([x*(fade?100:86)*w,168+scratch-z*9,z*105,s.hair])
    rows[4].push([x*(fade?88:69)*w,(fade?204:191)+scratch,z*(fade?99:82)+2,shade(s.hair,1.08)])
    rows[5].push([x*38*w,(fade?222:207)+scratch,z*47+7,shade(s.hair,1.12)])
  }
  surface(m,rows,s.hair,0,true,null,2)
  for(const d of sides){
    sweep(m,[[d*68*w,148,-51,23,17],[d*79*w,101,-45,15,12],[d*78*w,74,-36,10,7],[d*76*w,59,-33,3,3]],s.hair,5,[0,0,1])
  }
}

function quiff(m,s){
  const light=shade(s.hair,1.33),mid=shade(s.hair,1.12)
  const modest=s.role==='office'||s.role==='casual'
  const h=modest?-12:0
  for(let i=-2;i<=2;i++){
    const x=27*i,b=i*i
    sweep(m,[[x+12,143-4*b,-88+4*b,15,13],
      [x+4,178-5*b+h,-104+5*b,25,21],
      [x-8,207-5*b+h,-60+2*b,25,24],
      [x-17,202-5*b+h,4,25,21],
      [x-18,175-5*b,75,14,9],
      [x-19,143-5*b,102,2]],i===1?light:i===-1?mid:s.hair,6)
  }
  sweep(m,[[23,173,-95,18,14],[7,150,-111,12,9],[-6,124,-106,6,6],[-1,114,-103,1]],mid,5)
  sweep(m,[[-18,181,-92,17,14],[-54,155,-89,20,13],[-73,127,-72,9,9],[-73,102,-64,1]],light,5)
  if(!modest)sweep(m,[[16,199,-91,6],[1,169,-119,5],[-5,136,-110,2]],light,4)
}

function crop(m,s){
  const dark=shade(s.hair,.84),light=shade(s.hair,1.37)
  // Scallops soften the edge of a short, close curly cut.
  for(let i=0;i<13;i++){
    const t=i*TAU/13
    dot(m,[78*sin(t),196+4*sin(5*t),-91*cos(t)],[21,20,24],i%3? s.hair:light,0,5,2)
  }
  for(const d of sides){
    sweep(m,[[d*81,119,-53,3.8],[d*92,132,-7,4.4],[d*85,138,39,2]],dark,4,[0,1,0])
  }
}

function ponytail(m,s){
  const light=shade(s.hair,1.35)
  for(const d of sides){
    sweep(m,[[15*d,168,-82,28,18],[45*d,157,-86,23,15],[67*d,134,-74,15,9],[70*d,91,-66,2]],s.hair,6)
    sweep(m,[[20*d,167,-90,12,9],[47*d,139,-92,9,6],[51*d,114,-94,1.2]],light,5)
  }
  sweep(m,[[-6,150,81,39,37],[0,185,121,42,38],[1,177,154,38,34]],s.hair,6)
  sweep(m,[[0,184,117,43,41],[1,185,140,41,38]],s.flash,8,[1,0,0],11)
  sweep(m,[[1,178,132,34,32],[8,166,186,56,48],[9,115,216,54,46],
    [1,49,220,43,40],[-24,-16,213,34,21],[-20,-62,239,14,12],[-3,-78,244,1]],s.hair,8)
  sweep(m,[[-17,185,157,18,12],[-35,152,196,24,16],[-34,62,204,21,17],[-59,-31,214,11,7],[-42,-68,238,1]],light,5)
  sweep(m,[[28,181,160,20,15],[46,123,211,23,17],[38,48,224,19,12],[10,-5,252,1]],shade(s.hair,1.16),5)
}

function bob(m,s){
  const dark=shade(s.hair,.81),light=shade(s.hair,1.22)
  const low=s.role==='office'?20:s.hero?3:-8
  const rows=[[],[],[],[],[]]
  for(let i=0;i<=14;i++){
    const t=.999+(TAU-1.998)*i/14
    const x=sin(t),z=-cos(t),p=Math.abs(i-7)
    const c=i%4===3?light:s.hair
    const y=low-11+16*z+4*cos(i*3)
    const q=p===7?8:0
    rows[0].push([x*95,y,z*124+11-q,dark,.72])
    rows[1].push([x*110,y+28,z*132+8-q,c])
    rows[2].push([x*106,92,z*122+8-q,c])
    rows[3].push([x*92,156,z*119+6-q,s.hair])
    rows[4].push([x*56,200,z*73,s.hair])
  }
  surface(m,rows,s.hair)
  for(const d of sides){
    const c=d===1?light:s.hair
    sweep(m,[[37*d,183,-64,26,23],[69*d,142,-67,25,22],[85*d,89,-48,20,17],
      [87*d,36,-55,19,12],[82*d,low-9,-68,12,8],[73*d,low-22,-77,1]],c,6,[0,0,1])
    if(s.role==='office')sweep(m,[[68*d,161,-70,5],[81*d,96,-65,4],[87*d,32,-66,1]],0x907f82,4)
  }
  sweep(m,[[-46,175,-65,24,16],[-5,182,-96,30,18],[35,158,-99,19,13],[60,134,-86,7,5],[69,103,-69,1]],light,6,[0,1,0])
  sweep(m,[[-30,168,-81,14],[-4,148,-107,12,8],[22,136,-107,6,4],[43,117,-98,1]],s.hair,5,[0,1,0])
  sweep(m,[[-20,180,-82,19,15],[-47,149,-95,17,12],[-69,120,-78,9,8],[-65,98,-82,1]],light,5)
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
export function haircut(m,s){
  scalp(m,s)
  if(s.cut==='sweep')quiff(m,s)
  else if(s.cut==='tail')ponytail(m,s)
  else if(s.cut==='fade')crop(m,s)
  else if(s.cut==='bob')bob(m,s)
  else cap(m,s)
}

