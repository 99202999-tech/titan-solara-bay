import {PI,TAU,hash,shade} from '../core/math.js'
import {cityWidth,serviceAreas} from './geo.js'
import {roadY} from './roads.js'

const asphalt=0x505568,ivory=0xf1eddd,ochre=0xffbe51
const up=[0,1,0]
const widthX=n=>cityWidth(n.x/120,'z')
const widthZ=n=>cityWidth(n.z/120,'x')

// Each crossroads has exactly one owner. Arms end at its four boundaries
// and markings never run through a zebra crossing or across another street.
export function cityStreet(m,e,lod){
 const {a,b,tx,tz,half:h,len}=e
 const full=lod===0,near=lod!==2
 const side=tx?widthX:widthZ
 const start=side(a),end=len-side(b)
 const p=(u,v,lift=0)=>[a.x+tx*u-tz*v,a.y+roadY+lift,a.z+tz*u+tx*v]
 const strip=(u1,u2,v1,v2,col,lift=.021,mat=18)=>{
   m.quad(p(u1,v1,lift),p(u1,v2,lift),p(u2,v2,lift),p(u2,v1,lift),col,mat,undefined,up)
 }
 for(const n of [a,b])if(n.links[0].e===e){
   const x=n.x,y=n.y+roadY,z=n.z,u=widthX(n),v=widthZ(n)
   m.quad([x-u,y,z+v],[x+u,y,z+v],[x+u,y,z-v],[x-u,y,z-v],asphalt,17)
 }
 const outside=h-(h>10?1.86:.54),lanes=h<8.5?[h*.44]:h>10?[2.41,7.1]:[2.05,6.19]
 const lo=start+5.44,hi=end-5.44
 if(!near){
   strip(start,end,-h,h,asphalt,0,17)
   strip(lo,hi,-.19,.19,0xc39f66,.04)
   return
 }
 // Subtle swept wheel paths are part of the actual road surface. The colour
 // falls away on the approach to a junction, avoiding a hard rectangle.
 const ribs=[[0,1]]
 for(const axis of lanes){
   ribs.push([axis-1.34,1],[axis-.82,.92],[axis,1.016],[axis+.82,.92],[axis+1.34,1])
 }
 ribs.push([outside,1],[h-.31,.86],[h-.27,.66],[h,.65])
 const line=ribs.slice(1).reverse().map(([v,c])=>[-v,c]).concat(ribs)
 const base=m.count,n=line.length
 for(const u of [start,lo+4.8,hi-4.8,end])for(const [v,c] of line){
   m.vert(...p(u,v),0,1,0,u===start||u===end?asphalt:shade(asphalt,c),17)
 }
 for(let r=0;r<3;r++)for(let j=0;j<n-1;j++){
   const k=base+r*n+j
   m.index(k,k+1,k+n).index(k+1,k+n+1,k+n)
 }
 for(const s of [-1,1]){
   strip(lo,hi,s*.08,s*.22,ochre)
   strip(lo,hi,s*outside,s*(outside-.14),ivory)
   if(lanes.length===2){
     const x=outside*.487*s
     const count=Math.floor((hi-lo)/9),step=(hi-lo)/count
     for(let j=0;j<count;j++){
       const u=lo+(j+.5)*step
       strip(u-2.14,u+2.14,x-.078,x+.078,ivory)
     }
   }
   const at=s>0?start:end,node=s>0?a:b
   if(node.links.length<3)continue
   const bars=Math.floor((h*2-.5)/1.44),pitch=(h*2-.72)/bars
   for(let j=0;j<bars;j++){
     const x=(j-(bars-1)*.5)*pitch
     const col=shade(0xe4e1d7,.94+.06*hash(node.id,j,e.id))
     strip(at+s*1.1,at+s*4.1,x-.37,x+.37,col)
   }
   strip(at+s*4.77,at+s*5.18,-.25*s,-outside*s,ivory)
   if(!full)continue
   const path=(x,z)=>node.links.some(l=>(l.e.tx*x+l.e.tz*z)*l.sign>.68)
   const straight=path(-s*tx,-s*tz)
   if(node.signal)for(const axis of lanes){
     const x=-s*axis,tip=at+s*10.35,u=tip+3.1*s
     strip(straight?tip+1.56*s:u,tip+4.85*s,x-.16,x+.16,ivory)
     if(straight)m.tri(p(tip,x,.021),p(tip+1.56*s,x-.88,.021),p(tip+1.56*s,x+.88,.021),ivory,18,undefined,up)
     for(const side of [-1,1]){
       if(straight&&(lanes.length===1||side>0))continue
       if(lanes.length===2&&(axis===lanes[0])!==(side>0))continue
       const branch=s*side
       if(!path(-tz*branch,tx*branch))continue
       strip(u,u+.29*s,x+.16*branch,x+.67*branch,ivory)
       m.tri(p(u-.37*s,x+.67*branch,.021),p(u+.88*s,x+.67*branch,.021),p(u+.26*s,x+1.45*branch,.021),ivory,18,undefined,up)
     }
   }
   // A grate drains the gutter to the outside of the white line.
   const drain=at+s*(18.5+hash(node.id,e.id)*10)
   strip(drain-.52,drain+.52,(h-.44)*s,h*s,0x292d35,.012,0)
   for(let j=-3;j<=3;j++){
     const k=drain+j*.132
     strip(k-.031,k+.031,(h-.415)*s,(h-.048)*s,0x6a6b69,.024,0)
   }
   if(hash(e.id,s,5)<.44){
     const u=len*(.35+hash(e.id,s,8)*.29),v=s*lanes[0]
     const q=(angle,rise,r)=>p(u+Math.cos(angle)*r,v+Math.sin(angle)*r,rise)
     const centre=m.vert(...p(u,v,.014),0,1,0,0x595c5d,0)
     for(let j=0;j<12;j++){
       const a=TAU*j/12
       m.vert(...q(a,.014,.366),0,1,0,0x646665,0)
       m.vert(...q(a,.014,.412),0,1,0,0x252837,0)
       const k=centre+1+j*2,f=centre+1+((j+1)%12)*2
       m.index(centre,k,f).index(k,k+1,f).index(k+1,f+1,f)
     }
     for(let j=-2;j<=2;j++){
       const q=u+j*.098
       strip(q-.019,q+.019,v-.218,v+.218,0x34383e,.026,0)
     }
   }
 }
}

