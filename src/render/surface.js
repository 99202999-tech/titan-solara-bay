// Parameters are shared by the WGSL shader and the GLSL ES translation.
// The two packed material atlases store tangent normal U/V, pigment/height,
// and roughness. The UV clamp and explicit LOD avoid quadrant bleed.
export const detailLib=`
fn detailRead(ground:bool,offset:vec2f,coords:vec2f,level:f32) -> vec4f {
  let gap:f32=min(0.13,1.52*exp2(level)/u.surface.x);
  let loc:vec2f=offset+clamp(fract(coords)*0.5,vec2f(gap),vec2f(0.5-gap));
  if(ground){return groundRead(loc,level);}
  return wallRead(loc,level);
}
`
export const normalMapping=`
  if(u.surface.x>0.0 && dist<130.0 && (id==17 || (id>=22 && id<=24) || (id>=26 && id<=29))){
     var axisU:vec3f=vec3f(1.0,0.0,0.0);
     var axisV:vec3f=vec3f(0.0,0.0,1.0);
     if(abs(n.y)<0.58){
        axisV=vec3f(0.0,-1.0,0.0);
        if(abs(n.x)>abs(n.z)){axisU=vec3f(0.0,0.0,1.0);}
     }
     var period:f32=4.0;
     var quadrant:vec2f=vec2f(0.0);
     let ground:bool=id==17 || id==22 || id==23 || id==26;
     if(id==17){period=6.0;}
     if(id==23){quadrant=vec2f(0.5,0.0);}
     if(id==22 || id==27){quadrant=vec2f(0.0,0.5);}
     if(id==22){period=3.0;}
     if(id==26 || id==29){quadrant=vec2f(0.5);}
     if(id==24){period=10.0;}
     if(id==28){quadrant=vec2f(0.5,0.0);period=3.0;}
     let tc:vec2f=vec2f(dot(w,axisU),dot(w,axisV))/period;
     let incline:f32=max(0.145,abs(dot(n,dir)));
     let footprint:f32=u.surface.x*0.56*dist/(incline*period*u.view.y);
     let level:f32=clamp(log2(footprint)-0.62,0.0,log2(u.surface.x)-4.1);
     var texel:vec4f=detailRead(ground,quadrant,tc,level);
     let amount:f32=u.surface.y*(1.0-smoothstep(28.0,129.0,dist));
     if(amount>0.78 && dist<24.0 && id!=17){
        let shift:vec2f=vec2f(dot(dir,axisU),dot(dir,axisV))*(texel.b-0.5)*(0.033/period)*amount/incline;
        texel=detailRead(ground,quadrant,tc-shift,level);
     }
     let slope:vec2f=(texel.rg-vec2f(0.502))*2.0;
     let deviation:vec3f=axisU*slope.x+axisV*slope.y;
     let bump:f32=amount*(0.39+0.38*incline);
     n=normalize(n+(deviation-n*dot(deviation,n))*bump);
     let h:f32=texel.b-0.5;
     color=color*max(0.48,1.0+h*amount*1.49);
     rough=clamp(mix(rough,texel.a*(1.0-0.66*wet),min(1.0,amount)),0.13,1.0);
     ao=ao*(1.0+min(0.0,h)*0.44*amount);
  }
`

