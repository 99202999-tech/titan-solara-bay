// An open camera bag, a harbour supply box, a pit trolley and broadcast
// equipment share metre-scale location marks with the Blender pieces.
import {PI,TAU} from '../core/math.js'
import {MAT} from '../core/mesh.js'
import {shell,disc,Face,neon,BOTH} from '../world/architecture-forms.js'
const sides=[-1,1]
const chrome=0xb7b9b3,brass=0xc58a44,coal=0x1b2331,paper=0xffeed3,teal=0x097e83,white=0xf5ebd6
const top=.96
function panel(m,w,d,lo,hi,color,mat=0,r=.047,x=0,z=0){
 shell(m,x,z,w,d,r,3,lo,hi,color,mat,BOTH,0,1,.77,color,mat)
}
function cup(m,x,z,ry){
 const g=m.child()
 g.tube([0,0,0],[0,.008,0],.059,18,white,13,.077)
 disc(g,0,.009,0,.076,teal,0,.071)
 g.tube([0,.009,0],[0,.086,0],.034,21,paper,13,.047)
 disc(g,0,.087,0,.048,white,13)
 disc(g,0,.088,0,.042,0x56362c,13)
 disc(g,0,.089,0,.041,0xe5a567,0,.037)
 for(let i=0;i<9;i++){
   const h=j=>[.042+.027*Math.sin(j/9*PI),.052+.021*Math.cos(j/9*PI),0]
   g.tube(h(i),h(i+1),.005,6,white,13)
 }
 g.tube([-.064,.014,0],[-.086,.034,.068],.005,7,chrome,2)
 g.ellipsoid([-.062,.016,0],[.01,.003,.016],9,4,chrome,2)
 m.add(g,[x,top,z],[0,ry,0])
}
function negatives(m,x,z,ry){
 const g=m.child()
 g.box(0,.002,0,.278,.003,.049,0x763729)
 for(let n=-3;n<=3;n++)g.box(.0384*n,.004,0,.034,.001,.031,n%3?0x351e25:0x502e20)
 for(let n=-12;n<=12;n++)for(const s of sides)g.box(n*.0109,.004,.020*s,.006,.001,.004,0xe0ab70)
 m.add(g,[x,top+.001,z],[0,ry,0])
}
function log(m,x,z,ry){
 const g=m.child()
 g.box(0,.013,0,.179,.025,.253,0x422934)
 g.box(.001,.025,0,.175,.012,.245,paper)
 g.box(-.082,.031,0,.014,.017,.25,0x743c36)
 for(let i=0;i<12;i++){
   const y=.032,v=-.076+i*.014
   g.box(.001,y,v,.131,.0009,.001,0x626878)
   if(i!==8)g.box(-.009,y+.0004,v-.004,.103-.02*Math.cos(i),.001,.0026,i===4?0xa42a24:0x5d5c62)
 }
 g.box(0,.033,.031,.127,.002,.002,0xc83526,0,0,.035)
 g.tube([.042,.037,-.084],[.085,.037,.053],.0051,8,teal,13)
 g.tube([.085,.037,.053],[.087,.037,.067],.0051,8,brass,2,.001)
 m.add(g,[x,top,z],[0,ry,0])
}
function café(m){
 for(let i=0;i<4;i++){
    const a=TAU*i/4+.785
    m.tube([0,.108,0],[.38*Math.cos(a),.024,.38*Math.sin(a)],.041,9,coal,2,.026)
 }
 m.tube([0,.057,0],[0,.905,0],.061,15,teal,13,.051)
 for(const y of [.09,.157,.807,.843])m.tube([0,y,0],[0,y+.021,0],.068,15,brass,2)
 m.tube([0,.83,0],[0,.914,0],.082,18,teal,2,.308)
 m.tube([0,.907,0],[0,.956,0],.512,44,brass,2,.515)
 disc(m,0,.96,0,.514,0xe3c199)
 disc(m,0,.9605,0,.501,teal,0,.489)
 disc(m,0,.961,0,.475,0xb75c3a,0,.469)
 for(let i=0;i<22;i++){
    const a=TAU*i/22,x=.447*Math.cos(a),z=.447*Math.sin(a)
    m.box(x,.961,z,.017,.0007,.017,teal,0,0,-a+.785)
 }
 cup(m,.318,.041,.72)
 cup(m,-.306,-.067,PI)
 negatives(m,-.198,.219,.55)
}
function locker(m,style){
 const port=style==='port',red=style==='pits'
 const paint=red?0xb53326:port?0x445663:0x1762a1
 for(const x of [-.429,.429])for(const s of sides){
    const z=s*.229
    if(!port){
       m.tube([x,.082,z-.024],[x,.082,z+.024],.079,13,coal,10)
       m.tube([x,.082,z-.027],[x,.082,z+.027],.045,11,chrome,2)
       m.box(x,.159,z,.065,.114,.055,chrome,2)
    }else m.box(x,.132,z,.074,.264,.071,0x413b36)
 }
 panel(m,1.04,.61,.173,.916,paint,1)
 panel(m,1.077,.66,.9,.946,chrome,2)
 panel(m,1.087,.679,.946,.96,0x303139,10)
 const h=port?2:5
 for(let i=0;i<h;i++){
    const y=.796-.116*i
    m.box(0,y,.307,.921,.107,.04,coal,10)
    m.box(0,y-.012,.327,.909,.063,.029,paint,13)
    m.box(0,y+.027,.346,.875,.016,.025,chrome,2)
    m.box(.31,y-.012,.346,.138,.049,.004,white)
    for(let j=0;j<3;j++)m.box(.28+j*.016,y-.012,.349,.006,.033,.001,coal)
 }
 if(port){
    m.box(0,.386,.307,.871,.416,.019,0x243b43)
    for(const s of sides){
       m.box(s*.221,.39,.322,.413,.382,.018,paint)
       m.box(s*.056,.385,.339,.02,.128,.014,brass,2)
    }
    for(let i=0;i<5;i++)m.box(-.24,.317+i*.035,.34,.18,.011,.007,coal)
    m.box(.246,.463,.338,.208,.137,.008,0xffb931)
    for(let i=0;i<3;i++)m.box(.191+i*.053,.463,.345,.021,.129,.004,coal,0,0,0,-.39)
 }
 if(red){
    for(let i=-6;i<=6;i++)for(let j=0;j<2;j++)m.box(i*.065,.832+.065*j,-.326,.065,.065,.036,(i+j)%2?white:coal)
    for(const x of [-.45,.45]){
      m.tube([x,.841,-.279],[x,1.085,-.344],.021,8,chrome,2)
    }
    m.tube([-.45,1.085,-.344],[.45,1.085,-.344],.021,8,chrome,2)
    m.tube([-.20,1.085,-.344],[.2,1.085,-.344],.027,12,coal,10)
 }else{
    log(m,-.291,.07,-.224)
    for(let i=0;i<4;i++){
       const y=top+.006+i*.011
       for(let j=0;j<24;j++){
          const a=k=>[.31+.112*Math.sin(k*TAU/24),y,-.032+.112*Math.cos(k*TAU/24)]
          m.tube(a(j),a(j+1),.0065,6,port?0x8e613b:0x2187d7,10)
       }
    }
    m.tube([.413,1,-.032],[.36,.98,.152],.0065,6,port?0x8e613b:0x2187d7,10)
    m.tube([.36,.98,.152],[.357,.98,.202],.012,8,chrome,2)
 }
}
function timber(m,style){
 const ring=style==='faro',sand=style==='sands'
 const body=ring?0x266c7a:sand?0xb87c49:0x915c3a
 const board=ring?0x35939c:sand?0xe4b978:0xc6894f
 for(const x of [-.463,.463])for(const s of sides){
    const z=s*.23
    m.tube([x,.01,z],[x*.75,.884,z*.68],.036,8,body)
 }
 for(let i=0;i<3;i++){
    const y=.648+.099*i
    m.box(0,y,0,1.039,.098,.623,body)
    m.box(0,y+.044,.314,1.025,.006,.003,0x473b3f)
 }
 for(let i=-2;i<=2;i++)m.box(i*.219,.933,0,.216,.054,.691,board)
 for(const x of [-.411,.411]){
    m.box(x,.762,.319,.074,.32,.022,0x453636,2)
    for(let i=0;i<3;i++)m.tube([x,.651+i*.102,.327],[x,.651+i*.102,.34],.012,7,chrome,2)
 }
 if(ring){
    for(const x of [-.26,.26]){
       m.tube([x,.906,-.292],[x,1.681,-.328],.017,9,chrome,2)
       m.tube([x,1.367,-.328],[x,1.345,-.211],.014,7,white)
    }
    m.box(0,.752,.322,.46,.181,.009,0xec6b23)
    neon(new Face(m,0,0,.336),'SOL',0,.758,.003,.319,.112,white,false,.11,0)
 }else if(!sand){
    negatives(m,.23,.151,-.11)
    log(m,-.34,-.03,.22)
 }else{
    m.box(0,.861,.325,.174,.059,.011,brass,2)
    m.box(0,.823,.335,.045,.099,.009,coal)
 }
}
function mixer(m,live){
 const wood=0x964c39
 for(const x of [-.43,.43]){
    panel(m,.111,.504,.023,.82,wood,0,.023,x)
    panel(m,.181,.594,.005,.056,coal,2,.022,x)
 }
 panel(m,1.136,.737,.715,.93,wood)
 panel(m,1.145,.74,.925,top,0x293342,2)
 panel(m,1.105,.171,top,top+.006,0x263040,0,.01,0,.26)
 for(let i=-6;i<=6;i++){
    const x=i*.072
    m.box(x,top+.011,.251,.012,.008,.113,coal)
    m.box(x,top+.021,.246+.026*Math.sin(i),.049,.021,.023,i%5?white:0xe75d34,13)
    m.tube([x,top+.007,.322],[x,top+.026,.322],.011,9,i%4?teal:0xfa6543,4)
 }
 panel(m,.567,.04,.739,.901,coal,0,.01,0,.372)
 neon(new Face(m,0,0,.398),live?'LIVE':'FM',0,.818,.001,live?.439:.264,.096,live?0xff3d26:0x47e9e9,false,.13,4)
 for(const s of sides){
    for(let i=0;i<4;i++)m.box(s*.396,.777+i*.026,.37,.11,.011,.02,coal)
 }
 if(live)log(m,.381,-.045,.06)
 else cup(m,-.39,-.05,-2.61)
}
export function equipment(m,id){
 if(id==='print')café(m)
 else if(id==='port'||id==='pitstop'||id==='pits')locker(m,id)
 else if(id==='faro'||id==='sands'||id==='hull')timber(m,id)
 else mixer(m,id==='live'||id==='summit')
}

