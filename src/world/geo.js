import {DEG,clamp,lerp,hash} from '../core/math.js'
export const TILE=120, EDGE=3840, MAX=3690
export const tileID=(i,j)=>(i+64)*256+(j+64)
export const chunkAt=(x,z)=>tileID(Math.floor(x/TILE),Math.floor(z/TILE))
export const tilePos=id=>({i:(id>>8)-64,j:(id&255)-64})
export const tileCenter=id=>({x:((id>>8)-63.5)*TILE,z:((id&255)-63.5)*TILE})
export const city=(x,z)=>x>=-960&&x<=960&&z>=-840&&z<=720
export const block=(i,j)=>i>=-8&&i<8&&j>=-7&&j<6
export const start={x:280,z:714.4,y:5.09,dir:-Math.PI/2}
export const districts={
 playa:'Playa Sol',rosa:'Villa Rosa',vista:'Vista Alegre',centro:'Centro',palmas:'Las Palmas',norte:'Altos del Norte',
 neon:'Distrito Neón',puerto:'Puerto Cobre',aero:'Aeropuerto Vega',brisa:'Isla Brisa',caleta:'La Caleta',
 bosque:'Bosque Azul',faro:'Cabo Faro',cumbre:'Sierra Cobalto',bahia:'Bahía Índigo',desert:'Valle Rojo',
 deep:'Mar de Solara',arc:'Archipiélago Sur',laguna:'Laguna Verde',circuit:'Circuito Centella'
}
export function district(x,z) {
 if((x<-1500&&z>-1550&&z<1390))return z>600?'caleta':'brisa'
 if(z>1290&&x>-2200&&x<2200&&z<3000)return 'arc'
 if(x<-1050&&x>-1910&&z>-760&&z<1020)return 'bahia'
 if(x<-2550||z>1190||x>3400||z<-3560)return 'deep'
 if(x>1520&&z<-1120&&z>-2400)return 'circuit'
 if(x>1930&&z>-640)return 'aero'
 if(x>=1050&&z>=-390)return 'puerto'
 if(x>1200)return 'desert'
 if(z<-950){
   if(x<-510)return 'bosque'
   if(z<-2780)return 'faro'
   if(x>530&&z>-1820)return 'laguna'
   return 'cumbre'
 }
 if(z>850)return 'deep'
 if(z>=480)return 'playa'
 if(z<-570)return 'norte'
 if(x<-565)return z<-80?'palmas':'vista'
 if(x>=540)return 'rosa'
 if(z>140&&x>=0)return 'neon'
 return 'centro'
}
export const placeName=(x,z)=>districts[district(x,z)]
export const landings=[
 {id:'playa',name:'Boulevard Sol',x:280,z:714.4,dir:-90},
 {id:'centro',name:'Torre del Sol',x:-115,z:86,dir:0},
 {id:'port',name:'Containerhaven',x:1530,z:475,dir:-90},
 {id:'aero',name:'Vliegclub Vega',x:2035,z:-96,dir:180},
 {id:'brisa',name:'Brisabrug',x:-2130,z:124,dir:90},
 {id:'caleta',name:'Baai van Caleta',x:-2544,z:901,dir:90},
 {id:'north',name:'Observatorium',x:-298,z:-2188,dir:0},
 {id:'forest',name:'Bosque Azul',x:-1140,z:-1604,dir:0},
 {id:'track',name:'Circuito Centella',x:1710,z:-1710,dir:0},
 {id:'faro',name:'Vuurtoren',x:-125,z:-3244,dir:90},
 {id:'laguna',name:'Laguna Verde',x:1135,z:-1290,dir:0}
].map(p=>({...p,dir:p.dir*DEG}))
export const horizNames=['Autovía Norte','Calle Nevada','Ronda Sierra','Paseo Azul','Calle Orquídea','Avenida Cobalto','Paseo del Rey','Calle Estrella','Autovía del Mar','Calle Mayor','Vía Coral','Avenida Central','Calle Palma','Bulevar del Sol']
export const vertNames=['Paseo de la Bahía','Vía Brisa','Calle Luna','Calle Alondra','Avenida Alta','Paseo del Arte','Calle Cine','Gran Vía','Avenida del Sol','Avenida Neón','Calle de las Flores','Vía España','Calle Jardín','Calle Arena','Ronda Este','Calle del Porto','Autovía del Este']
export const cityWidth=(n,axis)=>axis==='x'?(n===-7||n===1?11.8:(n===6||n===-2||n===4?9:5.6)):(n===8?11.8:n===-4||n===1||n===-8||n===0?9:5.6)
export const serviceAreas=[
 {i:2,j:5,type:'garage',label:'Corsa · Playa',index:4},
 {i:-5,j:-3,type:'garage',label:'Taller Norte',index:6},
 {i:6,j:0,type:'garage',label:'Pit Stop Este',index:33},
 {i:-7,j:4,type:'shop',label:'Mercado Vista',index:29},
 {i:0,j:3,type:'shop',label:'Club 86',index:53},
 {i:5,j:-4,type:'shop',label:'Viva',index:55},
 {i:-2,j:-1,type:'arcade',label:'Arcade Pacific',index:46},
 {i:4,j:5,type:'arcade',label:'Pixel Playa',index:22},
 {i:-4,j:5,type:'cafe',label:'Café Mar',index:16},
 {i:1,j:-5,type:'cafe',label:'Café Altos',index:62},
 {i:0,j:0,type:'bank',label:'Banco Sol',index:59},
 {i:-6,j:1,type:'dealer',label:'Horizon Motors',index:9},
 {i:3,j:2,type:'radio',label:'Solara FM',index:34}
].map((p,id)=>({...p,id:'s'+id,x:p.i*TILE+60,z:p.j*TILE+74,y:5.15,door:p.j*TILE+87,parkZ:p.j*TILE+96}))
export const cityParks=new Set(['-3,3','3,4','4,1','-2,-4','-7,1','-6,-6','2,-2','4,-6','6,4','-4,0','0,-4','-8,-2'])
export const cityPlazas=new Set(['-1,0','-1,-1','2,2','-8,5','3,-5','7,-3','-6,3'])
export function tileRange(x,z,r,visit){
 const x0=Math.floor((x-r)/TILE),x1=Math.floor((x+r)/TILE),z0=Math.floor((z-r)/TILE),z1=Math.floor((z+r)/TILE)
 for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++)visit(tileID(i,j),i,j)
}
