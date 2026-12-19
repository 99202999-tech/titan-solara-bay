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


void leaf(Field& f,float x,float y,float a,float length,float width,float bend,
          float tint,float rise,bool broad=false){
    float dx=std::cos(a)*length, dy=std::sin(a)*length;
    strip(x,y,dx,dy,width+.6f,bend,[&](int i,float t,float d){
        float shape=broad?4*t*(1-t):(.72f+1.6f*t)*(1-t*t);
        float w=width*shape;
        float alpha=sat(w+.55f-std::abs(d))*sat(t*7)*sat((1-t)*15);
        float across=d/std::max(w,.35f);
        float rib=std::max(0.f,1-std::abs(across)*4);
        float arch=1-sat(std::abs(across));
        float vein=broad?14*rib+6*std::cos((t-.18f*std::abs(across))*47):7*arch;
        float light=tint-32+43*t+vein;
        float top=rise+(.14f+.5f*arch)*shape+.12f*rib;
        Sample& p=f[i];
        // Soft self-occlusion from the preceding blade at its base.
        float edge=sat(w+1.4f-std::abs(d))*(1-alpha);
        p.pigment=mix(p.pigment-6*edge,light,alpha*.94f);
        p.h=mix(p.h,top,alpha*.82f);
        p.roughness=mix(p.roughness,185-tint*.14f-8*arch,alpha*.57f);
    });
}

void grass(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float soil=noise(x,y,64,50),roots=noise(x,y,234,51);
        float fibres=noise(x,y,526,52),dust=randAt(x,y,53);
        float patch=noise(x,y,10,54)+.48f*noise(x,y,28,55);
        f[at(x,y)]={.2f*soil+.35f*roots+.29f*fibres+.11f*dust,
                    -27+16*soil+14*roots+12*fibres+17*dust+16*patch,
                    216+12*soil+10*roots+7*patch};
    }
    grains(f,rng,28000,1.3f,4.7f,.29f,7,33,-7);
    // Each tuft has a preferred lean, a cluster of stalks and a few older
    // blades, so the lawn breaks up into patches at all viewing distances.
    for(int i=0;i<44600;i++){
        float x=rng()*N,y=rng()*N;
        float soil=noise(x,y,10,54)+.48f*noise(x,y,28,55);
        float patch=noise(x,y,5,56)+.4f*noise(x,y,22,57)+.39f*noise(x,y,47,58);
        if(soil<-.63f && rng()<smooth(-.63f,-1.23f,soil)*.94f) continue;
        float a=-.88f+2.2f*noise(x,y,7,59)+1.62f*noise(x,y,32,60)+rng.variation()*1.1f;
        float tint=19*patch+12*soil+10*rng.variation()+(rng()<.076f?23:0);
        float size=rng.range(.66f,1.25f),rise=rng.range(.2f,.81f);
        int blades=4+int(rng()*6);
        for(int j=0;j<blades;j++){
            float u=x+rng.variation()*5,v=y+rng.variation()*5;
            float b=a+rng.variation()*1.42f, l=rng.range(11,37)*size;
            float width=rng.range(.87f,2.14f)*size,bend=rng.variation()*l*.19f;
            float light=tint+4+31*rng.variation();
            leaf(f,u,v,b,l,width,bend,light,rise);
        }
    }
    // Broadleaf volunteers and a few pale straw fragments.
    for(int i=0;i<162;i++){
        float x=rng()*N,y=rng()*N,a=rng()*tau,size=rng.range(.42f,1.18f);
        int n=5+int(rng()*4);
        for(int j=0;j<n;j++){
            float b=a+tau*j/n+rng.variation()*.37f;
            float l=rng.range(13,27)*size,w=rng.range(2.8f,6.1f)*size;
            float bend=rng.variation()*3,tint=rng.range(1,34);
            leaf(f,x,y,b,l,w,bend,tint,.71f,true);
        }
    }
    for(int i=0;i<620;i++){
        float x=rng()*N,y=rng()*N,a=rng()*tau,l=rng.range(12,46);
        float bend=rng.variation()*l*.11f,tint=rng.range(21,62);
        leaf(f,x,y,a,l,1.1f,bend,tint,.94f);
    }
}

