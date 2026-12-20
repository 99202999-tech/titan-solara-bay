// Playa Sol. Both collision and rendering consume this same five-metre
// height field. The access path, race course, pier decks, marina, kiosks
// and mission sight lines are kept at their authored elevations.
import {ease,noise,mod,mixColor} from '../core/math.js'

export function sandRelief(x,z){
 if(x<=-911||x>=906)return 0
 if(z>745&&z<760){
   const kiosk=Math.abs(mod(x+929+138,276)-138)
   const gap=ease(10,22,kiosk)*ease(19,41,Math.abs(x-390))*
     ease(19,39,Math.abs(x+244))*ease(23,38,Math.abs(x+360))
   if(!gap)return 0
   // Two low passages between tufts keep the towels flat on both sides
   // of the stage, even when they straddle a five-metre grid edge.
   const walk=ease(7,18,Math.min(Math.abs(x-152),Math.abs(x-846)))
   const shelf=noise(x*.032,7.36,88)
   const crest=752.5+5.73*(noise(x*.026,3.8,302)-.5)
   const roll=ease(7.5,0,Math.abs(z-crest))
   return gap*walk*roll*(.035+.352*ease(.22,.86,shelf)+.056*noise(x*.116,z*.1,81))
 }
 if(z>825&&z<880){
   const open=ease(-732,-698,x)*ease(717,688,x)*ease(130,152,Math.abs(x+354))
   if(!open)return 0
   const edge=ease(825,842,z)*ease(880,856,z)
   const broad=noise(x*.017,z*.011,720)-.5
   const inlet=noise(x*.058+z*.013,6.42,83)-.5
   const finger=noise(x*.124-z*.021,4.27,103)-.5
   return open*edge*(broad*.679+inlet*.22+finger*.108)
 }
 return 0
}

// Smooth depth cue even on Potato. The pixel shader adds texture and
// the moving edge of the wash. Do not assign new material IDs for wet sand.
export const sandPigment=y=>mixColor(0xa58a68,0xe6cfaa,ease(-.25,1.96,y))
