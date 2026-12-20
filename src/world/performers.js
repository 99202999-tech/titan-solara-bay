// Called from the world worker on approach to a conversation. Imported only
// for high-detail scenes. A missed deadline falls back to local construction.
import {cinematicCostume} from '../assets/people-tailored.js'
import {Mesh} from '../core/mesh.js'
import {person} from '../assets/people.js'
export function perform(style,fine){
  if(fine==='tailored')return person(new Mesh(),style,-1,false,cinematicCostume).map(({id,mesh})=>({id,mesh:mesh.freeze()}))
  return person(new Mesh(),style,-1,fine).filter(p=>!fine||p.id==='head').map(({id,mesh})=>({id,mesh:mesh.freeze()}))
}
