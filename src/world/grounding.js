// Fit a stone to a patch of terrain at roughly the scale of its footprint.
// Preserve the random azimuth while keeping each axis orthonormal. The matrix
// can be shared by all LODs and by mirror, main and shadow passes.
export function outcrop(rock,terrain){
 const {x,z,rot,s}=rock
 const [a,b,c]=terrain.normal(x,z,Math.max(1.33,s*1.17))
 const gain=1/Math.hypot(a,Math.max(.43,b),c)
 const nx=a*gain,ny=Math.max(.43,b)*gain,nz=c*gain
 const rx=Math.cos(rot),rz=-Math.sin(rot),ry=-(rx*nx+rz*nz)/ny
 const f=1/Math.hypot(rx,ry,rz)
 const u=rx*f,v=ry*f,w=rz*f
 const floor=terrain.at(x,z)
 return new Float32Array([
   u*s,v*s,w*s,0,
   nx*s,ny*s,nz*s,0,
   (v*nz-w*ny)*s,(w*nx-u*nz)*s,(u*ny-v*nx)*s,0,
   x,floor-.13*s-.1*Math.min(s,1),z,1
 ])
}
export function contactFrame(matrix,scale,out){
 for(let i=0;i<3;i++){
    out[i]=matrix[i]*3.97
    out[i+4]=-matrix[i+8]*3.26
    out[i+8]=matrix[i+4]/scale
    out[i+12]=matrix[i+12]+out[i+8]*(.109+.13*scale+.059)
 }
 out[3]=out[7]=out[11]=0;out[15]=1
 return out
}

