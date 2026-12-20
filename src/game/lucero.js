// One angular clock for the ride, camera, standard wheel and Blender model.
const {PI,cos,sin}=Math
export const spokes=20,step=2*PI/spokes,omega=.117
export function boardWheel(time){
 const nearest=Math.round((-PI*.5-omega*time)/step)
 const phase=time*omega+nearest*step
 return {start:time,index:((nearest%spokes)+spokes)%spokes,phase,initial:phase,exterior:false}
}
export function advanceWheel(ride,time){
  const progress=(time-ride.start)*omega
  ride.phase=ride.initial+progress
  return progress>=2*PI
}
export function wheelCamera(ride,yaw,pitch,zoom=1){
 const phi=ride.phase
 const y=30.15+23*sin(phi),z=899-23*cos(phi)
 if(ride.exterior){
   const distance=zoom*14
   const eye=[-360+distance*cos(yaw),y+4.4+pitch*4,z+distance*sin(yaw)]
   return {eye,target:[-360,y-1.08,z],first:true,near:.08,fov:57,ground:2}
 }
 const eye=[-359.74,y-1.152,z]
 return {eye,target:[eye[0]+sin(yaw),eye[1]+Math.tan(pitch),eye[2]-cos(yaw)],first:true,
   near:.038,fov:Math.max(33,Math.min(83,68*zoom)),ground:2}
}

