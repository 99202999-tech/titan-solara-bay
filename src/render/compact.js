// Forward, single-sample lighting for integrated GPUs. Keep the opaque
// program free of alpha tests, arrays, derivatives and shadow taps. Only
// the mask pass can discard fragments. Geometry, wind and lens are shared.
export const compactLighting=`
  let w:vec3f=v.world;
  let id:i32=i32(v.paint.w+0.5);
  let ray:vec3f=w-u.eye.xyz;
  let dist:f32=max(length(ray),0.001);
  let viewDir:vec3f=ray/dist;
  var n:vec3f=normalize(v.normal.xyz);
  if(dot(n,viewDir)>0.0){n=-n;}
  var base:vec3f=v.paint.rgb;
  var shade:f32=v.normal.w;
  var emissive:vec3f=vec3f(0.0);
  let night:f32=u.params.y;
  let rain:f32=u.weather.x;
  let t:f32=u.eye.w;
  let uv:vec2f=v.uv;
  let low:bool=u.surface.x>0.0 && u.misc.w<0.7;
  let fog:f32=max(1.0-exp(-dist/u.fog.w),smoothstep(u.params.x*0.68,u.params.x,dist));
  let road:bool=id==17 || id==18 || id==26;
  if(id==25 || id==30){
    let current:vec2f=grain(w.xz*0.021+vec2f(0.012,-0.018)*t).gb-vec2f(0.5);
    let wave:vec3f=normalize(vec3f(current.x*0.23,1.0,current.y*0.21));
    let dir:vec3f=reflect(viewDir,wave);
    let crest:f32=pow5(1.0-sat(-dot(viewDir,wave)));
    let beach:f32=1.0-smoothstep(0.184,10.0,uv.x);
    let body:vec3f=mix(vec3f(0.009,0.271,0.401),vec3f(0.033,0.782,0.724),beach);
    let spec:f32=max(0.0,dot(dir,u.sun.xyz));
    let coast:f32=(1.0-smoothstep(0.04,0.48,uv.x+current.x*0.41))*smoothstep(-0.15,0.25,current.y);
    let sea:vec3f=mix(body*(u.ambient.rgb+u.key.rgb*0.53),gradient(dir),crest*.73)+u.key.rgb*pow(spec,242.0);
    return vec4f(mix(sea+vec3f(u.sun.w*coast*.77),u.fog.rgb,fog),1.0);
  }
  if(road || (id>=22 && id<=24)){
    if(dist<95.0 && low && id!=18){
      var corner:vec2f=vec2f(0.0);
      var repeatRate:f32=0.166667;
      if(id==22){corner.y=.5;repeatRate=0.33333;}
      if(id==23){corner.x=.5;repeatRate=.25;}
      if(id==26){corner=vec2f(.5);repeatRate=.25;}
      let textureUV:vec2f=corner+clamp(.5*fract(w.xz*repeatRate),vec2f(.016),vec2f(.484));
      let ch:vec4f=groundRead(textureUV,clamp(log2(1.0+dist*.083)-1.0,0.0,4.0));
      let relief:f32=u.surface.y*(1.0-smoothstep(21.0,89.0,dist));
      base=base*(1.0+relief*(ch.b-.5)*1.32);
      n=normalize(n+vec3f(ch.r-.5,0.0,ch.g-.5)*(1.43*relief));
    }
    if(id!=18 && dist<172.0){base=base*(.838+.324*grain(w.xz*.074).r);}
    if(road && rain>0.01){
      let gloss:f32=pow5(1.0-sat(-dot(n,viewDir)));
      emissive=gradient(reflect(viewDir,n))*rain*(.082+.32*gloss);
      base=base*(1.0-.27*rain);
    }
  }else if(id==19 || id==20){
    let cell:vec2f=fract(uv);
    let edge:vec2f=min(cell,vec2f(1.0)-cell);
    let pane:f32=step(0.056+f32(id-19)*0.103,min(edge.x,edge.y));
    let room:f32=hash2(floor(uv));
    let glint:f32=room*.216+sat(-viewDir.y)*.376;
    base=mix(base,vec3f(.096,.196,.306)+u.zenith.rgb*glint,pane);
    emissive=pane*night*step(.665,room)*mix(vec3f(1.0,.62,.3),vec3f(.34,.8,1.0),fract(room*24.0));
  }else if(id==21){
    base=base*letter(uv);emissive=base*(.33+.63*night);
  }else if(id==16){
    n=normalize(vec3f(n.x,.4+.53*abs(n.y),n.z));
    emissive=base*u.ambient.rgb*.19;
  }else if(id==1 || id==2 || id==3 || id==13 || (id>=37 && id<=39)){
    let glass:bool=id==3 || id>=37;
    let r:vec3f=reflect(viewDir,n);
    let shine:f32=pow5(1.0-sat(-dot(n,viewDir)));
    let m:f32=smoothstep(-.095,.035,r.y);
    let sky:vec3f=mix(u.ambient.rgb*.267,gradient(r),m);
    var amount:f32=.088+.68*shine;
    if(id==2 || glass){amount=.327+.54*shine;}
    base=base*(1.0-amount)*(.67+.33*smoothstep(-.43,.57,n.y))*(1.0-.38*v.status.x);
    emissive=sky*amount+u.key.rgb*pow(sat(dot(r,u.sun.xyz)),119.0)*.838;
  }else if(id==4 || id==32 || id==33){
    emissive=base;
    if(id!=4){emissive=emissive*(.31+night*.8);}
  }else if(id==5 || id==7){emissive=base*(.062+1.66*night);
  }else if(id==6){emissive=base*(.16+.78*night+v.status.y*1.72);
  }else if(id==8 || id==9){emissive=base*(.14+step(0.0,sin(t*17.0+f32(id-8)*3.14159))*2.2);
  }else if((id==14 && v.status.w < -.5) || (id==15 && v.status.w>.5)){
    emissive=base*(.085+step(0.0,sin(t*8.7))*1.6);
  }
  let incidence:f32=dot(n,u.sun.xyz);
  var diffuse:f32=max(0.0,incidence);
  var fill:vec3f=(u.ambient.rgb*(.824+.171*n.y)+u.horizon.rgb*u.surface.w*.086)*shade;
  if(v.status.z>1.5){
     diffuse=sat(.191+.763*incidence);
     fill=fill+u.horizon.rgb*.093;
  }
  var light:vec3f=fill+u.key.rgb*diffuse;
  if((u.lamp.w>0.0 || u.axis.z>0.0) && dist<49.0){light=light+roadLight(w,dist);}
  if(u.practical.w>0.0 && dist<14.5){
     let arm:vec3f=u.practical.xyz-w;
     light=light+vec3f(1.0,.837,.657)*u.practical.w*(.218+.803*sat(dot(n,normalize(arm))))/(1.0+.137*dot(arm,arm));
  }
  return vec4f(mix(emissive+base*light+vec3f(u.weather.z*.68),u.fog.rgb,fog),1.0);
`
export const compactCanopy=`
  let id:i32=i32(v.paint.w+.5);
  let ray:vec3f=v.world-u.eye.xyz;
  let dist:f32=length(ray);
  var base:vec3f=v.paint.rgb;
  var n:vec3f=normalize(v.normal.xyz);
  if(dot(n,ray)>0.0){n=-n;}
  if(id==34 || id==35){
    var st:vec2f=leafUV(v.uv);
    if(id==35){
      st=vec2f(.015625,.515625)+fract(v.uv)*.46875;
      if(v.uv.x>3.0){st=vec2f(.7578125,.5078125)+fract(v.uv)*.234375;}
    }
    let span:vec2f=fwidth(st);
    let lod:f32=clamp(log2(max(.01,u.scan.w*max(span.x,span.y)))-.73,0.0,4.0);
    let texel:vec4f=palmRead(st,lod);
    if(id==34 && texel.a<.498-.071*smoothstep(31.0,107.0,dist)){discard;}
    base=base*texel.rgb;
  }
  let fog:f32=max(1.0-exp(-dist/u.fog.w),smoothstep(u.params.x*.68,u.params.x,dist));
  let light:f32=dot(n,u.sun.xyz);
  var k:f32=max(0.0,light);
  if(id==34 || id==16){k=max(.31*abs(light),.133+.82*light);}
  let fill:vec3f=u.ambient.rgb*(.881+.155*n.y)*v.normal.w+u.key.rgb*k;
  return vec4f(mix(base*fill+vec3f(u.weather.z*.68),u.fog.rgb,fog),1.0);
`

