// Cheap forward pass for the six sides. Geometry, lamps and moving traffic
// come from the simulation. Sky pixels stay clear to retain the sun's range
// at any angle without clamping the disc to 8 bits in the cube target.
export const capture=`
  let id:i32=i32(v.paint.w+0.5);
  let ray:vec3f=v.world-u.eye.xyz;
  let dist:f32=length(ray);
  let dir:vec3f=normalize(ray);
  var n:vec3f=normalize(v.normal.xyz);
  if(dot(n,dir)>0.0){n=-n;}
  var base:vec3f=v.paint.rgb;
  var lit:vec3f=vec3f(0.0);
  let night:f32=u.params.y;
  if(id==34){
    let leaf:vec4f=maskRead(leafUV(v.uv),clamp(log2(max(1.0,dist*0.16)),0.0,4.0));
    if(leaf.a<0.44){discard;}
    base=base*leaf.rgb;
  }
  if(id==3 || id==19 || id==20){
    let st:vec2f=fract(v.uv);
    let room:f32=hash2(floor(v.uv));
    var pane:f32=1.0;
    if(id!=3){
      let edge:vec2f=min(st,vec2f(1.0)-st);
      pane=step(0.062+f32(id-19)*0.103,min(edge.x,edge.y));
      lit=night*pane*step(0.68,room)*mix(vec3f(1.0,0.64,0.39),vec3f(0.26,0.59,0.8),fract(room*24.0));
    }
    base=mix(base,vec3f(0.09,0.16,0.24)+u.zenith.rgb*(room*0.21+max(dir.y,0.0)*0.46),pane);
  }
  if(id==4 || id==32 || id==33){lit=base;}
  if(id==5 || id==7){lit=base*(night*1.63+0.052);}
  if(id==6){lit=base*(0.14+night*0.78+v.status.y*1.7);}
  if(id==8 || id==9){lit=base*(0.12+step(0.0,sin(u.eye.w*17.0+f32(id-8)*3.14159))*2.2);}
  let fill:vec3f=(u.ambient.rgb*(0.84+0.16*n.y)*v.normal.w+u.key.rgb*max(0.0,dot(n,u.sun.xyz)));
  let fog:f32=max(1.0-exp(-dist/u.fog.w),smoothstep(165.0,222.0,dist));
  return vec4f(mix(lit+base*fill+vec3f(u.weather.z*0.58),u.fog.rgb,fog),1.0);
`
export const probeRead=`
fn localLight(ray:vec3f,clear:vec3f) -> vec3f{
  let sampleCol:vec4f=localRead(ray);
  return sampleCol.rgb+clear*(1.0-sampleCol.a);
}
fn reflected(w:vec3f,ray:vec3f,ambient:vec3f) -> vec3f{
  let delta:vec3f=w-u.localProbe.xyz;
  let dd:f32=dot(delta,delta);
  if(u.localProbe.w<1.0 || dd>49.0 || u.params.w<0.0){return ambient;}
  // Apply local parallax on nearby body panels and fade the cube on other cars.
  let aim:vec3f=ray+delta*0.034;
  let col:vec3f=localLight(aim,skyLight(ray));
  return mix(col,ambient,smoothstep(8.25,49.0,dd));
}
`
export const mirrorGlass=`
  if(id>=37 && id<=39){
     if(u.localProbe.w>=1.0){
       let centre:bool=id==37;
       let back:vec3f=u.rear.xyz;
       let side:vec3f=vec3f(back.z,0.0,-back.x);
       var bias:f32=0.0;
       var aperture:vec2f=vec2f(1.08,0.291);
       if(!centre){aperture=vec2f(0.84,0.43);bias=(f32(id)-38.5)*0.83;}
       let coord:vec2f=(uv-vec2f(0.5))*aperture;
       let aim:vec3f=normalize(back+(bias+coord.x)*side+vec3f(0.0,coord.y-0.027,0.0));
       let image:vec3f=localLight(aim,skyLight(aim));
       let edge:vec2f=abs(uv-vec2f(0.5));
       let coating:f32=0.95-0.085*smoothstep(0.42,0.5,max(edge.x,edge.y));
       return vec4f(image*vec3f(0.96,0.997,1.0)*coating+vec3f(0.012,0.016,0.023),1.0);
     }
     rough=0.127;env=0.64;metal=0.33;
  }
`

