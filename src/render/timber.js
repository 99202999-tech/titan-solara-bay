// Plank UVs are measured along and across the actual boards. Narrow fibres
// fade out in footprint space so they don't sparkle under a moving camera.
export const timber=`
  if(id==51){
     rough=0.68-0.418*wet;
     env=0.037+0.163*wet;
     if(dist<72.0){
        let spread:f32=max(fwidth(uv.y),0.00005);
        let wide:vec3f=grain(uv*vec2f(0.096,0.565));
        let offset:f32=0.019*(wide.g-0.5)+0.014*sin(3.7*uv.x+wide.b*3.1+uv.y);
        let curve:f32=uv.y+offset;
        let bands:vec3f=grain(vec2f(uv.x*0.326,curve*2.39));
        let contrast:f32=1.0-smoothstep(0.006,0.028,spread);
        let growth:f32=sin(387.0*curve+10.1*bands.g+wide.x*5.2);
        let pore:f32=(bands.r-0.5)*contrast;
        let patina:f32=(0.43*(wide.g-0.5)+0.37*(bands.b-0.5)+0.155*pore+0.041*growth*contrast);
        let age:f32=1.0-smoothstep(25.0,72.0,dist);
        color=color*(1.0+patina*age-0.169*wet);
        color=mix(color,vec3f(0.79,0.728,0.66),max(0.0,wide.x-0.62)*0.43*age*(1.0-wet));
        rough=clamp(rough+patina*0.076*age,0.125,0.97);
        if(contrast>0.0 && u.surface.y>0.0){
           let du:vec2f=dpdx(uv);
           let dv:vec2f=dpdy(uv);
           let B:vec3f=dpdy(w)*du.x-dpdx(w)*dv.x;
           let det:f32=du.x*dv.y-du.y*dv.x;
           let relief:f32=(0.053*growth+0.17*(bands.g-0.5))*contrast*u.surface.y;
           n=normalize(n+B*(sign(det)*relief/max(length(B),0.0000001)));
        }
     }
  }
`

