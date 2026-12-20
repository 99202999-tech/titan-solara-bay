// TITAN consumes a small, deliberately strict subset of glTF 2.0. All parts
// arrive in bind-local metres. The same geometry is reused in the Unity room.
import {Mesh} from './mesh.js'
import {clamp} from './math.js'
const types={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
const fields={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
function need(cond,msg){
 if(!cond)throw Error('GLB · '+msg)
}
const white=[1,1,1]
const encode=v=>clamp(Math.round(255*(v<.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)),0,255)
export function readGLB(data){
 const file=data instanceof ArrayBuffer?new Uint8Array(data):data
 const h=new DataView(file.buffer,file.byteOffset,file.byteLength)
 const i32=n=>h.getUint32(n,true)
 need(file.length>40&&file.length<=16777216&&i32(0)===0x46546c67&&i32(4)===2&&i32(8)===file.length,'header')
 const end=20+i32(12),offset=end+8
 need(i32(16)===0x4e4f534a&&offset<=file.length&&i32(end+4)===0x004e4942&&i32(end)+offset===file.length,'chunks')
 const doc=JSON.parse(new TextDecoder().decode(file.subarray(20,end)))
 need(doc.buffers?.length===1&&!doc.buffers[0].uri&&!doc.extensionsRequired?.length,'embedded meshes only')
 function attribute(index,min=1,max=4){
   const a=doc.accessors[index]
   need(a&&!a.sparse,'accessor')
   const Type=types[a.componentType],b=doc.bufferViews[a.bufferView],size=fields[a.type]
   need(Type&&b?.buffer===0&&size>=min&&size<=max&&Number.isInteger(a.count)&&a.count>0&&a.count<1e6,'layout')
   const stride=Type.BYTES_PER_ELEMENT*size,start=b.byteOffset??0,within=a.byteOffset??0
   need(!b.byteStride||b.byteStride===stride,'strides')
   need(start>=0&&within>=0&&within+a.count*stride<=b.byteLength&&start+b.byteLength+offset<=file.length,'bounds')
   const values=new Type(file.buffer,file.byteOffset+offset+start+within,a.count*size)
   return {size,values,count:a.count,scale:a.normalized&&Type!==Float32Array?1/(2**(8*Type.BYTES_PER_ELEMENT)-1):1}
 }
 const parts=new Map()
 for(const node of doc.nodes||[]){
   if(node.mesh==null)continue
   need(!node.matrix&&!node.rotation&&!node.scale&&!node.translation,'bake object transforms')
   const mesh=doc.meshes[node.mesh],name=node.name
   need(mesh?.primitives&&name&&!parts.has(name),'node')
   const chunk=new Mesh()
   for(const p of mesh.primitives){
      need(p.mode==null||p.mode===4,'triangles only')
      const a=p.attributes
      const pos=attribute(a.POSITION,3,3),norm=attribute(a.NORMAL,3,3)
      const idx=attribute(p.indices,1,1),col=a.COLOR_0==null?null:attribute(a.COLOR_0,3,4)
      const uv=a.TEXCOORD_0==null?null:attribute(a.TEXCOORD_0,2,2)
      need(!uv||uv.count===pos.count,'texture coordinates')
      need(pos.count===norm.count&&(!col||col.count===pos.count)&&idx.count%3===0,'vertex count')
      const material=doc.materials?.[p.material]
      const match=/^T(\d\d)-([a-f0-9]{6})/i.exec(material?.name||'')
      const shader=match?Number(match[1]):0
      const srgb=match?parseInt(match[2],16):null
      const base=material?.pbrMetallicRoughness?.baseColorFactor||white
      const xyz=pos.values,n=norm.values,before=chunk.count
      for(let j=0;j<pos.count;j++){
        const k=3*j,at=col?j*col.size:0
        let rgb=srgb
        if(col||rgb===null){
          rgb=0
          for(let c=0;c<3;c++)rgb=rgb*256+encode(base[c]*(col?col.values[at+c]*col.scale:1))
        }
        const ao=col?.size===4?clamp(col.values[at+3]*col.scale,.09,1):1
        const mag=Math.hypot(n[k],n[k+1],n[k+2])
        need(Number.isFinite(xyz[k]+xyz[k+1]+xyz[k+2]+mag)&&mag>.0001,'non-finite vertex or normal')
        const s=uv?uv.values[2*j]*uv.scale:0,t=uv?uv.values[2*j+1]*uv.scale:0
        need(Number.isFinite(s+t),'invalid UV')
        chunk.vert(xyz[k],xyz[k+1],xyz[k+2],n[k]/mag,n[k+1]/mag,n[k+2]/mag,rgb,shader,s,t,ao)
      }
      const tri=idx.values
      for(let k=0;k<idx.count;k+=3){
        need(Math.max(tri[k],tri[k+1],tri[k+2])<pos.count,'triangle bounds')
        chunk.index(before+tri[k],before+tri[k+1],before+tri[k+2])
      }
   }
   need(chunk.length>0,'empty mesh')
   parts.set(name,chunk)
 }
 need(parts.size>0,'no parts')
 return parts
}

