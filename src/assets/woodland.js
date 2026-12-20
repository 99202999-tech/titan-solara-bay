// TITAN • Bent hardwood stems and overlapping shoots for Solara Bay.
// Each textured surface carries one leafy twig.
// Every LOD consumes the same structural seeds and shares its branch tips.
import {GOLDEN,TAU,FOLD,HUSK,LEAF,clamp,tint,unit,stream,move,sub,cross,polar,bridge} from './botany.js'
const {sin,cos,max,min,abs}=Math
const UP=[0,1,0],ORIGIN=[0,0,0]
const point=(p,q,t)=>move(p,sub(q,p),t)
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
const sum=(u,v,a,b)=>[a*u[0]+b*v[0],a*u[1]+b*v[1],a*u[2]+b*v[2]]
const wood=[0xfff6df,0xe9e9de,0xe9decd]
const greens=[0x7ca34f,0x939e52,0x6a9967]
const fresh=[0x98b650,0xafbd57,0x88af5b]
const shade=[0x577950,0x717d4f,0x577969]
const buds=[0xff8197,0xd398ff,0xffaa61]
const cusp=(p,q,r,t)=>point(point(p,q,t),point(q,r,t),t)

// Very distant forks project to one or two pixels. Keep the same junction
// and tip connected with a single tapered piece.
function spur(m,p,q,w,v,a){
 const side=unit([-sin(a),.31,cos(a)])
 const normal=unit(cross(side,sub(q,p)))
 const b=wood[v]
 const l=m.vert(...move(p,side,-w),...normal,tint(b,.82),HUSK,4.0,0,.81)
 const r=m.vert(...move(p,side,w),...normal,b,HUSK,4.23,0,.81)
 const t=m.vert(...q,...normal,tint(b,.91),HUSK,4.12,-1,.88)
 m.index(l,r,t)
}

// Rotate the bark frame along a curved path, preserving its UV seam.
// The flared foot sinks below the terrain and thickens into surface roots.
function limb(m,path,radii,n,v,phase,main=false){
 let axis,last,dist=0
 const start=4+.131*phase%1
 const around=main?2:1,step=main?.72:1.41
 for(let i=0;i<path.length;i++){
    const p=path[i],a=path[max(i-1,0)],b=path[min(i+1,path.length-1)]
    if(i)dist+=Math.hypot(...sub(p,a))
    const tangent=unit(sub(b,a))
    if(!axis)axis=abs(tangent[0])<.87?[1,0,0]:[0,0,1]
    axis=unit(move(axis,tangent,-dot(axis,tangent)))
    const across=unit(cross(tangent,axis)),ring=[]
    const foot=main?clamp(.97-p[1]*1.17):0
    const dr=(radii[max(0,i-1)]-radii[min(i+1,radii.length-1)])/Math.max(.01,Math.hypot(...sub(b,a)))
    const bend=.045*sin(3.41*dist+phase)
    for(let j=0;j<=n;j++){
       const angle=TAU*(j%n)/n+phase+bend
       const fluting=sin(5*angle+.81)-.5*cos(3*angle)
       const ridge=.036*sin(3*angle+dist)+.026*cos(6*angle-1.42*dist)+.119*foot*fluting
       const outward=sum(axis,across,cos(angle),sin(angle))
       const norm=unit(move(outward,tangent,dr))
       const q=move(p,outward,radii[i]*(1+ridge))
       const k=(.968+.651*ridge)*(.65+.35*clamp(.34+p[1]*1.55))
       const u=start+around*j/n
       const t=.76*phase-step*dist+.015*sin(5*angle)
       ring.push(m.vert(...q,...norm,tint(wood[v],k),HUSK,u,t,p[1]<.29?.714:.91))
    }
    if(last)bridge(m,last,ring)
    last=ring
 }
}

