import {compactLighting,compactCanopy} from './compact.js'
import {varnish} from './varnish.js'
import {timber} from './timber.js'
import {probeRead,mirrorGlass,capture} from './probe-shader.js'
import {palmMaterial,palmLight,palmShadow,palmDecode} from '../assets/palm-shading.js'
import {cometLens,cometGlass} from './comet-shader.js'
import {photoLib,photoShade} from './scanned.js'
import {foliageSample,foliageShader} from '../assets/flora-shading.js'
import {detailLib,normalMapping,clouds,windows,bounceLight,wetReflections,depthOfField,shafts,filmic} from './surface.js'
// The portable subset of WGSL below has explicit types. The tiny lowering pass at
// the end only maps these declarations, entry points and texture access to GLSL ES.
// Matrices, materials and light calculations are shared by both backends.
export const fields = {
  vp:'mat4x4f',inv:'mat4x4f',light:'mat4x4f',prev:'mat4x4f',
  eye:'vec4f',sun:'vec4f',key:'vec4f',ambient:'vec4f',zenith:'vec4f',horizon:'vec4f',
  fog:'vec4f',weather:'vec4f',view:'vec4f',fx:'vec4f',lamp:'vec4f',axis:'vec4f',
  params:'vec4f',tone:'vec4f',misc:'vec4f',sky:'vec4f',envFx:'vec4f',surface:'vec4f',practical:'vec4f',scan:'vec4f',localProbe:'vec4f',rear:'vec4f'
}
export const uniformSize=Object.values(fields).reduce((a,v)=>a+(v[0]==='m'?16:4),0)
export const attributes = {
  position:['vec3f',0,'float32x3'],nrm:['vec4f',12,'snorm8x4'],colour:['vec4f',16,'unorm8x4'],
  tex:['vec2f',20,'float32x2'],r0:['vec4f',0,'float32x4'],r1:['vec4f',16,'float32x4'],
  r2:['vec4f',32,'float32x4'],tint:['vec4f',48,'unorm8x4'],accent:['vec4f',52,'unorm8x4'],state:['vec2f',56,'float32x2']
}
const outputs={world:'vec3f',normal:'vec4f',paint:'vec4f',uv:'vec2f',status:'vec4f'}
const screenOut={coord:'vec2f'}
const utilities = `
fn sat(x:f32) -> f32 {return clamp(x,0.0,1.0);}
fn square(x:f32) -> f32 {return x*x;}
fn pow5(x:f32) -> f32 {return square(x*x)*x;}
fn hash2(p:vec2f) -> f32 {
  var a:vec3f=fract(p.xyx*vec3f(0.1031,0.1030,0.0973));
  a=a+vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}
fn lum(col:vec3f) -> f32 {return dot(col,vec3f(0.229,0.647,0.124));}
`
const worldPos = `
  let code:i32=i32(a.colour.a*255.0+0.5);
  var p:vec3f=a.position;
  if(a.tint.a>0.001){
    let k:f32=clamp((abs(p.z)-0.58)*0.63,0.0,1.5)*a.tint.a;
    p=vec3f(p.x*(1.0+k*0.058),p.y+k*(0.11+0.067*sin(11.0*p.x+7.0*p.z)),p.z*(1.0-0.18*k));
  }
  let h:vec4f=vec4f(p,1.0);
  var wp:vec3f=vec3f(dot(h,a.r0),dot(h,a.r1),dot(h,a.r2));
  if(code==16 || code==31 || code==34) {
    var strength:f32=0.024+u.weather.x*0.057;
    if(code==34 && a.tex.y>0.625){strength=strength*smoothstep(0.58,0.98,a.nrm.a);}
    if(code==31){strength=0.21*a.tex.x;}
    let wave:f32=u.eye.w*(2.3+u.weather.x)+wp.x*0.9+wp.z*0.65+wp.y;
    wp=wp+strength*vec3f(sin(wave),0.32*cos(wave),sin(wave*0.71));
  }
`
const vertex=worldPos+`
  let n:vec3f=vec3f(dot(a.nrm.xyz,a.r0.xyz),dot(a.nrm.xyz,a.r1.xyz),dot(a.nrm.xyz,a.r2.xyz));
  var base:vec3f=a.colour.rgb;
  if(code==1 || code>=40){base=base*a.tint.rgb;}
  if(code==12){base=base*a.accent.rgb;}
  v.world=wp;
  v.normal=vec4f(normalize(n+vec3f(0.000001)),a.nrm.a);
  v.paint=vec4f(base,a.colour.w*255.0);
  v.uv=a.tex;
  if(code==1){v.uv=vec2f(p.x+p.z*0.74,p.y+p.z*0.41);}
  if(a.state.x>1.5 && a.state.x<2.5){
    // Local, continuous fabric coordinates follow each rig segment.
    v.uv=vec2f(p.x+p.z*0.68,p.y*0.92+p.z*0.27);
  }
  v.status=vec4f(a.tint.a,a.accent.a,a.state);
  wp.y=wp.y*u.params.w;
  v.clip=u.vp*vec4f(wp,1.0);
  // Match Renderer.begin's perspective depth using the same rounded view
  // distance for Z and W. Independent world-space dot products can invert
  // two nearby surfaces when the camera is far from the origin.
  let farZ:f32=u.params.x*1.48;
  v.clip.z=v.clip.w-(farZ-v.clip.w)*(2.0*u.misc.x/(farZ-u.misc.x));
`
const shadowVert=worldPos+`
  v.clip=u.light*vec4f(wp,1.0);
`
const screenVert=`
  let xy:vec2f=vec2f(f32((idx<<1u)&2u),f32(idx&2u));
  v.coord=xy;
  v.clip=vec4f(xy*2.0-vec2f(1.0),1.0,1.0);
`
const atmosphere = `
fn gradient(ray:vec3f) -> vec3f {
  let k:f32=1.0-exp(-max(0.0,ray.y)*3.45);
  return mix(u.horizon.rgb,u.zenith.rgb,k);
}
fn skyLight(ray:vec3f) -> vec3f {
  let s:f32=max(0.0,dot(ray,u.sun.xyz));
  let col:vec3f=gradient(ray);
  return col+u.key.rgb*(0.116*pow(s,7.0)+0.29*pow(s,85.0)+0.43*pow(s,720.0));
}
fn fogAt(dir:vec3f) -> vec3f {
  return mix(u.fog.rgb,u.horizon.rgb,sat(dir.y*3.0+0.15))+
      u.key.rgb*(0.3*pow(max(0.0,dot(dir,u.sun.xyz)),9.0));
}
`
const skyFrag=`
  let land:vec4f=u.inv*vec4f(v.coord*2.0-vec2f(1.0),0.0,1.0);
  var ray:vec3f=normalize(land.xyz/land.w-u.eye.xyz);
  ray.y=ray.y*u.params.w;
  let time:f32=u.eye.w;
  let cosSun:f32=dot(ray,u.sun.xyz);
  let disc:f32=smoothstep(0.9991,0.99923,cosSun)*(1.0-u.weather.y*0.75);
  var col:vec3f=skyLight(ray);
  col=mix(col,vec3f(1.0,0.97,0.76)+vec3f(1.05,0.72,0.23)*u.sun.w,disc);
  if(ray.y>0.0){
    let p:vec2f=ray.xz/(ray.y+0.12);
    if(u.sun.w<0.7){
      let uv:vec2f=ray.xy*100.0+ray.zz*44.0;
      let lit:f32=hash2(floor(uv));
      let stars:f32=step(0.986,lit)*(1.0-smoothstep(0.0,0.118,length(fract(uv)-vec2f(0.5))));
      col=col+vec3f(stars*(1.0-u.sun.w)*smoothstep(0.0,0.36,ray.y)*0.78);
    }
    let wind:vec2f=vec2f(time*0.00096,0.0);
    ${clouds}
    let st:vec2f=vec2f(0.076,0.166)*p+wind;
    let a:f32=grain(st).g;
    let b:f32=grain(st*2.35+wind).g;
    let c:f32=grain(st*5.7+wind).g;
    let skyNoise:f32=0.59*a+0.27*b+0.14*c;
    let mask:f32=0.58-u.weather.y*0.42;
    let clouds:f32=smoothstep(mask,mask+0.18,skyNoise)*smoothstep(0.0,0.14,ray.y);
    let white:vec3f=u.sky.rgb+u.key.rgb*pow(max(0.0,cosSun),5.0)*0.22;
    let gray:vec3f=u.ambient.rgb*0.76;
    let cloudCol:vec3f=mix(white,gray,clamp((skyNoise-mask-0.095)*1.6,0.0,0.87));
    col=mix(col,cloudCol,clouds*0.85);
    }
  }
  return vec4f(col+vec3f(u.weather.z),1.0);
`
const surfaceLib=probeRead+photoLib+detailLib+palmDecode+`
fn shadowFactor(w:vec3f,normal:vec3f,cosLight:f32) -> f32 {
  if(u.view.z<=0.0 || cosLight<=0.0 || u.params.w<0.0){return 1.0;}
  let slope:f32=sqrt(max(0.0,1.0-cosLight*cosLight));
  let texel:f32=u.key.w;
  let q:vec4f=u.light*vec4f(w+normal*texel*(0.39+0.93*slope),1.0);
  let loc:vec3f=q.xyz*0.5+vec3f(0.5);
  let edge:f32=max(abs(q.x),abs(q.y));
  if(edge>=0.997 || loc.z>1.0 || loc.z<0.0){return 1.0;}
  let bias:f32=(0.00083+texel*(0.245+0.545*slope))/749.0;
  let z:f32=loc.z-bias;
  let uv:vec2f=loc.xy;
  // Compare before filtering. The fractional weights remove the 10 cm
  // stair steps of an unfiltered 1K map and keep the edges stable in motion.
  let r:f32=u.view.z;
  let st:vec2f=uv/r-vec2f(0.5);
  let frac:vec2f=fract(st);
  let baseUV:vec2f=(floor(st)+vec2f(0.5))*r;
  let a:f32=mix(step(z,shadowRead(baseUV)),step(z,shadowRead(baseUV+vec2f(r,0.0))),frac.x);
  let b:f32=mix(step(z,shadowRead(baseUV+vec2f(0.0,r))),step(z,shadowRead(baseUV+vec2f(r))),frac.x);
  var vis:f32=mix(a,b,frac.y);
  if(u.params.z>0.5){
    let rad:f32=1.36*r;
    let sides:f32=step(z,shadowRead(uv+vec2f(rad,0.0)))+step(z,shadowRead(uv+vec2f(-rad,0.0)))+
                   step(z,shadowRead(uv+vec2f(0.0,rad)))+step(z,shadowRead(uv-vec2f(0.0,rad)));
    vis=mix(vis,sides*0.25,0.39);
  }
  if(u.view.z<0.0003){
    let rad:f32=2.3*u.view.z;
    var pen:f32=0.0;
    for(var i:i32=0;i<9;i=i+1){
       let theta:f32=f32(i)*2.39996;
       pen=pen+step(z,shadowRead(uv+rad*sqrt((f32(i)+0.5)/9.0)*vec2f(cos(theta),sin(theta))));
    }
    vis=mix(vis,pen*(1.0/9.0),0.63);
  }
  return mix(vis,1.0,smoothstep(0.77,0.995,edge));
}
fn glassEnv(w:vec3f,rayBounce:vec3f,dist:f32) -> vec3f {
  let dome:vec3f=skyLight(rayBounce);
  let p:vec2f=rayBounce.xz+vec2f(0.001)*w.xz;
  let cap:f32=grain(p*0.18).g*0.28-0.11;
  let beneath:vec3f=mix(vec3f(0.025,0.048,0.09),vec3f(0.22,0.27,0.34),u.sun.w);
  return mix(beneath,dome,smoothstep(cap-0.024,cap+0.036,rayBounce.y));
}
fn waterLight(w:vec3f,dir:vec3f,dist:f32,depth:f32) -> vec3f {
  let t:f32=u.eye.w;
  let p:vec2f=w.xz;
  let speed:vec2f=vec2f(0.017,0.009)*t;
  let a:vec2f=grain(p*0.008+speed).gb;
  let b:vec2f=grain(p*vec2f(0.038,0.061)-speed*1.35).gb;
  let rip:vec2f=(a+b-vec2f(1.0))*(0.18+0.16*u.weather.x);
  let n:vec3f=normalize(vec3f(rip.x,1.0,rip.y));
  let rayBounce:vec3f=reflect(dir,n);
  let fres:f32=0.1+0.9*pow5(1.0-sat(-dot(dir,n)));
  var skyc:vec3f=skyLight(rayBounce);
  if(u.view.w>0.0 && u.params.w>0.0){
    let q:vec4f=u.vp*vec4f(w,1.0);
    let uv:vec2f=clamp(q.xy/q.w*0.5+vec2f(0.5)+rip*0.265,vec2f(0.005),vec2f(0.995));
    skyc=mix(skyc,reflectionRead(uv),0.82);
  }
  let coast:f32=1.0-smoothstep(0.2,12.0,depth);
  let glint:f32=pow(max(0.0,dot(u.sun.xyz,rayBounce)),365.0)*1.9;
  let base:vec3f=mix(vec3f(0.016,0.29,0.405),vec3f(0.07,0.805,0.743),coast);
  var col:vec3f=mix(base*(u.ambient.rgb+u.key.rgb*0.52),skyc,fres*0.78)+glint*u.key.rgb;
  let drift:vec2f=vec2f(-0.013,0.015)*t;
  let swell:f32=grain(p*0.0092+drift).g;
  let strands:f32=grain(vec2f(p.x*0.027,p.y*0.041)+drift*1.6+0.009*a).r;
  let front:f32=depth+(swell-0.5)*0.41+(strands-0.5)*0.163+0.114*sin(t*1.21+0.17*p.y+5.0*swell);
  let froth:f32=0.46*strands+0.35*b.g+0.19*a.x;
  let foam:f32=(1.0-smoothstep(0.11,0.48,front))*smoothstep(0.34,0.71,froth);
  col=col+vec3f(0.021,0.095,0.106)*coast*strands*u.sun.w;
  col=mix(col,vec3f(0.9,1.0,1.0)*u.sun.w,foam);
  return col;
}
fn roadLight(w:vec3f,dist:f32) -> vec3f {
  let rel:vec3f=w-u.lamp.xyz;
  let fwd:f32=dot(rel.xz,u.axis.xy);
  let side:f32=dot(rel.xz,vec2f(-u.axis.y,u.axis.x));
  let cone:f32=1.0-smoothstep(0.8,1.85+0.28*max(fwd,0.0),abs(side));
  let ahead:f32=cone*smoothstep(0.5,2.4,fwd)*(1.0-smoothstep(11.0,33.0,fwd));
  let rear:f32=(1.0-smoothstep(1.7,4.7,length(rel.xz)))*(1.0-step(-1.0,fwd));
  let vert:f32=1.0-smoothstep(0.1,2.7+max(0.0,fwd*0.09),abs(rel.y));
  return (vec3f(0.74,0.72,0.54)*ahead*u.lamp.w+vec3f(0.76,0.03,0.01)*rear*u.axis.z)*vert;
}
`
const sceneFrag=`
  let w:vec3f=v.world;
  let id:i32=i32(v.paint.w+0.5);
  if(u.params.w<0.0 && (w.y<0.01 || id==25)){discard;}
  let off:vec3f=w-u.eye.xyz;
  let dist:f32=max(length(off),0.001);
  let dir:vec3f=off/dist;
  var n:vec3f=normalize(v.normal.xyz);
  if(dot(n,dir)>0.0){n=-n;}
  var color:vec3f=v.paint.rgb;
  let uv:vec2f=v.uv;
  let night:f32=u.params.y;
  let wet:f32=u.weather.x;
  let t:f32=u.eye.w;
  var rough:f32=0.86;
  var metal:f32=0.0;
  var env:f32=0.0;
  var ao:f32=v.normal.w;
  var emit:vec3f=vec3f(0.0);
  if(u.misc.w>0.8 && v.status.z<1.5 && (id==0 || (id>=16 && id<=20) || (id>=22 && id<=24) || (id>=26 && id<=29))){
    // Integrated graphics path: diffuse lighting and a single facade or road sample.
    if(id==17 || id==26){color=color*(0.84+0.28*grain(w.xz*0.11).r);}
    if(id==19 || id==20){
       let cell:vec2f=fract(uv);
       let edge:vec2f=min(cell,vec2f(1.0)-cell);
       let pane:f32=step(0.055+f32(id-19)*0.12,min(edge.x,edge.y));
       let room:f32=hash2(floor(uv));
       color=mix(color,vec3f(0.115,0.212,0.348)+u.zenith.rgb*(room*0.26+max(0.0,dir.y)*0.4),pane);
       emit=pane*night*step(0.68,room)*mix(vec3f(1.0,0.62,0.3),vec3f(0.34,0.8,1.0),fract(room*24.0));
    }
    var irradiance:vec3f=u.ambient.rgb*(0.84+0.16*n.y)*ao+u.key.rgb*max(0.0,dot(n,u.sun.xyz));
    if(dist<45.0 && (u.lamp.w>0.0 || u.axis.z>0.0)){irradiance=irradiance+roadLight(w,dist);}
    if(u.practical.w>0.0 && dist<11.0){
       let light:vec3f=u.practical.xyz-w;
       irradiance=irradiance+vec3f(1.0,0.81,0.63)*u.practical.w*(0.18+0.82*sat(dot(n,normalize(light))))/(1.0+dot(light,light)*0.137);
    }
    let haze:f32=max(1.0-exp(-dist/u.fog.w),smoothstep(u.params.x*0.78,u.params.x,dist));
    return vec4f(mix(emit+color*irradiance+vec3f(u.weather.z*0.68),u.fog.rgb,haze),1.0);
  }
  if(id==25 || id==30){
    let sea:vec3f=waterLight(w,dir,dist,uv.x);
    return vec4f(mix(sea,fogAt(dir),smoothstep(110.0,u.fog.w*1.4,dist)),1.0);
  }
  if(id==1 || id==13 || id==2){
    rough=0.206+v.status.x*0.44;
    metal=0.31;
    env=0.245;
    if(id==2){metal=0.78;rough=0.21;env=0.51;}
    if(v.status.x>0.0){color=color*(1.0-v.status.x*(0.25+grain(uv*0.5).r*0.26));}
  }else if(id==3){
    rough=0.126;env=0.64;metal=0.33;
  }else if(id==4){
    emit=color*1.08;
  }else if(id==5 || id==7){
    emit=color*(night*1.74+0.055);
    rough=0.23;
  }else if(id==6){
    emit=color*(0.16+night*0.7+v.status.y*1.68);
  }else if(id==8 || id==9){
    emit=color*(0.12+step(0.0,sin(17.0*t+f32(id-8)*3.14159))*2.2);
  }else if(id==14 || id==15){
    if((id==14 && v.status.w < -0.5) || (id==15 && v.status.w>0.5)){
      emit=color*(0.1+step(0.0,sin(8.7*t))*1.6);
    }
  ${palmMaterial}
  }else if(id==16){
    n=normalize(vec3f(n.x,0.39+0.56*abs(n.y),n.z));
    ${foliageShader}
    emit=color*u.ambient.rgb*0.19;
  }else if(id==17 || id==18 || id==26){
    let wide:vec2f=grain(w.xz*0.023).gb;
    let fine:f32=grain(w.xz*0.12).r;
    let asphalt:f32=0.85+wide.x*0.17+wide.y*0.08+(fine-0.5)*0.26*(1.0-smoothstep(8.0,62.0,dist));
    color=color*asphalt;
    if(id==26) {
      let grid:vec2f=abs(fract(w.xz/2.5)-vec2f(0.5));
      color=color*(1.0-0.17*smoothstep(0.488,0.5,max(grid.x,grid.y))*(1.0-smoothstep(15.0,60.0,dist)));
    }
    rough=0.79-wet*0.58;env=0.03+wet*(0.15+wide.x*0.26);
  }else if(id==19 || id==20){
    let cell:vec2f=fract(uv);
    let variation:f32=hash2(floor(uv)+floor(w.zz*0.002));
    let frame:vec2f=min(cell,vec2f(1.0)-cell);
    let edge:f32=smoothstep(0.01,0.055,frame.x)*smoothstep(0.015,0.08,frame.y);
    let farMix:f32=smoothstep(290.0,780.0,dist);
    var windowMask:f32=edge;
    var reflectivity:f32=0.69;
    if(id==20){
      windowMask=smoothstep(0.15,0.19,frame.x)*smoothstep(0.115,0.17,frame.y);
      reflectivity=0.43;
    }
    windowMask=mix(windowMask,0.67,farMix);
    let light:f32=smoothstep(0.63,0.68,variation);
    ${windows}
  }else if(id==21){
    let sign:vec3f=letter(uv).rgb;
    color=color*sign;emit=color*(0.33+0.63*night);
  }else if(id>=22 && id<=24){
    let ground:vec3f=grain(w.xz*0.042).rgb;
    color=color*(0.79+0.31*ground.g+0.12*ground.b+(ground.r-0.5)*0.13);
  }else if(id==27 || id==28 || id==29){
    let st:vec2f=vec2f(w.x+w.z,w.y);
    color=color*(0.93+grain(st*0.074).g*0.14);
    if(id==28 || id==29){
      var tile:vec2f=st*vec2f(1.7,4.0);
      if(id==29){tile=w.xz*1.12;}
      tile.x=tile.x+0.5*fract(0.5*floor(tile.y))*2.0;
      color=color*(0.88+0.22*hash2(floor(tile)));
    }
  }else if(id==32 || id==33){
    emit=color*(0.31+night*0.8);
  }
  ${timber}
  ${mirrorGlass}
  ${cometLens}
  ${photoShade}
  if(!mapped){${normalMapping}}
  let lightDir:vec3f=u.sun.xyz;
  let cosL:f32=max(0.0,dot(n,lightDir));
  let cosV:f32=max(0.01,-dot(dir,n));
  let shadow:f32=shadowFactor(w,n,cosL);
  let refl:vec3f=reflect(dir,n);
  let skyRatio:f32=0.82+0.2*n.y;
  let fill:vec3f=u.ambient.rgb*skyRatio*ao;
  let direct:vec3f=u.key.rgb*shadow;
  var lighting:vec3f=fill+cosL*direct;
  ${bounceLight}
  ${palmLight}
  if(dist<95.0 && (u.lamp.w>0.0 || u.axis.z>0.0)){lighting=lighting+roadLight(w,dist);}
  var silk:vec3f=vec3f(0.0);
  if(v.status.z>1.5 && dist<16.0){
    // Wrapped light along cheeks and soft reflected light on fabric. The
    // roughness varies with material. It never uses an identity texture.
    let falloff:f32=1.0-smoothstep(5.5,16.0,dist);
    let skin:f32=smoothstep(0.045,0.154,color.r-color.b)*smoothstep(0.03,0.13,color.r-color.g);
    let wrap:f32=max(0.0,(dot(n,lightDir)+0.4)/1.4-cosL);
    lighting=lighting+direct*wrap*vec3f(1.0,0.59,0.31)*skin*falloff;
    let rim:f32=square(1.0-cosV)*(0.35+0.65*sat(n.y+0.35));
    silk=falloff*(0.19+0.27*skin)*rim*(u.horizon.rgb*0.63+u.ambient.rgb*0.44);
    if((id==11 || id==12) && dist<3.6 && u.misc.w<0.5){
       let threads:f32=grain(uv*1.37).r;
       color=color*(1.0+(threads-0.5)*0.071*(1.0-smoothstep(1.1,3.6,dist)));
    }
  }
  if(u.practical.w>0.0 && dist<12.5){
    let toKey:vec3f=u.practical.xyz-w;
    let strength:f32=u.practical.w/(1.0+dot(toKey,toKey)*0.137);
    let lampDir:vec3f=normalize(toKey);
    let warm:vec3f=vec3f(1.0,0.833,0.667);
    let lampValue:f32=sat(0.36+0.64*dot(n,lampDir));
    let diffuse:f32=0.21+0.79*lampValue;
    let edge:f32=pow5(1.0-cosV);
    let catchLight:f32=pow(max(0.0,dot(n,normalize(lampDir-dir))),38.0);
    lighting=lighting+strength*(warm*diffuse+vec3f(0.116,0.234,0.403)*(1.0-lampValue))*ao;
    silk=silk+strength*(warm*catchLight*(0.72-0.69*rough)+vec3f(0.117,0.24,0.34)*edge);
  }
  var lit:vec3f=color*lighting+silk;
  if(rough<0.79){
    // Cook-Torrance specular, GGX Trowbridge-Reitz NDF and Schlick masking.
    let halfway:vec3f=normalize(lightDir-dir);
    let NoH:f32=max(0.0,dot(n,halfway));
    let HoV:f32=max(0.0,-dot(dir,halfway));
    let k:f32=square(rough+1.0)*0.125;
    let g:f32=(cosL* cosV)/max(0.0001,(cosL*(1.0-k)+k)*(cosV*(1.0-k)+k));
    let a2:f32=max(0.002,square(square(rough)));
    let d:f32=a2/(3.14159*square((a2-1.0)*NoH*NoH+1.0));
    let f0:vec3f=mix(vec3f(0.04),color,metal);
    let fresnel:vec3f=f0+(vec3f(1.0)-f0)*pow5(1.0-HoV);
    let spec:vec3f=d*g*fresnel/max(0.02,4.0*cosV);
    var skyCol:vec3f=glassEnv(w,refl,dist);
    if(id==1 || id==2 || id==3 || id==13 || id==36){
       skyCol=reflected(w,refl,skyCol);
    }
    let reflectAmount:f32=clamp(env*(0.62+0.84*pow5(1.0-cosV)),0.0,0.95);
    lit=mix(lit,skyCol,reflectAmount)+direct*min(spec,vec3f(1.44));
    ${varnish}
  }
  if(n.y>0.63 && (id==17 || id==18 || id==26) && night>0.12){
    // Reflected strip lighting from shopfronts and lamps, locked to city blocks
    let block:vec2f=abs(fract(w.xz/120.0+vec2f(0.5))-vec2f(0.5))*120.0;
    let edge:f32=min(block.x,block.y);
    let lamp:f32=fract(max(block.x,block.y)/32.0+0.12);
    let band:f32=exp(-0.49*abs(edge-9.85));
    let pool:f32=exp(-5.4*abs(lamp-0.5))*band;
    lit=lit+night*(vec3f(0.31,0.176,0.067)*pool+vec3f(0.026,0.077,0.096)*band*wet);
  }
  lit=lit+emit+vec3f(u.weather.z*0.68);
  let haze:f32=1.0-exp(-dist*1.04/u.fog.w);
  let fade:f32=max(haze,smoothstep(u.params.x*0.70,u.params.x,dist));
  var mask:f32=1.0;
  if(u.envFx.x>0.0 && wet>0.055 && n.y>0.7 && (id==17 || id==18 || id==26)){
    mask=0.19+0.68*grain(w.xz*0.023).g;
  }
  return vec4f(mix(lit,fogAt(dir),fade),mask);
`
const reflectionProbe=probeRead+`
fn probeLight(w:vec3f,reflectDir:vec3f,roughness:f32) -> vec3f{
   let backdrop:vec3f=skyLight(reflectDir);
   let pos:vec2f=w.xz*0.02+reflectDir.xz*0.55;
   let low:vec3f=mix(vec3f(0.018,0.023,0.046),vec3f(0.251,0.222,0.208),u.sun.w);
   let edge:f32=0.16*grain(pos*0.12).g-0.037;
   let spread:f32=0.007+roughness*0.23;
   return reflected(w,reflectDir,mix(low,backdrop,smoothstep(edge-spread,edge+spread,reflectDir.y)));
}
`
const transparentFrag=`
  let id:i32=i32(v.paint.w+0.5);
  let p:vec2f=v.uv*2.0-vec2f(1.0);
  let d:f32=length(p);
  var alpha:f32=1.0;
  if(id==40){alpha=(1.0-smoothstep(0.38,1.0,d));}
  if(id==41){alpha=pow(max(0.0,1.0-d),1.55);}
  if(id==42){alpha=(1.0-pow(abs(p.x),2.0))*square(v.uv.y);}
  if(id==43){alpha=smoothstep(0.64,0.945,d)*(1.0-smoothstep(0.945,1.0,d));}
  if(id==44){alpha=pow(max(0.0,1.0-d),2.4);}
  if(id==45){alpha=1.0-abs(p.y);}
  ${cometGlass}
  if(id==49){alpha=square(v.uv.y)*0.46;}
  if(id==46 || id==47){alpha=(1.0-smoothstep(0.05,1.0,d))*(0.6+grain(v.uv*0.36).g*0.76);}
  if(id==46 || (id==43 && v.status.w>0.5)){
    let st:vec2f=v.world.xz+u.eye.ww*vec2f(0.13,0.07);
    let freq:vec2f=grain(st*0.19).rg;
    let ridge:f32=grain(st*0.055).g;
    alpha=alpha*clamp((freq.x*0.33+freq.y*0.34+ridge*0.33-0.31)*3.3,0.045,1.0);
  }
  return vec4f(v.paint.rgb,alpha*v.status.z);
`
const postFrag=`
  let uv:vec2f=v.coord;
  let px:vec2f=vec2f(1.0)/u.view.xy;
  var col:vec3f=sceneRead(uv);
  let depth:f32=depthRead(uv);
  if(u.fx.z>0.5){
    let a:vec3f=sceneRead(uv+vec2f(-px.x,px.y));
    let b:vec3f=sceneRead(uv+vec2f(px.x,px.y));
    let c:vec3f=sceneRead(uv+vec2f(-px.x,-px.y));
    let d:vec3f=sceneRead(uv+vec2f(px.x,-px.y));
    let lo:f32=min(lum(col),min(min(lum(a),lum(b)),min(lum(c),lum(d))));
    let hi:f32=max(lum(col),max(max(lum(a),lum(b)),max(lum(c),lum(d))));
    if(hi-lo>max(0.055,hi*0.105)){
      var along:vec2f=vec2f(lum(c+d-a-b),lum(b+d-a-c));
      along=clamp(along/(min(abs(along.x),abs(along.y))+max(0.012,lum(a+b+c+d)*0.034)),vec2f(-7.0),vec2f(7.0))*px;
      let narrow:vec3f=(sceneRead(uv-along*0.16667)+sceneRead(uv+along*0.16667))*0.5;
      var wide:vec3f=narrow*0.5+0.25*(sceneRead(uv-along*0.5)+sceneRead(uv+along*0.5));
      if(lum(wide)<lo || lum(wide)>hi){wide=narrow;}
      col=mix(col,wide,0.86);
    }
  }
  if(u.fx.x>0.0 && depth<0.9997){
    let z:f32=u.misc.x/max(0.000001,1.0-depth);
    let radius:f32=clamp(0.44*u.view.y/z,2.0,18.0);
    var amount:f32=0.0;
    for(var i:i32=0;i<8;i=i+1){
      let phi:f32=f32(i)*2.39996;
      let delta:vec2f=vec2f(cos(phi),sin(phi))*radius*(f32(i)+1.0)*0.125*px;
      let nz:f32=u.misc.x/max(0.000001,1.0-depthRead(uv+delta));
      let diff:f32=z-nz;
      amount=amount+smoothstep(0.028,0.21,diff)*(1.0-smoothstep(0.32,1.6,diff));
    }
    col=col*(1.0-u.fx.x*amount*0.08);
  }
  ${wetReflections}
  if(u.fx.w>0.0001){
    let p:vec4f=u.inv*vec4f(uv*2.0-vec2f(1.0),depth*2.0-1.0,1.0);
    let old:vec4f=u.prev*p;
    let offset:vec2f=clamp(old.xy/max(old.w,0.01)*0.5+vec2f(0.5)-uv,vec2f(-0.027),vec2f(0.027))*u.fx.w;
    var blurred:vec3f=vec3f(0.0);
    for(var j:i32=1;j<=4;j=j+1){blurred=blurred+sceneRead(uv+offset*0.25*f32(j));}
    col=col*0.36+blurred*0.16;
  }
  ${depthOfField}
  if(u.fx.y>0.0){
    var bloom:vec3f=vec3f(0.0);
    for(var k:i32=0;k<12;k=k+1){
      let phi:f32=f32(k)*2.39996;
      let delta:vec2f=vec2f(cos(phi),sin(phi))*(1.0+f32(k)*1.4)*px;
      let lc:vec3f=sceneRead(uv+delta);
      bloom=bloom+lc*smoothstep(0.76,1.04,max(max(lc.r,lc.g),lc.b));
    }
    col=col+bloom*u.fx.y*(1.0/42.0);
  }
  ${shafts}
  let vignette:f32=1.0-u.tone.z*smoothstep(0.25,0.78,length(uv-vec2f(0.5)));
  col=mix(vec3f(lum(col)),col,u.tone.y);
  col=(col-vec3f(0.45))*u.tone.w+vec3f(0.45);
  col=col*vignette*u.tone.x;
  ${filmic}
  col=mix(col,vec3f(1.0,0.106,0.075),u.misc.y*smoothstep(0.20,0.62,length(uv-vec2f(0.5))));
  return vec4f(col,1.0);
`

