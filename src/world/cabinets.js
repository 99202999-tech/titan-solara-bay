// Turbo 89 in metres. The GLB origin is on the interior floor, with the
// controls facing local +Z. Keep both sides clear for the camera and player.
export const cabinets=[
 {x:-424.65,y:5.26,z:665.4,rot:0}, // Café Mar, next to the rear booth
 {x:533,y:5.26,z:665,rot:0},       // Pixel Playa, end of the arcade row
 {x:-784.65,y:5.26,z:545.4,rot:0}  // Mercado Vista, beside the shelves
]

// Use the approach to the controls, never the back of a machine. In the
// adjacent aisle the venue's own shop or café action remains available.
export function atCabinet(player){
 for(const {x,y,z,rot} of cabinets){
   const dx=player.x-x,dz=player.z-z
   if(dx*dx+dz*dz>2.35**2||Math.abs(player.y-y)>.8)continue
   const c=Math.cos(rot),s=Math.sin(rot)
   if(dx*s+dz*c>.32&&Math.abs(dx*c-dz*s)<1.36)return true
 }
 return false
}