// World-space sky layers. The ray advances through the cloud slab from base
// to top and integrates optical depth, approximating light from the sun.
export const clouds=`
    if(u.surface.z>1.5 && ray.y>0.014){
      var transmission:f32=1.0;
      var scattered:vec3f=vec3f(0.0);
      var count:i32=7;
      if(u.surface.z>2.5){count=13;}
      let stride:f32=1.0/f32(count);
      let cover:f32=0.566-0.245*u.weather.y;
      let jitter:f32=0.27+0.36*hash2(floor(v.coord*u.view.xy));
      let sunward:f32=pow(max(0.0,cosSun),5.0);
      for(var i:i32=0;i<13;i=i+1){
        if(i>=count || transmission<0.015){break;}
        let h:f32=(f32(i)+jitter)*stride;
        let f:f32=0.465+0.128*h;
        let uv:vec2f=(ray.xz/(ray.y+0.105))*f*vec2f(0.176,0.31)+u.eye.xz*0.000079+wind;
        let coeff:f32=abs(0.49-h);
        let large:f32=grain(uv+vec2f(h*0.006)).g;
        let curl:vec2f=grain(uv*1.72+vec2f(0.22,0.73)).gb-vec2f(0.5);
        let small:vec2f=grain(uv*3.1+curl*0.046+vec2f(-h*0.015,h*0.008)).gb;
        let density:f32=smoothstep(cover+0.16*coeff,cover+0.135+coeff*0.244,large*0.66+small.x*0.24+small.y*0.1);
        let shadow:f32=grain(uv+u.sun.xz*0.014).g;
        let visibility:f32=clamp(0.57+h*0.69-0.45*density+(large-shadow)*3.2,0.04,1.0);
        let direct:vec3f=u.sky.rgb*(0.93+sunward*0.16)+u.key.rgb*sunward*(0.46-density*0.39);
        let indirect:vec3f=mix(u.ambient.rgb,u.fog.rgb,0.24)*(0.69-0.21*u.weather.x);
        let light:vec3f=mix(indirect,direct,visibility);
        let extinction:f32=1.0-exp(-stride*density*5.2);
        scattered=scattered+transmission*extinction*light;
        transmission=transmission*(1.0-extinction);
      }
      col=mix(col,col*transmission+scattered,smoothstep(0.014,0.155,ray.y));
    }else if(u.surface.z>0.5){
`
export const windows=`
    let paneLocal:vec2f=fract(uv+vec2f(0.0,dir.y*0.016));
    let frameEdge:f32=min(frame.x,frame.y);
    let bevel:f32=(1.0-smoothstep(0.017,0.036,frameEdge))*smoothstep(0.006,0.014,frameEdge);
    let blinds:f32=smoothstep(0.3,0.31,variation)*(1.0-smoothstep(0.4*variation,0.43*variation,paneLocal.y));
    let transom:f32=(1.0-smoothstep(0.009,0.019,abs(paneLocal.x-0.5)))*(1.0-smoothstep(75.0,160.0,dist));
    let blindEdge:f32=0.74+0.25*smoothstep(0.1,0.8,fract(paneLocal.y*19.0));
    let reflectedSky:f32=sat(-dir.y*0.9+0.39+0.07*variation);
    let room:vec3f=mix(vec3f(0.033,0.093,0.155),vec3f(0.324,0.56,0.75),reflectedSky);
    var paneCol:vec3f=room*(0.72+0.42*variation)+color*0.061;
    paneCol=mix(paneCol,vec3f(0.67,0.62,0.58)*blindEdge,blinds*0.52*(1.0-farMix));
    paneCol=paneCol*(1.0-0.63*transom);
    if(id==19){color=color*(0.55+bevel*0.68);}
    color=mix(color,paneCol,windowMask);
    env=windowMask*reflectivity*(1.0-transom);
    rough=0.78-windowMask*0.588;
    let warmth:vec3f=mix(vec3f(0.4,0.81,1.0),vec3f(1.0,0.656,0.271),fract(variation*26.32));
    let paneShade:f32=step(0.82,variation)*smoothstep(0.48,0.51,cell.x);
    emit=warmth*(light*1.28*night*windowMask*(0.58+0.31*(1.0-cell.y))*(1.0-0.71*paneShade)*(1.0-0.43*blinds)*(1.0-transom));
`
export const bounceLight=`
  if(u.surface.w>0.0){
    // Hemisphere irradiance + broad warm bounce from the ground, attenuated
    // under ledges by the facade vertex AO and the sun visibility.
    let up:f32=n.y*0.5+0.5;
    let reflected:vec3f=mix(vec3f(0.65,0.443,0.29),u.horizon.rgb,up);
    let back:f32=0.55+0.45*max(0.0,-dot(n,lightDir));
    let ambient:vec3f=(u.ambient.rgb*(0.42+0.54*up)+reflected*back*(0.12+0.14*u.sun.w))*ao;
    lighting=mix(lighting,ambient+cosL*direct,u.surface.w);
    if(id==16){lighting=lighting+u.key.rgb*0.22*(1.0-cosL)*shadow;}
    if(id==1 || id==13){lighting=lighting+u.horizon.rgb*(0.085+0.08*u.sun.w);}
  }
  if(dist<145.0 && night>0.05 && w.y<13.0 && w.x> -968.0 && w.x<968.0 && w.z> -849.0 && w.z<733.0){
    let lane:vec2f=abs(fract(w.xz/120.0+vec2f(0.5))-vec2f(0.5))*120.0;
    let border:f32=min(lane.x,lane.y);
    let puddle:f32=(1.0-smoothstep(1.0,17.0,abs(border-8.5)))*(1.0-smoothstep(5.2,13.0,w.y));
    let signHue:f32=grain(w.xz*0.0014).g;
    let hue:vec3f=mix(vec3f(0.08,0.45,0.82),vec3f(0.97,0.286,0.117),smoothstep(0.38,0.62,signHue));
    lighting=lighting+hue*puddle*night*(0.18+0.21*wet);
  }
`
export const wetReflections=`
  if(u.envFx.x>0.0 && u.weather.x>0.06 && depth<0.9999){
    let mask:f32=1.0-wetRead(uv);
    if(mask>0.05){
      let point:vec4f=u.inv*vec4f(uv*2.0-vec2f(1.0),depth*2.0-1.0,1.0);
      let surface:vec3f=point.xyz/point.w;
      let incoming:vec3f=normalize(surface-u.eye.xyz);
      let jitter:f32=hash2(floor(uv*u.view.xy));
      let ripple:f32=sin(surface.x*5.31+sin(38.45*surface.z))*0.009;
      let mirrorDir:vec3f=reflect(incoming,normalize(vec3f(ripple,1.0,ripple*0.52)));
      var stepLen:f32=0.36+jitter*0.25;
      let z0:f32=length(surface-u.eye.xyz);
      var reach:f32=0.12;
      for(var i:i32=0;i<24;i=i+1){
        reach=reach+stepLen;
        stepLen=stepLen*1.155;
        let x:vec4f=u.vp*vec4f(surface+vec3f(0.0,0.07,0.0)+mirrorDir*reach,1.0);
        let sampleAt:vec2f=x.xy/x.w*0.5+vec2f(0.5);
        let edge:f32=max(abs(sampleAt.x-0.5),abs(sampleAt.y-0.5));
        if(edge>=0.496 || x.w<=0.05 || i>9+i32(u.envFx.x*17.0)){break;}
        let hitDepth:f32=depthRead(sampleAt);
        let dz:f32=x.w-u.misc.x/(1.0-hitDepth+u.misc.x/(u.params.x*1.48));
        if(dz>0.015 && dz<stepLen*3.1+0.44){
           let fade:f32=(1.0-smoothstep(0.39,0.494,edge))*(1.0-smoothstep(14.0,85.0,z0));
           let fr:f32=clamp(0.39+pow5(1.0-abs(incoming.y)),0.0,1.0);
           let behind:vec3f=sceneRead(sampleAt);
           col=mix(col,behind,fade*mask*fr*u.weather.x*u.envFx.x*0.93);
           break;
        }
      }
    }
  }
`
export const depthOfField=`
  if(u.envFx.y>0.0){
    let z:f32=u.misc.x/max(0.000001,1.0-depth);
    let focus:f32=u.misc.z;
    let coc:f32=min(1.0,abs(1.0-focus/z)*0.84);
    let blurR:f32=smoothstep(0.35,1.0,coc)*u.envFx.y*u.view.y*0.008;
    if(blurR>0.35){
      var taps:vec3f=col;
      var count:f32=1.0;
      for(var i:i32=0;i<10;i=i+1){
         let phi:f32=f32(i)*2.39996;
         let q:vec2f=uv+vec2f(cos(phi),sin(phi))*sqrt((f32(i)+0.5)*0.1)*blurR*px;
         let other:f32=u.misc.x/max(0.000001,1.0-depthRead(q));
         let k:f32=smoothstep(0.1,0.73,other/z);
         taps=taps+sceneRead(q)*k;count=count+k;
      }
      col=taps/count;
    }
  }
`
export const shafts=`
  if(u.envFx.z>0.0 && u.sun.w>0.1 && u.weather.y<0.79){
    let sun:vec4f=u.vp*vec4f(u.eye.xyz+u.sun.xyz*500.0,1.0);
    if(sun.w>50.0){
      let lightUV:vec2f=sun.xy/sun.w*0.5+vec2f(0.5);
      let delta:vec2f=lightUV-uv;
      let radius:f32=length(delta);
      if(radius<0.83){
        var visibility:f32=0.0;
        var weight:f32=1.0;
        let start:f32=hash2(floor(uv*u.view.xy));
        for(var i:i32=0;i<14;i=i+1){
          let q:vec2f=uv+delta*(f32(i)+start)*0.066;
          if(min(q.x,q.y)<0.0 || max(q.x,q.y)>1.0){break;}
          visibility=visibility+step(0.999995,depthRead(q))*weight;
          weight=weight*0.934;
        }
        let energy:f32=visibility*0.071*(1.0-smoothstep(0.02,0.78,radius));
        col=col+energy*u.key.rgb*u.envFx.z*(0.45+0.37*(1.0-u.sun.y));
      }
    }
  }
`
export const filmic=`
  if(u.envFx.w>0.5){
    // Soft shoulder in scene-referred space, followed by a gentle toe.
    let x:vec3f=max(col,vec3f(0.0))*1.085;
    let knee:vec3f=max(x-vec3f(0.663),vec3f(0.0));
    let compressed:vec3f=min(x,vec3f(0.663))+knee/(vec3f(1.0)+knee*2.92);
    col=compressed*(vec3f(1.0)-vec3f(0.085)*exp(-x*5.6));
    col=mix(col,col*vec3f(1.032,1.002,0.974),smoothstep(0.27,0.88,lum(col)));
  }
`
