// Export the unposed, separated pattern pieces and a rehearsal on the
// actual cinematic skeleton. Run in the game root. No external dependencies.
import path from 'node:path'
import fs from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const root=path.resolve(process.env.TITAN_ROOT||'.')
const from=filename=>import(pathToFileURL(path.resolve(root,'src',filename)).href)
const {Mesh,STRIDE}=await from('core/mesh.js')
const {pose,aimGaze,STYLES}=await from('assets/people.js')
const {cinematicCostume,costumePose}=await from('assets/people-tailored.js')
const target=path.resolve(process.argv[2]||'.cache/tailor')
await fs.mkdir(target,{recursive:true})
const styles=process.argv.slice(3).map(Number)
if(!styles.length)styles.push(0,5,6,7,8,9,10,11,12,14)
const words=(...values)=>Buffer.from(new Uint32Array(values).buffer)
for(const style of styles){
  if(!Number.isInteger(style)||!STYLES[style])throw Error('Unknown wardrobe slot')
  const s=STYLES[style],parts=[],frames=[]
  const add=id=>{
    const mesh=new Mesh(),sections=[]
    const part={id,mesh,sections}
    parts.push(part)
    mesh.labelSection=name=>{
      const v=mesh.count,t=mesh.length/3
      if(sections.length&&sections.at(-1).v===v)sections.pop()
      sections.push({name,v,t})
    }
    mesh.labelSection(id)
    return mesh
  }
  cinematicCostume(add,s,style)
  const list=[words(parts.length,s.accent,STRIDE)],manifest=[]
  for(const {id,mesh,sections} of parts){
    const tag=Buffer.alloc(16)
    tag.write(id)
    const indices=mesh.indices.slice(0,mesh.length)
    list.push(tag,words(mesh.count,mesh.length),Buffer.from(mesh.b.slice(0,mesh.count*STRIDE)),Buffer.from(indices.buffer))
    const end={v:mesh.count,t:mesh.length/3}
    for(const [i,a] of sections.entries()){
      const b=sections[i+1]||end
      a.vertexCount=b.v-a.v;a.triangleCount=b.t-a.t
      for(let j=3*a.t;j<3*b.t;j++)if(indices[j]<a.v||indices[j]>=b.v)throw Error('A seam crosses '+a.name)
    }
    manifest.push({id,vertices:mesh.count,triangles:mesh.length/3,sections})
  }
  for(const [frame,action,phase,speaking,gaze] of [
    [1,'listen',1.56,0,[0,1.628,-1.23]],[12,'talk',.765,.65,[.043,1.63,-1.34]],
    [22,'talk',1.817,1,[.186,1.617,-1.34]],[34,'talk',3.76,.85,[.073,1.604,-1.34]],
    [46,'listen',4.831,0,[0,1.632,-1.23]],[55,'reach',0,0,[.152,1.337,-.78]],
    [64,'reach',.59,0,[.128,1.25,-.78]],[75,'reach',1,0,[.12,1.223,-.785]],
    [86,'reach',.59,0,[.128,1.25,-.78]],[96,'listen',1.08,0,[0,1.596,-1.23]]
  ]){
    const p=pose(style,-1,action,phase,1,{},undefined,speaking*.46,speaking)
    aimGaze(style,p,gaze)
    costumePose(p,action,phase,1,speaking)
    const transforms={}
    for(const key of ['head',...parts.map(part=>part.id)])transforms[key]=[...p[key]]
    frames.push({frame,action,transforms})
  }
  const bytes=Buffer.concat(list)
  await fs.writeFile(path.join(target,style+'.mesh'),bytes)
  await fs.writeFile(path.join(target,style+'.json'),JSON.stringify({
    style,accent:s.accent,stride:STRIDE,parts:manifest,frames
  },null,2))
  console.log('Wardrobe slot',style,manifest.reduce((n,p)=>p.sections.length+n,0),'pieces',bytes.length,'bytes')
}
