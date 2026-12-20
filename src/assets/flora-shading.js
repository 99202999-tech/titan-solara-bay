// Fill the unused alpha plane of the repeating grain map. Consecutive
// layers overlap and cast small baked contact shadows. RGB is unchanged.
// The same mips as the surrounding noise remove high-frequency shimmer.
export function paintFoliage(data,size) {
  let seed=0x5d1ef2
  const rand=()=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)/4294967296
  }
  for(let i=3;i<data.length;i+=4)data[i]=34
  const mask=size-1
  for(let k=0;k<710;k++) {
    const x=rand()*size,y=rand()*size
    const a=rand()*Math.PI*2
    const len=(8+9*rand())*size/256
    const w=len*(.36+.19*rand())
    const light=83+65*(k/710)+46*rand()
    const c=Math.cos(a),s=Math.sin(a)
    const extent=Math.ceil(len+3)
    const curve=rand()*.28-.14
    for(let i=-extent;i<=extent;i++)for(let j=-extent;j<=extent;j++) {
      const along=(i*c+j*s)/len
      if(Math.abs(along)>1)continue
      const across=(j*c-i*s)/w+curve*along*along
      const edge=1-along*along-Math.abs(across)*(.62+.51*Math.abs(across))
      if(edge<=0)continue
      const px=(x+i+size)&mask,py=(y+j+size)&mask
      const idx=(py*size+px)*4+3
      const shade=(((py+2)&mask)*size+px)*4+3
      data[shade]*=.81
      const fold=across<0?-.086:.12
      const vein=Math.max(0,1-Math.abs(across)*8.5)*.24
      const level=light*(.88+.23*along+.15*edge+fold+vein)
      data[idx]=Math.min(255,level)
    }
  }
}

export const foliageSample=gpu=>gpu?
  'fn canopyRead(st:vec2f) -> vec4f {return textureSample(noiseTex,bilinear,st);}':
  'vec4 canopyRead(vec2 st){return texture(noiseTex,st);}'

export const foliageShader=`
    if(uv.x>8.0){
      let density:vec4f=canopyRead(uv);
      let closeUp:f32=1.0-smoothstep(12.0,40.0,dist);
      let cover:f32=(density.a-0.51)*closeUp;
      color=color*(0.89+0.22*density.g+cover*0.97);
      n=normalize(n+vec3f(0.0,cover*0.68,0.0));
    }else{
      color=color*(0.88+0.24*grain(w.xz*0.41+vec2f(w.y*0.19)).g);
    }
`
