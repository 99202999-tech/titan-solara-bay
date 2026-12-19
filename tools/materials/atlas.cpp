// TITAN • offline packer, mip generator, compression audit and swatch renderer.
#include "surface.h"
#include <array>
#include <chrono>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <memory>
#include <stdexcept>
#include <string>

// Small stable libwebp C API. Runtime library alone is sufficient.
extern "C" {
size_t WebPEncodeRGBA(const Byte*,int,int,int,float,Byte**);
Byte* WebPDecodeRGBA(const Byte*,size_t,int*,int*);
void WebPFree(void*);
}

namespace {
namespace fs=std::filesystem;
constexpr int size=2*N;
constexpr const char* names[]={"asphalt","sand","grass","concrete","cliff","brick","stucco","roof"};
constexpr float strength[]={1.52f,1.31f,1.13f,1.16f,.67f,1.04f,1.03f,.91f};
static_assert(sizeof(Texel)==4);
using Owner=std::unique_ptr<Byte,decltype(&WebPFree)>;

Byte byte(float v){ return Byte(std::clamp(int(v+.5f),0,255)); }
Byte rough(float v){ return Byte(std::clamp(int(v/5+.5f)*5,100,245)); }

Map surface(int k){
    auto f=synth(k);
    double sum=0;
    for(Sample p:f) sum+=p.pigment;
    float shift=128-float(sum/f.size());
    Map out(N*N);
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        // Scharr central differences with wrapped neighbours. B is neutral
        // pigment plus fine height/occlusion, not absolute displacement.
        auto h=[&](int a,int b){return f[at(x+a,y+b)].h;};
        float a=h(-1,-1)-h(1,1),b=h(-1,1)-h(1,-1);
        float dx=(3*(a+b)+10*(h(-1,0)-h(1,0)))*(strength[k]/32);
        float dy=(3*(a-b)+10*(h(0,-1)-h(0,1)))*(strength[k]/32);
        float scale=127/std::sqrt(1+dx*dx+dy*dy);
        float relief=4*h(0,0)-h(2,0)-h(-2,0)-h(0,2)-h(0,-2);
        int i=at(x,y);
        out[i]={byte(128+scale*dx),byte(128+scale*dy),
                byte(shift+f[i].pigment+std::clamp(relief*2.f,-18.f,18.f)),0};
    }
    // Perceptual roughness has lower spatial bandwidth than the normal or
    // albedo maps. Average small footprints before lossless alpha storage.
    constexpr int block=4;
    for(int y=0;y<N;y+=block) for(int x=0;x<N;x+=block){
        float r=0;
        for(int j=y;j<y+block;j++) for(int i=x;i<x+block;i++) r+=f[at(i,j)].roughness;
        Byte v=rough(r/(block*block));
        for(int j=y;j<y+block;j++) for(int i=x;i<x+block;i++) out[at(i,j)].a=v;
    }
    return out;
}

void transfer(const fs::path& file,Map& m,bool read){
    const auto length=std::streamsize(m.size()*sizeof(Texel));
    auto data=reinterpret_cast<char*>(m.data());
    if(read){
        if(!std::ifstream(file,std::ios::binary).read(data,length))
            throw std::runtime_error("incomplete cache "+file.string());
    }else if(!std::ofstream(file,std::ios::binary).write(data,length))
        throw std::runtime_error("could not write "+file.string());
}

Map atlas(int group,fs::path cache){
    Map out(size*size);
    for(int index=0;index<4;index++){
        int id=group*4+index;
        fs::path path=cache/(std::string(names[id])+".rgba");
        std::printf("  %s ",names[id]); std::fflush(stdout);
        auto start=std::chrono::steady_clock::now();
        Map tile;
        if(!cache.empty() && fs::is_regular_file(path)){
            tile.resize(N*N);
            transfer(path,tile,true);
        }else{
            tile=surface(id);
            if(!cache.empty()) transfer(path,tile,false);
        }
        for(int y=0;y<N;y++){
            int dest=(y+N*(index/2))*size+N*(index%2);
            std::copy_n(tile.begin()+y*N,N,out.begin()+dest);
        }
        auto elapsed=std::chrono::steady_clock::now()-start;
        std::printf("%.2fs\n",std::chrono::duration<double>(elapsed).count());
    }
    return out;
}

struct Normal{float x,y,z;};
Normal unpack(Texel t){
    float x=(t.r-128)/127.f,y=(t.g-128)/127.f;
    float r=x*x+y*y;
    if(r>1) return {x/std::sqrt(r),y/std::sqrt(r),0};
    return {x,y,std::sqrt(1-r)};
}

// Every footprint is 2x2 inside a single quadrant. Vector-average normals
// and transfer their lost variance to roughness instead of adding specular
// shimmer. Each size is made before compression.
Map half(const Map& src,int dim){
    Map out(dim*dim/4);
    for(int y=0;y<dim;y+=2) for(int x=0;x<dim;x+=2){
        float u=0,v=0,w=0,pigment=0,rough2=0;
        for(int i:{0,1,dim,dim+1}){
            Texel t=src[y*dim+x+i];
            Normal n=unpack(t);
            u+=n.x; v+=n.y; w+=n.z;
            pigment+=t.b; rough2+=t.a*t.a;
        }
        float length=std::sqrt(u*u+v*v+w*w);
        float scale=127/std::max(.0001f,length);
        float r=std::sqrt(rough2*.25f)+32*(1-length*.25f);
        out[(y/2)*(dim/2)+x/2]={byte(128+scale*u),byte(128+scale*v),
                                 byte(.25f*pigment),rough(r)};
    }
    return out;
}