void concrete(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float cloud=noise(x,y,7,70),water=noise(x,y,28,71),stain=noise(x,y,73,72);
        float grit=noise(x,y,231,73),pits=noise(x,y,547,74),dust=randAt(x,y,75);
        float chip=4.2f*smooth(.28f,.93f,grit+.64f*stain);
        float wear=chip+.64f*stain+.72f*pits+.43f*dust;
        float u=(x+133+1.21f*water)/512,v=(y+171+1.86f*cloud)/512;
        Seed slab=point(int(u)%4,int(v)%4,76);
        float a=.5f-std::abs(frac(u)-.5f),b=.5f-std::abs(frac(v)-.5f);
        float distance=std::min(a,b)*512-wear;
        float bevel=smooth(.52f,5.6f,distance), seam=smooth(2.1f,.14f,distance);
        float tide=smooth(.31f,.78f,water+.43f*stain+.32f*cloud);
        float streak=(slab&1)?noise(x,y+water*2,21,77,527):noise(x+water*2,y,527,78,21);
        float s=signedUnit(scramble(slab+1));
        float h=-2.4f*(1-bevel)-.89f*seam+.22f*s*bevel+.1f*streak+.1f*grit+.13f*pits+.04f*dust;
        float c=10*s+7*cloud+8*water+8*stain-12*tide+6*streak+8*grit+11*pits+9*dust;
        c-=57*seam+27*(1-bevel)+12*smooth(22,0,distance);
        float rough=184+12*s+13*cloud+9*water-8*tide+8*stain+17*(1-bevel);
        f[at(x,y)]={h,c,rough};
    }
    grains(f,rng,25200,.7f,3.8f,-.21f,0,42,-5);
    grains(f,rng,6330,1.1f,5.6f,-.55f,-28,17,13);
    grains(f,rng,330,2.7f,9.7f,-.68f,-27,20,18);
    Fractures cracks;
    cracks.add(f,rng,8,355,.96f,-1.24f,78,17);
    cracks.add(f,rng,39,92,.61f,-.73f,53,8);
}

void cliff(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float mass=noise(x,y,4,91),fold=noise(x,y,7,92);
        float lobe=noise(x,y,16,93),split=noise(x,y,39,94);
        float fractured=noise(x,y,83,95),flake=noise(x,y,168,96);
        float grit=noise(x,y,425,97),dust=randAt(x,y,98);
        float a=x+61*fold+21*lobe+8*split+3*fractured+2*grit;
        float b=y+83*mass+18*noise(x,y,14,99)+6*split+3*flake+grit;
        Cell block=cell(a,b,7,12,100,2);
        Cell chip=cell(a+17*lobe,b+22*split,15,32,101,5);
        float bevel=smooth(.002f,.105f,block.edge+.012f*fractured);
        float ledge=smooth(.005f,.092f,chip.edge+.016f*flake);
        float crack=1-smooth(0,.026f,block.edge+.006f*grit);
        float planes=block.tone*5+7*block.u*signedUnit(scramble(block.id+1))+9*block.v;
        float plane=(planes+11)*bevel+(3.7f+1.89f*chip.tone+2*chip.v)*ledge;
        float strata=noise(x+14*lobe,b,14,105,154);
        float chipped=smooth(-.32f,.71f,lobe-.54f*split+.42f*mass);
        float edge=std::abs(split+.32f*fractured+.13f*flake);
        float h=plane+10*mass+5*lobe+6*edge+3.3f*fractured+1.3f*flake+.47f*grit;
        h+=strata*(1.14f-.67f*chipped)-1.4f*crack+.14f*dust;
        float c=17*mass+11*fold+13*lobe+12*split+11*fractured+11*flake+10*grit+9*dust;
        c+=16*block.tone+13*chip.tone+10*strata-47*(1-bevel)-21*(1-ledge)-22*crack;
        float rough=195+11*mass+10*split+21*chipped+11*(1-ledge)+11*block.tone;
        f[at(x,y)]={h,c,rough};
    }
    grains(f,rng,15700,1.4f,6.4f,-.42f,-7,31,9);
    Fractures joints;
    joints.add(f,rng,23,366,1.52f,-1.84f,47,12);
}

