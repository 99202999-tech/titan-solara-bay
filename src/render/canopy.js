// Always stream the small silhouette atlas first. Keep both active textures
// until all mips of the new colour and normal assets are available.
export const leafResolution=detail=>detail>=1.28?2048:detail>=1?1024:512
export class Canopy {
 constructor(b){
   this.b=b
   this.current=0;this.bytes=0
   this.maps=[]
   this.next=0
 }
 release(maps){
   for(const t of maps)if(this.b.device)t.destroy()
   else{
     this.b.gl.deleteTexture(t)
     const index=this.b.textures.indexOf(t)
     if(index>=0)this.b.textures.splice(index,1)
   }
 }
 cancel(){
   if(this.worker)this.worker.terminate()
   this.worker=null
   this.finish?.(false);this.finish=null
 }
 update(size){
    if(size===this.next)return this.ready
    this.cancel();this.next=size
    if(this.current===size)return this.ready=Promise.resolve(true)
    this.error=''
    this.ready=new Promise(done=>{this.finish=done})
    const worker=this.worker=new Worker('./maps-worker.js',{type:'module',name:'TITAN • Trees'})
    const fail=msg=>{
       if(worker!==this.worker)return
       this.error=msg
       console.warn('Tree texture fallback',msg)
       this.cancel()
    }
    worker.onerror=e=>fail(e.message)
    worker.onmessage=({data})=>{
       if(worker!==this.worker)return
       if(data.error){fail(data.error);return}
       const next=[]
       try{
         for(const chain of data.maps)next.push(this.b.upload(chain,false))
       }catch(e){this.release(next);fail(e.message);return}
       const old=this.maps
       this.maps=next
       this.current=size
       this.bytes=next.length*4*((4*size*size-1)/3)
       if(this.b.device&&this.b.main)this.b.refreshBindings()
       this.release(old)
       this.finish(true);this.finish=null;this.cancel()
    }
    worker.postMessage({size,foliage:true})
    return this.ready
 }
 dispose(){
   this.cancel()
   this.release(this.maps)
   this.maps.length=0
 }
}

