// Check cross-sections through articulated elbows and wrists on the actual
// game meshes. No browser, camera model or generated reference images.
import path from 'node:path'
import fs from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const root=path.resolve(process.env.TITAN_ROOT||'.')
const from=name=>import(pathToFileURL(path.resolve(root,'src',name)).href)
const {Mesh}=await from('core/mesh.js')
const {pose,aimGaze,STYLES}=await from('assets/people.js')
const {cinematicCostume,costumePose}=await from('assets/people-tailored.js')
const {applyFitting}=await from('assets/people-fitting.js')
const garments=path.resolve(process.env.TITAN_WARDROBE||'public/wardrobe')
const styles=process.argv.slice(2).map(Number)
if(!styles.length)styles.push(0,12,9)

const directions=Array.from({length:48},(_,k)=>{
  const t=(k+.413)*Math.PI*2/48
  return [Math.sin(t),Math.cos(t)]
})
const heights=[-9.17,.145,8.94]

// Inverse of the section frame times the part frame. Both are orthonormal.
function local(a,b){
  const m=[]
  for(let j=0;j<16;j+=4){
    const x=b[j]-(j===12?a[12]:0),y=b[j+1]-(j===12?a[13]:0),z=b[j+2]-(j===12?a[14]:0)
    for(let i=0;i<12;i+=4)m[j+i/4]=(j===12?1000:1)*(x*a[i]+y*a[i+1]+z*a[i+2])
  }
  return m
}

function cutpiece(mesh,name,y,range){
  const n=mesh.count,idx=[]
  let low=n,high=0
  for(let i=0;i<mesh.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2]
    if(Math.abs(1000*mesh.f[7*a+1]-y)>range&&
       Math.abs(1000*mesh.f[7*b+1]-y)>range&&
       Math.abs(1000*mesh.f[7*c+1]-y)>range)continue
    idx.push(a,b,c)
    low=Math.min(low,a,b,c)
    high=Math.max(high,a,b,c)
  }
  const u=new Float32Array(n),v=new Float32Array(n),w=new Float32Array(n)
  function project(frames,origin){
    const m=local(frames[origin],frames[name])
    for(let i=low;i<=high;i++){
      const x=1000*mesh.f[i*7],y=1000*mesh.f[i*7+1],z=1000*mesh.f[i*7+2]
      u[i]=m[0]*x+m[4]*y+m[8]*z+m[12]
      v[i]=m[1]*x+m[5]*y+m[9]*z+m[13]
      w[i]=m[2]*x+m[6]*y+m[10]*z+m[14]
    }
  }

  function section(y,rays){
    for(let j=0;j<idx.length;j+=3){
      // A triangle crossing this plane has exactly one vertex on one side
      // and two on the other. Put the isolated vertex first.
      let a=idx[j],b=idx[j+1],c=idx[j+2]
      const x=v[a]>y,q=v[b]>y,t=v[c]>y
      if(x===q&&q===t)continue
      if(x===q){const temp=a;a=c;c=temp}
      else if(x===t){const temp=a;a=b;b=temp}
      const ab=(y-v[a])/(v[b]-v[a]),ac=(y-v[a])/(v[c]-v[a])
      const x0=u[a]+ab*(u[b]-u[a]),z0=w[a]+ab*(w[b]-w[a])
      const dx=u[a]+ac*(u[c]-u[a])-x0,dz=w[a]+ac*(w[c]-w[a])-z0
      const div=dx*z0-x0*dz
      // Project each segment onto the radial probes. The outermost hit
      // represents the coupled surface of two overlapping cut patterns.
      for(let i=0;i<rays.length;i++){
        const sx=directions[i][0],sz=directions[i][1]
        const d=dx*sz-dz*sx
        if(Math.abs(d)<1e-8)continue
        const hit=(sx*z0-sz*x0)/d
        if(hit<0||hit>1)continue
        const r=div/d
        if(r>rays[i]&&r<115)rays[i]=r
      }
    }
  }
  return {project,section}
}

for(const style of styles){
  const body={},parts=[],joints=[],frames={}
  cinematicCostume(id=>{
    const mesh=body[id]=new Mesh()
    parts.push({id,mesh})
    return mesh
  },STYLES[style],style)
  if(!process.env.TITAN_BASIC){
    const updates=await fs.readFile(path.join(garments,style+'.bin'))
    assert.ok(applyFitting(parts,style,updates),'Fitting rejected for '+style)
  }
  for(const d of ['R','L']){
    const elbow='elbow'+d,wrist='hand'+d
    const piece=(name,y,h)=>cutpiece(body[name+d],name+d,y,h)
    joints.push({id:elbow,near:[piece('fore',0,94),piece('arm',-301,94),piece('elbow',0,92)]})
    joints.push({id:wrist,near:[piece('fore',-259,75),piece('hand',0,74)]})
  }
  const minimum={elbow:1e6,hand:1e6},rays=new Float32Array(directions.length)
  let missed=0,sections=0
  for(const action of ['listen','talk','reach','wave'])for(let i=0;i<17;i++){
    const phase=i/16*(action==='reach'?1:Math.PI*2),speed=(i%2)?-1:1,speak=Number(action==='talk')
    pose(style,-1,action,phase,speed,frames,undefined,.31,speak)
    aimGaze(style,frames,[.46*Math.cos(phase),1.53+.31*Math.sin(phase),-.672])
    costumePose(frames,action,phase,speed,speak)
    for(const {id,near} of joints){
      for(const part of near)part.project(frames,id)
      for(const y of heights){
        rays.fill(0)
        for(const part of near)part.section(y,rays)
        sections++
        const kind=id.slice(0,-1)
        for(let i=0;i<rays.length;i++){
          if(!rays[i])missed++
          minimum[kind]=Math.min(minimum[kind],rays[i])
        }
      }
    }
  }
  console.log({style,missed,minimum,sections,rays:sections*directions.length})
  assert.equal(missed,0,'Exposed joint section in slot '+style)
}

