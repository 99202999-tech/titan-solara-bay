// Photographs stay on the device. Image blobs live in their own database so
// the small save slot can still be updated synchronously on pagehide.
function ready(req){
 return new Promise((ok,fail)=>{
   req.onsuccess=()=>ok(req.result)
   req.onerror=()=>fail(req.error)
 })
}
function closed(tx){
 return new Promise((ok,fail)=>{
   tx.oncomplete=ok
   tx.onerror=tx.onabort=()=>fail(tx.error)
 })
}
export class Album {
 constructor(){this.database=null;this.limit=48;this.unsaved=[]}
 db(){
   if(this.database)return this.database
   const req=indexedDB.open('titan.solara.gallery',1)
   req.onupgradeneeded=()=>{
     const store=req.result.createObjectStore('photos',{keyPath:'id'})
     store.createIndex('mode','mode')
   }
   this.database=ready(req)
   return this.database
 }
 async list(mode){
   try{
      const db=await this.db(),tx=db.transaction('photos','readonly')
      const pics=await ready(tx.objectStore('photos').index('mode').getAll(IDBKeyRange.only(mode)))
      return [...pics,...this.unsaved.filter(p=>p.mode===mode)].sort((a,b)=>b.id-a.id)
   }catch{return this.unsaved.filter(p=>p.mode===mode)}
 }
 async insert(pic){
   try{
      const db=await this.db(),tx=db.transaction('photos','readwrite')
      const pictures=tx.objectStore('photos'),finish=closed(tx)
      pictures.put(pic)
      const req=pictures.index('mode').getAllKeys(IDBKeyRange.only(pic.mode))
      req.onsuccess=()=>{
        for(const id of req.result.slice(0,Math.max(0,req.result.length-this.limit)))pictures.delete(id)
      }
      await finish;return true
   }catch{
      this.unsaved.unshift(pic)
      if(this.unsaved.length>12)this.unsaved.pop()
      return false
   }
 }
 async remove(id){
   const temp=this.unsaved.findIndex(x=>x.id===id)
   if(temp!==-1){this.unsaved.splice(temp,1);return}
   const db=await this.db(),tx=db.transaction('photos','readwrite')
   tx.objectStore('photos').delete(id);await closed(tx)
 }
 capture(source){
   const c=document.createElement('canvas'),scale=Math.min(1,2048/source.width,1600/source.height)
   c.width=Math.floor(source.width*scale);c.height=Math.floor(source.height*scale)
   c.getContext('2d',{alpha:false}).drawImage(source,0,0,c.width,c.height)
   return new Promise((ok,fail)=>c.toBlob(blob=>blob?ok(blob):fail(Error('Couldn’t capture photo')),'image/webp',.94))
 }
}
