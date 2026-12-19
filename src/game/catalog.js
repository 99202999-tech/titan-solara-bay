import {distance,heading,angle,PI,TAU,hash,random,lerp,clamp} from '../core/math.js'
import {district,placeName,start,serviceAreas,landings} from '../world/geo.js'
import {story,crew} from './story.js'
export const sections={story:'Verhaal',road:'Straatraces',trail:'Terrein',water:'Op het water',air:'Luchtvaart',skill:'Uitdagingen',work:'Betaald werk',photo:'Fotoreizen'}
export const icons={story:'book',road:'flag',trail:'flag',water:'spark',air:'spark',skill:'trophy',work:'case',photo:'camera'}
export const fmtDistance=m=>m>=1000?(m/1000).toFixed(m>=10000?1:2).replace('.',',')+' km':Math.round(m)+' m'
export const fmtTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*10)%10)
export const money=n=>'$ '+Math.floor(n).toLocaleString('nl-NL')
export const at=(x,z,dir=0,y)=>({x,z,dir:dir*PI/180,y})
export const asPoint=p=>Array.isArray(p)?at(...p):p
const courseData=[
 ['Zonsondergang','comet',[[403,720],[-840,720],[-840,480],[600,480],[600,720],[403,720]],27],
 ['De rechte lijn','volt',[[1565,120],[-2210,120]],44],
 ['De lichtreclame','hatch',[[120,420],[120,120],[480,120],[480,360],[720,360],[720,0],[360,0],[360,-240],[120,-240],[120,420]],21.5],
 ['Rondje Centro','moto',[[-480,321],[-480,-480],[480,-480],[480,480],[-480,480],[-480,321]],28],
 ['Onder de rotsen','saloon',[[0,235],[0,-840],[0,-1400],[0,-2350],[140,-2780],[240,-3040],[-480,-3200]],32],
 ['Maximumkoppel','freight',[[1440,390],[1440,120],[1680,120],[1680,-240],[1200,-240],[1200,480],[1440,480],[1440,390]],15],
 ['Exit 89','comet',[[-875,-840],[960,-840],[1620,-870],[2030,-540],[2030,120],[-240,120]],32],
 ['Bruggenbouwers','cab',[[-430,120],[-1920,120],[-2040,-960],[-960,-720],[-480,-720],[-480,120]],27],
 ['Villa Rosa','saloon',[[960,430],[960,-600],[600,-600],[600,-240],[240,-240],[240,240],[720,240],[720,480],[960,480]],24],
 ['Schaduwspel','volt',[[120,-684],[120,720],[-480,720],[-480,120],[-960,120],[-960,-840],[960,-840],[960,0],[120,0]],31],
 ['De westlus','dune','island',25,'trail'],
 ['Langs de noordkust','moto','ringW',26,'trail'],
 ['Valle Rojo','dune','ringE',28,'trail'],
 ['De bergkoning','moto','peak',17,'trail'],
 ['Lagoonsprint','comet','lagoon',23,'trail'],
 ['Centella · Sprint','volt','track',20,'road',1],
 ['Centella · Grand Prix','comet','track',18.5,'road',3],
 ['Centella · Endurance','volt','track',20,'road',5],
 ['Rally van Solara','dune',[[-290,-1750],[-776,-1770],[-855,-1430],[-480,-840],[0,-840],[0,-1100],[548,-1230],[713,-1890],[1040,-3000],[240,-3040],[-1160,-2580],[-235,-2488],[-298,-2188]],21,'trail'],
 ['De grote ronde','volt',[[0,120],[-1920,120],[-2040,-960],[-960,-720],[-960,-840],[-1140,-1600],[-1160,-2580],[-480,-3200],[240,-3040],[1450,-2920],[2650,-1980],[2750,-1220],[2030,-540],[2030,120],[1440,120],[1440,480],[960,480],[960,720],[0,720],[0,120]],28,'trail']
]
const waterCourses=[
 ['Zeemijl',[[-332,950],[-528,1020],[-870,1090],[-1310,965],[-1340,548],[-1380,110],[-1454,-530],[-1220,-358],[-1190,297],[-1122,778],[-910,953],[-332,950]]],
 ['Kustwacht',[[740,899],[430,934],[260,864],[-40,909],[-312,875],[-401,1010],[-671,939],[-838,978],[-964,921],[-1202,784]]],
 ['Rond de lagune',[[740,935],[748,1350],[496,1677],[350,1530],[45,1414],[-194,1695],[-219,1970],[204,2168],[427,1876],[527,1500],[740,935]]],
 ['Veer naar Brisa',[[-726,949],[-1190,1280],[-1530,1166],[-2070,1230],[-2627,1350],[-3106,1085],[-3428,680],[-3545,-223]]],
 ['De kleine eilanden',[[1490,830],[1670,1080],[1290,1470],[960,1580],[453,1530],[25,1220],[-540,1300],[-987,1553],[-1225,1540],[-1405,1120],[-590,1040]]],
 ['Om de kaap',[[740,956],[2021,1030],[2720,820],[3010,81],[3480,-830],[3600,-1510],[3340,-2350],[2030,-3440],[1250,-3655],[809,-3630],[-473,-3570]]]
]
const airCourses=[
 ['Havenpiloot',[[2055,-62,0],[2270,-347,56],[1860,-364,73],[1490,29,79],[1584,292,47],[1740,663,56],[2200,433,109],[2290,-83,47]]],
 ['Vleugels van Brisa',[[-2210,542,0],[-1964,375,67],[-1610,135,125],[-1140,201,138],[-884,729,120],[-1778,1213,93],[-2651,1000,63],[-2831,421,111],[-2210,542,53]]],
 ['Tussen de torens',[[-90,63,0],[-156,244,142],[0,526,160],[461,272,168],[512,-137,180],[181,-381,224],[-105,-212,305],[-294,58,265],[-596,282,150]]],
 ['Reddingsvlucht',[[1584,292,0],[1758,850,91],[1677,1698,196],[910,1930,166],[143,1865,89],[-752,2010,123],[-1098,1242,79],[-360,907,107],[42,836,73]]],
 ['Top van de wereld',[[2055,-62,0],[1722,-956,184],[1070,-2080,247],[377,-2320,370],[-319,-2102,478],[-760,-1770,343],[-1433,-2413,310],[-141,-3294,118]]],
 ['Eilandhoppen',[[-2210,542,0],[-2380,1470,125],[-1790,1594,145],[-1000,2162,173],[-420,2750,170],[553,2690,138],[1164,1914,143],[1844,1368,111],[2188,238,93]]]
]
const skillData=[
 ['Slippen op de strip','drift','comet',[2290,498,0],1200,75,'Maak gecontroleerde drifts op de startbaan. Gebruik de handrem bij het insturen en geef weer gas.'],
 ['Rook in de haven','drift','volt',[1549,320,0],2000,110,'Bouw punten op zonder een container te raken. Bij een botsing verlies je de lopende combinatie.'],
 ['Brede bochten','drift','dune',[1710,-1660,0],2350,140,'Houd je auto dwars op het asfalt van het circuit.'],
 ['Door de geluidsmuur','speed','volt',[2290,550,0],247,42,'Bereik 247 km/u op de startbaan. Gebruik nitro op het rechte stuk.'],
 ['Post met spoed','speed','van',[1685,115,-90],145,51,'Haal 145 km/u met de bestelwagen op de Autovía del Mar.'],
 ['Nieuwe horizon','jump','dune',[2128,-170,0],16,80,'Lanceer je Dune over de schans bij Vega. Rijd recht op de schans af.'],
 ['Vlucht zonder vleugels','jump','moto',[2172,270,180],27,74,'Gebruik de zuidelijke schans en land minstens 27 meter verderop.'],
 ['Onzichtbaar','evade','comet',[-172,115,-90],2,125,'Verlies de politie uit het oog. Gebruik zijstraten en verander je route.'],
 ['Alle eenheden','evade','volt',[960,-434,180],5,190,'Raak de maximale politiemacht kwijt. Zoek een rustige plek als ze je niet meer zien.'],
 ['Zwemmarathon','swimmer',null,[-330,866,180],310,115,'Zwem langs de boulevard naar het tweede baken. Blijf in het water.'],
 ['Zand tussen je tenen','runner',null,[-296,760,90],700,119,'Ga te voet van de pier naar het festivalpodium. Sprint en herstel tussendoor.'],
 ['Tussen de boeien','swimmer',null,[738,882,-90],460,148,'Zwem van het boothuis terug naar het hoofdpodium.']
]
export const photoSites=[
 ['Rode kabels',-981,284,[-1200,66,120]],['De lange kade',-318,787,[-360,28,899]],
 ['Radio 89',400,358,[420,10,327]],['Een schip vol koper',1203,530,[1250,15,627]],
 ['Negen levens',2290,90,[2105,14,32]],['Het eerste licht',-91,-3213,[-141,25,-3294]],
 ['Ogen op de hemel',-298,-2188,[-334,309,-2144]],['Windkracht zes',916,-2074,[1020,150,-2110]],
 ['De volgende ronde',1710,-1653,[1710,31,-1725]],['Naar de overkant',4,-1489,[0,35,-1570]],
 ['De stad in goud',128,819,[-37,142,41]],['Op de eerste rij',419,807,[390,9,768]],
 ['De vloot',-773,834,[-845,8,876]],['De havenkraan',1431,484,[1426,28,524]],
 ['Uitkijkpunt Brisa',-1877,175,[-1680,64,120]],['Club 86',62,476,[60,11,447]],
 ['De schaduw van de toren',-74,105,[-37,160,41]],['Op het droge',1795,110,[1790,19,-75]]
].map(([title,x,z,subject],i)=>({id:'photo-'+i,title,x,z,subject}))
const pairs=[
 ['Op de meter','cab','rafa','Vervoer een passagier naar een bestemming in de stad. Rem rustig en vermijd de avondspits.'],
 ['Pakketdienst','van','teo','Bezorg drie pakketten op tijd. De afleveradressen wisselen per rit.'],
 ['Zwaar transport','freight','teo','Rijd met de Senda van haven naar depot. De lading is kwetsbaar.'],
 ['Luchtbrug','heli','nico','Vlieg een spoedlevering van platform naar platform en land binnen de cirkel.'],
 ['Eilanddienst','jet','skye','Verbind de aanlegplaatsen langs de kust. Houd de ondiepten goed in de gaten.'],
 ['Filmkoerier','moto','alba','Breng een filmrol van de studio naar de fotograaf. Er is weinig tijd.']
]
export const workSites=[[244,480],[-114,118],[721,113],[600,-355],[-600,-478],[-235,-724],[-961,238],[720,-236],[119,475],[-476,710],[119,-238],[-237,359],[832,602],[960,0],[0,712],[1440,482]]
const SWATCH={road:0xff6742,trail:0xffbc55,water:0x35f6e8,air:0xa0ccff}
function pathLength(points){let d=0;for(let i=1;i<points.length;i++)d+=distance(points[i-1],points[i]);return d}
function compact(points,min){
 const out=[]
 for(const p of points)if(!out.length||distance(p,out.at(-1))>=min)out.push(p)
 return out
}
function course(id,title,cat,key,path,avg,{laps=1,rivals=false}={}){
 const air=cat==='air',water=cat==='water'
 const points=path.map(p=>({x:p.x,z:p.z,y:p.y??0}))
 const dist=pathLength(points)*laps
 const gates=[]
 let traveled=0,from=points[0]
 for(let i=1;i<points.length;i++){
    const p=points[i],next=points[i+1]
    traveled+=distance(points[i-1],p)
    const turn=next?Math.abs(angle(heading(p,next)-heading(points[i-1],p))):PI
    if(!next||air||water||traveled>(cat==='trail'?138:265)||turn>.43&&traveled>32){
       gates.push({...p,radius:air?50:water?30:cat==='trail'?23:19,type:air?'ring':water?'buoy':'gate',heading:heading(from,p)})
       traveled=0;from=p
    }
 }
 const steps=[]
 for(let i=0;i<laps;i++)for(let j=0;j<gates.length;j++){
    const finish=j===gates.length-1
    steps.push({...gates[j],lap:i+1,index:j,title:(laps>1?'Ronde '+(i+1)+'/'+laps+'   ·   ':'')+
     (finish&&i===laps-1?'Finish':(air?'Ring ':water?'Boei ':'Poort ')+(j+1)+'/'+gates.length)})
 }
 const start=points[0],dir=heading(start,points[1])
 const gold=Math.round(dist/avg+(air?8:4)+Math.min(steps.length*.5,12))
 const description=(air?'Stijg op en vlieg door de luchtpoorten.':water?'Slalom met de Nerea langs de gemarkeerde boeien.':rivals?'Neem het op tegen drie coureurs op het afgesloten circuit.':'Rijd door de poorten in de juiste volgorde.')+' '+fmtDistance(dist)+' · '+steps.length+' '+(air?'ringen':water?'boeien':'poorten')+'.'
 return {id,title,category:cat,key,race:true,rivals,laps,dist,steps,path:points,description,gold,limit:Math.ceil(gold*2.7+24),
   reward:Math.round((460+Math.min(dist*.22,4500))/10)*10,at:[start.x,start.z,dir*180/PI],color:SWATCH[cat],voice:air?'nico':water?'skye':'luz'}
}
export function generateWork(sim,index,serial=sim.save.generation){
 const [title,key,voice,description]=pairs[index]
 const rng=random(hash(index,serial,806))
 let steps=[],start,limit,fragile,total=0
 const list=rng.pick(workSites)
 if(index===3){
   const stops=[[2055,-62],[1584,292],[-90,63],[-2210,542]]
   const a=serial%4,b=(a+1+rng.int(0,2))%4
   start=[...stops[a],0]
   steps=[{type:'land',x:stops[b][0],z:stops[b][1],radius:13,title:'Land op het afleverplatform'}]
   total=distance(asPoint(start),steps[0]);limit=85+total/25
 }else if(index===4){
   const stops=[[740,899],[-326,906],[-744,883],[-1134,255],[-2515,1215],[1516,669]]
   const a=serial%6,b=(a+1+rng.int(0,4))%6
   start=[...stops[a],180]
   steps=[{type:'buoy',x:stops[b][0],z:stops[b][1],radius:20,title:'Breng de bemanning naar de kade'}]
   total=distance(asPoint(start),steps[0]);limit=100+total/14
 }else{
   start=index===2?[1440,414,0]:[...list,90]
   let last=asPoint(start)
   const picks=new Set()
   const count=index===1?3:index===0?2:1
   for(let j=0;j<count;j++){
      const locs=index===2?[[-2200,120],[1690,480],[2030,-240],[-960,-720],[0,-240],[120,-840]]:workSites
      const candidates=locs.filter(a=>distance(asPoint(a),last)>380&&!picks.has(a))
      const [x,z]=rng.pick(candidates.length?candidates:locs)
      const route=sim.roads.route(last,{x,z})
      const dist=pathLength(route)
      total+=dist
      picks.add(locs.find(o=>o[0]===x&&o[1]===z))
      steps.push({x,z,title:index===0?(j===0?'Laat de passagier instappen':'Zet je passagier af'):index===1?'Bezorg pakket '+(j+1)+'/3':'Lever de lading af',radius:14,type:'stop'})
      last={x,z}
   }
   limit=total/(index===5?23:index===2?13:16)+32
   if(index===0||index===2)fragile=index===2?.37:.55
 }
 return {id:'work-'+index,category:'work',index,title,key,voice,at:start,steps,limit:Math.ceil(limit),description,dist:Math.round(total),fragile,reward:Math.round((355+total*.27)/10)*10}
}
export function catalog(sim){
 const jobs=[...story]
 const net=sim.roads
 for(const [i,[title,key,via,avg,cat='road',laps=1]] of courseData.entries()){
   let path=[]
   if(typeof via==='string')path=net.paths[via]
   else for(let j=1;j<via.length;j++)path.push(...net.route(asPoint(via[j-1]),asPoint(via[j])))
   jobs.push(course('race-'+i,title,cat,key,compact(path,1),avg,{laps,rivals:via==='track'}))
 }
 for(const [i,[title,ps]] of waterCourses.entries())jobs.push(course('water-'+i,title,'water','jet',ps.map(p=>asPoint(p)),24))
 for(const [i,[title,ps]] of airCourses.entries())jobs.push(course('air-'+i,title,'air','heli',ps.map(([x,z,y])=>({x,z,y})),31))
 for(const [i,[title,type,key,at,target,limit,description]] of skillData.entries()){
   const labels={speed:'Haal '+target+' km/u',drift:'Verzamel '+target+' driftpunten',jump:'Spring '+target+' meter',evade:'Ontsnap aan de politie',swimmer:'Zwem naar het baken',runner:'Ren naar het podium'}
   const spot=type==='runner'?{x:391,z:777}:type==='swimmer'?{x:at[0]+(i===9?310:-460),z:at[1]}:{}
   const steps=[{type,title:labels[type],target,radius:12,...spot}]
   jobs.push({id:'skill-'+i,title,category:'skill',key,foot:!key,at,steps,target,description,voice:type==='evade'?'teo':type==='swimmer'?'skye':'luz',limit,heat:type==='evade'?target:0,reward:720+50*i})
 }
 for(let i=0;i<pairs.length;i++)jobs.push(generateWork(sim,i))
 for(const [i,p] of photoSites.entries())jobs.push({title:p.title,id:p.id,category:'photo',voice:'alba',reward:485,description:'Ga naar de fotolocatie. Open de camera en breng het gemarkeerde onderwerp in beeld.',steps:[{...p,type:'photo',title:'Maak de foto · '+p.title,radius:36}]})
 return jobs
}
