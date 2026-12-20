// Convert the original C12 design into editable component cages and build
// reference curves in metres. Blender supplies the final geometry for both
// the game and the product photograph.
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {Mesh,STRIDE} from '../../../src/core/mesh.js'
import {doorSpec} from '../../../src/assets/vehicles.js'
import {cometParts,headPivot} from '../../../src/render/comet-pack.js'
import {shell,front,back,step,spec,sidePoint,topPoint,form,bumper,nose,start,rail,tail,end,roofA,roofB} from '../comet-shell.js'
import {cabin,roof} from '../comet-cabin.js'
import {frontEnd,rearEnd} from '../comet-fascia.js'
import {sideDetails,cometKits} from '../comet-kit.js'
import {span,sides,smooth,blend} from '../comet-form.js'

const folder=path.resolve(process.argv[2]||'.cache/comet/work')
await mkdir(folder,{recursive:true})
const cells=new Map(),parts=cometParts
const material=(r,g,b)=>(r<<16)|(g<<8)|b
function classify(tag,part,col,id,uv,x,y,z){
  const sx=x<0?'L':'R',ax=Math.abs(x)
  if(tag==='Flanks'&&id===1&&z<.825&&(col===0xffffff||col===0xbc9785))return null
  if(tag==='Flanks'&&id===10&&col===0x313236)return null
  if(tag==='Door'&&id===1&&col===0x422f2b)return null
  if(tag==='Outer shell'&&id===1&&col===0x422f2b)return null
  if(tag==='Nose'&&id===1&&col===0x402c29)return null
  if(tag==='Nose'&&id===10&&(col===0x303036||col===0x313133)&&ax<.596&&y>.198&&y<.326&&z<-2.08)return null
  if(tag==='Tail'&&id===13&&col===0x2d3034)return null
  if(tag==='Tail'&&id===10&&col===0x303036&&ax<.229&&y>.496&&y<.725)return null
  if(tag==='Headlights'&&(id===2||id===36))return null
  if(part==='lamps')return 'Retractable pod '+sx
  if(id===50)return tag
  if(id===36){
    const role=Math.floor((uv+.5)*.5)
    if(role===9)return 'Registration'
    if(role===5)return 'Stop lamp'
    if(tag==='Rally')return 'Auxiliary driving lamps'
    return (z<0?'Front lens ':'Tail lens ')+sx+' / '+role
  }
  if(tag==='Cabin'){
    if(id===10&&col===0x423334&&y>1.10)return null
    if(y<.77&&z>.599)return 'Engine bay'
    if(z>.629&&y<.866)return 'Cam covers'
    if(z>.901&&y>.85)return 'Persiennes'
    if(y>.79&&z<.92)return 'Canopy'
    if(z<-.47)return 'Instrument panel'
    return 'Interior'
  }
  if(tag==='Door trim'&&ax>.825&&y>.732&&z<-.398)return 'Mirror '+sx
  if(tag==='Outer shell'){
    if(z>1.958)return 'Rear valance'
    if(z<nose)return 'Front apron'
    if(z>1.713)return 'Tail shoulders'
    if(z<start)return 'Bonnet and fenders'
  }
  return tag
}
function add(m,part,tag){
  const {indices,b,f}=m
  for(let i=0;i<m.length;i+=3){
    const list=[indices[i],indices[i+1],indices[i+2]]
    const k=list[0],j=k*STRIDE,col=material(b[j+16],b[j+17],b[j+18]),id=b[j+19],uv=f[7*k+5]
    const axis=a=>(f[list[0]*7+a]+f[list[1]*7+a]+f[list[2]*7+a])/3
    const name=classify(tag,part,col,id,uv,axis(0),axis(1),axis(2))
    if(!name)continue
    const key=part+'/'+name
    if(!cells.has(key))cells.set(key,{name,part,verts:[],idx:[],ids:new Map()})
    const cell=cells.get(key)
    for(const n of list){
      const v=b.subarray(n*STRIDE,(n+1)*STRIDE)
      const identity=String.fromCharCode(...v)
      if(!cell.ids.has(identity)){
        cell.ids.set(identity,cell.verts.length)
        cell.verts.push(v)
      }
      cell.idx.push(cell.ids.get(identity))
    }
  }
}

