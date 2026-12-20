Shader "Solara/Studio" {
 Properties{ _Tint("Tint",Color)=(1,1,1,1) _Meter("Meter",Float)=0 }
 SubShader{
  Pass{
   Cull Off ZTest LEqual ZWrite On
   CGPROGRAM
   #pragma target 3.0
   #pragma vertex vs
   #pragma fragment ps
   #include "UnityCG.cginc"
   struct App{float4 point:POSITION;float3 normal:NORMAL;float4 tint:COLOR;float2 surf:TEXCOORD0;};
   struct Pixel{float4 clip:SV_POSITION;float3 pos:TEXCOORD1;float3 n:TEXCOORD2;float4 tint:COLOR;float2 surf:TEXCOORD0;};
   half4 _Tint;
   float _Meter;
   Pixel vs(App i){
     Pixel o;
     o.clip=UnityObjectToClipPos(i.point);
     o.pos=mul(unity_ObjectToWorld,i.point).xyz;
     o.n=UnityObjectToWorldNormal(i.normal);
     o.surf=i.surf;
     o.tint=float4(i.tint.rgb*_Tint.rgb,i.tint.a);
     return o;
   }
   float rand2(float2 point){
      float3 a=frac(point.xyx*float3(.1031,.1027,.1099));
      a+=dot(a,a.yzx+33.33);
      return frac((a.x+a.y)*a.z);
   }
   half4 ps(Pixel i):SV_Target{
     float3 n=normalize(i.n),v=normalize(_WorldSpaceCameraPos-i.pos);
     float3 p=i.pos;
     float kind=floor(i.surf.x+.5);
     float3 base=i.tint.rgb;
     // Small directional abrasions in anodised metal and waxed walnut.
     float scratch=rand2(float2(floor(p.x*260.),floor(p.y*2750.)));
     float coat=kind==2?.85:kind==3?.94:kind==13?.53:.075;
     float matte=kind==10?.43:.15;
     float3 key=normalize(float3(-.84,.85,-.56));
     float3 accent=normalize(float3(.82,.36,.33));
     float3 bounce=float3(.28,.34,.47)+float3(.07,.08,.105)*n.y;
     float top=saturate(dot(n,key));
     float side=saturate(dot(n,accent));
     float3 lights=bounce+top*float3(1.0,.76,.53)+side*float3(.11,.38,.42);
     float3 specL=reflect(-v,n);
     float fres=pow(1.-saturate(dot(n,v)),4.);
     float3 lightBox=lerp(float3(.06,.13,.19),float3(.6,.81,1.),smoothstep(-.16,1.,specL.y));
     float window=pow(saturate(1.-abs(specL.x+.32)*.87),10.)*smoothstep(.15,.55,specL.y);
     float rim=pow(saturate(dot(n,normalize(accent+v))),10.);
     float ref=pow(saturate(dot(n,normalize(key+v))),18.+coat*84.);
     float3 lit=base*base*lights;
     lit=lerp(lit,lightBox*(.15+.74*base),coat*(.28+fres*.6));
     lit+=float3(1.,.79,.61)*(ref+window*.67)*(.11+coat*1.35);
     lit+=float3(.18,.71,.88)*(rim*.44+fres*.3)*(.26+coat*.7);
     lit*=i.surf.y*(.985+scratch*.043);
     float woodGrain=sin(480.*p.z+sin(54.*p.x+sin(12.*p.z)*2.)*1.4);
     if(kind==34){
       float mark=exp(-pow(p.x*2.85,2.)-pow(p.z*6.,2.));
       float mic=exp(-pow((p.x-.335)*10.,2.)-pow((p.z+.05)*10.,2.));
       lit*=1.-.84*mark-.55*mic;
       lit*=.92+woodGrain*.054;
     }
     if (kind==4)lit=base*base*(1.04+_Meter*.31);
     float3 color=sqrt(max(0.,lit));
     float3 glare=float3(.04,.017,.007)*pow(saturate(.6-p.x+p.y*.7),3.);
     return half4(color+glare,1.);
   }
   ENDCG
  }
 }
}

