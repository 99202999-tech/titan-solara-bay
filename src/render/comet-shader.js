// The moulded optical ribs and small reflector cells live in lamp-local UVs.
// Slot n occupies [2n,2n+1] to avoid class changes at either UV boundary.
export const cometLens=`
  if(id==36){
    // The per-instance brake byte also carries sidelights and reverse on C12.
    let bits:f32=floor(v.status.y*255.0+0.5);
    let braking:f32=bits-2.0*floor(bits*0.5);
    let dipped:f32=floor(bits*0.5)-2.0*floor(bits*0.25);
    let reverseGear:f32=floor(bits*0.25);
    let role:i32=i32(floor((uv.x+0.5)*0.5));
    let st:vec2f=vec2f(uv.x-f32(role)*2.0,uv.y);
    let at:vec2f=st-vec2f(0.5);
    let footprint:vec2f=fwidth(st);
    let weight:f32=1.0-smoothstep(0.08,0.41,max(footprint.x,footprint.y));
    let flutes:f32=0.5+0.5*cos(157.08*st.x)*(1.0-smoothstep(0.009,0.023,footprint.x));
    let teeth:f32=0.5+0.5*sin(18.84956*st.y)*(1.0-smoothstep(0.071,0.18,footprint.y));
    let scallop:f32=0.5+0.5*sin(12.56637*st.x);
    let rim:f32=smoothstep(0.36,0.499,abs(at.y));
    let cup:f32=max(0.0,1.0-2.0*length(vec2f(fract(st.x*2.0)-0.5,at.y)));
    let optic:f32=mix(0.82,0.55+0.23*flutes+0.14*teeth+0.26*cup+0.14*scallop,weight);
    let lens:f32=optic*(1.0-0.39*rim);
    color=color*lens;
    rough=0.177;
    env=0.21;
    metal=0.16;
    if(role==0){
      let glow:f32=0.012+dipped*(0.132+night*0.192)+braking*0.481;
      emit=vec3f(1.0,0.041+braking*0.047,0.017)*lens*glow;
    }
    if(role==1 || role==2){
      if((role==1 && v.status.w < -0.5) || (role==2 && v.status.w>0.5)){
        emit=vec3f(1.0,0.49,0.049)*lens*step(0.0,sin(t*8.7))*1.31;
      }
    }
    if(role==3){emit=vec3f(1.0,0.919,0.776)*lens*reverseGear*1.168;}
    if(role==4){emit=vec3f(1.0,0.675,0.328)*lens*dipped*(0.224+night*0.54);}
    if(role==5){emit=vec3f(1.0,0.056,0.019)*lens*braking*0.957;}
    if(role==6){emit=vec3f(1.0,0.791,0.498)*lens*dipped*(0.58+night*0.867);}
    if(role==7 || role==8){emit=color*dipped*night*0.3;}
    if(role==9){
      color=v.paint.rgb;
      rough=0.84;
      env=0.0;
      metal=0.0;
      emit=color*dipped*night*0.336;
    }
  }
`

// A laminated clear windshield, darker rear screen and green-tinted side
// glass. The per-vertex AO channel stores the glass transmission grade.
// Match the renderer's sRGB probe. The game blends premultiplied terms here
// and returns straight alpha to the common transparent pass.
export const cometGlass=`
  if(id==50){
    let viewDir:vec3f=normalize(v.world-u.eye.xyz);
    let nor:vec3f=normalize(v.normal.xyz);
    let cost:f32=abs(dot(nor,viewDir));
    let ray:vec3f=reflect(viewDir,nor);
    let amount:f32=0.068+0.91*pow5(1.0-cost);
    let envCol:vec3f=probeLight(v.world,ray,0.088);
    let high:f32=pow(sat(dot(ray,u.sun.xyz)),540.0);
    let density:f32=clamp(0.648-v.normal.w*0.642+0.247*square(1.0-cost),0.19,0.89);
    let tint:vec3f=v.paint.rgb*(u.ambient.rgb*0.18+vec3f(0.018,0.026,0.038));
    let coverage:f32=amount+(1.0-amount)*density;
    let value:vec3f=envCol*(amount*1.094+0.03)+high*u.key.rgb*0.31+tint*(1.0-amount)*density;
    return vec4f(value/max(0.02,coverage),coverage*v.status.z);
  }
`

