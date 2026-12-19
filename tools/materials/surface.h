// TITAN • original procedural material library. One periodic field per quadrant.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

constexpr int N = 2048;
constexpr float tau = 6.28318530718f;
using Byte = uint8_t;
using Seed = uint32_t;
struct Texel { Byte r,g,b,a; };
using Map = std::vector<Texel>;

// Elevation in texel units, pigment around a neutral value of zero and
// perceptual roughness in [0,255]. Coordinates run right and down.
struct Sample { float h, pigment, roughness; };
using Field = std::vector<Sample>;
inline int at(int x, int y){ return (y & (N-1))*N + (x & (N-1)); }
inline float sat(float a){ return std::clamp(a,0.f,1.f); }
inline float sq(float a){ return a*a; }
inline float mix(float a,float b,float t){ return a+(b-a)*t; }
inline float smooth(float a,float b,float x){
    float t=sat((x-a)/(b-a));
    return t*t*(3-2*t);
}
inline float frac(float x){ return x-std::floor(x); }

// Identical integer sequence on each run. Independent seeds for scattering,
// interpolation grids and cell IDs keep the different layers uncorrelated.
inline Seed scramble(Seed n){
    n ^= n >> 16; n *= 0x7feb352du; n ^= n >> 15;
    n *= 0x846ca68bu; return n ^ (n >> 16);
}
inline Seed point(int x,int y,Seed seed){
    return scramble((Seed)x*0x3da0714du + (Seed)y*0x9959752du + seed*0x62544a47u);
}
inline float unit(Seed n){ return float(n >> 8) * (1.f/16777216.f); }
inline float signedUnit(Seed n){ return unit(n)*2-1; }
inline float randAt(int x,int y,Seed seed){ return signedUnit(point(x,y,seed)); }
struct Rng {
    Seed state;
    float operator()(){ return unit(scramble(state += 0x9e3779b9u)); }
    float range(float a,float b){ return mix(a,b,(*this)()); }
    float variation(){ return range(-1,1); }
};

// Integer lattice periods work for any frequency. Wrap before hashing.
inline int wrap(int x,int size){ x%=size; return x<0 ? x+size : x; }
inline float noise(float x,float y,int nx,Seed seed,int ny=0){
    if(!ny) ny=nx;
    float a=x*(float(nx)/N), b=y*(float(ny)/N);
    int ix=int(std::floor(a)), iy=int(std::floor(b));
    float tx=a-ix, ty=b-iy;
    tx*=tx*(3-2*tx); ty*=ty*(3-2*ty);
    int u=wrap(ix,nx), v=wrap(iy,ny);
    int u2=(u+1==nx)?0:u+1, v2=(v+1==ny)?0:v+1;
    float up=mix(randAt(u,v,seed),randAt(u2,v,seed),tx);
    float down=mix(randAt(u,v2,seed),randAt(u2,v2,seed),tx);
    return mix(up,down,ty);
}

// Return the two closest jittered cells. With oblique bedding, crossing
// the horizontal tile boundary also shifts the vertical hash by 'skew'.
struct Cell { float u,v,radius,edge,tone; Seed id; };
inline Cell cell(float x,float y,int nx,int ny,Seed seed,int skew=0){
    float a=x*(float(nx)/N), b=(y*ny+x*skew)/N;
    int ix=int(std::floor(a)), iy=int(std::floor(b));
    float best=99, second=99, u=0,v=0;
    Seed identifier=0;
    for(int i=ix-1;i<=ix+1;i++){
        int wx=wrap(i,nx), shift=((i-wx)/nx)*skew;
        for(int j=iy-1;j<=iy+1;j++){
            Seed id=point(wx,wrap(j-shift,ny),seed);
            float dx=a-(i+.1f+(id&65535u)*(.8f/65536));
            float dy=b-(j+.1f+(id>>16)*(.8f/65536));
            float d=dx*dx+dy*dy;
            if(d<best){ second=best; best=d; identifier=id; u=dx; v=dy; }
            else if(d<second) second=d;
        }
    }
    float radius=std::sqrt(best);
    return {u,v,radius,.5f*(std::sqrt(second)-radius),
            signedUnit(scramble(identifier)),identifier};
}

// Rasterisers deliberately use at() for every address, including strokes
// crossing a boundary. This makes the whole surface a torus at construction.
template<class F> void oval(float x,float y,float a,float b,float angle,F paint){
    float c=std::cos(angle),s=std::sin(angle);
    float w=std::sqrt(sq(a*c)+sq(b*s)), h=std::sqrt(sq(a*s)+sq(b*c));
    for(int j=int(std::ceil(y-h));j<=y+h;j++){
        for(int i=int(std::ceil(x-w));i<=x+w;i++){
            float u=(c*(i-x)+s*(j-y))/a, v=(c*(j-y)-s*(i-x))/b;
            float radius=u*u+v*v;
            if(radius<1) paint(at(i,j),u,v,radius);
        }
    }
}

// Traverse a narrow strip along the dominant axis. 'bend' controls a
// quadratic centre line, for leaves curving across neighbouring blades.
template<class F> void strip(float x,float y,float dx,float dy,float radius,float bend,F paint){
    bool vertical=std::abs(dx)<std::abs(dy);
    if(vertical){ std::swap(dx,dy); std::swap(x,y); }
    float inv=1/std::sqrt(dx*dx+dy*dy);
    float c=dx*inv,s=dy*inv;
    float extra=radius+std::abs(bend), extent=extra/std::abs(c);
    int end=int(std::floor(std::max(x,x+dx)+extra));
    for(int i=int(std::ceil(std::min(x,x+dx)-extra));i<=end;i++){
        float y0=y+(i-x)*dy/dx;
        for(int j=int(std::ceil(y0-extent));j<=y0+extent;j++){
            float t=((i-x)*c+(j-y)*s)*inv;
            if(t<0 || t>1) continue;
            float d=(j-y)*c-(i-x)*s-bend*4*t*(1-t);
            if(std::abs(d)<=radius) paint(vertical?at(j,i):at(i,j),t,d);
        }
    }
}

Field synth(int tile);

