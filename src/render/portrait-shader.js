// GPU blendshapes and a physically based portrait shader. Layout and
// expressions are shared by the directional shadow and forward passes.
import {fields,glsl} from './shaders.js'

export const faceFields={
  position:3,norm:3,tex:2,color:4,extra:4,
  blink:3,mouth:3,rounding:3,smile:3,brow:3,focus:3,lids:3,lower:3
}
const vary={w:'vec3f',nor:'vec3f',local:'vec3f',uv:'vec2f',paint:'vec4f',detail:'vec4f'}
const actor={model:'mat4x4f',muscle:'vec4f',brows:'vec4f',pupil:'vec4f'}
const list=(o,f)=>Object.entries(o).map(([k,t],i)=>f(k,t,i)).join('\n')
const vertex=`
  let displacement:vec3f=a.blink*r.muscle.x+a.mouth*r.muscle.y+a.rounding*r.muscle.z+
     a.smile*r.muscle.w+a.brow*r.brows.x+a.focus*r.brows.y;
  let p:vec3f=(a.position+displacement)*0.001;
  let world:vec4f=r.model*vec4f(p,1.0);
`
const transform=`
  v.w=world.xyz;
  v.local=(r.model*vec4f(p,0.0)).xyz*1000.0;
  let norm:vec3f=a.norm+a.lids*r.muscle.x+a.lower*r.muscle.y;
  v.nor=(r.model*vec4f(norm,0.0)).xyz;
  v.uv=a.tex;
  v.paint=a.color;
  v.detail=a.extra;
  if(a.color.a==9.0){v.local=a.position;}
  if(a.color.a==2.0 || a.color.a==8.0){
    v.detail=vec4f(a.extra.x,(r.model*vec4f(a.extra.yzw,0.0)).xyz);
  }
  v.clip=u.vp*world;
  let farZ:f32=u.params.x*1.48;
  v.clip.z=v.clip.w-(farZ-v.clip.w)*(2.0*u.misc.x/(farZ-u.misc.x));
`
const textureGPU=`
@group(2) @binding(0) var glossSampler:sampler;
@group(2) @binding(1) var skin:texture_2d<f32>;
@group(2) @binding(2) var relief:texture_2d<f32>;
@group(2) @binding(3) var shadeTex:texture_depth_2d;
fn skinRead(pos:vec2f)->vec4f{return textureSample(skin,glossSampler,pos);}
fn skinDetail(pos:vec2f)->vec4f{return textureSample(relief,glossSampler,pos);}
fn readShade(pos:vec2f)->f32{
 let sz:vec2i=vec2i(textureDimensions(shadeTex));
 let ij:vec2i=clamp(vec2i(vec2f(pos.x,1.0-pos.y)*vec2f(sz)),vec2i(0),sz-vec2i(1));
 return textureLoad(shadeTex,ij,0);
}
`
const textureGL=`
uniform highp sampler2D skin;
uniform highp sampler2D relief;
uniform highp sampler2D shadeTex;
vec4 skinRead(vec2 pos){return texture(skin,pos);}
vec4 skinDetail(vec2 pos){return texture(relief,pos);}
float readShade(vec2 pos){return texture(shadeTex,pos).r;}
`
const common=`
fn sat(x:f32)->f32{return clamp(x,0.0,1.0);}
fn sq(x:f32)->f32{return x*x;}
fn sat3(x:f32)->f32{let s:f32=sat(x);return s*s*s;}
fn hashEye(uv:vec2f)->f32{
 var p:vec3f=fract(uv.xyx*vec3f(0.1031,0.103,0.0973));
 p=p+vec3f(dot(p,p.yzx+vec3f(33.33)));
 return fract((p.x+p.y)*p.z);
}
fn pigment(coord:vec2f)->f32{
 let p:vec2f=floor(coord);
 var f:vec2f=fract(coord);
 f=f*f*(vec2f(3.0)-f*2.0);
 return mix(mix(hashEye(p),hashEye(p+vec2f(1.0,0.0)),f.x),mix(hashEye(p+vec2f(0.0,1.0)),hashEye(p+vec2f(1.0)),f.x),f.y);
}
fn visibility(w:vec3f,N:vec3f)->f32{
  let texel:f32=u.view.z;
  if(texel<=0.0){return 1.0;}
  let offset:f32=0.25+0.69*(1.0-sat(dot(N,u.sun.xyz)));
  let s:vec3f=(u.light*vec4f(w+N*u.key.w*offset,1.0)).xyz*0.5+vec3f(0.5);
  if(min(s.x,s.y)<0.001 || max(s.x,s.y)>0.999 || s.z<0.0 || s.z>1.0){return 1.0;}
  let z:f32=s.z-(0.00072+u.key.w*(0.194+offset*0.35))/749.0;
  let f:vec2f=s.xy/texel-vec2f(0.5);
  let p:vec2f=(floor(f)+vec2f(0.5))*texel;
  let t:vec2f=fract(f);
  let a:f32=mix(step(z,readShade(p)),step(z,readShade(p+vec2f(texel,0.0))),t.x);
  let b:f32=mix(step(z,readShade(p+vec2f(0.0,texel))),step(z,readShade(p+vec2f(texel))),t.x);
  let r2:f32=1.18*texel;
  let sum:f32=step(z,readShade(s.xy+vec2f(r2,0.0)))+step(z,readShade(s.xy-vec2f(r2,0.0)))+
              step(z,readShade(s.xy+vec2f(0.0,r2)))+step(z,readShade(s.xy-vec2f(0.0,r2)));
  return mix(mix(a,b,t.y),sum*0.25,0.31);
}
fn colourSpace(L:vec3f)->vec3f{
  // Other scene draws enter the post pass in display-referred RGB with
  // overbright highlights in the HDR target. Preserve those highlights.
  let x:vec3f=max(vec3f(0.000002),L);
  return pow(x,vec3f(0.454545));
}
fn reliefNormal(N:vec3f,local:vec3f,uv:vec2f,xy:vec2f)->vec3f{
  let dx:vec3f=dpdx(local);
  let dy:vec3f=dpdy(local);
  let dxuv:vec2f=dpdx(uv);
  let b:vec2f=dpdy(uv);
  let t:vec3f=cross(dy,N);
  let k:vec3f=cross(N,dx);
  let T:vec3f=t*dxuv.x+k*b.x;
  let B:vec3f=t*dxuv.y+k*b.y;
  let inv:f32=inverseSqrt(max(0.0000000000001,max(dot(T,T),dot(B,B))));
  return normalize(N*sqrt(max(0.025,1.0-dot(xy,xy)))+inv*(T*xy.x+B*xy.y));
}
// GGX with Schlick Fresnel, finite-width source and Smith masking.
fn highlight(N:vec3f,V:vec3f,L:vec3f,rough:f32,index:f32)->f32{
  let H:vec3f=normalize(L+V+vec3f(0.000001));
  let nl:f32=sat(dot(N,L));
  let nv:f32=max(0.068,dot(N,V));
  let nh:f32=sat(dot(N,H));
  let vh:f32=sat(dot(V,H));
  let aa:f32=sq(sq(rough));
  let D:f32=aa/(3.141593*sq(1.0+sq(nh)*(aa-1.0)));
  let k:f32=sq(rough+1.0)*0.125;
  let G:f32=1.0/max(0.014,(nv*(1.0-k)+k)*(nl*(1.0-k)+k));
  let F:f32=index+(1.0-index)*pow(1.0-vh,5.0);
  return 0.25*D*G*F*nl;
}
fn cornea(N:vec3f,V:vec3f,grain:vec4f,eyeTone:vec3f,vis:f32,fill:vec3f,keyLight:vec3f,practical:vec3f)->vec3f{
  let D:vec3f=normalize(vec3f(r.pupil.x-0.022*grain.w,r.pupil.y,-1.0));
  let T:vec3f=normalize(cross(D,vec3f(0.0,1.0,0.0)));
  let B:vec3f=cross(T,D);
  let g:vec3f=normalize(grain.xyz);
  let xy:vec2f=vec2f(dot(g,T),dot(g,B))*vec2f(16.18,14.44);
  let radius:f32=length(xy)/6.03;
  let q:f32=atan2(xy.y,xy.x+0.00001);
  let pxSpan:f32=clamp(.65*length(fwidth(xy)),.016,3.8);
  let stop:f32=1.0-smoothstep(.04,.77,pxSpan);
  let broad:f32=.5+.089*sin(6.0*q+3.1*radius)+.066*cos(9.0*q-2.8*radius);
  let fibres:f32=pigment(vec2f(35.0*q,2.1*radius))*0.47+pigment(vec2f(q*21.0+radius*1.8,radius*3.1))*0.34+
        0.19*pigment(vec2f(76.0*q,1.11*radius));
  let f:f32=mix(broad,fibres,stop);
  let limbal:f32=1.0-0.51*smoothstep(0.76,1.08,radius);
  let blur:f32=clamp(.129*pxSpan,.071,.194);
  var iris:vec3f=mix(vec3f(0.162,0.111,0.084),vec3f(0.342,0.316,0.219),sat(0.23+f))*limbal;
  iris=iris*(0.54+f*0.79-0.0291*xy.y);
  iris=iris+vec3f(0.143,0.064,0.023)*exp(-sq((radius-0.55-0.07*f)/0.109));
  iris=mix(vec3f(0.032,0.025,0.023),iris*eyeTone,smoothstep(0.325+r.pupil.z,0.423+r.pupil.z,radius));
  let redness:f32=smoothstep(5.2,14.0,abs(xy.x));
  let vein:f32=smoothstep(0.89,0.96,pigment(vec2f(xy.x*0.72,xy.y*3.13+sin(1.37*xy.x))))*redness;
  let sclera:vec3f=mix(vec3f(0.708,0.713,0.668),vec3f(0.561,0.314,0.344),redness*.65+vein*(.27+.35*stop));
  let base:vec3f=pow(mix(iris,sclera,smoothstep(.988-blur,.988+blur,radius)),vec3f(2.2));
  let corner:f32=smoothstep(0.377,0.889,abs(g.x));
  let ao:f32=(1.0-corner*0.74)*(1.0-0.62*smoothstep(-1.6,3.8,xy.y))*(0.68+0.32*vis);
  let axis:vec3f=normalize((r.model*vec4f(D,0.0)).xyz);
  let lens:vec3f=normalize(N+axis*0.117*(1.0-smoothstep(.99-blur,.99+blur,radius)));
  let R:vec3f=reflect(-V,lens);
  let sky:vec3f=vec3f(0.056,0.072,0.103)*smoothstep(0.02,0.44,R.y);
  let sun:vec3f=pow(sat(dot(R,u.sun.xyz)),64.0)*keyLight*vis;
  let shine:f32=pow(sat(dot(R,practical)),133.0)+0.357*pow(sat(dot(R,normalize(practical+vec3f(0.27,0.6,0.51)))),425.0);
  let window:vec3f=normalize((r.model*vec4f(-0.427,0.223,-1.0,0.0)).xyz);
  let lampAxis:vec3f=normalize((r.model*vec4f(0.32,-0.241,-1.0,0.0)).xyz);
  let primary:f32=pow(sat(dot(R,window)),296.0)*(0.375+0.625*u.sun.w);
  let secondary:f32=pow(sat(dot(R,lampAxis)),373.0);
  let gloss:vec3f=sun+vec3f(0.84,0.89,0.99)*(shine+primary+0.44*secondary)+sky*(0.15+u.sun.w*0.85);
  return base*(fill+keyLight*sat(0.36+0.64*dot(N,u.sun.xyz))*(0.3+0.58*vis))*ao+gloss*(0.65+0.35*ao);
}
`


