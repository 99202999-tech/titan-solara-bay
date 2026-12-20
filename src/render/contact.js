// Ambient visibility from depth in the camera basis. Reconstruct offsets
// relative to the centre sample to preserve precision far from the city.
// For each axis choose the neighbour least likely to be across a silhouette.
// Flat roads stay flat at grazing incidence. A simple Z difference blurs
// those gradients into dark bands and halos around the player.
export const ambientLib=`
fn viewZ(depth:f32) -> f32 {
  let nearZ:f32=u.misc.x;
  let farZ:f32=u.params.x*1.48;
  return nearZ/max(.0000001,1.0-depth*(1.0-nearZ/farZ));
}
fn eyeSpan(at:vec2f,ray:vec2f,metersPx:vec2f,offset:vec2f,z:f32) -> vec3f {
  let nz:f32=viewZ(depthRead(at));
  return vec3f(ray*(nz-z)+metersPx*nz*offset,z-nz);
}
fn contactVisibility(uv:vec2f,px:vec2f,z:f32) -> f32 {
  if(z>108.0){return 1.0;}
  let focal:f32=length(vec3f(u.vp[0].y,u.vp[1].y,u.vp[2].y))*u.view.y*.5;
  let mpp:vec2f=vec2f(1.0/max(1.0,focal));
  let ray:vec2f=(uv-vec2f(.5))*u.view.xy*mpp;
  let h:vec2f=vec2f(1.0,0.0);
  let vstep:vec2f=vec2f(0.0,1.0);
  let left:vec3f=eyeSpan(uv-px*h,ray,mpp,-h,z);
  let right:vec3f=eyeSpan(uv+px*h,ray,mpp,h,z);
  let bottom:vec3f=eyeSpan(uv-px*vstep,ray,mpp,-vstep,z);
  let top:vec3f=eyeSpan(uv+px*vstep,ray,mpp,vstep,z);
  var along:vec3f=right;
  var up:vec3f=top;
  if(abs(left.z)<abs(right.z)){along=-left;}
  if(abs(bottom.z)<abs(top.z)){up=-bottom;}
  let crossView:vec3f=cross(along,up);
  let normal:vec3f=crossView*inverseSqrt(max(1.0e-24,dot(crossView,crossView)));
  let worldRadius:f32=clamp(.19+.082*z,.2,1.44);
  let bias:f32=.00064+.00081*z;
  var limitPx:f32=42.0;
  var count:i32=10;
  if(u.scan.z>1.4){count=16;limitPx=52.0;}
  if(u.scan.z>1.73){count=24;limitPx=68.0;}
  let span:f32=clamp(worldRadius*focal/z,2.0,limitPx);
  let r:f32=1.0/(worldRadius*worldRadius);
  let spin:f32=fract(52.982*.91*fract(dot(floor(uv*u.view.xy),vec2f(.06711056,.00583715))));
  var amount:f32=0.0;
  var weights:f32=0.0;
  let offsetAngle:f32=(spin-.5)*.49;
  var dir:vec2f=vec2f(cos(offsetAngle),sin(offsetAngle));
  for(var i:i32=0;i<24;i=i+1){
     if(i>=count){break;}
     let s:f32=(f32(i)+.51)/f32(count);
     let offset:vec2f=floor(dir*(1.53+span*s*s)+vec2f(.5));
     let point:vec2f=uv+offset*px;
     if(min(point.x,point.y)>.0 && max(point.x,point.y)<1.0){
       let arm:vec3f=eyeSpan(point,ray,mpp,offset,z);
       let d2:f32=max(1.0e-10,dot(arm,arm));
       let facing:f32=max(0.0,(dot(normal,arm)-bias)*inverseSqrt(d2)-.048);
       let fall:f32=max(0.0,1.0-d2*r);
       let weight:f32=.76+.54*s;
       amount=amount+weight*facing*fall*fall;
       weights=weights+weight;
     }
     dir=vec2f(-.737368879*dir.x-.675490294*dir.y,.675490294*dir.x-.737368879*dir.y);
  }
  let occlusion:f32=min(.649,2.67*amount/max(weights,1.0));
  return 1.0-u.fx.x*occlusion*(1.0-smoothstep(64.0,108.0,z));
}
`
export const ambient=`
  if(u.fx.x>0.0 && depth<.99999){
    let visibility:f32=contactVisibility(uv,px,viewZ(depth));
    col=col*mix(vec3f(visibility),vec3f(1.0),smoothstep(.698,1.172,lum(col))*.43);
  }
`

