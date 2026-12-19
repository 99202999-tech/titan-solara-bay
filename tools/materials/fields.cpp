#include "surface.h"
#include <stdexcept>

namespace {
// Loose deposits. A slightly faceted asymmetric silhouette and a raised
// centre give stones and pits both a material response and a profile.
void grains(Field& f,Rng& rng,int count,float minSize,float maxSize,
            float relief,float tint,float contrast,float rough){
    for(int n=0;n<count;n++){
        float x=rng()*N,y=rng()*N;
        float a=mix(minSize,maxSize,sq(rng())), b=a*rng.range(.42f,1);
        float h=relief*rng.range(.5f,1.3f), light=tint+rng.variation()*contrast;
        float phase=rng.variation()*.45f;
        oval(x,y,a,b,rng()*tau,[&](int i,float u,float v,float d){
            float edge=d+.45f*u*v+phase*u*(d-.18f)+.23f*v*(u-v)*(u+v);
            float alpha=1-smooth(.34f,1,edge);
            Sample& p=f[i];
            p.h+=h*alpha*(1-.48f*d);
            p.pigment+=alpha*(light-7*d);
            p.roughness+=alpha*rough;
        });
    }
}

// Meandering paths with a slow wandering direction, small chipping along
// each edge and occasional finer branches. Combine at full coverage once
// so overlapping segments never leave a trail of dark dots.
struct Fractures {
    std::vector<float> coverage=std::vector<float>(N*N);
    void path(Rng& rng,float x,float y,float a,float length,float width,int depth){
        float direction=a, wiggle=0, size=1;
        for(float t=0;t<length;){
            float step=rng.range(3,12);
            wiggle=wiggle*.67f+rng.variation()*.32f;
            direction+=rng.variation()*.1f;
            float theta=direction+wiggle+rng.variation()*.32f;
            float dx=std::cos(theta)*step,dy=std::sin(theta)*step;
            size=size*.82f+.18f*rng.range(.35f,1.65f);
            float taper=.18f+.82f*smooth(0,.15f,t/length)*smooth(1,.68f,t/length);
            float w=width*size*taper;
            if(depth>0 && rng()<.039f){
                float da=rng.range(.62f,1.34f)*(rng()>.5f?1:-1);
                path(rng,x,y,theta+da,length*rng.range(.13f,.34f),width*.56f,depth-1);
            }
            // Round caps on short pieces. Radius-independent antialias fringe.
            float extent=w+1;
            for(int j=int(std::floor(y+std::min(dy,0.f)-extent));j<=y+std::max(dy,0.f)+extent;j++){
                for(int i=int(std::floor(x+std::min(dx,0.f)-extent));i<=x+std::max(dx,0.f)+extent;i++){
                    float k=sat(((i-x)*dx+(j-y)*dy)/(step*step));
                    float d=std::sqrt(sq(i-x-k*dx)+sq(j-y-k*dy));
                    float m=sat(w+.52f-d+.23f*randAt(i&(N-1),j&(N-1),633))*sat(1.7f*w);
                    int idx=at(i,j);
                    coverage[idx]=std::max(coverage[idx],m);
                }
            }
            x+=dx; y+=dy; t+=step;
        }
    }
    void add(Field& f,Rng& rng,int n,float length,float width,float depth,
             float darkness,float roughness,bool seal=false){
        std::fill(coverage.begin(),coverage.end(),0);
        for(int i=0;i<n;i++){
            float x=rng()*N,y=rng()*N,a=rng()*tau;
            float len=length*rng.range(.46f,1.19f),w=width*rng.range(.62f,1.25f);
            path(rng,x,y,a,len,w,seal?0:2);
        }
        for(int i=0;i<N*N;i++) if(coverage[i]>0){
            float c=coverage[i],fade=.87f+.32f*noise(i%N,i/N,49,774);
            Sample& p=f[i];
            if(seal){
                p.h*=1-.62f*c;
                p.pigment*=1-.54f*c;
            }
            p.h+=c*depth*fade;
            p.pigment-=darkness*c*fade;
            p.roughness+=roughness*c;
        }
    }
};

void asphalt(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float grit=randAt(x,y,11), quartz=noise(x,y,871,12);
        float sand=noise(x,y,493,13), fines=noise(x,y,211,14);
        float patch=noise(x,y,19,15), wear=noise(x,y,7,16);
        float drag=noise(x+11*wear,y,21,17,4);
        Cell chip=cell(x+quartz*.57f,y+.7f*sand,298,298,18);
        Cell stone=cell(x+.36f*grit,y+.53f*quartz,535,535,19);
        float shape=.39f+.17f*signedUnit(scramble(chip.id+2));
        float aggregate=smooth(0,.12f,chip.edge+.031f*grit)*smooth(shape+.08f,shape-.05f,chip.radius);
        float mica=smooth(.008f,.145f,stone.edge+.04f*sand)*smooth(.45f,.13f,stone.radius)*(1-.64f*aggregate);
        float polish=smooth(.17f,.91f,drag+.3f*patch);
        float tone=aggregate*(16+41*chip.tone)+mica*(12+36*stone.tone);
        float c=tone+8*grit+16*quartz+11*sand+10*fines+5*patch+6*wear+6*drag;
        float h=aggregate*(.45f+.21f*chip.tone)+mica*.29f+.12f*quartz+.13f*sand+.12f*fines+.04f*grit;
        float rough=194+15*wear+12*patch-19*polish-11*aggregate-9*mica+8*fines;
        f[at(x,y)]={h*(1-.25f*polish),c,rough};
    }
    grains(f,rng,15700,.8f,3.8f,.17f,9,47,-8);
    grains(f,rng,8300,.9f,4.7f,-.41f,-31,17,9);
    Fractures marks;
    marks.add(f,rng,5,670,4.5f,.39f,31,-57,true);
    marks.add(f,rng,13,425,1.1f,-1.24f,78,13);
    marks.add(f,rng,51,110,.75f,-.72f,56,8);
}