const fragment=`
  let kind:i32=i32(v.paint.w+0.5);
  var N:vec3f=normalize(v.nor+vec3f(0.000001));
  let V:vec3f=normalize(u.eye.xyz-v.w);
  let L:vec3f=u.sun.xyz;
  let toLamp:vec3f=u.practical.xyz-v.w;
  let K:vec3f=normalize(toLamp+vec3f(0.00001));
  let power:f32=u.practical.w/(1.0+0.137*dot(toLamp,toLamp));
  let hair:bool=kind==2 || kind==8;
  if(hair && dot(N,V)<0.0){N=-N;}
  let vis:f32=visibility(v.w,N);
  let day:f32=u.sun.w;
  let keyLight:vec3f=u.key.xyz*(1.09+0.55*day);
  let lamp:vec3f=vec3f(1.0,0.78,0.584)*power;
  let sky:vec3f=u.ambient.xyz*u.ambient.xyz;
  let bounce:vec3f=mix(vec3f(0.48,0.34,0.25),vec3f(0.881,0.923,1.04),sat(0.54+N.y*0.48));
  let fill:vec3f=sky*bounce+lamp*0.25+vec3f(0.024,0.029,0.046);
  if(kind==1){
    return vec4f(colourSpace(cornea(N,V,v.detail,v.paint.rgb,vis,fill+lamp*1.21+vec3f(0.122,0.147,0.19),keyLight,K)),1.0);
  }
  let R:vec3f=reflect(-V,N);
  if(kind==7){
    let fresnel:f32=sat3(1.0-abs(dot(N,V)));
    let sheen:f32=pow(sat(dot(R,L)),54.0)*vis;
    let reflection:vec3f=mix(u.horizon.xyz*0.48,u.zenith.xyz,sat(0.37+0.59*R.y));
    let shine:vec3f=lamp*pow(sat(dot(R,K)),84.0);
    return vec4f(max(vec3f(0.05),reflection+keyLight*sheen+shine),0.084+0.28*fresnel+0.31*sheen+0.25*shine.x);
  }
  var base:vec3f=pow(v.paint.rgb,vec3f(2.2));
  var rough:f32=0.59;
  var ao:f32=1.0;
  var thin:f32=0.0;
  var index:f32=0.036;
  var wrap:f32=0.059;
  var metal:f32=0.0;
  if(kind==0){
    let albedo:vec4f=skinRead(v.uv);
    let bump:vec4f=skinDetail(v.uv);
    let c:vec3f=albedo.rgb*vec3f(0.93,0.984,1.043);
    base=pow(c,vec3f(2.2));
    let grain:f32=0.75+0.563*pigment(v.uv*vec2f(660.0,1230.0));
    base=mix(base,vec3f(0.117,0.104,0.087)*grain,v.detail.x*0.926);
    rough=clamp(bump.b,0.288,0.92);
    thin=bump.a;
    ao=albedo.a;
    base=mix(base,pow(v.paint.rgb,vec3f(2.2)),v.detail.y);
    ao=mix(ao,v.detail.z,v.detail.y);
    rough=mix(rough,0.61,v.detail.y);
    wrap=0.263;
    index=0.031;
    N=reliefNormal(N,v.local,v.uv,(bump.rg*2.0-vec2f(1.0))*r.pupil.w*(1.0-v.detail.y));
  }else if(kind==3 || kind==4){
    ao=0.438;
    if(kind==3){ao=0.579-0.18*v.detail.x;}
    rough=0.421;index=0.023;thin=0.17;
  }else if(kind==5){
    metal=0.858;rough=0.293;index=0.54;
  }else if(kind==9 && v.detail.x>0.0){
    // Headwear authored in Blender. Sample the twill in bind-space
    // millimetres and fade the threads below pixel size to avoid shimmer.
    rough=clamp(v.detail.x,0.30,0.89);
    metal=sat(v.detail.y);
    index=0.035+0.02*v.detail.z;
    if(v.detail.w>0.01){
      let cloth:vec2f=v.local.xy+v.local.z*vec2f(0.633,-0.419);
      let footprint:vec2f=fwidth(cloth);
      let fibres:f32=v.detail.w*(1.0-smoothstep(0.36,1.3,max(footprint.x,footprint.y)));
      let twill:f32=sin(3.47*cloth.x+1.79*cloth.y)*sin(2.84*cloth.y-1.42*cloth.x);
      let fleck:f32=pigment(cloth*.63)-.5;
      base=base*(1.0+fibres*(.038*twill+.089*fleck));
      rough=rough+fibres*fleck*.041;
      wrap=wrap+v.detail.w*.033;
    }
  }else if(hair){
    rough=0.68;index=0.022;wrap=0.268;
    ao=v.detail.x;
  }
  let nl:f32=dot(N,L);
  let nd:f32=sat((nl+wrap)/(1.0+wrap));
  let wrapped:vec3f=vec3f(nd,mix(nd,max(0.0,nl),0.56),mix(nd,max(0.0,nl),0.82));
  let direct:vec3f=keyLight*wrapped*(0.112+0.888*vis);
  let lampAmt:f32=sat(0.304+0.696*dot(K,N));
  let softKey:vec3f=lamp*lampAmt+vec3f(0.102,0.184,0.284)*power*(1.0-lampAmt);
  let transmission:vec3f=thin*vec3f(0.37,0.061,0.023)*sat(0.43-nl)*sat3(dot(-L,V))*day;
  let light:vec3f=fill*pow(max(0.004,ao),1.31)+(direct+softKey)*(0.398+0.602*ao)+transmission;
  var colour:vec3f=base*light*(1.0-metal*0.94);
  if(kind==0){
    let skylight:f32=(0.6+0.4*sat(N.y+0.21))*sqrt(ao);
    colour=colour+base*skylight*(0.34*sky+vec3f(0.192,0.21,0.239)*power);
  }
  var spec:f32=highlight(N,V,L,rough,index);
  if(kind==0){spec=spec*0.744+0.256*highlight(N,V,L,max(0.285,rough*0.63),index*0.65);}
  let fres:f32=sat3(1.0-max(0.0,dot(N,V)));
  var gloss:vec3f=keyLight*(vis*spec)+lamp*highlight(N,V,K,max(0.325,rough),index);
  gloss=gloss+sky*(index*0.39*smoothstep(-0.15,0.74,R.y)+metal*0.23+(0.063+0.31*metal)*fres);
  colour=colour+min(gloss,vec3f(2.0))*ao*mix(vec3f(1.0),base,metal);
  if(hair){
    let tangent:vec3f=normalize(v.detail.yzw+vec3f(0.00001));
    let halfDir:vec3f=normalize(V+L+vec3f(0.00001));
    let silk:f32=pow(sqrt(sat(1.0-sq(dot(halfDir,tangent)-0.154))),31.0);
    let cool:f32=pow(sqrt(sat(1.0-sq(dot(normalize(V+K),tangent)-0.12))),24.0);
    if(kind==8){
      let bitangent:vec3f=normalize(cross(N,tangent)+vec3f(0.00001));
      let fibres:vec2f=vec2f(dot(v.local,bitangent)*0.58,dot(v.local,tangent)*0.04);
      colour=colour*(0.838+0.331*pigment(fibres)+0.04*(pigment(3.43*fibres)-0.5));
    }
    colour=colour+mix(0.32,1.0,smoothstep(0.114,0.68,v.paint.r))*ao*(keyLight*silk*vis*0.072+(sky+lamp*0.74)*cool*0.066);
  }
  return vec4f(colourSpace(colour),1.0);
`
const lower=s=>glsl(s).replace(/\ba\.(\w+)/g,'in_$1')
 .replaceAll('dpdx(','dFdx(').replaceAll('dpdy(','dFdy(').replaceAll('inverseSqrt(','inversesqrt(').replaceAll('atan2(','atan(')