void bricks(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float cloud=noise(x,y,6,110),damp=noise(x,y,18,111);
        float defect=noise(x,y,44,112),grain=noise(x,y,87,113);
        float salts=noise(x,y,165,114),pits=noise(x,y,383,115);
        float sand=noise(x,y,741,116),grit=randAt(x,y,117);
        float v=(y+22+1.8f*damp+.95f*defect)*30/N;
        int row=wrap(int(std::floor(v)),30);
        float u=(x+62+1.66f*grain+.62f*salts)*10/N+(row&1)*.5f+randAt(row,8,118)*.036f;
        Seed unitID=point(wrap(int(std::floor(u)),10),row,119);
        float shade=signedUnit(unitID), rel=signedUnit(scramble(unitID+1));
        float a=(.5f-std::abs(frac(u)-.5f))*N/10;
        float b=(.5f-std::abs(frac(v)-.5f))*N/30;
        float chips=5.1f*smooth(.47f,1.27f,salts+grain*.64f+pits*.4f);
        float corners=9-std::sqrt(sq(std::max(9-a,0.f))+sq(std::max(9-b,0.f)));
        float d=corners-1.19f*pits-.74f*sand-.4f*grit-chips+.74f*rel;
        float face=smooth(1.7f,6.4f,d), contact=smooth(0,2.7f,d)*smooth(6.6f,2.9f,d);
        float salt=smooth(.47f,1.08f,defect+.46f*grain+.45f*cloud+.34f*salts);
        float clay=26*shade+9*rel+9*defect+11*grain+13*salts+19*salt;
        float mortar=27+14*damp+8*salts;
        float c=mix(mortar,clay,face)-31*contact+9*cloud+8*damp+11*pits+11*sand+10*grit;
        float h=face*(4.17f+1.17f*rel+.48f*grain+.49f*salts)+.39f*pits+.24f*sand+.099f*grit;
        float rough=mix(218,192+11*rel+9*grain,face)+12*salt+8*damp+8*salts;
        f[at(x,y)]={h,c,rough};
    }
    grains(f,rng,19600,.9f,3.9f,-.36f,-6,32,9);
    grains(f,rng,975,1.7f,7.3f,-.64f,-29,12,16);
    Fractures cracks;
    cracks.add(f,rng,23,155,.78f,-.74f,53,13);
}


