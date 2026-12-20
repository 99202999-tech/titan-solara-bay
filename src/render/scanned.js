// Calibrated against the statistics in tools/textures/photo-layers.json.
// In this shader base colours enter lighting in the game's perceptual space.
// Divide by the sRGB mean to preserve paint tint. TextureGrad shares one
// footprint across surface tiles, including the parallax-shifted sample.
export const photoLib=`
fn available(layer:i32)->bool{
  return fract(floor(u.scan.y*exp2(-f32(layer)))*0.5)>0.25;
}
fn projectUV(vv:vec3f,U:vec3f,B:vec3f)->vec2f{
  return vec2f(dot(vv,U),dot(vv,B));
}
`
export const photoShade=`
  let road:bool=id==17 || id==18;
  let terrain:bool=(id>=22 && id<=24);
  let masonry:bool=id>=26 && id<=29;
  let dressed:bool=(id==11 || id==12) && v.status.z>1.5 && dist<7.0;
  let dpx:vec3f=dpdx(w);
  let dpy:vec3f=dpdy(w);
  let dux:vec2f=dpdx(uv);
  let duy:vec2f=dpdy(uv);
  var mapped:bool=false;
  if(u.scan.x>0.0 && dist<178.0 && (road || terrain || masonry || dressed)){
     var layer:i32=0;
     var period:f32=3.0;
     var pivot:f32=0.627;
     var depthScale:f32=0.012;
     var mean:vec3f=vec3f(0.355,0.352,0.331);
     var bump:f32=0.88;
     var amount:f32=0.92;
     var takeColour:f32=0.23;
     var glossWet:f32=wet;
     if(road){
        if(available(1)){
           layer=1;period=2.1;pivot=0.424;depthScale=0.008;
           mean=vec3f(0.270,0.274,0.275);takeColour=0.13;
        }
        if(id==18){amount=0.44;takeColour=0.0;depthScale=0.0;}
     }
     if(id==26 || id==29){
        layer=3;period=1.8;pivot=0.628;depthScale=0.012;
        mean=vec3f(0.526,0.482,0.434);takeColour=0.175;
        if((id==29 || abs(n.y)<0.69) && available(4)){
          layer=4;period=2.12;pivot=0.557;depthScale=0.014;mean=vec3f(0.579,0.517,0.454);
        }
     }
     if(id==22){
        layer=7;period=2.51;pivot=0.344;depthScale=0.018;
        mean=vec3f(0.431,0.378,0.243);takeColour=0.125;bump=1.28;
     }
     if(id==23){
        layer=5;period=3.94;pivot=0.381;depthScale=0.043;
        mean=vec3f(0.37,0.329,0.25);takeColour=0.18;bump=1.12;
        if(w.y<0.92+grain(w.xz*0.024).g*0.28 && available(6)){
          layer=6;period=2.0;pivot=0.496;depthScale=0.009;
          mean=vec3f(0.425,0.378,0.302);glossWet=max(0.71,wet);env=0.19;
          color=color*0.83;
        }
     }
     if(id==24){
       layer=8;period=19.3;pivot=0.559;depthScale=0.128;
       mean=vec3f(0.431,0.363,0.205);bump=1.28;takeColour=0.124;
     }
     if(id==27){
        layer=9;period=1.9981;pivot=0.347;depthScale=0.004;
        mean=vec3f(0.843,0.827,0.814);takeColour=0.036;
     }
     if(id==28){
        layer=10;period=1.44;pivot=0.431;depthScale=0.025;
        mean=vec3f(0.522,0.418,0.332);takeColour=0.25;
     }
     if(dressed){
       layer=11;period=0.1;pivot=0.354;depthScale=0.0;
       mean=vec3f(0.311,0.451,0.563);takeColour=0.0;amount=0.84;bump=0.74;glossWet=0.0;
       if(id==12){layer=12;period=0.4;pivot=0.316;mean=vec3f(0.494,0.33,0.234);}
     }
     if(available(layer)){
       mapped=true;
       var U:vec3f=vec3f(1.0,0.0,0.0);
       var B:vec3f=vec3f(0.0,0.0,1.0);
       if(abs(n.y)<0.61){
         B=vec3f(0.0,-1.0,0.0);
         if(abs(n.x)>abs(n.z)){U=vec3f(0.0,0.0,1.0);}
       }
       var tc:vec2f=projectUV(w,U,B)/period;
       var dx:vec2f=projectUV(dpx,U,B)/period;
       var dy:vec2f=projectUV(dpy,U,B)/period;
       if(dressed){
         // Cotangent frame from local, deforming garment UVs. Mirrored
         // panels retain the correct handedness without a per-vertex tangent.
         let pY:vec3f=cross(dpy,n);
         let pX:vec3f=cross(n,dpx);
         let tx:vec3f=pY*dux.x+pX*duy.x;
         let ty:vec3f=pY*dux.y+pX*duy.y;
         let coeff:f32=1.0/sqrt(max(0.000000000000001,max(dot(tx,tx),dot(ty,ty))));
         U=tx*coeff;B=ty*coeff;
         tc=uv/period;dx=dux/period;dy=duy/period;
       }
       var base:vec4f=baseLayer(tc,layer,dx,dy);
       let relief:f32=u.surface.y;
       let incidence:f32=max(0.2,abs(dot(n,dir)));
       if(depthScale>0.0 && dist<19.0 && relief>0.68){
         let ray:vec2f=projectUV(dir,U,B)*(relief*depthScale/(period*incidence))*(1.0-smoothstep(7.0,19.0,dist));
         let pos0:vec2f=tc;
         tc=pos0-ray*(base.a-pivot);
         base=baseLayer(tc,layer,dx,dy);
         if(u.scan.z>1.5 && dist<6.0){
            tc=mix(tc,pos0-ray*(base.a-pivot),0.66);
            base=baseLayer(tc,layer,dx,dy);
         }
       }
       var map:vec4f=detailLayer(tc,layer,dx,dy);
       if(road && layer==1 && available(0) && dist<72.0){
          // Blend cracked aggregate into a continuous asphalt base. A smooth
          // patch mask and a bent diagonal axis break up the source's 3m seam.
          let grade:f32=grain(w.xz*0.0026+vec2f(0.44,0.913)).g;
          let stain:f32=grain(w.zx*0.013+vec2f(0.11,0.74)).b;
          let age:f32=(0.105+0.895*smoothstep(0.416,0.633,grade*0.64+stain*0.36))*(1.0-smoothstep(36.0,72.0,dist));
          let a:vec3f=vec3f(0.8584,0.0,0.5130);
          let b:vec3f=vec3f(-0.5130,0.0,0.8584);
          let twist:vec2f=vec2f(sin(w.z*0.811+w.x*0.15),cos(w.x*0.726+w.z*0.13))*0.047;
          let cracks:vec2f=projectUV(w,a,b)/4.21+twist;
          let gx:vec2f=projectUV(dpx,a,b)/4.21;
          let gy:vec2f=projectUV(dpy,a,b)/4.21;
          let grunge:vec4f=baseLayer(cracks,0,gx,gy);
          let crackedMap:vec4f=detailLayer(cracks,0,gx,gy);
          let faded:vec3f=grunge.rgb*vec3f(0.76,0.78,0.83);
          let pn:vec2f=crackedMap.rg-vec2f(0.5);
          let tilted:vec2f=vec2f(pn.x*a.x-pn.y*b.x,-pn.x*a.z+pn.y*b.z)+vec2f(0.5);
          base=mix(base,vec4f(faded,grunge.a-0.203),age*0.903);
          map=mix(map,vec4f(tilted,crackedMap.ba),age);
       }
       let slope:vec2f=map.rg*2.0-vec2f(1.0);
       let z:f32=sqrt(max(0.045,1.0-dot(slope,slope)));
       let deviation:vec3f=U*slope.x-B*slope.y;
       let fade:f32=1.0-smoothstep(88.0,178.0,dist);
       let albedo:vec3f=clamp(base.rgb/mean,vec3f(0.21),vec3f(2.07));
       var dye:vec3f=mix(color,mean,takeColour);
       if(dressed){dye=color;}
       color=mix(color,albedo*dye,amount*fade);
       // Broad traffic wear and aggregate use separate physical repeats.
       if(road && available(2)){
         let wearMap:vec4f=baseLayer(w.xz/30.0,2,dpx.xz/30.0,dpy.xz/30.0);
         let wear:f32=clamp(lum(wearMap.rgb)*2.57,0.49,1.43);
         color=color*(1.0+(wear-1.0)*0.72*fade);
       }
       if(id==18 && dist<39.0){
         let chip:f32=grain(w.xz*0.43).r*0.48+base.a*0.52;
         color=mix(color,base.rgb,0.672*(1.0-smoothstep(0.251,0.417,chip))*(1.0-smoothstep(20.0,39.0,dist)));
       }
       n=normalize(n*z+(deviation-n*dot(n,deviation))*bump*relief*fade);
       ao=ao*mix(1.0,map.b,fade*amount*0.452);
       let localWet:f32=glossWet*(1.0+0.38*(pivot-base.a));
       rough=clamp(mix(rough,map.a*(1.0-0.733*localWet),amount*fade),0.11,1.0);
     }
  }
`

