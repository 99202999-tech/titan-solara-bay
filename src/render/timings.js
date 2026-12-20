// Optional, sparse GPU measurements. Never block the CPU or reuse a mapped
// buffer. A sample covers the scene's render passes, including offscreen ones.
// CPU simulation, presentation and any external interpolation are excluded.
export class GPUTime {
 constructor(backend){
   this.samples=[]
   this.latest=null
   this.backend=backend
   this.serial=0
   this.epoch=0
   this.closed=false
   this.armed=false
   this.kind=null
   const d=backend.device
   const gl=backend.gl
   if(d?.features.has('timestamp-query')){
      this.kind='timestamp-query'
      this.set=d.createQuerySet({type:'timestamp',count:2})
      this.result=d.createBuffer({size:256,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
      this.readback=d.createBuffer({size:16,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
   }else if(gl){
      const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      if(ext){this.kind='EXT_disjoint_timer_query_webgl2';this.ext=ext;this.query=gl.createQuery()}
   }
 }
 reset(){
   this.epoch++;this.samples.length=0;this.latest=null
 }
 report(ms,epoch){
    if(this.closed||epoch!==this.epoch||!(ms>0&&ms<60000))return
    this.latest=ms
    this.serial++
    this.samples.push(ms)
    if(this.samples.length>64)this.samples.shift()
 }
 median(){
    if(!this.samples.length)return null
    const a=this.samples.slice().sort((x,y)=>x-y)
    return +a[a.length>>1].toFixed(2)
 }
 start(active){
   if(!this.kind||this.closed)return
   if(this.query&&this.busy){
     const gl=this.backend.gl
     const ready=gl.getQueryParameter(this.query,gl.QUERY_RESULT_AVAILABLE)
     if(gl.getParameter(this.ext.GPU_DISJOINT_EXT))this.reset()
     if(ready){
       this.report(gl.getQueryParameter(this.query,gl.QUERY_RESULT)*1e-6,this.sampleEpoch)
       this.busy=false
     }
   }
   if(!active||this.busy)return
   const now=performance.now()
   if(now<this.next)return
   this.next=now+95
   this.sampleEpoch=this.epoch
   this.armed=true;this.started=false
   if(this.query)this.backend.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,this.query)
 }
 pass(desc,last){
   if(!this.armed||this.started&&!last)return
   const writes={querySet:this.set}
   if(!this.started){writes.beginningOfPassWriteIndex=0;this.started=true}
   if(last)writes.endOfPassWriteIndex=1
   desc.timestampWrites=writes
 }
 resolve(encoder){
   if(!this.armed)return
   encoder.resolveQuerySet(this.set,0,2,this.result,0)
   encoder.copyBufferToBuffer(this.result,0,this.readback,0,16)
 }
 finish(){
   if(!this.armed)return
   this.busy=true;this.armed=false
   if(this.query){
      this.backend.gl.endQuery(this.ext.TIME_ELAPSED_EXT)
      return
   }
   const epoch=this.sampleEpoch,buffer=this.readback
   buffer.mapAsync(GPUMapMode.READ).then(()=>{
      if(this.closed)return
      try{
        const data=new BigUint64Array(buffer.getMappedRange())
        this.report(Number(data[1]-data[0])*1e-6,epoch)
      }finally{buffer.unmap()}
   }).catch(()=>{if(!this.closed)this.kind=null}).finally(()=>{this.busy=false})
 }
 dispose(){
   this.closed=true
   if(this.query)this.backend.gl.deleteQuery(this.query)
   this.set?.destroy();this.result?.destroy();this.readback?.destroy()
 }
}