void shells(Field& f,Rng& rng){
    for(int n=0;n<85;n++){
        float x=N*rng(),y=N*rng(),size=rng.range(6,13),phase=rng()*tau;
        float tint=rng.range(23,85);
        if(n>24) size*=.56f;
        oval(x,y,size,size*rng.range(.78f,1.24f),rng()*tau,[&](int i,float u,float v,float d){
            float m,h,c;
            if(n<15){
                // Radiating ribs and scalloped rim of a fan shell.
                float angle=std::atan2(u,v+.75f);
                float r=std::sqrt(sq(u)+sq(v+.75f));
                float crest=.5f+.5f*std::cos(31*angle);
                m=smooth(.68f,.57f,std::abs(angle))*smooth(1.61f+.07f*crest,1.48f,r);
                h=.35f+.9f*smooth(.68f,.05f,std::abs(angle))+.31f*crest;
                c=tint+33*crest-28*r+20*std::cos(11*r+phase);
            }else if(n<25){
                // Coiled shells with an off-centre whorl.
                float r=std::sqrt(d);
                float groove=std::cos(14*r-std::atan2(v,u));
                m=smooth(.96f,.78f,r+.14f*v*(u+.3f));
                h=.23f+1.66f*(1-d)+.32f*groove;
                c=tint-19*r+25*groove;
            }else{
                float edge=d+.25f*u*v;
                m=smooth(1,.63f,edge)*smooth(-.1f,.12f,v-u*u*.43f);
                h=.46f-.2f*v;
                c=tint;
            }
            Sample& p=f[i];
            p.h+=m*h;
            p.pigment+=m*(c-12*d)-9*smooth(1,.7f,d)*(1-m);
            p.roughness-=36*m;
        });
    }
}

void sand(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float drift=noise(x,y,4,30),edge=noise(x,y,11,31,9),wind=noise(x,y,19,32);
        float p=tau*(12*x+32*y)/N+3.4f*drift+1.72f*edge+.7f*wind;
        float q=tau*(16*x+37*y)/N+2.9f*drift+2*edge+wind;
        float shelter=smooth(-.52f,.59f,noise(x,y,6,33)+.22f*wind);
        float wave=mix(.66f*std::sin(q)+.19f*std::sin(2*q-.4f),
                        std::sin(p)+.33f*std::sin(2*p-.33f)+.086f*std::sin(3*p),shelter);
        float shellDust=noise(x,y,67,34), windStreak=noise(x,y,38,35,142);
        float clumps=noise(x,y,242,36), grain=noise(x,y,645,37), dust=randAt(x,y,38);
        float ridge=wave*(.85f+.37f*noise(x,y,8,39))+.28f*shellDust;
        float h=1.44f*ridge+.19f*windStreak+.16f*clumps+.16f*grain+.074f*dust;
        float c=11*ridge+6*drift+7*shellDust+6*windStreak+8*clumps+12*grain+13*dust;
        float rough=214+10*edge+9*shellDust+6*ridge+8*clumps;
        f[at(x,y)]={h,c,rough};
    }
    grains(f,rng,75200,.7f,2.4f,.22f,-4,52,-7);
    grains(f,rng,4700,1.25f,3.7f,.44f,-14,47,-19);
    grains(f,rng,358,2.5f,8.6f,.87f,-36,38,-27);
    shells(f,rng);
}

