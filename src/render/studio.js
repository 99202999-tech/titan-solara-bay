// Solara FM • the walk-in production floor in the existing radio building.
// Keep the original gear as a light fallback whenever studio.glb is absent.
import {studioGear} from '../world/architecture-venues.js'
import {MAIN,BLEND} from './batch.js'
import {PI,TAU,transform} from '../core/math.js'

const room=[420,5.21,314]
const booth=transform(406.35,5.21,302.905)
const library=transform(432.46,5.21,326.365,0,PI)
const desk=transform(429.8,6.351,308.54)
const sides=[-1,1]
const sleeves=[0xe47951,0x33deb5,0xf34f94,0x6daacc,0xff884e,0x9996db,0xd7e6a2]
const inside=[[-3.73,.41,.71], [1.029,.046,.83]]
const lamps=[
 [405.31,5.16,312.38,1.21,0xe66a42],
 [429.45,5.16,308.54,.99,0xca4723],
 [434.72,5.16,308.54,.99,0xca4723],
 [429.84,5.16,325.39,.89,0xe66a42],
 [435.38,5.16,325.39,.89,0xe66a42],
 [407.48,5.16,325.39,.89,0xe66a42]
]

function fallback(g){
 const blue=0x20344c,wood=0x8c4c38
 g.box(-13.65,2.617,-11.169,10.3,5.134,2.85,blue)
 g.box(-14.65,2.32,-9.708,7.53,2.648,.067,wood)
 g.box(-14.65,2.32,-9.665,7.291,2.441,.067,0x325266,3)
 g.box(-14.65,4.209,-9.709,1.97,.421,.082,0xff402f,4)
 for(let i=-1;i<=1;i++)g.box(-14.65+i*3.57,2.31,-9.611,.066,2.533,.061,blue)
 g.box(12.46,.773,12.393,8.85,1.446,.69,wood)
 for(let i=-3;i<=3;i++)g.box(12.46+1.228*i,.836,12.019,1.124,1.179,.053,i%2?blue:0x623343)
}

function oldGear(g){
 studioGear(g,0,0,-5.46)
}

function boothWindow(m,set,ex,ez,hour){
 const r=m.r
 r.batch.instance(set.studio,booth,MAIN)
 // Both hands are keyed to the city clock, including changes in Sandbox.
 m.local(set.studioHour,booth,4.01,4.067,1,0,0,-TAU*hour/12,1,MAIN)
 m.local(set.studioMinute,booth,4.01,4.067,1,0,0,-TAU*hour,1,MAIN)
 for(const [x,z,k] of inside){
   m.local(set.studioPendant,booth,x,4.919,z,0,0,0,k,MAIN,0xe26e44)
   m.glow(406.35+x,10.127-1.516*k,302.905+z,.871*k,0xffae51,.41)
 }
 m.glow(405.35,9.43,304.449,3.3,0xff2137,.31,44,.53)
 m.flat(406.35,5.271,304.293,15.711,3.804,40,0x120e22,.48)
 if(ez<=304.12)return
 // Transparent glazing with parallax. Only faint reflections go on the
 // pane. The vocal booth itself has full geometry more than 2 m behind it.
 const pane=m.get('studioGlass',g=>g.quad([-4.59,1.14,1.29],[2.59,1.14,1.29],
   [2.59,3.59,1.29],[-4.59,3.59,1.29],0x8adcff,48))
 const slide=Math.tanh((ex-405.35)/Math.max(3,ez-304.19))
 r.batch.instance(pane,booth,BLEND,0xffffff,0xffffff,0,0,.082+.085*Math.abs(slide))
 const reflection=m.get('studioReflection',g=>{
   for(const u of [-2.54,1.02]){
     for(const [v,w] of [[0,.307],[.386,.08]]){
       const x=u+v
       g.quad([x,1.16,1.331],[x+w,1.16,1.331],[x+w+.79,3.57,1.331],[x+.79,3.57,1.331],0xc1f7ff,48)
     }
   }
 })
 r.batch.instance(reflection,transform(406.35+slide*.22,5.21,302.905,0,0,0,1,1,1,m.temp),BLEND,0xffffff,0xffffff,0,0,.065)
}

function archive(m,set){
 const r=m.r
 r.batch.instance(set.studioLibrary,library,MAIN)
 r.batch.instance(set.studioCovers,library,MAIN)
 for(let i=0;i<7;i++)m.local(set.studioBin,library,(i-3)*1.25,0,0,0,0,0,1,MAIN,sleeves[i])
 m.flat(432.46,5.271,326.31,12.149,2.897,40,0x120e22,.48)
}