const resources = {
  main:[
    ['noiseTex','grain','repeat'], ['artTex','letter','repeat'],
    ['shadows','shadowRead','depth'],['mirror','reflectionRead','color'],
    ['groundAtlas','groundRead','packed'],['wallAtlas','wallRead','packed'],
    ['photoBase','baseLayer','array'],['photoDetail','detailLayer','array'],
    ['palmAtlas','palmRead','packed'],['palmNormals','palmDetail','packed'],['streetCube','localRead','cube']
  ],
  post:[['baseTex','sceneRead','color'],['zBuffer','depthRead','depth']]
}
export const programs=['shadow','palmShadow','capture','world','compact','leaves','sky','blend','post']
const types={vec2f:'vec2',vec3f:'vec3',vec4f:'vec4',mat4x4f:'mat4',i32:'int',u32:'uint',f32:'float'}
const table=(obj,fn)=>Object.entries(obj).map(([k,v],i)=>fn(k,v,i)).join('\n')
const textureHelper=(gpu,post)=>resourcesCode(gpu,post)+(post?(gpu?'\nfn wetRead(st:vec2f) -> f32 {return textureSampleLevel(baseTex,bilinear,vec2f(st.x,1.0-st.y),0.0).a;}':'\nfloat wetRead(vec2 st){return texture(baseTex,st).a;}'):'')
const resourcesCode=(gpu,post)=>{
 const list=resources[post?'post':'main']
 if(gpu){
  return '@group(1) @binding(0) var bilinear: sampler;\n'+list.map(([name,fn,type],i)=>{
    const dep=type==='depth',rep=type==='repeat'
    if(type==='cube')return '@group(1) @binding('+(i+1)+') var '+name+': texture_cube<f32>;\nfn '+fn+'(ray:vec3f) -> vec4f {return textureSampleLevel('+name+',bilinear,ray,0.0);}'
    if(type==='array')return '@group(1) @binding('+(i+1)+') var '+name+': texture_2d_array<f32>;\nfn '+fn+'(st:vec2f,layer:i32,dx:vec2f,dy:vec2f) -> vec4f {return textureSampleGrad('+name+',bilinear,st,layer,dx,dy);}'
    if(type==='packed')return '@group(1) @binding('+(i+1)+') var '+name+': texture_2d<f32>;\nfn '+fn+'(st:vec2f,lod:f32) -> vec4f {return textureSampleLevel('+name+',bilinear,st,lod);}'
    const res=dep?'texture_depth_2d':'texture_2d<f32>'
    const uv=rep?'st':'vec2f(st.x,1.0-st.y)'
    const sample=dep?'let sz:vec2i=vec2i(textureDimensions('+name+')); return textureLoad('+name+',clamp(vec2i('+uv+'*vec2f(sz)),vec2i(0),sz-vec2i(1)),0);':
      rep?'return textureSample('+name+',bilinear,st).rgb;':'return textureSampleLevel('+name+',bilinear,clamp('+uv+',vec2f(0.0007),vec2f(0.9993)),0.0).rgb;'
    return '@group(1) @binding('+(i+1)+') var '+name+': '+res+';\nfn '+fn+'(st:vec2f) -> '+(dep?'f32':'vec3f')+' {'+sample+'}'
  }).join('\n')
 }
 return list.map(([name,fn,type])=>type==='cube'?'uniform highp samplerCube '+name+';\nvec4 '+fn+'(vec3 ray){return textureLod('+name+',ray,0.0);}':type==='array'?'uniform highp sampler2DArray '+name+';\nvec4 '+fn+'(vec2 st,int layer,vec2 dx,vec2 dy){return textureGrad('+name+',vec3(st,float(layer)),dx,dy);}':type==='packed'?'uniform highp sampler2D '+name+';\nvec4 '+fn+'(vec2 st,float lod){return textureLod('+name+',st,lod);}':'uniform highp sampler2D '+name+';\n'+(type==='depth'?'float':'vec3')+' '+fn+'(vec2 st){return texture('+name+',st).'+(type==='depth'?'r':'rgb')+';}').join('\n')
}
export const texnames=post=>resources[post?'post':'main'].map(e=>e[0])
export function glsl(s) {
 return s.replace(/fn (\w+)\(([^)]*)\)\s*->\s*(\w+)/g,(_,name,params,ret)=>ret+' '+name+'('+params.replace(/(\w+):\s*(\w+)/g,'$2 $1')+')')
      .replaceAll('dpdx(','dFdx(').replaceAll('dpdy(','dFdy(')
      .replace(/(?:var|let) (\w+):\s*(\w+)/g,'$2 $1')
      .replace(/\b(vec[234]f|mat4x4f|i32|u32|f32)\b/g,t=>types[t])
      .replace(/\ba\.(position|nrm|colour|tex|r0|r1|r2|tint|accent|state)\b/g,'in_$1').replace(/\bv\.clip/g,'gl_Position').replace(/\bv\./g,'io_')
}
export function makeShader(name,gpu,msaa=false) {
 const cube=name==='capture',masked=name==='palmShadow',shadow=name==='shadow'||masked,post=name==='post',screen=post||name==='sky'
 const vary=masked?{mask:'vec3f'}:shadow?{}:screen?screenOut:outputs
 const vert=masked?shadowVert+'v.mask=vec3f(a.tex,0.0); if(code==34){v.mask.z=1.0;}':shadow?shadowVert:screen?screenVert:vertex+(cube&&gpu?'v.clip.y=-v.clip.y;':'')
 const lib=name==='compact'?utilities+atmosphere+surfaceLib.slice(surfaceLib.indexOf('fn roadLight')):name==='leaves'?utilities+palmDecode:(name==='world'?foliageSample(gpu)+'\n':'')+utilities+(name==='sky'||name==='world'||name==='blend'?atmosphere:'')+(name==='world'?surfaceLib:name==='blend'?reflectionProbe:'')
 const frag=name==='compact'?compactLighting:name==='leaves'?compactCanopy:cube?capture:name==='sky'?skyFrag:post?postFrag:name==='blend'?transparentFrag:sceneFrag
 if(gpu){
   const header='diagnostic(off, derivative_uniformity);\nstruct Global {\n'+table(fields,(k,t)=>k+':'+t+',')+'\n}\n@group(0) @binding(0) var<uniform> u: Global;\n'
   const input=screen?'':'struct Vert {\n'+table(attributes,(k,a,i)=>'@location('+i+') '+k+':'+a[0]+',')+'\n}\n'
   const output='struct Vary {\n@builtin(position) clip:vec4f,\n'+table(vary,(k,t,i)=>'@location('+i+') '+k+':'+t+',')+'\n}\n'
   const vs=header+input+output+'@vertex fn vs('+(screen?'@builtin(vertex_index) idx:u32':'a:Vert')+') -> Vary {\nvar v:Vary;'+vert+' v.clip.z=(v.clip.z+v.clip.w)*0.5;return v;\n}'
   // The last argument of textureLoad is sample 0 for MS depth and mip 0 otherwise.
   let textures=cube?`
@group(1) @binding(0) var shadowSampler:sampler;
@group(1) @binding(1) var palmAtlas:texture_2d<f32>;
fn maskRead(st:vec2f,lod:f32) -> vec4f {return textureSampleLevel(palmAtlas,shadowSampler,st,lod);}
${palmDecode}
`:textureHelper(true,post)
   if(post&&msaa)textures=textures.replace('texture_depth_2d','texture_depth_multisampled_2d')
   const fs=masked?header+output+`
@group(1) @binding(0) var shadowSampler:sampler;
@group(1) @binding(1) var palmAtlas:texture_2d<f32>;
fn maskRead(st:vec2f,lod:f32) -> vec4f {return textureSampleLevel(palmAtlas,shadowSampler,st,lod);}
${palmDecode}
@fragment fn fs(v:Vary) { ${palmShadow} }
`:shadow?'':header+output+textures+'\n'+lib+'\n@fragment fn fs(v:Vary) -> @location(0) vec4f {\n'+frag+'\n}'
   return {vs,fs}
 }
 const header='#version 300 es\nprecision highp float;\nprecision highp int;\nlayout(std140) uniform Global {\n'+table(fields,(k,t)=>types[t]+' '+k+';')+'\n} u;\n'
 const input=screen?'':table(attributes,(k,a,i)=>'layout(location='+i+') in '+types[a[0]]+' in_'+k+';')
 const vi=qual=>table(vary,(k,t)=>qual+' '+types[t]+' io_'+k+';')
 const vs=header+input+'\n'+vi('out')+'\nvoid main(){'+(screen?'uint idx=uint(gl_VertexID);':'')+glsl(vert)+'}'
 const fs=masked?header+vi('in')+`
uniform highp sampler2D palmAtlas;
vec4 maskRead(vec2 st,float lod){return textureLod(palmAtlas,st,lod);}
${glsl(palmDecode)}
void main(){ ${glsl(palmShadow)} }
`:shadow?header+'void main(){}':header+vi('in')+'\nout vec4 result;\n'+(cube?`
uniform highp sampler2D palmAtlas;
vec4 maskRead(vec2 st,float lod){return textureLod(palmAtlas,st,lod);}
${glsl(palmDecode)}
`:textureHelper(false,post))+'\n'+glsl(lib)+'\nvec4 shade(){'+glsl(frag)+'}\nvoid main(){ result=shade(); }'
 return {vs,fs}
}
