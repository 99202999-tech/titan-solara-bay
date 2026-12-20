// Playa Sol, in metres. Below the water plane the world mesh carries
// signed bathymetry. On dry ground the same quantity is simply -world.y.
// Sharing the advancing edge lets a thin sheet run up the slope without
// a second coplanar surface, depth bias, or changing the swimming plane.
export const shoreLib=`
fn coastalSand(w:vec3f) -> bool {
  return w.y<3.82 || (w.z>734.0 && w.z<965.0 && w.y<5.68 && abs(w.x)<984.0);
}
fn sandState(w:vec3f,dist:f32,quick:bool) -> vec4f {
  let p:vec2f=w.xz;
  let bank:vec3f=grain(p*vec2f(0.0026,0.0083));
  var coarse:vec3f=bank;
  if(!quick && dist<164.0){
    coarse=mix(bank,grain(p*vec2f(0.0146,0.0274)),1.0-smoothstep(83.0,164.0,dist));
  }
  let level:f32=w.y+(bank.g-0.5)*0.46+(coarse.g-0.5)*0.172+(coarse.b-0.5)*0.055;
  let damp:f32=1.0-smoothstep(0.25,1.19,level);
  let wrack:f32=(1.0-smoothstep(0.021,0.085,abs(level-0.755)))*smoothstep(0.304,0.685,bank.b);
  var tone:f32=1.0+(bank.g-0.5)*0.112+(coarse.b-0.5)*0.052-wrack*0.093;
  var tilt:f32=0.0;
  if(!quick && dist<24.0){
    let view:f32=abs(u.eye.y-w.y)/max(0.1,dist);
    let resolve:f32=1.0-smoothstep(4.0,24.0,dist/(0.322+view));
    let ridge:f32=p.x*18.7+p.y*7.9+bank.b*4.8+coarse.g*3.0+2.7*sin(p.y*1.448-p.x*0.51);
    tilt=sin(ridge)*0.092*resolve*(1.0-damp)*smoothstep(0.18,0.68,bank.g);
    tone=tone+tilt*0.175;
  }
  return vec4f(damp,tone,tilt,wrack);
}
fn bayBody(depth:f32) -> vec3f {
  let bank:f32=1.0-smoothstep(0.35,3.8,depth);
  let deep:f32=1.0-smoothstep(1.7,13.4,depth);
  return mix(vec3f(0.014,0.245,0.357),vec3f(0.017,0.51,0.549),deep)+bank*vec3f(0.071,0.186,0.096);
}
fn swashLayer(p:vec2f,dir:vec3f,dist:f32,depth:f32,quick:bool,shadow:f32) -> vec4f {
  // The train slows into shallow water. A second oblique train and a
  // longer set period break up parallel crests before they reach the beach.
  let t:f32=u.eye.w;
  let rain:f32=u.weather.x;
  let drift:vec2f=vec2f(t*0.0019,t*0.0043);
  let shelf:vec3f=grain(p*vec2f(0.00194,0.00385)+drift*0.51);
  let stream:vec3f=grain(p*vec2f(0.0097,0.0272)+drift*2.7+shelf.gb*0.017);
  let pulse:f32=0.5+0.5*sin(t*0.349+p.x*0.041+shelf.g*4.6);
  let phase:f32=t*1.067+rain*0.417+p.x*0.064+p.y*0.019+shelf.g*3.47+stream.g*0.638;
  let surge:f32=0.5+0.5*sin(phase);
  let crest:f32=sin(phase+depth*(5.32-0.361*depth)+0.49*stream.b);
  let lift:f32=0.027+(0.138+0.185*pulse+rain*0.068)*surge*surge;
  var flutter:f32=stream.b;
  var lace:f32=stream.g;
  if(!quick && dist<129.0){
    // Bubbles and small holes in the sheet. Use independent mipmapped
    // bands of the existing grain texture instead of screen-space noise.
    let curl:vec2f=0.052*(stream.gb-vec2f(0.5));
    let fizz:vec3f=grain(p*vec2f(0.071,0.104)+drift*9.15+curl);
    let fade:f32=1.0-smoothstep(54.0,129.0,dist);
    flutter=mix(flutter,fizz.b*0.74+fizz.r*0.26,fade);
    lace=mix(lace,0.5*fizz.g+0.32*stream.g+0.18*flutter,fade);
  }
  let fingers:f32=(stream.b-0.5)*0.071+(stream.g-0.5)*0.084+(flutter-0.5)*0.028;
  let above:f32=depth+max(0.021,lift+fingers);
  let film:f32=smoothstep(-0.027,0.017,above);
  let shore:f32=1.0-smoothstep(0.013,0.071+0.053*surge,abs(above-0.026));
  let breaker:f32=smoothstep(0.775,1.0,crest+0.172*(stream.b-0.5))*
     smoothstep(0.065,0.34,depth)*(1.0-smoothstep(0.93,2.38+rain*0.81,depth));
  let wash:f32=(1.0-smoothstep(0.17,0.66,above))*(0.25+0.37*surge);
  let bubbles:f32=smoothstep(0.312,0.653,lace)*0.85+0.15;
  let dense:f32=max(shore*(0.46+0.54*bubbles),breaker*(0.43+0.57*pulse)*bubbles);
  let foam:f32=sat(dense+wash*smoothstep(0.503,0.699,lace));
  let ankle:f32=1.0-smoothstep(0.031,1.46,depth);
  let vista:f32=1.0-smoothstep(180.0,420.0,dist);
  let transmission:f32=ankle*smoothstep(-0.24,0.0,depth);
  // Shallow-bottom diffuse and the silvery reflection of the real sky
  // respond to time of day, the sun direction, rain and pier shadows.
  let light:vec3f=u.ambient.rgb+u.key.rgb*max(0.0,u.sun.y)*shadow;
  var bottom:vec3f=mix(vec3f(0.574,0.486,0.351),vec3f(0.154,0.621,0.552),
                         smoothstep(-0.029,0.884,depth));
  bottom=bottom*(1.0+0.11*(flutter-0.5)+0.094*(stream.g-0.5));
  if(!quick && dist<91.0){
    let net:f32=1.0-smoothstep(0.012,0.086,abs(stream.g-lace));
    bottom=bottom+vec3f(0.123,0.159,0.115)*net*smoothstep(0.03,0.345,depth)*
         (1.0-rain)*(1.0-smoothstep(34.0,91.0,dist))*max(0.0,u.sun.y)*shadow;
  }
  let surface:vec3f=normalize(vec3f((stream.b-0.5)*0.129,1.0,(stream.g-0.5)*0.091));
  let incidence:f32=sat(-dot(dir,surface));
  let sky:vec3f=gradient(reflect(dir,surface));
  let shallows:vec3f=mix(light*bottom,sky,0.081+pow5(1.0-incidence)*0.548);
  let chalk:vec3f=vec3f(0.91,0.966,0.939)*light*(0.899+0.147*flutter);
  let opacity:f32=transmission+(1.0-transmission)*foam;
  return vec4f(mix(shallows,chalk,foam/max(0.001,opacity)),film*opacity*vista);
}
`

