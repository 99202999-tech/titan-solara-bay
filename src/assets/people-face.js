// Solara Bay portraits. Coordinates in mm in head space. A section describes the
// projection of the skin from the bridge of the nose to the temple. The eyes,
// cheeks, lips and brow are cut against that surface, including in profile.
import {shade,mixColor,lerp,clamp} from '../core/math.js'
import {surface,sides,tri,sweep,dot,ink,chrome} from './people-form.js'
import {haircut} from './people-hair.js'

const {abs,max}=Math
const stations=[0,7,15,25,36,49,62,73,80]
// Height, half width, depths at the nine stations.
const sections=[
  [-19,31,42,42,41,40,38,35,29,25,20],
  [-23,32,79,79,78,77,74,68,56,42,24],
  [-18,44,91,91,90,88,84,76,63,46,22],
  [-10,52,97,96,95,93,88,79,65,46,17],
  [  2,61,98,98,96,93,88,77,63,45,13],
  [ 12,66,97,97,96,94,88,78,64,46,11],
  [ 23,71,101,101,100,96,89,80,67,48,10],
  [ 35,74,102,102,100,96,90,83,70,51,10],
  [ 43,76,103,103,101,96,91,86,74,54,10],
  [ 48,77,114,109,106,96,92,88,77,55,11],
  [ 54,78,121,116,105,96,93,90,79,57,12],
  [ 62,79,117,108,98,95,94,92,82,59,12],
  [ 72,80,112,103,95,93,92,90,80,59,13],
  [ 84,80,108,100,94,90,89,85,74,56,14],
  [ 94,79,106,101,95,92,91,88,76,56,15],
  [103,79,105,102,100,99,98,93,79,58,14],
  [115,79,104,103,102,101,98,90,77,55,12],
  [132,79,101,101,100,98,94,86,72,52,10],
  [152,77,96,95,94,90,84,76,63,46,9],
  [170,72,85,84,83,79,74,66,56,41,8],
  [185,56,61,60,58,56,52,45,36,29,3]
]

export const hasGlasses=s=>s.cut==='sweep'&&s.hero||s.role==='patrol'||s.role==='tourist'&&!s.female
const isOlder=s=>s.role==='casual'&&!s.female

function sculpt(m,s){
  const skin=s.skin,old=isOlder(s),broad=s.role==='worker'||s.cut==='fade'
  const f=s.female,stubble=s.role==='patrol'||s.hero&&!f,beard=old||s.role==='worker'
  const width=f?.944:broad?1.044:1
  const jaw=f?s.role==='office'?1.017:s.role==='tourist'?.885:.927:broad?1.087:old?1.072:1
  const nose=old?4:f?s.role==='office'?1.6:-3.2:broad?-1.5:0
  const beardTone=old?shade(s.hair,.86):shade(s.hair,1.14)
  const rows=sections.map(([y,w,...depth])=>{
    const row=[]
    const scale=width*lerp(jaw,1,clamp(y/71))*w/80
    for(let i=8;i>=-8;i--){
      const k=abs(i)
      const n=clamp(1-abs(y-56)/27)
      const x=-Math.sign(i)*stations[k]*scale
      let z=depth[k]+nose*n*max(0,1-k*.42)
      if(broad&&k===1)z+=3*n
      if(f&&y>95)z-=1.4
      if(f&&y>=54&&y<=72&&k>=4)z+=1.2
      let color=skin
      let ao=1
      if(k>=2&&k<=6&&y>=72&&y<103){
        const shadeEye=clamp(1-abs(y-86)/15)
        color=mixColor(skin,0x552331,.15*shadeEye)
        ao-=.19*shadeEye
      }
      if(k>=4&&k<=6&&y>=48&&y<=72||k<=1&&y===54)color=mixColor(skin,0xd04c46,.092)
      if(k<3&&y===48)color=shade(skin,.96)
      if(stubble||beard){
        const amount=clamp((14+max(0,k-2)*5-y)/20)
        color=mixColor(color,beard?beardTone:0x251a2a,(beard?.96:.32)*amount)
      }
      if(y<0)ao-=clamp(-y/56)
      if(k===8)ao-=.21
      row.push([x,y,-z,color,ao])
    }
    // Close the cranium behind the ears and under the hairline, including
    // when the neck extends to look up or the head turns over the shoulder.
    const r=scale*80,back=clamp((y+27)/71)
    const rear=lerp(-8,83,back)
    row.push([r*.8,y,lerp(-12,39,back),shade(skin,.91),.73],[0,y,rear,shade(skin,.89),.68],[-r*.8,y,lerp(-12,39,back),shade(skin,.91),.73])
    return row
  })
  surface(m,rows,skin,0,true)
  // Interpolate across the actual cheek contour. A small inward curve
  // in the socket lets the visible eye retract behind a closed lid.
  const at=(x,y,lift=0)=>{
    let i=2
    while(i<rows.length-1&&rows[i][8][1]<y)i++
    const a=rows[i-1],b=rows[i],u=clamp((y-a[8][1])/(b[8][1]-a[8][1]))
    const depth=row=>{
      let j=9
      const t=abs(x)
      while(j<16&&row[j][0]<t)j++
      return lerp(row[j-1][2],row[j][2],clamp((t-row[j-1][0])/(row[j][0]-row[j-1][0])))
    }
    return [x,y,lerp(depth(a),depth(b),u)-lift]
  }
  for(const d of sides){
    const x=(broad?10.3:8.6)*d
    const a=at(x,48.1,1.35)
    dot(m,a,[3.55,1.4,1.9],shade(skin,.37),0,5,2,.19*d)
    // Ear, inner helix and metal studs.
    const e=width*81
    dot(m,[e*d,70,-6],[11.3,25.6,14],shade(skin,.94),0,6,3,-.23*d)
    dot(m,[(e+7)*d,71,-8.6],[4.4,15,8.9],mixColor(skin,0x7d2229,.32),0,6,3,-.24*d)
    if(f||s.hero&&d===-1){
      dot(m,[(e-1)*d,48,-15],[4.8,5.6,4.7],s.role==='office'?chrome:s.trim,2,5,3)
    }
    if(old||s.role==='office'&&f||s.role==='worker'){
      // Under-eye folds and tiny creases at the outer corner.
      const tone=mixColor(skin,0x542a2f,old?.26:.18)
      const crease=[[21,75],[31,73],[41,73.5],[53,77]]
      const points=crease.map(([x,y])=>at(x*d,y,1.25))
      surface(m,[points,points.map(([x,y,z])=>[x,y+1.25,z])],tone)
      for(const lift of [1,-2]){
        tri(m,at(51*d,83+lift,1.38),at(61*d,84+2.5*lift,1.35),at(55*d,85+lift,1.2),tone)
      }
    }
    if(f&&(s.cut==='bob'&&s.hero||s.role==='casual'||s.role==='tourist')){
      for(const [x,y] of [[34,68],[41,65],[46,69],[49,62],[54,67],[22,66]]){
        const p=at(x*d,y+d*1.3,1.2)
        tri(m,[p[0]-1,p[1],p[2]],[p[0],p[1]+1.5,p[2]],[p[0]+1.35,p[1]-.5,p[2]],shade(skin,.68))
      }
    }
  }
  return at
}

