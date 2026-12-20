
// Shared motorcycle dismount path. t=0 on the saddle, t=1 on the road.
// The pelvis moves only part of the way out until the far boot is clear.
import {ease} from '../core/math.js'

export function dismount(t){
  const balance=ease(.18,.68,t)
  const stride=ease(.64,1,t)
  const slide=.365*balance+.635*stride
  const over=ease(.14,.37,t)*(1-ease(.58,.8,t))
  const step=Math.sin(Math.PI*stride)
  return {slide,back:.056*over,lift:.024*over-.059*step}
}
