// TITAN • TFC1 animated heads. Each file contains one independent geometry
// stream. Texture colour, AO and tangent detail live in two companion PNGs.
// The expanded layout is 40 floats with 13 attributes, shared by both GPUs.
//
//   0–2    local position in millimetres        3–5    normal
//   6–7    UV, image origin at (0,0)            8–10   sRGB tint
//   11     material                             12–15  per-material data
//   16–33  position deltas for blink, mouth, round, smile, brow and focus
//   34–39  normal deltas for blink and mouth
//
// Material 0 skin (extra.x beard density, y neck blend, z throat AO,
// tint is the adjoining neck sRGB), 1 eyes (tint is the iris filter,
// extra.xyz globe direction,
// .w eye sign), 2 hair fibres and 8 scalp (extra.x AO, .yzw tangent),
// 3 enamel (extra.x height, .y tooth order), 4 oral tissue, 5 frame metal,
// 7 transparent lenses, 9 fabric or moulded ABS (extra.xyzw roughness,
// metallic, clearcoat and fabric weight). Opaque triangles come first.

const HEAD_BYTES=112
const MAGIC=0x31434654
const STRIDE=40
const LIMIT=16*1024*1024

function check(valid){
  if(!valid)throw new Error('Invalid TITAN face data')
}

// Keep a hard upper bound on the inflated temporary buffer. A load that
// fails validation can fall back to the procedural actor at the same pivot.
async function unpack(input){
  check(input.byteLength>=4&&input.byteLength<=LIMIT)
  const first=new Uint8Array(input,0,2)
  if(first[0]!==31||first[1]!==139)return input
  const size=new DataView(input).getUint32(input.byteLength-4,true)
  check(size>=HEAD_BYTES&&size<=LIMIT)
  const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const data=new Uint8Array(size)
  let offset=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      check(offset+value.length<=size)
      data.set(value,offset)
      offset+=value.length
    }
  }finally{reader.releaseLock()}
  check(offset===size)
  return data.buffer
}

export async function decodeFace(buffer){
  const packed=await unpack(buffer)
  check(packed.byteLength>=HEAD_BYTES)
  const header=new DataView(packed)
  check(header.getUint32(0,true)===MAGIC)
  const count=header.getUint32(4,true)
  const indexCount=header.getUint32(8,true)
  const solid=header.getUint32(12,true)
  const indexOffset=(HEAD_BYTES+count*45+3)&~3
  check(count>0&&count<=200000&&indexCount<=1000000&&solid>0&&solid<=indexCount)
  check(!(solid%3)&&!(indexCount%3)&&indexOffset+indexCount*4===packed.byteLength)
  const vertices=new Float32Array(count*STRIDE)
  const scales=new Float32Array(packed,16,24)
  for(const s of scales)check(s>0&&s<=8)
  // The compressed file groups channels by component. Populate complete
  // GPU vertices in one pass so each destination cache line is hot once.
  const xyz=new Int16Array(packed,HEAD_BYTES,count*3)
  const uv=new Uint16Array(packed,HEAD_BYTES+count*6,count*2)
  const norm=new Int8Array(packed,HEAD_BYTES+count*10,count*3)
  const rgbm=new Uint8Array(packed,HEAD_BYTES+count*13,count*4)
  const extra=new Int8Array(packed,HEAD_BYTES+count*17,count*4)
  const blend=new Int8Array(packed,HEAD_BYTES+count*21,count*24)
  const n2=count*2,n3=count*3
  for(let i=0,j=0;i<count;i++,j+=STRIDE){
    vertices[j]=xyz[i]/128
    vertices[j+1]=xyz[i+count]/128
    vertices[j+2]=xyz[i+n2]/128
    vertices[j+3]=norm[i]/127
    vertices[j+4]=norm[i+count]/127
    vertices[j+5]=norm[i+n2]/127
    vertices[j+6]=uv[i]/65535
    vertices[j+7]=uv[i+count]/65535
    vertices[j+8]=rgbm[i]/255
    vertices[j+9]=rgbm[i+count]/255
    vertices[j+10]=rgbm[i+n2]/255
    const kind=rgbm[i+n3]
    vertices[j+11]=kind
    vertices[j+12]=extra[i]/127
    vertices[j+13]=kind===3?Math.round(extra[i+count]*8/127):extra[i+count]/127
    vertices[j+14]=extra[i+n2]/127
    vertices[j+15]=extra[i+n3]/127
    for(let k=0,b=i;k<24;k++,b+=count){
      const offset=blend[b]
      if(offset!==0)vertices[j+16+k]=offset*scales[k]
    }
  }
  const deltas=new Int32Array(packed,indexOffset,indexCount)
  const indices=new Uint32Array(indexCount)
  let previous=0
  for(let i=0;i<indexCount;i++){
    previous+=deltas[i]
    check(previous>=0&&previous<count)
    indices[i]=previous
  }
  return {vertices,indices,solid}
}