// Fold and roll the shoot along its vein. A chosen normal at each vertex
// bends into the crown, so adjacent foliage reads as one porous volume.
function shoot(m,p,a,elev,roll,span,len,curve,sag,col,lod,ceiling,flip=1,flower=0){
 const f=[cos(a),0,sin(a)],axis=sum(f,UP,cos(elev),sin(elev))
 const right=[-sin(a),0,cos(a)],up=cross(right,axis)
 const width=sum(right,up,cos(roll),sin(roll))
 const face=sum(up,right,cos(roll),-sin(roll))
 const segments=lod?1:2
 const x=flower?1280:ceiling?1024:1536
 const y=flower?1280:1536,w=flower?224:480
 let previous
 for(let i=0;i<=segments;i++){
    const t=i/segments
    const center=move(move(p,axis,len*t),face,curve*len*4*t*(1-t))
    center[1]-=len*sag*t*t
    const k=span*(.381+.134*t)
    const ring=[]
    for(let j=0;j<=segments;j++){
       const s=j/segments*2-1
       const q=move(move(center,width,k*s),face,-.106*len*s*s)
       if(ceiling&&q[1]>ceiling-.24)q[1]=ceiling-.24*Math.exp((ceiling-.24-q[1])/.24)
       const n=unit(move(move(face,width,.336*s),axis,-curve*3.47*(1-2*t)+.18*sag))
       const lit=(.68+.361*t)*(.981+.048*s)
       const u=(x+16+w*.5*(1+s*flip))/2048,v=(y+16+w*t)/2048
       const c=flower&&(lod||t>.41)?flower:col
       ring.push(m.vert(...q,...n,tint(c,lit),FOLD,u,v,.584+.396*t))
    }
    if(previous)bridge(m,previous,ring)
    previous=ring
 }
 if(flower&&!lod){
    // A small, cupped inflorescence anchored to the last section of stem.
    const tip=move(move(p,axis,len*.729),face,curve*len*.542)
    tip[1]-=.594*len*sag
    const size=ceiling?.058:.087
    if(ceiling&&tip[1]>ceiling-.24)tip[1]=ceiling-.24*Math.exp((ceiling-.24-tip[1])/.24)
    const root=m.vert(...tip,...axis,0xffdf7c,LEAF)
    for(let k=0;k<5;k++){
       const petal=(phi,r,h)=>move(move(move(tip,width,r*cos(phi)),face,r*sin(phi)),axis,h)
       const phi=k*TAU/5+a
       const j=m.vert(...petal(phi-.55,size*.823,size*.32),...axis,flower,LEAF)
       const l=m.vert(...petal(phi+.55,size*.814,size*.37),...axis,tint(flower,.73),LEAF)
       const end=m.vert(...petal(phi,size*1.14,size*.162),...unit(move(axis,face,.31)),tint(flower,1.19),LEAF)
       m.index(root,j,l).index(l,j,end)
    }
 }
}

export function shrub(m,lod,v,flowering=false){
 m.leafMask=true
 const size=flowering?.86:.982
 const upper=[0x729f4d,0x8b9e53,0x679862][v]
 const accent=[0xff637b,0xff9b58,0xda92ff][v]
 // The lowest twigs reach into the soil even on a sloping verge.
 for(let i=0;i<(lod===2?3:5);i++){
    const a=GOLDEN*i+v
    const base=polar(ORIGIN,a,.13,-.139)
    shoot(m,base,a,.486,.591*cos(a),1.02,1.14,.11,.04,tint(upper,.66),1,1.21)
 }
 for(let i=0;i<13;i++){
   const rand=stream(i+7321+373*v)
   const central=i>=10
   const a=GOLDEN*i+rand(-.19,.163)
   const reach=central?.183:rand(.431,.61)
   const y=central?rand(.49,.647):rand(.241,.513)
   const p=polar(ORIGIN,a,reach,y*size)
   if(lod===0){
      const base=polar(ORIGIN,a,reach*.52,-.217)
      limb(m,[base,p],[.055,.019],3,v,a)
   }
   for(let j=0;j<5;j++){
      if(lod===2&&j!==0&&j!==3)continue
      const rnd=stream(i*419+j*976+v*1131+701)
      const angle=a+[.05,-1.23,1.14,-.46,.63][j]+rnd(-.36,.34)
      const tilt=(central?.81:[-.028,.271,.49,.93,1.247][j])+rnd(-.238,.289)
      const roll=rnd(-1.35,1.349)
      const span=rnd(.82,1.118)*[1,1.05,1.34][lod]
      const len=rnd(.853,1.034)*size
      const k=rnd(.792,1.217)*(central?1.07:.925)
      const color=tint(j===1&&i%3===0?fresh[v]:upper,k)
      const flower=flowering&&(j===(i*2)%5||j===3&&i%3===0)?tint(accent,rnd(.88,1.12)):0
      shoot(m,p,angle,tilt,roll,span,len,rnd(.066,.177),rnd(.031,.248),color,lod,flowering?1.273:1.46,j%2?1:-1,flower)
   }
 }
}