void stucco(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float clouds=noise(x,y,5,131),runoff=noise(x,y,21,132,7),lime=noise(x,y,33,133);
        float grit=noise(x,y,91,134),grog=noise(x,y,223,135),sand=noise(x,y,483,136);
        float dust=noise(x,y,812,137),grain=randAt(x,y,138);
        float high=smooth(-.52f,.28f,.47f*grit+.4f*grog+.67f*sand+.35f*dust);
        float speck=smooth(.3f,.93f,grog+.41f*sand+.31f*grain);
        float h=.16f*lime+.17f*grit+.11f*grog+.13f*sand+.47f*high+.18f*dust+.09f*grain;
        float c=6*clouds+5*runoff+6*lime+5*grit+7*grog+7*sand+12*high+8*dust+9*grain-14*speck;
        float rough=211+9*clouds+6*lime+8*grit+5*grog+11*high;
        f[at(x,y)]={h,c,rough};
    }
    // A steel float flattens the high spots, leaving broken sweeping arcs.
    for(int pass=0;pass<910;pass++){
        float x=rng()*N,y=rng()*N,l=rng.range(72,201),w=rng.range(11,49);
        float lean=.3f+noise(x,y,4,139)*1.25f+rng.variation()*.63f;
        float tone=rng.variation()*6;
        oval(x,y,l,w,lean,[&](int i,float u,float v,float d){
            float arc=v-.61f*u*u+.48f;
            float m=smooth(1,.52f,d)*smooth(.62f,.34f,std::abs(arc));
            float lip=smooth(.18f,.015f,std::abs(arc+.17f));
            m*=.76f+.24f*randAt(i%N,i/N,140);
            Sample& p=f[i];
            p.h=mix(p.h,p.h*.7f+.18f+.13f*lip,m);
            p.pigment+=m*(tone+3*lip);
            p.roughness-=7*m;
        });
    }
    grains(f,rng,35000,.82f,4.2f,-.33f,-12,16,6);
    grains(f,rng,2450,1.52f,6.3f,-.61f,-24,14,9);
    Fractures cracks;
    cracks.add(f,rng,6,283,.63f,-.68f,41,7);
}

void terracotta(Field& f,Rng& rng){
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float damp=noise(x,y,8,150),weather=noise(x,y,17,151);
        float mineral=noise(x,y,37,152),flake=noise(x,y,111,153);
        float fleck=noise(x,y,209,154),grit=noise(x,y,547,155),dust=randAt(x,y,156);
        float u=(x+39+1.93f*weather+.62f*mineral+.27f*flake)*16/N;
        float d=std::abs(frac(u)-.5f);
        float ridge=smooth(.244f,.204f,d);
        int column=wrap(int(std::floor(2*u+.5f)),32);
        float v=(y+31+2.68f*mineral+.72f*flake+.46f*fleck)*11/N;
        v+=.069f*randAt(column,0,157)+.042f*ridge;
        Seed tile=point(column,wrap(int(std::floor(v)),11),158);
        float tint=signedUnit(tile), fired=signedUnit(scramble(tile+1));
        float t=frac(v), nearEnd=std::min(t,1-t);
        float lip=smooth(.954f,.998f,t);
        float overlap=1-smooth(.002f,.041f,nearEnd);
        float arc=std::sqrt(std::max(0.f,1-sq(d/.238f)));
        float trough=std::min(1.f,sq((.5f-d)/.28f));
        float rolls=mix(12*trough,12+23*arc,ridge);
        float contact=1-smooth(.002f,.049f,std::abs(d-.239f));
        float h=rolls+8.8f*(t-lip)-2.36f*overlap-1.42f*contact+1.32f*fired;
        h+=.46f*mineral+.31f*flake+.23f*fleck+.17f*grit+.074f*dust;
        float bloom=smooth(.28f,.86f,mineral+.39f*flake+.38f*damp);
        float c=19*tint+8*fired+11*weather+9*mineral+9*flake+9*fleck+8*grit+9*dust;
        c+=14*ridge*arc+14*bloom-11*trough*(1-ridge)-39*contact-42*overlap;
        c-=21*smooth(.109f,.002f,t)+6*damp;
        float rough=181+12*fired+9*weather+9*mineral+11*bloom+18*contact+18*overlap;
        f[at(x,y)]={h,c,rough};
    }
    grains(f,rng,8500,1.2f,4.4f,-.34f,-8,26,12);
}
} // namespace

Field synth(int tile){
    using Generator=void(*)(Field&,Rng&);
    const Generator generators[]={asphalt,sand,grass,concrete,cliff,bricks,stucco,terracotta};
    if(tile<0 || tile>=8) throw std::invalid_argument("invalid material index");
    Field f(N*N);
    Rng rng{0x7135145u+Seed(tile)*0x374515u};
    generators[tile](f,rng);
    return f;
}