export function portraitProgram(gpu,shadow=false){
 const v=shadow?{}:vary
 const vsBody=vertex+(shadow?'v.clip=u.light*world;':transform)
 if(gpu){
    const block=(name,group,keys,instance)=>`struct ${name} {
      ${list(keys,(k,t)=>k+':'+t+',')}
    }
    @group(${group}) @binding(0) var<uniform> ${instance}:${name};
    `
    const base=`diagnostic(off,derivative_uniformity);
    ${block('Global',0,fields,'u')}
    ${block('Actor',1,actor,'r')}
    struct Profile {
      @builtin(position) clip:vec4f,
      ${list(v,(k,t,i)=>'@location('+i+') '+k+':'+t+',')}
    }
    `
    const vs=base+`struct HeadIn {
      ${list(faceFields,(k,n,i)=>'@location('+i+') '+k+':vec'+n+'f,')}
    }
    @vertex fn vs(a:HeadIn) -> Profile {
      var v:Profile;
      ${vsBody}
      v.clip.z=(v.clip.z+v.clip.w)*0.5;
      return v;
    }`
    const fs=shadow?'':base+textureGPU+common.replace('let inv:f32=inverseSqrt','let inv:f32=-inverseSqrt')+`@fragment fn fs(v:Profile) -> @location(0) vec4f {
      ${fragment}
    }`
    return {vs,fs}
 }
 const glType=t=>t==='mat4x4f'?'mat4':t.slice(0,-1)
 const member=(k,t)=>glType(t)+' '+k+';'
 const base=`#version 300 es
precision highp float;
precision highp int;
layout(std140) uniform Global {
  ${list(fields,member)}
} u;
layout(std140) uniform Actor {
  ${list(actor,member)}
} r;
`
 const out=mode=>list(v,(k,t)=>mode+' '+glType(t)+' io_'+k+';')
 const vs=base+`
 ${list(faceFields,(k,n,i)=>'layout(location='+i+') in vec'+n+' in_'+k+';')}
 ${out('out')}
 void main(){ ${lower(vsBody)} }
 `
 const fs=shadow?base+'void main(){}':base+out('in')+textureGL+lower(common)+`
 out vec4 result;
 vec4 shade(){${lower(fragment)}}
 void main(){result=shade();}
 `
 return {vs,fs}
}