const radius=2.66,gap=.175
const curbStone=0xdfd7c6
// Sidewalks consist of a central panel, four paving strips and four circular
// sectors. Faces meet at their shared edges including the small gutter gap
// between the road plan and the walkable deck.
export function cityBlock(m,o,lod){
 const {x,y,z,w,d,col,extra}=o
 const hx=w*.5,hz=d*.5,r=radius
 const full=lod===0,near=lod!==2,beach=z>=480
 const venue=serviceAreas.find(q=>q.i===Math.floor(x/120)&&q.j===Math.floor(z/120))
 const pavement=shade(beach?0xd4c0aa:0xcac6bd,.95+.064*hash(x,z))
 const inner=extra.park?0x7d9961:extra.plaza?0xbdb9b3:col
 const plate=(dx,dz)=>[x+dx*(hx-r),y+.21,z+dz*(hz-r)]
 m.quad(plate(-1,1),plate(1,1),plate(1,-1),plate(-1,-1),inner,extra.park?22:26)
 for(const s of [-1,1])for(const alongX of [true,false]){
   const l=(alongX?hx:hz)-r
   const point=(u,q,v=.21)=>alongX?[x+u,y+v,z+(hz-q)*s]:[x+(hx-q)*s,y+v,z+u]
   const panel=(a,b,q,p,col,v=.21,mat=26)=>m.quad(point(a,q,v),point(a,p,v),point(b,p,v),point(b,q,v),col,mat,undefined,up)
   if(!near){
     panel(-l,l,0,r,pavement)
     m.quad(point(-l,0),point(l,0),point(l,-gap,roadY),point(-l,-gap,roadY),curbStone,26)
     continue
   }
   panel(-l,l,-gap,0,0x57595b,roadY)
   panel(-l,l,.32,r,pavement)
   const finish=alongX?0xd77959:0xe9b253
   const entrance=venue&&alongX&&s===1
   const middle=entrance?venue.x-x:0
   const half=entrance?5.4:4.7
   const bands=full?[-l,-l+1.72,-l+2.3,-l+9.4,middle-half-.87,middle-half,middle+half,middle+half+.87,l-9.4,l-2.3,l-1.72,l]:[-l,l]
   for(let k=1;k<bands.length;k++){
     const a=bands[k-1],b=bands[k],low=q=>full&&(Math.abs(q)>=l-1.73||entrance&&Math.abs(q-middle)<=half+.01)?.126:.21
     const c=full&&(k===3||k===9||!entrance&&k===6&&hash(x,z,s)>.63)?finish:curbStone
     m.quad(point(a,0,low(a)),point(a,.32),point(b,.32),point(b,0,low(b)),c,26)
     m.quad(point(a,0,roadY),point(a,0,low(a)),point(b,0,low(b)),point(b,0,roadY),shade(c,.82),26)
   }
   if(!full)continue
   // Coloured aggregate borders vary with district. Saw cuts, utility
   // covers and tactile ribs break up the pedestrian-scale repetition.
   const trim=beach?0xae795e:0x938e86
   const tile=(a,b)=>{
     panel(a,b,.64,.76,trim,.222)
     panel(a,b,.76,1.24,beach?0xe3c7a2:0xbcb7ac,.222)
   }
   if(entrance){
     const u=middle-half,v=middle+half,depth=z+hz-(venue.z+25)
     tile(-l+2.1,u);tile(v,l-2.1)
     panel(u,v,.32,depth,0x918e8d,.225,26)
     for(const f of [-1,1]){
       const edge=middle+(half-.28)*f
       panel(edge-.073,edge+.073,.46,depth,0xecd2a2,.237,18)
     }
   }else tile(-l+2.1,l-2.1)
   for(const f of [-1,1]){
     panel(f*(l-.04),f*(l-1.72),.4,1.03,0xe2ab52,.225,18)
     for(let k=0;k<4;k++){
       const u=f*(l-.23-.41*k)
       panel(u-.032,u+.032,.48,.96,0xba7a38,.235,18)
     }
     const q=f*l*.52
     panel(q-.41,q+.41,1.39,2.1,0x686b68,.222,0)
     panel(q-.34,q+.34,1.45,2.04,0x97958f,.231,0)
   }
   const cuts=Math.round((l*2-4)/5.7)
   for(let k=1;k<cuts;k++){
     const u=(k/cuts-.5)*(l*2-4)
     if(!entrance||Math.abs(u-middle)>half+.86)panel(u-.012,u+.012,.018,.32,0x817966,.22,0)
   }
 }
 const steps=full?6:near?3:1
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const centre=plate(sx,sz)
   const corner=[x+sx*(hx+gap),y+roadY,z+sz*(hz+gap)]
   const pt=(a,rise,rad)=>[centre[0]+sx*Math.cos(a)*rad,y+rise,centre[2]+sz*Math.sin(a)*rad]
   for(let k=0;k<steps;k++){
     const a=k*PI*.5/steps,b=(k+1)*PI*.5/steps
     const top=full?.126:.21
     const aa=pt(a,.21,r-.32),ab=pt(b,.21,r-.32)
     const ca=pt(a,top,r),cb=pt(b,top,r)
     const oa=pt(a,roadY,r+gap),ob=pt(b,roadY,r+gap)
     if(near){
       const la=pt(a,roadY,r),lb=pt(b,roadY,r)
       m.tri(centre,aa,ab,pavement,26,undefined,up)
       m.quad(aa,ab,cb,ca,curbStone,26)
       m.quad(ca,cb,lb,la,0xc4b9a2,26)
       m.quad(la,lb,ob,oa,0x57595b,26,undefined,up)
     }else{
       m.tri(centre,ca,cb,pavement,26,undefined,up)
       m.quad(ca,cb,ob,oa,curbStone,26)
     }
     m.tri(oa,ob,corner,asphalt,17,undefined,up)
   }
 }
}