const pads=[0xff4c29,0xffac27,0xffff96,0x3ec7bb,0x4afbc9,0xffcd6c,0xfe3343,0xf98020]
const shade=[
 [0,.054,3.575,1.661],[-3.063,.028,1.854,1.411],[1.96,-.423,1.265,.753],
 [3.287,.017,1.075,.965],[4.721,.053,2.382,1.109],[6.137,0,1.146,1.091],[7.35,-.061,.831,.997]
]

function broadcast(m,set,cam,t){
 const r=m.r
 const moving=!r.cfg.reduced
 const time=moving?t+(cam.film?.t||0):0
 r.batch.instance(set.studioTools,desk,MAIN)
 if(r.visible(429.8,6.756,308.54,2.199)){
   r.batch.instance(set.studioMixer,desk,MAIN)
   r.batch.instance(set.studioBoom,desk,MAIN)
   for(let i=0;i<8;i++)m.local(set.studioChannel,desk,(i-3.5)*.117,0,0,0,0,0,1,MAIN,pads[i])
   for(const s of sides){
     const x=s*1.056,color=s<0?0xff5945:0xffc33c
     m.local(set.studioPlayer,desk,x,0,0,0,0,0,1,MAIN,color)
     // Two independent 33 1/3 RPM platters, stationary arms and styluses.
     m.local(set.studioRecord,desk,x-.046,.204,0,0,time*(-TAU/1.8)+s*1.72,0,1,MAIN,color)
     const amp=.31*Math.sin(time*7.61+s*.66)+.22*Math.sin(time*4.716+s*.199)
     m.local(set.studioNeedle,desk,s*.133,.204,-.226,0,0,amp,1,MAIN)
   }
   m.glow(428.015,6.494,308.885,.469,0xff2137,.43)
 }
 m.local(set.studioMonitor,desk,-2.253,0,-.091,0,.252,0,1,MAIN)
 m.local(set.studioMonitor,desk,2.635,0,-.091,0,-.252,0,1,MAIN)
 if(Math.abs(cam.eye[0]-431)<12&&Math.abs(cam.eye[2]-308)<10){
   for(const [x,z,w,d] of shade)m.flat(429.8+x,6.353,308.54+z,w,d,40,0x111022,.52)
 }
}

function interior(m,set){
 const r=m.r
 if(r.visible(405.31,5.809,312.38,5.441))r.batch.place(set.studioLounge,405.31,5.21,312.38,0,1,MAIN)
 if(r.visible(407.05,6.227,326.62,5.949))r.batch.place(set.studioBulletin,407.05,5.21,326.62,PI,1,MAIN)
 for(const s of sides){
   const x=420+s*12.95
   if(r.visible(x,8.66,326.612,9.791))r.batch.place(set.studioShade,x,5.21,326.61,PI,1,MAIN)
 }
 for(const [x,y,z,k,c] of lamps){
   if(!r.visible(x,9.25,z,3.3))continue
   r.batch.place(set.studioPendant,x,5.21+y,z,0,k,MAIN,c)
   m.glow(x,5.193+y-1.515*k,z,2.76*k,0xff9f42,.37)
   m.flat(x,5.275,z,7.48,6.17,41,0xffaa62,.142)
 }
}

export function drawStudio(props,cam,t,hour=12){
 const m=props.m,r=m.r,[ex,ey,ez]=cam.eye
 const x=Math.abs(ex-420)
 // The opaque side walls and roof hide the room. Beyond the door, only
 // load the full set when the camera is inside a short approach cone.
 if(ey<4.2||ey>10.9||ez<300.88||x>23.65)return
 if(ez>327&&(x>2.88+1.31*(ez-327)||!r.visible(420,7.61,327,3.53)))return
 const set=ez<340?props.request('studio'):null
 const consoleVisible=r.visible(431.75,6.736,308.54,6.44)
 const wide=cam.film?.shot==='wide'
 if(!set?.studio){
   r.batch.place(m.get('studioFallback',fallback),...room,0,1,MAIN)
   if(consoleVisible&&!wide)r.batch.place(m.get('studioOriginal',oldGear),...room,0,1,MAIN)
   return
 }
 if(r.visible(406.35,7.853,302.905,6.014))boothWindow(m,set,ex,ez,hour)
 if(r.visible(432.46,6.031,326.365,4.687))archive(m,set)
 if(consoleVisible)broadcast(m,set,cam,t)
 interior(m,set)
}
