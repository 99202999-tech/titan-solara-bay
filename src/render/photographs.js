// Colour + height, tangent XY + occlusion + roughness. An array layer is
// publishable to the material shader only after both complete mip chains.
// See tools/textures/README-photo.md for calibration and attribution.
export const photoNames=[
 'asphalt_02','clean_asphalt','aerial_asphalt_01','concrete_pavement_02',
 'gravel_concrete','coast_sand_04','damp_beach_sand','grass_ground',
 'aerial_rocks_02','white_stucco','brick_wall_005','denim_fabric','fabric_leather_01'
]
export const photoOrder=[1,3,9,2,7,5,11,0,6,10,8,4,12]
export const photoSizes=[0,512,1024,2048]
export const photoBytes=size=>size?photoNames.length*8*((4*size*size-1)/3):0

function allocate(b,size){
 const depth=size>1?photoNames.length:1
 const levels=Math.log2(size)+1
 if(b.device){
    const t=b.device.createTexture({label:'Photo surfaces '+size,size:[size,size,depth],mipLevelCount:levels,
      format:'rgba8unorm',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING})
    return {t,view:t.createView({dimension:'2d-array'})}
 }
 const gl=b.gl,t=gl.createTexture(),type=gl.TEXTURE_2D_ARRAY
 gl.bindTexture(type,t)
 gl.texStorage3D(type,levels,gl.RGBA8,size,size,depth)
 gl.texParameteri(type,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texParameteri(type,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 const aniso=gl.getExtension('EXT_texture_filter_anisotropic')
 if(aniso&&size>=1024)gl.texParameterf(type,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 gl.bindTexture(type,null)
 return {t}
}
function upload(b,t,layer,mips){
 if(b.device){
   for(const [mipLevel,{size,data}] of mips.entries()){
      b.device.queue.writeTexture({texture:t,mipLevel,origin:[0,0,layer]},data,
        {bytesPerRow:size*4},[size,size,1])
   }
 }else{
   const gl=b.gl
   gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
   for(const [level,{size,data}] of mips.entries()){
     gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,level,0,0,layer,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
   }
   gl.bindTexture(gl.TEXTURE_2D_ARRAY,null)
 }
}
export class Photographs{
 constructor(backend){
   this.b=backend
   this.b.photos=this
   this.arrays=[]
   this.size=-1
   this.mask=this.bytes=this.loaded=0
 }
 reset(){
   this.worker?.terminate()
   this.worker=null
   this.finish?.(false)
   this.finish=null
   for(const {t} of this.arrays){
     if(this.b.device)t.destroy()
     else this.b.gl.deleteTexture(t)
   }
   this.arrays=[]
   this.mask=this.bytes=this.loaded=0
 }
 update(size){
    if(!photoSizes.includes(size))size=0
    if(this.size===size)return
    this.reset()
    this.size=size
    this.problems=[]
    const b=this.b
    // Keep resources valid on the lightweight presets without allocating
    // full-size textures, downloading detail maps or starting another worker.
    for(let i=0;i<2;i++)this.arrays.push(allocate(b,size||1))
    this.bytes=photoBytes(size)
    if(b.device&&b.main)b.refreshBindings()
    if(!size){
      this.ready=Promise.resolve(false)
      return
    }
    const worker=this.worker=new Worker('./photo-worker.js',{type:'module',name:'TITAN • Surface detail'})
    this.ready=new Promise(done=>{this.finish=done})
    let cursor=0
    const next=()=>{
      if(worker!==this.worker)return
      if(cursor===photoOrder.length){
         this.finish(!this.problems.length)
         this.finish=null;this.worker=null;worker.terminate()
         return
      }
      const index=photoOrder[cursor++]
      worker.postMessage({index,size,id:photoNames[index]})
    }
    worker.onerror=e=>{
       if(worker!==this.worker)return
       this.problems.push(e.message);cursor=photoOrder.length;next()
    }
    worker.onmessage=({data:{pair,index,error}})=>{
       if(worker!==this.worker)return
       if(error)this.problems.push(error)
       else try{
          for(const [k,mips] of pair.entries())upload(b,this.arrays[k].t,index,mips)
          this.mask|=1<<index
          this.loaded++
       }catch(e){this.problems.push(e.message)}
       // Backpressure keeps at most one pair per worker in transit.
       next()
    }
    next()
 }
 bind(first){
   const gl=this.b.gl
   this.arrays.forEach(({t},i)=>{
      gl.activeTexture(gl.TEXTURE0+first+i)
      gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
   })
 }
}

