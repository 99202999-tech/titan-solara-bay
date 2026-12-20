#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 p;
in vec3 n;
in vec2 uv;
in vec4 extra;
in vec3 tint;
flat in int kind;
uniform sampler2D pigment;
uniform sampler2D surface;
uniform sampler2DShadow shadow;
uniform mat4 lightVP;
uniform vec3 eye;
uniform vec2 target;
uniform vec3 key;
uniform vec3 sunColor;
uniform float gain;
uniform float t;
uniform float test;
uniform float normalScale;
out vec4 outputColor;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float bell(float d){return exp(-d*d);}
vec3 decode(vec3 c){return pow(max(c,vec3(0)),vec3(2.2));}
vec3 display(vec3 c){
    c=max(c*gain,vec3(.00002));
    c=(c*(c*1.78+.29))/(c*(c*1.67+.94)+.16);
    return pow(c,vec3(.45455));
}
float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float shadowing(vec3 N){
    vec4 s=lightVP*vec4(p+N*(.15+.16*(1.-sat(dot(N,key))))+key*.55,1.);
    vec3 q=s.xyz*.5+.5;
    // A broad key reduces harsh frame and beard shadows on nearby skin.
    float sum=texture(shadow,q)*1.5;
    const vec2 taps[12]=vec2[](vec2(-.312,.17),vec2(.07,-.38),vec2(.28,.31),vec2(-.456,-.24),
      vec2(.554,-.119),vec2(-.167,.626),vec2(-.167,-.74),vec2(.657,.461),
      vec2(-.84,.182),vec2(.553,-.76),vec2(-.616,.731),vec2(-.58,-.773));
    float spread=kind==0?4.7:2.55;
    for(int j=0;j<12;j++){
        vec2 shift=taps[j]*(spread/1024.);
        sum+=texture(shadow,q+vec3(shift,-.00082*length(taps[j])));
    }
    return sum*(1./13.5);
}
vec3 perturb(vec3 N,vec2 value) {
    vec3 x=dFdx(p),y=dFdy(p);
    vec2 a=dFdx(uv),b=dFdy(uv);
    vec3 c=cross(y,N),d=cross(N,x);
    vec3 T=c*a.x+d*b.x,B=c*a.y+d*b.y;
    float inv=inversesqrt(max(1.e-13,max(dot(T,T),dot(B,B))));
    return normalize(N*sqrt(max(.025,1.-dot(value,value)))+inv*(T*value.x+B*value.y));
}
// GGX with geometric attenuation and softened emitter.
float lobe(vec3 N,vec3 V,vec3 L,float roughness,float F0){
    vec3 H=normalize(V+L);
    float nl=max(.0,dot(N,L)),nv=max(.08,dot(N,V)),nh=sat(dot(N,H)),vh=sat(dot(V,H));
    float a=roughness*roughness,aa=sq(a);
    float D=aa/(3.14159265*sq(nh*nh*(aa-1.)+1.));
    float k=(roughness+1.)*(roughness+1.)*.125;
    float G=1./max(.014,(nv*(1.-k)+k)*(nl*(1.-k)+k));
    float F=F0+(1.-F0)*pow(1.-vh,5.);
    return .25*D*G*F*nl;
}
vec3 eyeLayer(vec3 N,vec3 V,float visibility){
    // Gaze direction, not a texture sliding over a flat eyelid.
    vec3 D=normalize(vec3(target.x-.026*extra.w,target.y,-1.));
    vec3 R=normalize(cross(D,vec3(0,1,0))),U=cross(R,D);
    vec3 G=normalize(extra.xyz);
    vec2 a=vec2(dot(G,R),dot(G,U))*vec2(16.18,14.44);
    float r=length(a)/6.03,q=atan(a.y,a.x);
    float edge=smoothstep(.934,1.035,r);
    float f=noise(vec2(35.*q,2.1*r))*.47+noise(vec2(q*21.+r*1.8,r*3.1))*.34+.19*noise(vec2(76.*q,1.11*r));
    float limbal=1.-.72*smoothstep(.78,.97,r);
    vec3 iris=mix(vec3(.177,.159,.124),vec3(.319,.301,.196),sat(.23+f))*limbal;
    iris*=.55+f*.79-.19*a.y*.153;
    iris+=vec3(.143,.064,.023)*bell((r-.55-.07*f)/.109);
    iris=mix(vec3(.032,.025,.023),iris*tint,smoothstep(.359,.438,r));
    float redness=smoothstep(5.2,14.,abs(a.x));
    float vein=smoothstep(.892,.961,noise(vec2(a.x*.72,a.y*3.13+sin(1.37*a.x))))*redness;
    vec3 sclera=mix(vec3(.702,.687,.641),vec3(.567,.337,.343),redness*.65+vein*.62);
    float corner=smoothstep(.377,.889,abs(G.x));
    vec3 C=decode(mix(iris,sclera,edge));
    float ao=(1.-corner*.74)*(1.-.62*smoothstep(-1.6,3.8,a.y))*(.61+.39*visibility);
    float light=sat(.5+.5*dot(N,key));
    vec3 result=C*(vec3(.379,.409,.473)+sunColor*light*(.32+.59*visibility))*ao;
    // The global catchlight rolls over the convex lens with the viewer.
    vec3 lens=normalize(N+.116*D*(1.-edge));
    vec3 Rf=reflect(-V,lens);
    vec3 lamp=normalize(key+vec3(-.06,-.164,-.23));
    result+=sunColor*pow(sat(dot(Rf,lamp)),231.)*2.7;
    result+=vec3(.94,.938,.961)*pow(sat(dot(Rf,normalize(vec3(-.39,.214,-1)))),331.);
    result+=vec3(.31,.38,.42)*pow(sat(dot(Rf,normalize(vec3(.31,-.245,-1)))),387.);
    result+=vec3(.032,.038,.061)*smoothstep(.0,.5,Rf.y)*ao;
    return result;
}
void main(){
    vec3 N=normalize(n),V=normalize(eye-p);
    float vis=shadowing(N);
    vec3 rim=normalize(vec3(.677,.406,.696));
    vec3 blue=vec3(.613,.748,.901);
    vec3 base=decode(tint);
    float ao=1.,rough=.59,thin=.0,metal=0.,F0=.036,wa=.06;
    if(kind==0){
        vec4 c=texture(pigment,uv),d=texture(surface,uv);
        base=decode(c.rgb*vec3(.904,.986,1.085));
        base=mix(base,vec3(.149,.124,.103)*(.612+.824*noise((p.xy+p.zz*vec2(.411,.277))*1.91)),extra.x*.961);
        rough=d.b;thin=d.a;ao=c.a;
        base=mix(base,decode(tint),extra.y);
        ao=mix(ao,extra.z,extra.y);
        rough=mix(rough,.61,extra.y);
        vec2 xy=(d.rg*2.-1.)*normalScale*(1.-extra.y);
        N=perturb(N,xy);
        wa=.249;
        F0=.031;
    }else if(kind==1){
        outputColor=vec4(display(eyeLayer(N,V,vis)),1.);
        return;
    }else if(kind==3||kind==4){
        bool teeth=kind==3;
        float age=extra.x;
        ao=teeth?.598-.239*age:.47;
        rough=.42;
        thin=teeth?.148:.29;
        F0=.023;
    }else if(kind==5){
        metal=.829;rough=.277;F0=.54;
    }else if(kind==6){
        rough=.795;
        base*=.98+.09*noise(p.xy*1.71)+.038*sin(p.x*6.92)*sin(p.y*6.92);
    }else if(kind==7){
        float f=pow(sat(1.-abs(dot(N,V))),3.);
        vec3 reflection=reflect(-V,N);
        float catchlight=pow(sat(dot(reflection,key)),54.);
        outputColor=vec4(display(vec3(.09,.17,.267)+vec3(.25,.32,.418)*reflection.y+sunColor*catchlight),.078+.29*f+.347*catchlight);
        return;
    }else if(kind==8||kind==2){
        rough=.684;F0=.016;
        ao=extra.x;
        wa=.269;
        if(!gl_FrontFacing&&dot(N,V)<0.)N=-N;
    }else if(kind==9 && extra.x>.0){
        rough=clamp(extra.x,.3,.89);
        metal=sat(extra.y);
        F0=.035+.02*extra.z;
        // Anchoring the fibres to the model keeps them stable on a nod.
        // Fade the twill weave before the thread period leaves the pixel grid.
        vec2 st=p.xy+vec2(.72,-.44)*p.z;
        float width=length(fwidth(st));
        float fade=1.-smoothstep(.19,.68,width);
        float slub=noise(st*1.9)-.5;
        float twill=sin(st.x*8.6+st.y*2.35)*sin(st.y*9.1-st.x*1.18);
        base*=1.+(.016+.115*extra.w)*slub+.061*twill*extra.w*fade;
    }
    float nl=dot(N,key),ga=sat((nl+wa)/(1.+wa));
    vec3 wrapped=vec3(ga,mix(ga,max(0.,nl),.56),mix(ga,max(0.,nl),.82));
    vec3 bounce=mix(vec3(.224,.164,.160),vec3(.322,.417,.533),sat(.498+.46*N.y));
    bounce+=vec3(.037,.045,.086)*max(.0,dot(N,normalize(vec3(.9,.19,-.37))));
    vec3 secondary=vec3(.97,.903,.772)*max(.0,dot(rim,N));
    vec3 direct=sunColor*wrapped*(.244+.756*vis);
    vec3 transmission=thin*vec3(.371,.069,.023)*sat(.454-nl)*pow(sat(dot(-key,V)),3.);
    vec3 light=(bounce+.246*secondary)*pow(max(.004,ao),1.31)+direct*(.46+.54*ao)+transmission;
    vec3 color=base*light*(1.-metal*.94);
    float spec=lobe(N,V,key,max(.229,rough),F0);
    if(kind==0)spec=.744*spec+.256*lobe(N,V,key,max(.285,rough*.63),F0*.65);
    vec3 reflected=sunColor*vis*spec+.67*blue*lobe(N,V,rim,max(.266,rough),F0);
    reflected+=blue*F0*.363*smoothstep(-.116,.787,reflect(-V,N).y);
    float fres=pow(max(0.,1.-max(0.,dot(N,V))),3.);
    reflected+=blue*(.04+metal*.28)*fres;
    color+=reflected*ao*mix(vec3(1),base,metal);
    if(kind==2||kind==8){
        vec3 T=normalize(extra.yzw);
        vec3 H=normalize(V+key);
        float silk=pow(sqrt(sat(1.-sq(dot(H,T)-.15))),31.);
        float cool=pow(sqrt(sat(1.-sq(dot(normalize(V+rim),T)-.12))),24.);
        if(kind==8){
            vec3 bitan=normalize(cross(N,T));
            vec2 grain=vec2(dot(p,bitan)*.58,dot(p,T)*.04);
            color*=.815+.371*noise(grain)+.083*(noise(3.43*grain)-.5);
        }
        color+=ao*mix(.32,1.,smoothstep(.114,.68,tint.r))*(sunColor*silk*vis*.071+blue*cool*.067);
    }
    if(test>.5&&test<1.5)color=base;
    if(test>1.5&&test<2.5)color=N*.5+.5;
    if(test>2.5&&test<3.5)color=vec3(ao);
    outputColor=vec4(display(color),1.);
}
