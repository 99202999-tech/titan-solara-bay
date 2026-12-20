// The same roof schedule is consumed by Plan and by all three visible
// mesh levels. A pilot descending from above meets the lantern or the
// antenna before reaching the slab. The street footprint never expands.
export function towerRoof(b){
 const {x,y,z,w,d,h,style,seed}=b
 if(b.room?.type==='radio'){
   return [{kind:'aerial',x:x-14.4,z,w:.82,d:.82,bottom:y+h,top:y+19.2}]
 }
 const spire=style==='spire',deco=style==='deco'
 if(!spire&&(!deco&&style!=='glass'&&style!=='tower'||h<=(deco?69:39)))return null
 const parts=[]
 let level=y+h
 function tier(kind,width,depth,high){
   const radius=kind==='tier'||kind==='deco'?Math.min(width,depth)*(seed>.56?.38:.135):0
   parts.push({kind,x,z,w:width,d:depth,bottom:level,top:level+high,radius})
   level+=high
 }
 if(spire){
   // A stepped plinth, broad observation gallery and radio lantern.
   tier('tier',w*.83,d*.83,9)
   tier('gallery',w*.94,d*.89,17)
   tier('lantern',w*.47,d*.41,14)
   tier('mast',4.72,4.72,47.86)
 }else if(deco){
   tier('deco',w*.70,d*.72,h*.067)
   tier('deco',w*.41,d*.43,h*.053)
 }else if(style==='glass'&&h>66&&(seed<.18||seed>.77)){
   tier('drum',w*.79,d*.78,h*.124)
   if(seed>.9)tier('mast',.77,.77,14.86)
 }else{
   const count=seed>.42?2:1
   const high=Math.max(3.2,h*.103/count)
   for(let i=0;i<count;i++){
     const scale=.69-.25*i
     tier('tier',w*scale,d*scale,high)
   }
   if(seed>.69)tier('mast',.77,.77,14.86)
 }
 return parts
}

export function roofSolids(walls,parts){
 for(const {kind,x,z,w,d,bottom,top,radius} of parts){
   const add=(a,b,y0=bottom,y1=top)=>walls.add(x,z,w*a,d*b,y0,y1,0,'rooftop')
   if(kind==='mast'&&w>1){
     const split=bottom+(top-bottom)*.43
     add(.81,.81,bottom,split)
     add(.41,.41,split)
   }else if(kind==='drum'||kind==='gallery'||kind==='lantern'){
     // Crossed bands follow the taper without blocking the four open
     // corners of the terrace or creating a large invisible landing pad.
     const band=(s,a,b)=>{
       const y0=bottom+(top-bottom)*a,y1=bottom+(top-bottom)*b
       add(.71*s,.71*s,y0,y1)
       add(.93*s,.39*s,y0,y1)
       add(.39*s,.93*s,y0,y1)
     }
     if(kind==='gallery'){
       band(.8,0,.29);band(1,.29,.82);band(.77,.82,1)
     }else{
       band(.94,0,.69)
       band(kind==='drum'?.69:.52,.69,1)
     }
   }else if(radius>Math.min(w,d)*.25){
     add(1-radius*.586/w,1-radius*.586/d)
     add(1-2*radius/w,1)
     add(1,1-2*radius/d)
   }else add(1,1)
 }
}
