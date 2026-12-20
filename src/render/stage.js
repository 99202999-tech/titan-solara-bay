// Radio Horizonte uses the landmark's origin, scale and orientation.
export function drawStage(m,set,o,flags,t){
 m.r.batch.place(set.stage,o.x,o.y,o.z,o.rot,o.s,flags)
}
