import {carStudy} from './comet.js'
import {drawStage} from '../render/stage.js'
import {transform} from '../core/math.js'

// The props are not scaled relative to each other within a display.
// Playback uses the very same local transforms and pivots as the game.
export const collection=[
 {
  id:'faro',file:'horizonte',name:'Faro 69',label:'Field recorder',tag:'The second envelope',
  text:'Two reels, a brass microphone and one morning on the pier. Rafa kept this deck running for twenty years, waiting for Alex to ask the right question.',
  size:.824,center:[.107,.197,0],yaw:.38,pitch:.208,fill:.67,color:'#f3b35b',
  pose(add,t,e,amp){
    add('recorder')
    add('mic',.382+e*.08,0,.074,-.036,-.32)
    for(const s of [-1,1]){
       add('spool',s*(.112+e*.041),.217+e*.112,.105+e*.21,0,0,-t*(s<0?2.45:3.35))
       add('vu',-.145+s*.031,.041,.102,0,0,.57-1.11*(amp??(.4+.26*Math.sin(t*7.5+s))))
    }
  }
 },
 {
  id:'alba',file:'camera',name:'Alba 35',label:'Rangefinder',tag:'Into the light',
  text:'The scratches on the flash shoe are Alba’s. The negative in her pocket belongs to someone else. Turn the camera around to see how she wound the film.',
  size:.243,center:[.042,.017,.007],yaw:-.407,pitch:.253,fill:.66,color:'#f3a5a9',
  pose(add,t,e){
    add('camera')
    add('flash',0,.0425+e*.037,0)
    add('lens',.002,-.006,.019+e*.057,0,0,Math.sin(t*1.7)*.79)
    add('roll',.096+e*.012,-.041,.009,0,-.64-e*.36)
    add('roll',.134+e*.024,-.041,.036,0,1.32)
  }
 },
 {
  id:'nine',file:'rescue',name:'Nine',label:'Rescue kit',tag:'The seventh ticket',
  text:'Each piece of deck gear carried the same number. Move the lantern and mask aside to see the paint and the rope on the lifebuoy.',
  size:1.482,center:[.144,.462,.093],yaw:.34,pitch:.164,fill:.69,color:'#ff8b67',
  pose(add,t,e){
    add('lifering',-.056,0,0,0,.091)
    add('lantern',.533+.089*e,0,.246+e*.34,0,-.22+Math.sin(t*.91)*.08)
    add('divemask',.211+.036*e,0,.328+.23*e,0,-.21)
  }
 },
 {
  id:'brisa',file:'radio',name:'Brisa 87',label:'Car stereo',tag:'Keep the meter running',
  text:'A hand on the wheel, the other on the dial. After hours, taxi drivers kept the signal alive by passing cassettes from car to car.',
  size:.251,center:[.003,.014,.013],yaw:.395,pitch:.406,fill:.7,color:'#77dcd3',
  pose(add,t,e){
    add('radio',0,.025,0)
    for(const s of [-1,1]) add('radioDial',s*.0715,.025,.0018+e*.033,0,0,s*Math.sin(t*.91))
    add('radioNeedle',Math.sin(t*.93)*.041,.0385,.0024+.015*e)
    const x=-.014-.011*e,y=.008+e*.052,z=.071+.037*e,a=.035+e*.83-.098,b=.27
    const base=transform(x,y,z,-1.529+a,b)
    add('cassette',0,0,0,0,0,0,base)
    for(const s of [-1,1])add('cassetteSpool',s*.02125,.004,0,0,0,2.7*t,base)
  }
 },
 {
  id:'turbo',file:'arcade',name:'Turbo 89',label:'Arcade cabinet',tag:'After the last race',
  text:'Salt air did some damage to the sides. The joystick still works. Look for this cabinet in the arcade and on the boardwalk to play a round.',
  size:2.1,center:[0,1.03,0],yaw:-.553,pitch:.178,fill:.755,color:'#ff88b9',
  pose(add,t,e){
    add('arcade')
    add('arcadeStick',-.187,1.018+.112*e,.321+.227*e,-.076+.189*Math.cos(t*2.7),0,.22*Math.sin(t*2.6))
  }
 },
 {
  id:'live',file:'stage',name:'Horizonte',label:'Beach stage',tag:'Leave the mic open',
  text:'A double-sided stage built so the audience can hear the broadcast from either side. Follow the lamp yokes as they sweep over the drum kit.',
  size:17.2,center:[0,3.985,0],yaw:-.28,pitch:.178,fill:.693,color:'#9ed5f6',
  pose(add,t,e){
    // Use the concert's real rig. The workshop pass omits translucent haze.
    const m={r:{atmo:{night:.75},cfg:{detail:1.1},cam:{},batch:{instance(name,mat){
         add(name,0,0,0,0,0,0,mat)
    }}},local(name,mat,x,y,z,rx,ry,rz,scale,flags,tint){
      add(name,x+(e*x*.22),y+(/Spot|Yoke|Badge/.test(name)?1.63*e:0),z+e*z*.62,rx,ry,rz,mat,tint)
    }}
    drawStage(m,stageNames,{x:0,y:0,z:0,rot:0,s:1},2,t,5)
  }
 },
 carStudy
]
const stageNames=new Proxy({},{get:(_,key)=>key})