void audit(int group,const Map& src,const Texel* image,int dim){
    for(int k=0;k<4;k++){
        double sum=0,sum2=0,err=0,nerr=0,roughness=0,energy=0;
        for(int y=0;y<dim/2;y++) for(int x=0;x<dim/2;x++){
            int i=(y+(k/2)*(dim/2))*dim+x+(k%2)*(dim/2);
            Texel a=src[i], b=image[i];
            if(b.a!=a.a) throw std::runtime_error("alpha mismatch");
            Normal p=unpack(a),q=unpack(b);
            sum+=b.b; sum2+=sq(b.b);
            energy+=q.x*q.x+q.y*q.y;
            err+=sq(float(a.b)-b.b);
            nerr+=sq(p.x-q.x)+sq(p.y-q.y)+sq(p.z-q.z);
            roughness+=b.a;
        }
        double n=double(dim*dim/4), c=sum/n;
        std::printf("  %-9s B %5.1f ± %4.1f  A %5.1f  normal %.3f  error B %4.1f  normal %4.1f°\n",
            names[group*4+k],c,std::sqrt(sum2/n-c*c),roughness/n,std::sqrt(energy/n),
            std::sqrt(err/n),std::asin(std::sqrt(nerr/n)*.5)*720/tau);
    }
}

struct RGB{Byte r,g,b;};
RGB shade(Texel t,int k){
    // Diagnostic palette under a single directional light. This is a
    // numerical material proof, independent of the in-game tint and sky.
    constexpr RGB base[]={{83,86,92},{217,182,126},{95,121,54},{181,177,167},
                          {151,132,111},{177,99,68},{217,206,185},{178,84,54}};
    RGB paint=base[k];
    Normal n=unpack(t);
    float lit=std::max(0.f,-.62f*n.x-.55f*n.y+.56f*n.z);
    float h=std::max(0.f,-.351f*n.x-.312f*n.y+.883f*n.z);
    float a=sq(t.a/255.f);
    float sheen=sq(a/(sq(h)*(a*a-1)+1));
    float spec=2.2f*sheen*lit;
    float diffuse=std::sqrt((.37f+1.07f*lit)*std::max(.04f,1+(t.b-128)*.011f));
    return {byte(paint.r*diffuse+spec),byte(paint.g*diffuse+spec),byte(paint.b*diffuse+spec)};
}

struct Gallery{
    static constexpr int side=512, gap=9, stride=side+gap;
    std::vector<RGB> pixels=std::vector<RGB>((stride*4+gap)*(stride*2+gap),RGB{22,23,26});
    void draw(int group,const Texel* src,int dim,bool crop){
        int tile=dim/2;
        for(int k=0;k<4;k++) for(int y=0;y<side;y++) for(int x=0;x<side;x++){
            int p=crop ? (x+tile-side/2)%tile : x*tile/side;
            int q=crop ? (y+tile-side/2)%tile : y*tile/side;
            int i=(q+k/2*tile)*dim+p+(k%2)*tile;
            pixels[(gap+y+group*stride)*(stride*4+gap)+gap+x+k*stride]=shade(src[i],group*4+k);
        }
    }
    void save(fs::path file) const{
        std::ofstream f(file,std::ios::binary);
        f<<"P6\n"<<stride*4+gap<<" "<<stride*2+gap<<"\n255\n";
        f.write(reinterpret_cast<const char*>(pixels.data()),pixels.size()*sizeof(RGB));
        if(!f) throw std::runtime_error("could not write swatches");
    }
};

size_t encode(const fs::path& out,const Map& src,int dim,float quality,int group,
              Gallery* wide,Gallery* close){
    auto stem=std::string(group?"wall-":"ground-")+std::to_string(dim)+".webp";
    Byte* buffer=nullptr;
    auto length=WebPEncodeRGBA(reinterpret_cast<const Byte*>(src.data()),dim,dim,dim*4,quality,&buffer);
    Owner bytes(buffer,WebPFree);
    if(!length || !std::ofstream(out/stem,std::ios::binary).write(reinterpret_cast<char*>(buffer),length))
        throw std::runtime_error("could not encode "+stem);
    std::printf("%s %zu bytes (%.2f bpp)\n",stem.c_str(),length,8.*length/(dim*dim));
    int w=0,h=0;
    Owner decoded(WebPDecodeRGBA(buffer,length,&w,&h),WebPFree);
    if(!decoded || w!=dim || h!=dim) throw std::runtime_error("decode failed");
    auto data=reinterpret_cast<const Texel*>(decoded.get());
    audit(group,src,data,dim);
    if(wide && dim==1024) wide->draw(group,data,dim,false);
    if(close && dim==4096) close->draw(group,data,dim,true);
    return length;
}
} // namespace

int main(int argc,char** argv){
    if(argc<2 || argc>5){
        std::fprintf(stderr,"usage: %s output [quality] [proof-dir] [raw-cache-dir]\n",argv[0]);
        return 2;
    }
    fs::path output=argv[1],proof=argc>3?argv[3]:"",cache=argc>4?argv[4]:"";
    float quality=argc>2?std::stof(argv[2]):88;
    for(auto path:{output,proof,cache}) if(!path.empty()) fs::create_directories(path);
    Gallery wide,close;
    size_t total=0;
    for(int group=0;group<2;group++){
        Map data=atlas(group,cache);
        for(int dim=size;dim>=512;dim/=2){
            total+=encode(output,data,dim,quality,group,&wide,&close);
            if(dim>512) data=half(data,dim);
        }
        if(!proof.empty()){
            wide.save(proof/"overview.ppm");
            close.save(proof/"seams.ppm");
        }
    }
    std::printf("total %zu bytes\n",total);
}