function eyes(m,gaze,s,at){
  const f=s.female,old=isOlder(s),iris=s.cut==='bob'&&s.hero?0x3f7777:s.role==='tourist'?0x485763:0x794733
  const lash=shade(s.hair,old?.23:f?.43:.69)
  const brow=old?shade(s.hair,.56):s.role==='tourist'||s.cut==='bob'&&s.hero?shade(s.hair,.58):shade(s.hair,1.11)
  for(const d of sides){
    const right=d===1
    const browTilt=s.role==='patrol'?3.2:old?-2.6:f?1.11:s.hero?.87:0
    const browRaised=right&&(s.hero||s.role==='tourist')?1.44:0
    const browPoints=[[13,101,1.7],[19,102,5.5],[32,105,5.9],[44,106,4.4],[54,103,2.7],[59,99,.38]]
    const browRows=[0,1].map(t=>browPoints.map(([x,y,w])=>{
      const h=y-4.1+t*w*(f?.88:1)+browRaised+((x-30)*.053)*browTilt+(f?2:0)
      return at(x*d,h,2)
    }))
    if(!right)browRows.reverse()
    surface(m,browRows,brow)
    if(!gaze)continue
    const span=f?16.65:15.86,cx=s.cut==='fade'?34.5:32.7,h=f?5.72:old?4.5:s.hero?4.87:5.07
    const y0=84.6
    const upper=u=>y0+(f?1.68:.93)*u+h*(1-u*u)*(1-.16*u)
    const lower=u=>y0+(f?1.68:.93)*u-h*.77*(1-u*u)*(1+.12*u)
    const cp=(u,y,lift)=>at(d*(cx+span*u),y,lift)
    const edge=(u,t,lift=0)=>{
      const y=lerp(lower(u),upper(u),t)
      return cp(u,y,1.58+1.45*(1-u*u)+lift)
    }
    const marks=[-1,-.77,-.47,-.15,.2,.53,.78,1]
    if(!right)marks.reverse()
    surface(gaze,[0,1].map(t=>marks.map(u=>edge(u,t))),0xd9c3ba)
    // The iris is clipped by both eyelids. A tiny highlight in the exposed
    // cornea gives the character a readable gaze at dialogue distance.
    const mid=-.028,rx=f?.46:.44,dark=0x211c28
    const irisMarks=right?[-1,-.81,-.43,0,.43,.81,1]:[1,.81,.43,0,-.43,-.81,-1]
    const disc=(r,ry,lift,col)=>{
      const points=[-1,1].map(l=>irisMarks.map(u=>{
        const x=mid+u*r
        const y=clamp(y0+.97+l*ry*Math.sqrt(1-u*u),lower(x)+.18,upper(x)+.11)
        return cp(x,y,lift+.49*(1-u*u))
      }))
      surface(gaze,points,col)
    }
    disc(rx,7.36,3.8,dark)
    disc(rx*.807,5.55,4.35,iris)
    disc(rx*.51,3.67,4.95,0x100e19)
    dot(gaze,cp(mid-.153*d,y0+2.42,5.71),[1.47,1.22,.89],0xfff9ed,0,4,2)
    const line=marks.map(u=>edge(u,1,2.24))
    surface(gaze,[line,line.map(([x,y,z])=>[x,y+(f?1.99:1.55),z+.29])],lash)
    if(f)tri(gaze,edge(.52,1,1),cp(1.23,upper(1)+3.62,2.2),edge(.963,1,1.2),lash)
    const contour=marks.map(u=>cp(u,upper(u)+3+.72*u,1.05))
    surface(m,[contour,contour.map(([x,y,z])=>[x,y+.93,z])],mixColor(s.skin,brow,.34))
    // The closed lash lies behind the white of the eye in the open pose.
    const lid=marks.map(u=>cp(u,lower(u)+.83,1.01))
    surface(m,[lid,lid.map(([x,y,z])=>[x,y+1.3,z])],shade(s.skin,.51))
  }
}

