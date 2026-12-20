// Solara FM • the walk-in recording studio, rooted at the existing room.
import {studioGear} from '../world/architecture-venues.js'
import {MAIN} from './batch.js'

const room=[420,5.21,314]

function fallback(g){
 // Always fill the physical furniture while the detailed equipment loads.
 const blue=0x20344c,wood=0x8c4c38
 g.box(-13.65,2.617,-11.095,10.3,5.134,3.05,blue)
 g.box(-13.65,2.177,-9.558,7.53,2.648,.067,wood)
 g.box(-13.65,2.186,-9.512,7.291,2.441,.067,0x325266,3)
 g.box(-13.65,3.846,-9.508,1.51,.319,.082,0xff402f,4)
 for(let i=-1;i<=1;i++)g.box(-13.65+i*3.57,2.199,-9.451,.066,2.533,.061,blue)
 g.box(12.46,.773,12.365,8.85,1.446,.75,wood)
 for(let i=-3;i<=3;i++)g.box(12.46+1.228*i,.836,11.979,1.124,1.179,.053,i%2?blue:0x623343)
 studioGear(g,0,0,-5.46)
}

export function drawStudio(props,cam,t){
 const m=props.m
 if(m.r.visible(420,7.7,314,26.8))m.r.batch.place(m.get('studioFallback',fallback),...room,0,1,MAIN)
}
