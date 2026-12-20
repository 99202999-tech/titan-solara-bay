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
// Material 0 skin (extra.x beard density), 1 eyes (extra.xyz globe direction,
// .w eye sign), 2 hair fibres and 8 scalp (extra.x AO, .yzw tangent),
// 3 enamel (extra.x height, .y tooth order), 4 oral tissue, 5 frame metal,
// 7 transparent lenses. Opaque triangles precede all lenses.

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
  if(input.byteLength<4||input.byteLength>LIMIT)check(false)
  const first=new Uint8Array(input,0,2)
  if(first[0]!==31||first[1]!==139)return input
  const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const size=new DataView(input).getUint32(input.byteLength-4,true)
  check(size>=HEAD_BYTES&&size<=LIMIT)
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
  let offset=HEAD_BYTES
  function fields(Type,column,n,factor){
    const src=new Type(packed,offset,count*n)
    let k=0
    for(let i=column;i<column+n;i++){
      const mul=typeof factor==='number'?factor:factor[i-column]
      check(mul>0&&mul<=8)
      for(let j=i;j<vertices.length;j+=STRIDE)vertices[j]=src[k++]*mul
    }
    offset+=src.byteLength
  }
  fields(Int16Array,0,3,1/128)
  fields(Uint16Array,6,2,1/65535)
  fields(Int8Array,3,3,1/127)
  fields(Uint8Array,8,3,1/255)
  fields(Uint8Array,11,1,1)
  fields(Int8Array,12,4,1/127)
  fields(Int8Array,16,24,new Float32Array(packed,16,24))
  for(let i=0;i<vertices.length;i+=STRIDE)if(vertices[i+11]===3){
    vertices[i+13]=Math.round(vertices[i+13]*8)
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
