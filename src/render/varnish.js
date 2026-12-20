// Two-layer lacquer for painted vehicle panels. Inputs are in the display-
// referred units of the original engine. Approximate linear-light energy
// for the base and clear resin, then return to the shared film curve.
export const varnish=`
  if(id==1 && dist<82.0 && u.misc.w<0.8){
    let chip:f32=clamp(v.status.x,0.0,1.0);
    let coat:f32=(1.0-smoothstep(52.0,82.0,dist))*(1.0-chip*0.69);
    let edge:f32=1.0-cosV;
    let eyeF:f32=0.042+0.93*pow5(edge);
    let f:f32=sat(eyeF+wet*0.046);
    let roof:f32=smoothstep(-0.54,0.77,n.y);
    let dark:f32=0.25+0.75*smoothstep(-0.55,0.31,n.y);
    let finish:f32=0.82+0.18*roof;
    let pig:vec3f=pow(max(color,vec3f(0.0)),vec3f(1.11));
    let scatter:f32=(0.76+0.29*pow(cosV,0.59))*dark*finish;
    let paintBody:vec3f=pig*max(lighting*scatter,vec3f(0.0));
    // A flake belongs to a panel in local coordinates. Fade its normal
    // variation once a pixel covers more than one 1.4 mm grain.
    var fleck:f32=0.0;
    if(dist<14.0){
       let foot:f32=max(length(dpdx(uv)),length(dpdy(uv)));
       let sparkle:f32=1.0-smoothstep(0.0007,0.006,foot);
       let seed:f32=hash2(floor(uv*702.0));
       fleck=(seed-0.5)*sparkle*max(0.0,cosL)*shadow;
    }
    let skyMask:f32=smoothstep(-0.096,0.028,refl.y);
    let solar:f32=sat(dot(refl,lightDir));
    let broad:f32=pow(solar,37.0);
    let horizon:f32=pow(max(0.0,1.0-abs(refl.y)*3.15),3.0)*skyMask;
    let irradiance:vec3f=skyCol*(0.39+0.87*skyMask+0.56*horizon);
    let lightShape:vec3f=irradiance*(1.0+0.19*wet);
    let enamel:vec3f=paintBody*(1.0+fleck*0.22)+pig*direct*(0.236*broad+0.16*max(0.0,fleck));
    let coatEnergy:vec3f=sqrt(max(enamel*enamel*(1.0-f)+lightShape*lightShape*f,vec3f(0.0)));
    let sunSpec:f32=pow(solar,812.0)*2.71+0.28*pow(solar,112.0);
    let sunPeaks:vec3f=direct*sunSpec*smoothstep(0.0,0.12,cosL);
    let fleckLight:vec3f=direct*min(spec,vec3f(1.36))*(0.61+fleck);
    lit=mix(lit,coatEnergy+sunPeaks+fleckLight,coat);
  }
`