// A sparse trail of alternating soles, evaluated in the sand shader.
// The heel, arch and forefoot are separate pressure lobes. No floating
// decals or offset triangles, and no work on distant or underwater sand.
export const strandPrints=`
fn petal(p:vec2f,q:vec2f,scale:vec2f) -> f32 {
  let delta:vec2f=(p-q)*scale;
  return dot(delta,delta);
}
fn footprints(p:vec2f,dist:f32) -> vec3f {
  let column:f32=floor((p.x+957.0)/15.0);
  let phase:f32=hash2(vec2f(column,7.48));
  let start:f32=747.0+phase*25.0;
  let advance:f32=p.y-start;
  if(advance<0.0 || advance>47.0 || phase<0.191){return vec3f(0.0);}
  let stride:f32=0.56+0.18*phase;
  let pace:f32=floor(advance/stride);
  let odd:f32=fract(pace*0.5)*4.0-1.0;
  let bend:f32=phase*14.3+advance*0.161;
  let across:f32=p.x+957.0-column*15.0-(3.67+7.61*phase+1.67*sin(bend));
  if(abs(across)>0.34){return vec3f(0.0);}
  let variability:f32=hash2(vec2f(column,pace));
  let s:f32=0.66+0.53*variability;
  let angle:f32=0.27*cos(bend)-0.118*odd+0.061*(variability-0.5);
  let foot:vec2f=vec2f(across-odd*(0.114+0.034*variability),advance-stride*(0.43+pace)-0.076*variability);
  let local:vec2f=vec2f(foot.x-foot.y*angle,foot.y+foot.x*angle)/s;
  let heel:f32=petal(local,vec2f(0.0,-0.076),vec2f(23.1,17.1));
  let arch:f32=petal(local,vec2f(0.019*odd,-0.022),vec2f(29.0,14.4));
  let pad:f32=petal(local,vec2f(0.0,0.046),vec2f(16.6,13.82));
  let toe:f32=petal(local,vec2f(-0.026*odd,0.114),vec2f(42.0,40.0));
  let pressure:f32=min(min(heel,arch),min(pad,toe));
  let weight:f32=(1.0-smoothstep(7.7,17.0,dist))*smoothstep(0.065,0.21,variability);
  let hollow:f32=1.0-smoothstep(0.19,1.12,pressure);
  let edge:f32=1.0-smoothstep(0.053,0.56,abs(pressure-1.09));
  return weight*vec3f(-local.x*2.83*hollow,-local.y*0.91*hollow,edge*0.081-hollow*0.227);
}
`