// The live lamps are instanced by Models.scenery at the two heights below.
export function signalPole(m,o,lod){
 if(lod===2)return
 const {x,y,z,rot,extra:{tx,tz}}=o
 const p=(a,h,b)=>[x-tz*a+tx*b,y+h,z+tx*a+tz*b]
 const steel=0x454954
 if(lod===1){
   m.box(x,y+2.67,z,.18,5.34,.18,steel,2)
   m.box(x,y+4.4,z,.7,1.97,.45,0x1b2230,0,0,rot)
   return
 }
 m.tube(p(0,.13,0),p(0,5.3,0),.107,8,steel,2,.087,false)
 m.tube(p(0,.13,0),p(0,.7,0),.205,8,0x777c80,2,.16)
 m.tube(p(0,.7,0),p(0,.78,0),.16,8,0x9d9d97,2,.11)
 m.box(x,y+4.4,z,.7,1.98,.424,0x222737,0,0,rot)
 m.box(...p(0,2.31,.048),.33,.44,.28,0xeeab40,0,0,rot)
 for(const h of [3.85,4.42,4.98]){
   m.tube(p(0,h,.208),p(0,h,.221),.252,10,0x0d121c,0)
   for(let j=0;j<5;j++){
     const a=PI*j/5,b=PI*(j+1)/5
     const v=(t,d)=>p(Math.cos(t)*.263,h+Math.sin(t)*.263,d)
     m.quad(v(a,.201),v(b,.201),v(b,.47),v(a,.47),0x21242a)
   }
 }
}