function lips(m,jaw,s,at){
  const f=s.female,old=isOlder(s)
  const smile=s.role==='patrol'?-.45:s.role==='tourist'||s.role==='casual'?3.98:s.role==='office'?1.75:2.86
  const width=f?23.9:25.5
  const top=mixColor(s.skin,0x872736,f?.75:.22)
  const lower=mixColor(s.skin,0xc34049,f?.56:.13)
  const seam=0x4b1f26
  const points=[-1,-.76,-.43,-.205,0,.205,.43,.76,1]
  const make=(delta,depth)=>points.map(u=>{
    const v=abs(u)
    const y=22.3+smile*(v*v+.3*u)+Math.sin(v*Math.PI)*.52
    return at(u*width,y+delta(v)*(1-v*v),depth*(1-v*v)+.72)
  })
  const edge=make(()=>.1,2.68)
  const cupid=make(v=>(f?4.4:3.55)+Math.sin(v*Math.PI*2)*1.6,.78)
  surface(m,[edge,cupid],top)
  const mouth=make(()=>(f?-6.65:-5.75),1.3)
  surface(m,[mouth,edge],seam)
  // Recessed enamel appears only as the animated lower lip opens.
  const teeth=[-2.95,-2.16].map(h=>make(()=>h,2.52).slice(2,7))
  surface(m,teeth,0xc3a799)
  const bottom=make(()=>(f?-7.7:-6.9),1.88)
  const plump=make(()=>-4.1,3.34)
  const crease=make(()=>-1.6,3.15)
  const skirt=make(()=>-10.4,-1.7)
  surface(jaw,[skirt,bottom,plump,crease],lower)
  if(old||s.role==='worker'){
    for(const d of sides){
      const size=old?1:1.25
      const a=at(1*d,36,3.8),b=at(14*d,36,3.4),c=at(24*d,32,3.8),e=at(30*d,21,2.7)
      sweep(m,[[...a,5*size],[...b,6.4*size],[...c,4.35*size],[...e,1]],shade(s.hair,.87),5,[0,1,0])
    }
  }
}

function aviators(m,s){
  const lens=s.lens||0x28364c,frame=s.role==='patrol'?ink:0x26202e
  const contour=[[-32,13],[-27,20],[-15,22],[6,22],[24,21],[33,17],[34,8],[30,-9],[25,-18],[16,-23],[5,-24],[-10,-21],[-24,-14],[-30,-6]]
  for(const d of sides){
    const frameAt=(x,y,k=1,lift=0)=>[d*(40+x*k),88+y*k,-114+(.29*x+.072*y)*k+abs(x)*.088-lift]
    const pane=(k,lift,col,mat)=>{
      const mid=frameAt(0,0,k,lift)
      const center=m.vert(...mid.map(n=>n*.001),d*.29,0,-.957,col,mat)
      const first=m.count
      for(const [x,y] of contour){
        const [u,v,z]=frameAt(x,y,k,lift)
        const nx=d*(.26+x*.007),ny=y*.004
        m.vert(u*.001,v*.001,z*.001,nx,ny,-Math.sqrt(1-nx*nx-ny*ny),col,mat)
      }
      for(let j=0;j<contour.length;j++){
        const a=first+j,b=first+(j+1)%contour.length
        m.index(center,d>0?a:b,d>0?b:a)
      }
    }
    pane(1.075,0,frame,10)
    pane(.974,1.6,lens,3)
    sweep(m,[[73*d,101,-103,3],[81*d,100,-77,3.5],[85*d,94,-37,3.6],[83*d,90,-5,2.45]],frame,5,[0,1,0],10)
    dot(m,[74*d,101,-104],[3.3,2.2,2.2],chrome,2,5,2)
  }
  sweep(m,[[-11,92,-121,2],[0,95,-122,2],[11,92,-121,2]],chrome,5,[0,1,0],2)
}

export function portrait(m,gaze,jaw,s,tail){
  const at=sculpt(m,s)
  eyes(m,gaze,s,at)
  lips(m,jaw,s,at)
  if(hasGlasses(s))aviators(m,s)
  haircut(m,s,tail)
}