export const sandSetup=`
  let littoral:bool=id==23 && coastalSand(w);
  var strand:vec4f=vec4f(0.0);
  if(littoral){
     strand=sandState(w,dist,u.misc.w>0.8);
     color=color*strand.y*(1.0-0.108*strand.x-0.088*wet);
  }
`
export const sandRelief=`
  if(littoral){
     let damp:f32=max(0.47*wet,strand.x);
     let ripple:f32=strand.z;
     n=normalize(mix(n,normalize(v.normal.xyz),0.454*damp)+vec3f(ripple,0.0,ripple*0.425));
     env=0.023+0.245*damp;
     rough=mix(clamp(rough,0.653,0.976),0.208+0.063*strand.w,damp);
     if(dist<17.0 && w.z>745.0 && w.z<840.0 && abs(w.x)<931.0 && w.y>0.22){
       let mark:vec3f=footprints(w.xz,dist);
       n=normalize(n+vec3f(mark.x,0.0,mark.y));
       color=color*(1.0+mark.z);
       ao=ao*(1.0+min(0.0,mark.z)*0.59);
     }
  }
`
export const sandSurf=`
  if(littoral && w.y<0.53 && dist<420.0){
     let wash:vec4f=swashLayer(w.xz,dir,dist,-w.y,false,shadow);
     lit=mix(lit,wash.rgb,wash.a);
  }
`

export const waterShallows=`
  let glint:f32=pow(max(0.0,dot(u.sun.xyz,rayBounce)),365.0)*1.9;
  let body:vec3f=bayBody(depth);
  var col:vec3f=mix(body*(u.ambient.rgb+u.key.rgb*0.52),skyc,fres*0.78)+glint*u.key.rgb;
  if(depth<3.3 && dist<420.0){
     var pierLight:f32=1.0;
     if(dist<96.0 && u.view.z>0.0){
        pierLight=shadowFactor(w,vec3f(0.0,1.0,0.0),max(0.0,u.sun.y));
     }
     let wash:vec4f=swashLayer(p,dir,dist,depth,false,pierLight);
     col=mix(col,wash.rgb,wash.a);
  }
`

// Both scans keep their measured physical scale. Local UV bends and a
// narrow overlap hide the repeat and the change from dry sand to wet.
export const sandScan=`
       layer=5;period=3.94;pivot=0.381;depthScale=0.043;
       mean=vec3f(0.37,0.329,0.25);takeColour=0.18;bump=1.12;
       if(littoral){
         amount=0.605;takeColour=0.134;bump=0.86;
         depthScale=mix(0.024,0.009,strand.x);
         glossWet=max(0.764*strand.x,wet);
         if(strand.x>0.999 && available(6)){
           layer=6;period=2.0;pivot=0.496;
           mean=vec3f(0.425,0.378,0.302);
         }
       }
`
export const sandWarp=`
       if(littoral){
         let drift:vec2f=vec2f(sin(0.538*w.z+0.15*w.x),sin(0.33*w.x-0.547*w.z));
         tc=tc+0.218*drift/period;
       }
`
export const sandBlend=`
       if(littoral && strand.x>0.001 && layer==5 && available(6)){
         let rate:f32=period*0.5;
         let wetBase:vec4f=baseLayer(tc*rate,6,dx*rate,dy*rate);
         let wetMap:vec4f=detailLayer(tc*rate,6,dx*rate,dy*rate);
         base=mix(base,wetBase,strand.x);
         map=mix(map,wetMap,strand.x);
         mean=mix(mean,vec3f(0.425,0.378,0.302),strand.x);
         pivot=mix(pivot,0.496,strand.x);
       }
`
