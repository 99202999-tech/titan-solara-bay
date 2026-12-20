// Hairline, face-framing strands and the loose ends of locks. These
// miniature sweeps belong only to the dialogue meshes and portraits.
import {shade,mixColor} from '../core/math.js'
import {sides,sweep} from './people-form.js'

const {sin,cos,PI}=Math
export function gleam(s,color,strength){
  const pale=s.slot===12||s.slot===14
  const sun=pale?0xffefcf:s.slot===3?0xfba974:s.slot===9?0xffcf82:0x887fae
  return mixColor(color,sun,strength*(pale?.79:.58))
}

// Grow a group along a common cubic curve. Spread the tips more than
// the roots, and make the last strands noticeably finer than the first.
function wisp(m,s,guide,count,width=1,spread=5,color=s.hair,n=7){
  const [a,b,c,d]=guide
  for(let i=0;i<count;i++){
    const seed=guide[0][0]*.69+i*11.37+s.slot*3.1
    const light=sin(seed)
    const dye=light>-.24?gleam(s,color,.207+.184*light):shade(color,.876-.11*light)
    const size=width*(i===0?1.31:.737+.142*cos(seed*1.72))
    const path=[]
    for(let j=0;j<=n;j++){
      const t=j/n,r=1-t
      const wave=sin(t*PI),vary=(sin(t*7.7+seed)*.54+.71*light)*spread*t
      const at=k=>r*r*r*a[k]+3*r*t*(r*b[k]+t*c[k])+t*t*t*d[k]
      const x=at(0)+vary,y=at(1)+spread*(.64*cos(seed*3.57)*t+.34*wave)
      const z=at(2)+vary*.38+.65*wave*sin(9.73*seed+4.6*t)
      const w=.086+size*(.654+.473*wave)*(1-t**3)**.49
      path.push([x,y,z,w,.73*w,dye])
    }
    sweep(m,path,dye,s.slot===2?3:4,[1,0,0])
  }
}

function flyaways(m,s){
  const f=s.female,high=s.hero&&s.cut==='sweep'
  for(const d of sides){
    const x=f?71:78
    wisp(m,s,[[44*d,161,-70],[65*d,138,-82],[x*d,111,-54],
      [(x-4)*d,89-4*d,-52]],3,1.29,5)
    wisp(m,s,[[72*d,127,-45],[(x+6)*d,108,-33],[(x-3)*d,84,-32],
      [x*d,57+6*d,-28]],3,1.33,4)
  }
  if(!high)return
  wisp(m,s,[[39,186,-71],[23,153,-126],[-13,134,-119],[-8,122,-108]],4,1.93,8)
  wisp(m,s,[[26,167,-106],[38,147,-127],[12,139,-114],[14,132,-106]],3,1.37,7)
  wisp(m,s,[[-7,187,-112],[-53,169,-123],[-81,138,-103],[-73,106,-62]],4,1.73,6)
  wisp(m,s,[[-41,159,-99],[-28,201,-114],[2,230,-61],[19,211,-35]],3,.96,8)
  wisp(m,s,[[64,166,-66],[31,219,-82],[11,231,4],[12,203,58]],3,1.53,7)
}

function layers(m,s){
  const beach=s.slot===9,short=s.slot===14
  const low=short?53:s.slot===11?32:beach?-21:7
  for(const d of sides){
    const tone=d>0?s.hair:gleam(s,s.hair,.24)
    wisp(m,s,[[43*d,168,-74],[86*d,158,-101],[60*d,86,-78],
      [81*d,46+low*.44,-67]],3,2.4,9,tone,8)
    wisp(m,s,[[71*d,134,-66],[104*d,102,-83],[52*d,42+low*.5,-89],
      [74*d,low-4*d,-77]],4,1.22,7,tone,9)
    wisp(m,s,[[87*d,122,-38],[112*d,65,-45],[100*d,17+low,-74],
      [88*d,low+4,-49]],2,1.17,5,tone,8)
  }
  if(beach){
    wisp(m,s,[[37,162,-71],[11,196,-130],[-15,127,-127],[-62,126,-78]],4,1.93,6)
    wisp(m,s,[[5,150,-111],[-41,124,-121],[-69,152,-103],[-71,119,-65]],3,1.22,4)
  }else{
    wisp(m,s,[[-36,150,-89],[-6,166,-114],[23,119,-121],[50,118,-89]],3,1.63,9)
    wisp(m,s,[[-21,166,-81],[-62,141,-109],[-50,110,-92],[-71,95,-63]],2,1.78,5)
  }
}

export function finishing(m,s){
  if(s.cut==='cap'||s.cut==='helmet')return
  if(s.cut==='fade'&&s.hero){
    // Tight curls where the shorter sides meet the top of the fade.
    for(const d of sides){
      for(let i=0;i<5;i++){
        const x=d*(3+11*i),z=-113+i*i*.78,y=168-i*4
        wisp(m,s,[[x,y,z+6],[x+9*d,y-24,z-6],[x+18*d,y-9,z-2],
          [x+14*d,y-15,z+4]],2,1.61,4,s.hair,5)
      }
    }
    return
  }
  flyaways(m,s)
  if(s.cut==='bob')layers(m,s)
  if(s.cut==='tail'){
    for(const d of sides)wisp(m,s,[[60*d,141,-73],[92*d,102,-78],[59*d,84,-76],
      [76*d,56+11*d,-49]],2,1.42,5,s.hair,8)
    wisp(m,s,[[29,171,-79],[34,144,-115],[-7,141,-118],[-19,141,-98]],3,1.35,7)
  }
  if(s.cut==='sweep'&&!s.hero){
    const silver=s.slot===12
    if(!silver)wisp(m,s,[[44,168,-57],[17,145,-113],[-14,132,-107],[-42,134,-93]],3,1.55,6)
    if(silver)for(const d of sides){
      wisp(m,s,[[74*d,145,-48],[89*d,114,-41],[75*d,91,-48],
        [84*d,74,-32]],4,1.31,7,0xb7abb3)
    }
  }
}
