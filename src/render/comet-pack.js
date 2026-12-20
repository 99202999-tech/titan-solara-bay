import {STRIDE} from '../core/mesh.js'

export const cometParts=Object.freeze(['body','left','right','glass','leftGlass','rightGlass','lamps',
  'frontRim','rearRim','caliper','street','rally','rallyLeft','rallyRight'])
export const cometFormat=0x01323143 // 'C12' plus version 1, little endian
export const cometPath='./models/comet-v1.bin'
export const cometLimit=2097152
export const headPivot=[0,.715,-1.59]

// Reverse the lossless byte shuffle from tools/comet/bake.mjs. The restored
// mesh has exactly the game's original interleaved 28-byte vertex layout.
export function readComet(buffer){
  const check=condition=>{if(!condition)throw Error('Invalid C12 model')}
  const count=cometParts.length,n=buffer.byteLength
  let offset=16+count*8
  check(buffer instanceof ArrayBuffer&&n>=offset&&n<=cometLimit&&n%4===0)
  const dir=new Uint32Array(buffer,0,offset/4)
  check(dir[0]===cometFormat&&dir[1]===count&&dir[2]===n&&dir[3]===STRIDE)
  const result={}
  for(let i=0;i<count;i++){
    const name=cometParts[i],nv=dir[4+i*2],ni=dir[5+i*2]
    check(nv>=3&&nv<=65535&&ni>=3&&ni%3===0&&offset+nv*STRIDE+ni*2<=n)
    const packed=new Uint8Array(buffer,offset,nv*STRIDE+ni*2)
    const vertices=new Uint8Array(nv*STRIDE),indices=new Uint16Array(ni)
    let k=0
    for(let b=0;b<STRIDE;b++)for(let j=b;j<vertices.length;j+=STRIDE)vertices[j]=packed[k++]
    const f=new Float32Array(vertices.buffer),normal=new Int8Array(vertices.buffer)
    const transparent=name==='glass'||name.endsWith('Glass')
    for(let k=0;k<nv;k++){
      const p=k*7,b=k*STRIDE
      const x=normal[b+12],y=normal[b+13],z=normal[b+14],len=x*x+y*y+z*z
      const id=vertices[b+19]
      check(Math.abs(f[p])<=1.5&&Math.abs(f[p+1])<=1.5&&Math.abs(f[p+2])<=2.6)
      check(Math.abs(f[p+5])<=19&&Math.abs(f[p+6])<=1.01)
      check(len>=15600&&len<=16600&&normal[b+15]>=0)
      check(transparent?id===50:id<=15||id===36)
    }
    let prev=0
    for(let j=0;j<ni;j++){
      prev=(prev+packed[k+j]+(packed[k+j+ni]<<8))&65535
      check(prev<nv)
      indices[j]=prev
    }
    result[name]={vertices,indices}
    offset=(offset+packed.byteLength+3)&~3
  }
  check(offset===n)
  return result
}