// Flush iron tree grates anchor the trunks to their actual planting
// positions. These are inset surfaces with no collision or navigation cost.
export function streetPlantings(m,tile,block,lod){
 if(lod===2)return
 const full=lod===0,near=[]
 const soil=0x665342,rim=0x868179
 for(const o of tile.foliage){
   const {x,z,key}=o
   if(key==='bush'){near.push(o);continue}
   if(!full||!['oak','bloom','palm','fan','cypress'].includes(key))continue
   const gap=Math.min(block.w*.5-Math.abs(x-block.x),block.d*.5-Math.abs(z-block.z))
   if(gap<1||gap>4.1)continue
   const y=block.y+.226,r=.69+o.s*.19,steps=12
   const c=m.vert(x,y,z,0,1,0,soil,22)
   for(let j=0;j<steps;j++){
     const a=TAU*j/steps,u=Math.cos(a),v=Math.sin(a)
     m.vert(x+u*r*.77,y,z+v*r*.77,0,1,0,0x64503b,22)
     m.vert(x+u*r,y,z+v*r,0,1,0,j%2?0x5d5a50:0x9b9686,22)
     const k=c+1+j*2,f=c+1+((j+1)%steps)*2
     m.index(c,k,f).index(k,k+1,f).index(k+1,f+1,f)
   }
 }
 // The five shrubs at each venue follow a single oblong planting bed.
 if(near.length<3)return
 const x=near[0].x,y=block.y+.236
 const top=Math.max(...near.map(o=>o.z)),bottom=Math.min(...near.map(o=>o.z))
 const points=[]
 for(const s of [-1,1])for(let i=0;i<=6;i++){
   const a=PI*i/6
   points.push([Math.cos(a)*s,Math.sin(a)*s,s>0?top:bottom])
 }
 const at=(i,r,h=0)=>{
   const [u,v,z]=points[i%points.length]
   return [x+u*r,y+h,z+v*r]
 }
 const centre=[x,y,(top+bottom)*.5]
 for(let i=0;i<points.length;i++){
   m.tri(centre,at(i,1.66),at(i+1,1.66),0x72654a,22)
   m.quad(at(i,1.66),at(i+1,1.66),at(i+1,1.7,.08),at(i,1.7,.08),0x766c60,26)
   m.quad(at(i,1.7,.08),at(i+1,1.7,.08),at(i+1,1.88,.08),at(i,1.88,.08),0xd2c3ad,26)
   m.quad(at(i,1.88,.08),at(i+1,1.88,.08),at(i+1,1.88,-.03),at(i,1.88,-.03),rim,26)
 }
}
