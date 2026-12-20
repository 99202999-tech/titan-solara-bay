// Compact versions of the South Pier assets, in metres. They remain playable
// on Potato and Low, or while the larger Blender parts are in transit.
const cream=0xffeed2,sea=0x185366,oak=0xba8454,white=0xffffff,brass=0xe6a751
const capitals={
 C:'4536160501103041', E:'46060040 0323', F:'460600 0333',
 H:'0006 0343 4046', I:'0646 2620 0040', K:'0006 0246 1340',
 O:'103041453616050110', P:'00063645443303', R:'00063645443303 2340',
 S:'453616050413334241301001', T:'0646 2620', U:'060110304146', Y:'062346 2320'
}
// Flat faces only. No font downloads, alpha cards or offscreen canvases.
function sign(m,word,height,z,base,advance,bend=0){
 const s=height/6,r=s*.45
 for(let k=0;k<word.length;k++){
  const x=advance*(k-(word.length-1)/2)-2*s
  const y=base-bend*(x+2*s)**2
  for(const path of (capitals[word[k]]||'').split(' ')){
   for(let j=2;j<path.length;j+=2){
    const u=x+Number(path[j-2])*s,v=y+Number(path[j-1])*s
    const a=x+Number(path[j])*s,b=y+Number(path[j+1])*s
    const f=r/Math.hypot(u-a,v-b),p=(a-u)*f,q=(b-v)*f
    m.quad([u-p+q,v-q-p,z],[a+p+q,b+q-p,z],
           [a+p-q,b+q+p,z],[u-p-q,v-q+p,z],cream,32)
   }
  }
 }
}
export function simpleBooth(m,name){
 m.box(0,.588,1.116,3.704,.819,.372,oak)
 m.box(0,.588,-1.144,3.704,.819,.292,oak)
 m.box(0,.097,0,3.735,.155,2.599,white,12)
 m.box(0,.568,1.304,2.213,.338,.036,white,12)
 m.box(0,1.029,1.04,3.741,.08,.605,cream)
 m.box(0,1.667,-1.207,3.448,1.247,.167,sea)
 for(const x of [-1.706,1.706]){
   m.box(x,.588,0,.24,.822,2.299,oak)
   m.box(x,1.644,-.562,.236,1.246,1.394,cream)
   m.box(x,1.644,1.126,.21,1.246,.21,white,12)
 }
 m.box(0,2.676,0,4,.912,3.02,white,12)
 m.box(0,3.164,0,3.807,.128,2.826,cream)
 m.box(0,2.382,.233,4.111,.199,3.386,cream)
 m.box(0,2.806,1.716,3.612,.663,.603,sea)
 m.box(0,2.516,1.739,3.619,.059,.592,brass,2)
 m.box(0,2.197,.579,2.077,.062,.1,cream,5)
 for(let j=-6;j<=6;j++)m.quad([j*.307-.153,2.231,1.946],[j*.307+.153,2.231,1.946],
    [j*.307+.153,2.482,1.94],[j*.307-.153,2.482,1.94],j%2?white:cream,j%2?12:11)
 sign(m,name,.355,2.036,2.654,Math.min(.393,2.911/name.length))
}
export function simpleSteps(m){
 for(const x of [-.454,.454]){
   m.tube([x,-3.742,.354],[x,.416,.354],.052,6,cream,2)
   m.tube([x,.416,.354],[x,.416,-.182],.052,6,cream,2)
   m.tube([x,.416,-.182],[x,.038,-.182],.052,6,cream,2)
 }
 for(let j=0;j<12;j++)m.box(0,-.086-.309*j,.352,.915,.062,.117,j%3?cream:brass,2)
}
export function simpleGate(m){
 for(const x of [-12.951,12.951])m.box(x,3.948,0,.191,1.547,.351,sea)
 let last
 for(let i=0;i<13;i++){
   const x=(i-6)*2.1585
   const p=[x,7.127-2.836*(x/12.951)**2,0]
   if(last)m.tube(last,p,.177,5,sea)
   last=p
 }
 sign(m,'SOUTH PIER',1.607,.121,7.247,1.522,2.836/12.951**2)
}
