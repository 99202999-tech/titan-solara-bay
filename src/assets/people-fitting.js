// Optional, streamed Blender finish. Apply once to fresh dialogue meshes,
// before packing them for upload. A missing or mismatched file keeps the
// complete base costume. No per-frame work and no application-level cache.
const covered=(from,count,limit)=>from>=0&&count>=0&&from+count<=limit
const signature=(bytes,end)=>{
  let h=2166136261
  for(let i=0;i<end;i++)h=Math.imul(h^bytes[i],16777619)
  return h>>>0
}

export function applyFitting(parts,style,data){
  if(!data||!Array.isArray(parts))return false
  const bytes=data instanceof ArrayBuffer?new Uint8Array(data):data
  if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>1024*1024)return false
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u32=i=>view.getUint32(i,true),u16=i=>view.getUint16(i,true)
  const s8=i=>view.getInt8(i),s16=i=>view.getInt16(i,true)
  const end=bytes.length-4,count=u16(6)
  if(u32(0)!==0x54494654||bytes[4]!==1||bytes[5]!==style||!count||
    count>parts.length||signature(bytes,end)!==u32(end))return false

  // Check every span and every part before changing any of them. A cached
  // finish from an older seam layout is safe through a rolling update.
  const plan=[]
  let p=8
  for(let n=0;n<count;n++){
    if(!covered(p,40,end))return false
    let id=''
    for(let i=0;i<16&&bytes[p+i];i++)id+=String.fromCharCode(bytes[p+i])
    const m=parts.find(part=>part.id===id)?.mesh
    if(!m||m.count!==u32(p+16)||m.length!==3*u32(p+20)||
      !m.b||!m.f||!m.n||!m.indices||!m.vert||!m.index||plan.some(op=>op.m===m))return false
    const drops=u32(p+24),edits=u32(p+28),verts=u32(p+32),tris=u32(p+36)
    p+=40
    if(edits>m.count||verts>65535||!covered(p,8*(drops+edits)+14*verts+6*tris,end))return false
    plan.push({p,m,drops,edits,verts,tris})
    let limit=m.length/3,previous=-1
    for(let i=0;i<drops;i++,p+=8){
      if(!covered(u32(p),u32(p+4),limit))return false
      limit=u32(p)
    }
    for(let i=0;i<edits;i++,p+=8){
      const index=u16(p)
      if(index<=previous||index>=m.count)return false
      previous=index
    }
    p+=14*verts
    for(let i=0;i<3*tris;i++,p+=2)if(u16(p)>=verts)return false
  }
  if(p!==end)return false

  for(const op of plan){
    const {m,drops,edits,verts,tris}=op
    p=op.p
    for(let i=0;i<drops;i++,p+=8){
      const offset=3*u32(p),removed=3*u32(p+4)
      m.indices.copyWithin(offset,offset+removed,m.length)
      m.length-=removed
    }
    for(let i=0;i<edits;i++,p+=8){
      const vertex=u16(p)
      for(let k=0;k<3;k++){
        m.f[7*vertex+k]+=s8(p+2+k)/20000
        m.n[28*vertex+12+k]=s8(p+5+k)
      }
    }
    const base=m.count
    for(let i=0;i<verts;i++,p+=14){
      const x=s16(p)/32768,y=s16(p+2)/32768,z=s16(p+4)/32768
      const color=bytes[p+10]<<16|bytes[p+11]<<8|bytes[p+12]
      m.vert(x,y,z,s8(p+6)/127,s8(p+7)/127,s8(p+8)/127,
        color,bytes[p+13],x,y,s8(p+9)/127)
    }
    for(let i=0;i<tris;i++,p+=6)m.index(base+u16(p),base+u16(p+2),base+u16(p+4))
  }
  return true
}