export function broadleaf(m,lod,v,flowering=false){
 m.leafMask=true
 const scale=flowering?.78:1
 const origin=y=>[scale*([.515,-.371,.197][v]*(y/6)**2+.135*sin(y*1.23+v)-.135*sin(v)),
                 scale*y,scale*(-.193*sin(.981*y)+.06*sin(2.31*y))]
 const main=[5.862,5.57,6.03][v]
 const ys=[[-.42,.041,.218,.62,1.289,1.87,2.38,3.133,3.72,4.35,4.93,main],
           [-.42,.151,1.61,3.14,main],[-.42,2.38,main]][lod]
 const radii=ys.map(y=>scale*(.41-.34*(max(y,0)/main)**1.37+.224*Math.exp(-4.3*max(y,0))))
 limb(m,ys.map(origin),radii,[11,6,4][lod],v,.41*v,true)
 if(!lod)for(let i=0;i<6;i++){
    const rnd=stream(4225+v+i*117)
    const a=GOLDEN*i+rnd(-.147,.13)
    const base=polar(origin(rnd(.281,.507)),a,.243*scale)
    const knee=polar(origin(.137),a,rnd(.511,.667)*scale)
    const toe=polar(origin(-.188),a,rnd(1.034,1.374)*scale,0,rnd(-.283,.291)*scale)
    limb(m,[base,knee,toe],[.252*scale,.131*scale,.042*scale],4,v,a)
 }
 for(let i=0;i<10;i++){
    const rnd=stream(34413+731*i+v*132)
    const treeTop=i===9
    const a=GOLDEN*i+rnd(-.224,.262)
    const y=treeTop?main:1.845+.245*i+rnd(-.21,.19)
    const reach=treeTop?.27:rnd(1.779,2.675)*(1-.26*(i/9)**2)*(v===1?1.13:1)
    const rise=treeTop?.59:rnd(2.12,3.21)*(v===1?.93:1)
    const start=origin(y)
    const p=polar(start,a,reach*.574*scale,rise*.263*scale,rnd(-.511,.472)*scale)
    const control=polar(start,a,reach*.767*scale,rise*.671*scale,rnd(-.495,.537)*scale)
    const top=polar(start,a,reach*scale,rise*scale,rnd(-.264,.247)*scale)
    const curve=t=>point(cusp(start,p,control,t),cusp(p,control,top,t),t)
    const turn=curve(.693)
    const size=scale*rnd(.927,1.06)
    const base=scale*rnd(.18,.239)*(1-.047*i)
    if(!lod){
       const path=[start,curve(.227),curve(.457),turn,top]
       limb(m,path,[base,base*.858,base*.683,base*.476,base*.173],5,v,a)
    }else if(lod===1)limb(m,[start,turn,top],[base,.518*base,.211*base],3,v,a)
    else spur(m,start,turn,base,v,a)
    for(let fork=0;fork<3;fork++){
       const side=fork===0?0:fork===1?-1:1
       const mainTip=fork===0
       const baseAngle=a+side*1.092
       const twig=stream(21253+v*157+i*421+fork*796)
       const q=mainTip?top:polar(turn,baseAngle,twig(.73,1.39)*size,twig(.074,.828)*size,twig(-.21,.261)*size)
       if(!mainTip&&!lod){
          const elbow=point(turn,q,.493)
          elbow[1]-=.091*size
          limb(m,[turn,elbow,q],[.096*scale,.063*scale,.031*scale],3,v,baseAngle)
       }else if(!mainTip&&lod===1)spur(m,turn,q,.087*scale,v,baseAngle)
       for(let j=0;j<5;j++){
          if(lod===1&&j!==0&&j!==1&&j!==((i+fork)%2===0?2:3))continue
          if(lod===2&&j!==0&&!(mainTip&&(j===1||j===3&&i%2===0)))continue
          const rand=stream(31153+v*719+i*217+fork*3217+j*574)
          let axis=baseAngle+[.124,-1.17,mainTip?2.16:1.159,.56,-.535][j]+rand(-.44,.465)
          let pitch=[.416,1.082,.77,-.285,.01][j]+rand(-.36,.352)+(treeTop?.287:0)
          const roll=rand(-1.573,1.579)
          let len=rand(1.592,2.132)*size
          const span=rand(1.721,2.242)*size*[1,1.305,1.564][lod]
          const sprig=j===1&&i%2?fresh[v]:j===4&&fork===1?shade[v]:greens[v]
          const color=tint(sprig,rand(.822,1.175)*(.832+.307*i/9))
          const blossom=flowering&&j===(fork+i)%5?tint(buds[v],rand(.929,1.21)):0
          if(lod===2){
             // Carry the entire spray back to the remaining fork. The
             // distant model therefore needs no disconnected branch tips.
             const end=polar(q,axis,len*cos(pitch),len*sin(pitch))
             const [dx,dy,dz]=sub(end,turn)
             len=Math.hypot(dx,dy,dz)
             pitch=Math.atan2(dy,Math.hypot(dx,dz))
             axis=Math.atan2(dz,dx)
          }
          shoot(m,lod===2?turn:q,axis,pitch,roll,span,len,
                rand(.034,.158),rand(.047,.212),color,lod,0,j%2?1:-1,blossom)
       }
    }
 }
}

