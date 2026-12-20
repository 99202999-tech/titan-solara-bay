// TITAN. Small single-threaded UV rasterizer for a single rigged head.
// AO is integrated from 56 orthographic sky views, with a short range
// to darken skin folds without obscuring indirect illumination on the jaw.
#include <algorithm>
#include <array>
#include <cstdint>
#include <cmath>
#include <vector>
#include <cstdio>
using std::sqrt;
using std::min;
using std::max;
struct V {
    float x,y,z;
    V operator +(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator -(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator *(float s) const {return {x*s,y*s,z*s};}
};
float dot(V a,V b) {return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b) {return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V norm(V a) {return a*(1.f/sqrt(max(1.e-10f,dot(a,a))));}
float lo(float x) {return max(0.f,min(x,1.f));}
float mix(float a,float b,float w) {return a+(b-a)*w;}
V mix(V a,V b,float w) {return a+(b-a)*w;}
float smooth(float a,float b,float f) {float w=lo((f-a)/(b-a));return w*w*(3.f-2.f*w);}
float sq(float a) {return a*a;}
float bell(float x) {return std::abs(x)<3.2f?expf(-x*x):0.f;}
float bell2(float x,float y) {return bell(x)*bell(y);}
float gauss(float x,float y,float a,float b,float c,float d) {return bell2((x-a)/c,(y-b)/d);}
struct Point {float x,y;};
struct Tri {int i,j,k;};
struct T {uint8_t r,g,b,a;};
struct Sample {uint8_t r,g,b;};
template<class T> void rast(int w,int h,Point a,Point b,Point c,T emit) {
    const float bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y;
    float den=bx*cy-cx*by;
    if(fabsf(den)<1.e-9f)return;
    const int x0=max(0,(int)ceilf(min(a.x,min(b.x,c.x)))),x1=min(w-1,(int)floorf(max(a.x,max(b.x,c.x))));
    const int y0=max(0,(int)ceilf(min(a.y,min(b.y,c.y)))),y1=min(h-1,(int)floorf(max(a.y,max(b.y,c.y))));
    float inv=1.f/den;
    for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
        float ux=x-a.x,uy=y-a.y;
        float j=(ux*cy-uy*cx)*inv,k=(uy*bx-ux*by)*inv,i=1.f-j-k;
        if(i>=-.00001f&&j>=-.00001f&&k>=-.00001f)emit(y*w+x,i,j,k);
    }
}
const int resolution=384;
const float px=1.27f;
extern "C" void ambient(int nv,int nt,const V*pos,const V*normal,const Tri*tris,float*ao){
    const int d=resolution;
    std::vector<Point> screen(nv);
    std::vector<float> z(nv),dz(d*d),sum(nv,0.f),weight(nv,0.f);
    const int sides=56;
    for(int j=0;j<sides;j++){
        float y=(j+.5f)*2.f/sides-1.f,r=sqrt(1-y*y),a=2.39996323f*j;
        V eye={r*cosf(a),y,r*sinf(a)},right=norm(cross(eye,{0.f,1.f,0.f})),up=cross(right,eye);
        std::fill(dz.begin(),dz.end(),-1.e6f);
        for(int i=0;i<nv;++i){
            V p=pos[i]-V{0,68,-8};
            screen[i]={dot(p,right)*px+d*.5f,dot(p,up)*px+d*.5f};
            z[i]=dot(p,eye);
        }
        for(int k=0;k<nt;++k){
            Tri t=tris[k];float a=z[t.i],b=z[t.j],c=z[t.k];
            rast(d,d,screen[t.i],screen[t.j],screen[t.k],[&](int id,float i,float j,float k){
                dz[id]=max(dz[id],a*i+b*j+c*k);
            });
        }
        for(int i=0;i<nv;i++){
            int u=(int)(screen[i].x+.5f),v=(int)(screen[i].y+.5f);
            float dLight=dot(normal[i],eye);
            if(u<0||u>=d||v<0||v>=d||dLight<.03f) continue;
            float diff=dz[v*d+u]-z[i]-.24f-.46f/(dLight+.2f);
            float w=dLight*(.86f+.14f*y);
            weight[i]+=w;
            sum[i]+=w*smooth(.0f,1.3f,diff)*(1.f-.52f*smooth(8.f,62.f,diff));
        }
    }
    for(int i=0;i<nv;++i)ao[i]=max(.12f,1.f-sum[i]/max(.001f,weight[i]));
}
uint8_t unorm(float x){return (uint8_t)max(.0f,min(255.f,x+.5f));}
V read(const Sample*src,int x,int y){
    Sample s=src[max(0,min(2047,y))*2048+max(0,min(2047,x))];
    return {float(s.r),float(s.g),float(s.b)};
}
V tex(const Sample*src,float u,float v){
    float x=2048.f*u-.5f,y=2048.f*(1.f-v)-.5f;
    int a=(int)x,b=(int)y;
    return mix(mix(read(src,a,b),read(src,a+1,b),x-a),mix(read(src,a,b+1),read(src,a+1,b+1),x-a),y-b);
}
uint32_t mixbits(uint32_t x){
    x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16;
    return x;
}
float hash(int i,int j,int seed=0){
    return (mixbits(uint32_t(i)*1597334677u^uint32_t(j)*3812015801u^uint32_t(seed)*2246822519u)>>8)*(1.f/8388608.f)-1.f;
}
float noise(float x,float y,int seed=0){
    int i=(int)floorf(x),j=(int)floorf(y);
    float u=smooth(0.f,1.f,x-i),v=smooth(0.f,1.f,y-j);
    return mix(mix(hash(i,j,seed),hash(i+1,j,seed),u),mix(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v);
}
// The skin fold height and melanin vary independently from the imported
// diffuse pigment. They are anchored in millimetres, including at UV seams.
struct Skin {
    V color;
    float cavity, height, roughness, thin;
};
Skin shade(V p,V n,float ao,float u,float v,const Sample* fair,const Sample* dark,int style,const float* look){
    const bool radio=style==9;
    const bool cast=style!=0&&style!=9&&style!=12;
    const bool young=style==0||radio||(cast&&look[0]<.35f);
    float sx=p.x, x=fabsf(sx), y=p.y, z=p.z;
    float u0=sx+.317f*z, v0=y+.364f*z;
    float broad=noise(u0*.099f,v0*.113f,44);
    float pigment=noise(u0*.47f,v0*.4f,9)+.53f*noise(u0*1.05f,v0*.966f,10);
    float mottling=noise(u0*1.66f,v0*1.67f,17);
    float pores=noise(u0*3.1f,v0*3.44f,72);
    float front=smooth(-46.f,-84.f,z);
    float ear=smooth(73.f,86.f,x)*smooth(-48.f,0.f,z)*smooth(35.f,56.f,y)*smooth(114.f,90.f,y);
    float eye=gauss(x,y,33.f,81.f,22.f,13.f)*front;
    float cheek=gauss(x,y,46.f,53.f,23.f,16.f)*smooth(-35.f,-73.f,z);
    float nose=gauss(x,y,1.f,45.f,19.f,19.f)*smooth(-92.f,-112.f,z);
    float my=cast?y-look[2]+10.8f:(radio?y-8.82f:y);
    float mouth=gauss(x,my,0.f,10.f,27.f,9.f)*front;
    float lipWidth=bell(x/30.f);
    float lip=front*smooth(27.f,18.f,x)*smooth(7.5f*lipWidth+1.6f,3.8f*lipWidth+.9f,fabsf(my-10.8f-.004f*x*x-.58f*sinf(.4f*x)))*smooth(-83.f,-95.f,z);
    float fold=0.f;
    float sup=smooth(48.f,17.f,x);
    float arch=.68f*sinf(.19f*x+.48f)+.0018f*x*x+.23f*broad;
    for(int j=0;j<4;j++){
        float l=114.f+7.13f*j+.91f*cosf(.091f*x-1.6f*j)+arch+.14f*pigment;
        fold+=bell((y-l)/(.53f+.09f*j))*bell((x-18.f)/(18.f+2.f*j))*(.48f+.28f*noise(x*.09f,j*3.f,202));
        fold-=.113f*bell((y-l-1.1f)/.72f)*sup;
    }
    fold+=.39f*bell((x-5.f-.19f*(y-101.f)-.22f*pigment)/.79f)*bell((y-102.f)/7.6f);
    float a=x-47.f,b=y-80.f;
    for(int j=0;j<4;j++){
        float q=b+(j-2.22f)*(.811f+.341f*a)+.24f*pigment+.27f*sinf(a*.63f+j);
        fold+=.498f*bell(q/.51f)*bell((a-5.67f)/7.11f)*smooth(-1.f,3.2f,a);
    }
    fold+=.47f*bell((y-69.f-.024f*sq(x-34.f)-.28f*broad)/.61f)*bell((x-34.f)/12.1f);
    fold+=.37f*bell((x-25.31f+.405f*(y-23.f)-.25f*pigment)/1.061f)*bell((y-21.7f)/12.f);
    fold*=smooth(-43.f,-78.f,z)*(cast?.132f+.902f*look[0]:young?.171f:1.f);
    float ageSpot=lo((noise(u0*.25f,v0*.24f,197)+.17f*pigment-.65f)*2.1f)*(.44f+.57f*broad);
    float tiny=lo((mottling-.596f)*2.7f)*lo(1.13f*broad+.21f*pigment+.1f);
    float throat=1.f-smooth(-22.f,17.f,y);
    float stain=(cast?6.61f+8.81f*look[0]:young?7.4f:15.3f)*ageSpot+13.2f*tiny;
    float relief=.047f*broad+.017f*pigment+.012f*mottling+.012f*pores-.135f*fold;
    V base=mix(tex(fair,u,v),tex(dark,u,v),cast?look[1]:young?.347f:.396f);
    V c=V{base.x*1.037f,base.y*.953f,base.z*.888f}+V{7.1f,2.f,1.2f};
    if(young)c=V{base.x*1.117f,base.y*.989f,base.z*.935f}+V{7.1f,1.7f,1.1f};
    if(cast)c=V{base.x*look[4],base.y*look[5],base.z*look[6]};
    c=c+V{1,1,1}*(3.52f*broad+3.1f*pigment+1.72f*mottling+1.8f*pores-stain-12.5f*fold)
       +V{7.f,-3.5f,-3.6f}*(cheek+nose+ear)+V{-5,-7,-5}*eye+V{7.f,-13.f,-4.f}*lip;
    if(cast){
        float age=look[0],makeup=look[3];
        float freckle=lo((noise(u0*.54f,v0*.59f,709+style)+.34f*noise(u0*1.41f,v0*1.46f,715)-.71f)*3.2f);
        float zone=front*bell((y-58.f-.084f*x)/12.1f)*smooth(64.f,36.f,x);
        float eyeshadow=eye*bell((y-90.f-.064f*(x-31.f))/5.97f);
        float eyelash=front*bell((x-33.f)/16.7f)*bell((y-88.f-.064f*(x-31.f)+.023f*sq(x-33.f))/2.58f);
        float spot=gauss(sx,y,look[7],look[8],1.22f,1.12f)*front;
        float aged=age*(.38f*eye+.47f*fold);
        c=c-V{11.f,9.f,4.f}*aged-V{27.f,22.f,17.f}*(freckle*zone*look[9])-V{41.f,34.f,28.f}*spot;
        c=c+(V{8.f,-4.f,.3f}*cheek+V{10.f,-9.f,4.f}*lip
           -V{10.f,13.f,6.f}*eyeshadow-V{22.f,22.f,18.f}*eyelash)*makeup;
        // A smooth shoulder protects the fair complexion's red channel.
        // The soft knee retains pigment variation on cheeks and forehead.
        if(style==5||style==7){
            float knee=style==7?202.f:210.f;
            float span=252.f-knee;
            if(c.x>knee)c.x=knee+span*(1.f-expf(-(c.x-knee)/span));
        }
        relief+=.01f*spot-.007f*freckle*zone;
    }
    if(radio){
        // Warm cheek stain, scattered freckles and a faint aubergine lash line.
        float ridge=eye*bell((y-90.f-.064f*(x-31.f))/5.97f);
        float lash=front*bell((x-33.f)/16.7f)*bell((y-88.f-.064f*(x-31.f)+.023f*sq(x-33.f))/2.58f);
        float freckles=lo((noise(u0*.54f,v0*.59f,709)+.34f*noise(u0*1.41f,v0*1.46f,715)-.71f)*3.2f);
        float zone=front*bell((y-58.f-.084f*x)/10.53f)*smooth(64.f,36.f,x);
        float left=gauss(sx,y,-36.8f,43.7f,1.1f,1.02f)*front;
        float warmth=cheek*bell((y-56.f)/13.f);
        c=c+V{-5.f,-3.6f,-6.f}+V{8.f,-5.f,1.f}*warmth
           +V{-15.f,-20.f,-11.f}*ridge+V{-22.f,-22.f,-17.f}*lash
           +V{8.f,-16.f,3.f}*lip-V{27.f,22.f,17.f}*(freckles*zone)-V{49.f,44.f,39.f}*left;
        relief+=.01f*left-.007f*freckles*zone;
    }
    float ch=smooth(28.f,-9.f,y)*smooth(27.f,16.f,fabsf(sx))*.33f;
    float scatter=lo(.102f+.63f*ear+.45f*nose+.24f*lip+.13f*eye+.047f*pigment);
    float rough=(young?.536f:.562f)-.118f*nose-.041f*cheek-.173f*lip+.03f*throat+.045f*pores+.041f*broad+.033f*pigment+.052f*fold;
    if(v<.145f){
        c=mix(c,V{103,40,44}+V{1,1,1}*(broad*11.f+pigment*9.f),smooth(-100.f,-88.f,z));
        rough=.39f;scatter=.46f;
    }
    if(u<.19f){
        c=V{124,65,57}+V{6,4,0}*broad;
        rough=.38f;scatter=.33f;
    }
    return {c, max(.184f,min(1.f,ao-.062f*fold)),relief,lo(rough),max(.063f,scatter)};
}
extern "C" void atlas(int w,int h,int nv,int nt,const V*pos,const V*normal,const Point*uv,const Point*sample,const Tri*tris,const float*ao,const Sample*fair,const Sample*dark,T*out,T*normalMap,int style,const float* look){
    std::vector<Point> tc(nv);
    for(int i=0;i<nv;i++)tc[i]={uv[i].x*w-.5f,uv[i].y*h-.5f};
    std::vector<float> heights(w*h,0.f);
    std::vector<uint8_t> fill(w*h,0);
    for(int t=0;t<nt;t++){
        const Tri idx=tris[t];
        int i=idx.i,j=idx.j,k=idx.k;
        rast(w,h,tc[i],tc[j],tc[k],[&](int id,float a,float b,float c){
            V p=pos[i]*a+pos[j]*b+pos[k]*c;
            V n=normal[i]*a+normal[j]*b+normal[k]*c;
            float u=sample[i].x*a+sample[j].x*b+sample[k].x*c,v=sample[i].y*a+sample[j].y*b+sample[k].y*c;
            Skin s=shade(p,n,ao[i]*a+ao[j]*b+ao[k]*c,u,v,fair,dark,style,look);
            out[id]={unorm(s.color.x),unorm(s.color.y),unorm(s.color.z),unorm(s.cavity*255.f)};
            normalMap[id]={128,128,unorm(s.roughness*255.f),unorm(s.thin*255.f)};
            heights[id]=s.height;
            fill[id]=1;
        });
    }
    for(int i=w+1;i<w*(h-1)-1;++i){
        if(!fill[i])continue;
        float sx=(fill[i-1]&&fill[i+1])?(heights[i-1]-heights[i+1])*(w/531.f):0.f;
        float sy=(fill[i-w]&&fill[i+w])?(heights[i-w]-heights[i+w])*(h/1062.f):0.f;
        V n=norm({sx,sy,1.f});
        normalMap[i].r=unorm(127.5f+127.5f*n.x);
        normalMap[i].g=unorm(127.5f+127.5f*n.y);
    }
    // Eight texels of island padding protect bilinear samples and mipmaps.
    for(int step=1;step<=8;++step){
        for(int i=w+1;i<w*(h-1)-1;++i){
            if(fill[i])continue;
            for(int d:{-1,1,-w,w})if(fill[i+d]&&fill[i+d]<=step){
                fill[i]=step+1;
                out[i]=out[i+d]; normalMap[i]=normalMap[i+d];break;
            }
        }
    }
    for(int i=0;i<w*h;++i)if(!fill[i]){
        out[i]={177,120,92,245}; normalMap[i]={128,128,134,28};
    }
}

// The fine optical line of an individual hair is usually sub-pixel in a shot.
// Integrate a compact approximation to the contact shadow into the skin itself.
// The original hair then picks up the glint and breaks the silhouette.
struct Root {
    float browY,browSpan,margin,beard;
    Root operator +(Root b) const {
        return {browY+b.browY,browSpan+b.browSpan,margin+b.margin,beard+b.beard};
    }
    Root operator *(float s) const {return {browY*s,browSpan*s,margin*s,beard*s};}
};
extern "C" void roots(int w,int h,int nv,int nt,const V*pos,const Point*uv,const Tri*tris,
                      const Root*coverage,const V*dye,T*colour,T*detail) {
    std::vector<Point> tc(nv);
    for(int i=0;i<nv;++i)tc[i]={uv[i].x*w-.5f,uv[i].y*h-.5f};
    std::vector<uint8_t> touched(w*h,0);
    const V brow=dye[0],hair=dye[1];
    for(int t=0;t<nt;t++) {
        const Tri idx=tris[t];
        int i=idx.i,j=idx.j,k=idx.k;
        rast(w,h,tc[i],tc[j],tc[k],[&](int id,float a,float b,float c){
            if(touched[id])return;
            touched[id]=1;
            V p=pos[i]*a+pos[j]*b+pos[k]*c;
            Root r=coverage[i]*a+coverage[j]*b+coverage[k]*c;
            if(r.margin<-7.f&&r.beard<.001f&&fabsf(r.browY)>12.f)return;
            // Deliberately use local coordinates. Packed UV seams can meet
            // in the middle of the beard or the raised side of an eyebrow.
            float x=fabsf(p.x),s=p.x+.327f*p.z,v=p.y-.409f*p.z;
            float sweep=noise(s*.157f,v*.232f,901);
            float fine=noise(s*1.213f,v*1.47f,812)+.64f*noise(s*2.7f,v*3.7f,314);
            float beard=lo(r.beard*(.35f+.113f*sweep+.18f*fine));
            // A brow is thicker near the glabella, tapering into a point.
            float arch=bell((r.browY+.17f*fine)/max(.51f,r.browSpan));
            arch*=smooth(-55.f,-82.f,p.z)*smooth(8.f,16.f,x)*smooth(60.f,53.f,x);
            arch*=.455f+.135f*fine+.09f*sweep;
            // Grade the very short roots into the exposed forehead. Keep
            // the tragus and ear rim bright even when the hair is dark.
            float pinna=smooth(79.f,88.f,x)*smooth(-47.f,-17.f,p.z)*smooth(49.f,21.f,p.z)
                        *smooth(109.f,96.f,p.y);
            float margin=smooth(-4.83f,1.77f,r.margin+.77f*fine+.71f*sweep);
            margin*=.581f*(1.f-pinna);
            margin*=smooth(13.f,26.f,p.y);
            float amount=lo(arch+beard+margin);
            if(amount<.001f)return;
            T sample=colour[id];
            V src={float(sample.r),float(sample.g),float(sample.b)};
            V result=mix(src,brow*.86f,lo(arch));
            result=mix(result,mix(hair*.81f,V{36.f,35.f,37.f},.26f),beard);
            result=mix(result,hair*.838f,margin);
            float ao=max(47.f,sample.a*(1.f-.128f*amount));
            colour[id]={unorm(result.x),unorm(result.y),unorm(result.z),unorm(ao)};
            detail[id].b=unorm(detail[id].b+amount*(16.f+3.1f*fine));
        });
    }
}

// Project the actor at quarter-millimetre spacing to fit the lid and lip
// controls. Reads the same 40-float layout that will be sent to the game.
extern "C" float visible(int nv,int nt,const float* attributes,const Tri* faces,
                         int shift,float amount) {
    const bool eyelids=shift==16;
    constexpr int width=414,height=216;
    std::vector<uint8_t> kind(width*height,0);
    std::vector<float> depth(width*height,999.f),screenZ(nv);
    std::vector<Point> screen(nv);
    for(int i=0;i<nv;++i){
        const auto v=attributes+40*i;
        screen[i]={(v[0]+amount*v[shift])*4.f+width*.5f,
                   (v[1]+amount*v[shift+1])*4.f+(eyelids?-219.f:37.f)};
        screenZ[i]=v[2]+amount*v[shift+2];
    }
    for(int k=0;k<nt;++k){
        const Tri t=faces[k];
        int type=int(attributes[40*t.i+11]);
        if(type!=0 && (eyelids?type!=1:type!=3 && type!=4))continue;
        float a=screenZ[t.i],b=screenZ[t.j],c=screenZ[t.k];
        if(a>-46.f&&b>-46.f&&c>-46.f)continue;
        rast(width,height,screen[t.i],screen[t.j],screen[t.k],[&](int p,float u,float v,float w){
            float z=a*u+b*v+c*w;
            if(z<depth[p]){
                depth[p]=z;
                kind[p]=uint8_t(type);
            }
        });
    }
    int exposed=0;
    for(uint8_t t:kind)exposed+=int(t!=0);
    return float(exposed)/16.f;
}

