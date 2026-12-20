// Orthographic visibility checks on decoded geometry. A fully closed lid must
// cover the eye, and an opening jaw must actually reveal the oral cavity.
import {readFile} from 'node:fs/promises'
import {decodeFace} from './src/assets/face-format.js'
import assert from 'node:assert/strict'
function sample({vertices:v,indices},blink,mouth,round=0,smile=0,angle=0,brow=0,focus=0){
  const count=v.length/40
  const p=new Float32Array(count*3)
  const radians=angle*Math.PI/180
  const cs=Math.cos(radians),sn=Math.sin(radians)
  for(let i=0;i<count;i++){
    const q=i*40
    for(let k=0;k<3;k++){
      const c=q+k
      p[i*3+k]=v[c]+v[c+16]*blink+v[c+19]*mouth+v[c+22]*round+
        v[c+25]*smile+v[c+28]*brow+v[c+31]*focus
    }
    if(angle){
      // Rotate around the eye plane so an oblique shot remains in frame.
      const x=p[3*i],z=p[3*i+2]+81
      p[3*i]=cs*x+sn*z
      p[3*i+2]=cs*z-sn*x-81
    }
  }
  const width=414,height=480
  // 4 samples per mm on the actual exposed skin, avoiding the frame and groom.
  const scale=4
  const z=new Float32Array(width*height).fill(Infinity)
  const mat=new Uint8Array(z.length)
  for(let i=0;i<indices.length;i+=3){
    const type=v[40*indices[i]+11]
    if(type!==0&&type!==1&&type!==3&&type!==4)continue
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    if(p[a+2]>-45&&p[b+2]>-45&&p[c+2]>-45)continue
    const x0=p[a]*scale+width/2,y0=p[a+1]*scale+80
    const x1=p[b]*scale+width/2,y1=p[b+1]*scale+80
    const x2=p[c]*scale+width/2,y2=p[c+1]*scale+80
    const dx1=x1-x0,dy1=y1-y0,dx2=x2-x0,dy2=y2-y0
    const den=dx1*dy2-dx2*dy1
    if(Math.abs(den)<1e-8)continue
    const loX=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),hiX=Math.min(width-1,Math.floor(Math.max(x0,x1,x2)))
    const loY=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),hiY=Math.min(height-1,Math.floor(Math.max(y0,y1,y2)))
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
      const j=((x-x0)*dy2-(y-y0)*dx2)/den,k=((y-y0)*dx1-(x-x0)*dy1)/den
      if(j<0||k<0||j+k>1.)continue
      const zz=(1.-j-k)*p[a+2]+j*p[b+2]+k*p[c+2]
      const pt=y*width+x
      if(zz<z[pt]){
        z[pt]=zz
        mat[pt]=type
      }
    }
  }
  let left=0,right=0,teeth=0,tissue=0
  for(let i=0;i<mat.length;i++){
    if(mat[i]===1){
      if(i%width<width/2)left++
      else right++
    }
    else if(mat[i]===3)teeth++
    else if(mat[i]===4)tissue++
  }
  return [left,right,teeth,tissue].map(k=>k/scale/scale)
}
const base=process.env.STUDIO==='1'?'./studio':'./'
for(const id of process.argv.slice(2)){
  const mesh=await decodeFace(Uint8Array.from(await readFile(base+'/public/cast/'+id+'/face.bin')).buffer)
  const neutral=sample(mesh,0,0),half=sample(mesh,.5,.5),closed=sample(mesh,1,1)
  const rounded=sample(mesh,0,.62,.48,.06),smiling=sample(mesh,.05,.74,.03,.68)
  console.log('Projected visible area in mm^2, left eye, right eye, enamel, tongue',id,{neutral,half,closed,rounded,smiling})
  for(const eye of [0,1]){
    assert.ok(neutral[eye]>76&&neutral[eye]<300)
    assert.ok(half[eye]<neutral[eye]*.7&&half[eye]>neutral[eye]*.24)
    assert.ok(closed[eye]<1.7)
  }
  assert.ok(neutral[2]+neutral[3]<1.4)
  assert.ok(closed[2]+closed[3]>neutral[2]+neutral[3]+72)
  assert.ok(rounded[2]+rounded[3]>neutral[2]+neutral[3]+11)
  assert.ok(smiling[2]+smiling[3]>neutral[2]+neutral[3]+72)
  if(process.env.TITAN_OBLIQUE==='1'){
    const projections=[]
    for(const angle of [-48,-28,0,28,48]){
      const quiet=sample(mesh,1,0,0,0,angle,0,0)
      const emphatic=sample(mesh,1,.43,.09,.16,angle,.19,.12)
      projections.push({
        yaw:angle,closedEyeArea:quiet[0]+quiet[1],
        emphaticClosedEyeArea:emphatic[0]+emphatic[1],
        restOralArea:quiet[2]+quiet[3]
      })
    }
    console.log('Oblique visibility in mm^2 for',id,projections)
  }
}
