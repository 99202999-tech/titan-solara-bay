import {clamp,mixVec,rgb,unit,DEG,ease,lerp,mod} from '../core/math.js'

// The sun sets behind the western strait. Keyframes are in local game hours.
const keys=[
 // time, zenith, horizon, cloud, fog, bounce, key
 [0,0x030a20,0x343054,0x63668f,0x1e2244,0x536492,0x6478ae],
 [4.6,0x080d29,0x473e6b,0x825c93,0x373a65,0x62699e,0x5470ac],
 [5.55,0x273378,0xf1818b,0xff796b,0xaa759b,0x8581aa,0xfe8554],
 [6.45,0x326bb1,0xffcc9a,0xffb577,0xf6b095,0xb6adc4,0xff945d],
 [8,0x227ec0,0xffead1,0xfff7dd,0xd4dce9,0xcacdd9,0xffd299],
 [11,0x136cb5,0xb9edff,0xfffffb,0xb5dbeb,0xb7d2ef,0xffe6c6],
 [15.4,0x2175c7,0xc2ecfa,0xfff9ec,0xc3dfec,0xc1cef3,0xffe2b9],
 [16.9,0x305cb9,0xffc899,0xffae78,0xf0cdba,0xbac6ef,0xffc284],
 [17.65,0x4849a0,0xff975b,0xff8155,0xe58984,0xbdb7ea,0xffa260],
 [18.18,0x674899,0xff975e,0xff6066,0xd5838b,0xb299dc,0xff7345],
 [18.7,0x352e72,0xff767c,0xec4369,0x985e8e,0x9286c7,0xff6354],
 [19.25,0x161b51,0xb2567b,0x9d4676,0x694776,0x777eb8,0xc486cb],
 [20.4,0x070d2c,0x493568,0x725690,0x353363,0x5567a8,0x687dd7],
 [24,0x030a20,0x343054,0x63668f,0x1e2244,0x536492,0x6478ae]
]
export function lightAt(w,draw){
 const h=mod(w.hour,24)
 const i=keys.findIndex(row=>row[0]>h)
 const a=keys[i-1],b=keys[i],t=(h-a[0])/(b[0]-a[0])
 const color=k=>mixVec(rgb(a[k]),rgb(b[k]),t)
 const daylight=ease(4.9,6.6,h)*ease(19.65,17.92,h)
 const dayLightStrength=ease(5.2,6.5,h)*ease(18.86,17.25,h)
 const sunAngle=(h-5.73)/12.6*Math.PI
 const night=1-daylight
 const direct=dayLightStrength*.69+(1-daylight)*.36
 const moon=sunAngle+Math.PI
 const beta=h<5.4||h>18.8?moon:sunAngle
 const sun=unit([Math.cos(beta),Math.max(.066,Math.sin(beta)),-.61*Math.cos(beta)-.19])
 const rain=w.rain??0,cover=w.cloud??.18,veil=w.mist??0
 const v=clamp(cover*.69+rain*.32+veil*.42)
 const gray=lerp(.36,.94,daylight)
 const cloudy=(idx,c)=>mixVec(color(idx),rgb(c).map(n=>n*gray),v)
 const flash=w.flash||0
 const key=cloudy(6,0xb9c9df).map(x=>x*direct*(1-.82*v))
 const ambient=cloudy(5,0xccdeec).map(x=>x*lerp(.82,.79,daylight)*(1-.08*rain))
 const horizon=cloudy(2,0xdce9ed),zenith=cloudy(1,0x526683)
 const sky=cloudy(3,0xbcc9da)
 const fog=cloudy(4,0xc7d7e1)
 const density=Math.min(draw*1.35,1550)*(1-.64*rain)*(1-.84*veil)
 return {sun,daylight,night,key,ambient,horizon,zenith,sky,fog,density,cover,rain,flash}
}