const mesh=()=>new Mesh(),pair=()=>({[-1]:mesh(),1:mesh()})
function panels(builder,tag,other='Door'){
  const body=mesh(),doors=pair()
  builder(body,doors)
  add(body,'body',tag)
  for(const s of sides)add(doors[s],s<0?'left':'right',other)
}
panels(shell,'Outer shell')
const glass=mesh(),panes=pair()
panels((m,doors)=>cabin(m,doors,glass,panes),'Cabin','Door trim')
add(glass,'glass','Laminated glazing')
for(const s of sides)add(panes[s],s<0?'leftGlass':'rightGlass','Drop glass')
panels(sideDetails,'Flanks','Flanks')
const trunk=mesh(),bonnet=mesh(),pods=mesh()
frontEnd(bonnet,pods)
rearEnd(trunk)
add(trunk,'body','Tail')
add(bonnet,'body','Nose')
add(pods,'lamps','Headlights')
const kits=cometKits(),street=mesh(),rally=mesh(),marks=pair()
kits.street(street);kits.rally(rally,marks)
add(street,'street','Street')
add(rally,'rally','Rally')
for(const s of sides)add(marks[s],s<0?'rallyLeft':'rallyRight','Door numbers')

const manifest={parts,headPivot,wheels:spec.wheels,left:doorSpec('comet'),right:doorSpec('comet',1),
  pieces:[],seams:[],fins:[],vanes:[],rear:[],front:[]}
// Edge width, edge height, roof camber and station for the folded cantrails.
manifest.cantrail=[roofA,-.137,-.054,.103,.25,.367,.405,roofB].map(z=>{
  const [x,y]=roof(1,z)
  return [x,y,roof(0,z)[1]-y,z]
})
const stream=[]
for(const {name,part,verts,idx} of cells.values()){
  manifest.pieces.push({name,part,nv:verts.length,ni:idx.length})
  stream.push(Buffer.concat(verts),Buffer.from(Uint32Array.from(idx).buffer))
}
const seam=(name,path,r)=>manifest.seams.push({name,path,r})
for(const s of sides){
  const side=s<0?'L':'R'
  for(const [z,name] of [[front,'Front door shut'],[back,'B-pillar shut']]){
    const path=span(12,step,form(z).b).map(y=>sidePoint(s,z,y,.0028))
    for(const q of [.996,.983,.961,.93,.896,.852,rail]){
      const [x,y,t]=topPoint(s*q,z)
      path.push([x+s*.003*q**9,y+.003*(1-q**9),t])
    }
    seam(name+' '+side,path,.0039)
  }
  seam('Bonnet '+side,span(20,nose+.025,start).map(z=>{
    const rib=blend(.413,.524,(z-nose)/(start-nose))
    return topPoint(s*rib,z,.0037)
  }),.0031)
  for(const [i,[a,y0,y1]] of [[-.596,.355,.331],[-.499,.422,.455],[-.411,.495,.541]].entries()){
    for(const [part,f,t] of [[s<0?'left':'right',a,back-.006],['body',back+.006,.806]]){
      const sections=span(10,f,t).map(z=>{
        const k=smooth((z-a)/(.807-a))
        const rise=smooth((z-a)/.198)
        const y=blend(y0,y1,k)
        const raised=.003+rise*(.019+.043*smooth((z-.086)/.55))
        const wall=sidePoint(s,z,y)[0]
        return [z,y,wall,raised,.0045+.012*k]
      })
      manifest.fins.push({side:s,part,n:i,sections})
    }
  }
  for(const z of span(6,.498,.756)){
    const curve=span(4,.334,.574).map(y=>sidePoint(s,z+.052*(y-.477),y+.128*(z-.569)*(y-.48),.021))
    manifest.vanes.push({s,curve})
  }
}
seam('Bonnet centre',span(12,-.414,.414).map(q=>topPoint(q,nose+.025,.0031)),.0029)
for(let i=0;i<8;i++){
  const y=.507+.029*i
  manifest.rear.push(span(6,-.294,.294).map(x=>bumper(1,x,y,.012)))
}
for(const y of [.236,.27,.303])manifest.front.push(span(14,-.575,.575).map(x=>bumper(-1,x,y,.013)))
await writeFile(path.join(folder,'panels.bin'),Buffer.concat(stream))
await writeFile(path.join(folder,'mounts.json'),JSON.stringify(manifest))
console.log('Staged',manifest.pieces.length,'component cages,',manifest.fins.length,'intake sweeps.')

