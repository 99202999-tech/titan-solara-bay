// Undo the radius weighting applied to angular fan UVs at each vertex.
// Every other leaf type lies to the right of u=.5 and uses affine UVs.
export const palmDecode=`
fn leafUV(st:vec2f) -> vec2f {
  if(st.x>=0.5){return st;}
  let radial:f32=0.958125/max(0.020625,fract(st.y*4.0)-0.010625);
  return vec2f(clamp(0.25+(st.x-0.25)*radial,0.0078125,0.4921875),st.y);
}
`
// A curved leaf has a full tangent frame. Derive it once from the same
// gradients used to select the mip. Their determinant accounts for mirrored
// UVs and keeps backlit leaves from acquiring an inverted wax pattern.
export const palmMaterial=`
  }else if(id==34 || id==35){
    let leaf:bool=id==34;
    let palmSize:f32=clamp(u.scan.w,512.0,2048.0);
    var st:vec2f=uv;
    if(leaf){st=leafUV(uv);}
    var dx:vec2f=dpdx(st);
    var dy:vec2f=dpdy(st);
    if(!leaf){
       var repeatScale:f32=0.46875;
       var corner:vec2f=vec2f(0.015625,0.515625);
       if(uv.x>3.0){
          repeatScale=0.234375;
          corner=vec2f(0.7578125,0.5078125);
       }
       st=corner+fract(uv)*repeatScale;
       dx=dx*repeatScale;dy=dy*repeatScale;
    }
    let dpX:vec3f=dpdx(w);
    let dpY:vec3f=dpdy(w);
    let det:f32=dx.x*dy.y-dy.x*dx.y;
    // Use the area of the projected footprint. Limit anisotropy at oblique
    // angles so thin silhouettes retain detail without flickering.
    let footprint:f32=max(abs(det),0.092*max(dot(dx,dx),dot(dy,dy)));
    let level:f32=clamp(log2(palmSize*sqrt(max(footprint,0.00000000001)))-0.58,0.0,log2(palmSize)-6.0);
    let pigment:vec4f=palmRead(st,level);
    if(leaf && pigment.a<0.513-0.081*smoothstep(29.0,102.0,dist)){discard;}
    color=color*pigment.rgb;
    rough=0.82;

    if(u.scan.w>768.0 && u.surface.y>0.0 && dist<49.0){
       let du:vec3f=dpX*dy.y-dpY*dx.y;
       let dv:vec3f=dpY*dx.x-dpX*dy.x;
       let tangentU:vec3f=du*(sign(det)/max(length(du),0.000000001));
       let tangentV:vec3f=dv*(sign(det)/max(length(dv),0.000000001));
       let groove:vec4f=palmDetail(st,level);
       let scale:f32=u.surface.y*(1.0-smoothstep(18.0,49.0,dist));
       let tilt:vec2f=(groove.rg*2.0-vec2f(1.0))*scale;
       let deviation:vec3f=tangentU*tilt.x+tangentV*tilt.y;
       n=normalize(n+(deviation-n*dot(deviation,n)));
       ao=ao*mix(1.0,groove.b,min(1.0,scale));
       rough=mix(rough,groove.a,min(1.0,scale));
    }
    if(dist<49.0 && u.scan.w>768.0){rough=clamp(rough*(1.0-0.21*wet),0.394,0.96);}
    if(leaf){
       emit=color*u.ambient.rgb*0.237*ao;
    }
`
export const palmLight=`
  if(id==34){
     let reverseLight:f32=max(0.0,-dot(n,lightDir));
     let scatter:vec3f=direct*(0.057+0.267*reverseLight)+u.key.rgb*ao*(0.035+0.068*reverseLight);
     lighting=lighting+scatter*vec3f(1.157,1.09,0.741);
  }
`
export const palmShadow=`
  if(v.mask.z>0.5){
     let palmSize:f32=clamp(u.scan.w,512.0,2048.0);
     let level:f32=clamp(log2(u.key.w*palmSize*0.145),0.0,log2(palmSize)-6.0);
     if(maskRead(leafUV(v.mask.xy),level).a<0.438){discard;}
  }
`
