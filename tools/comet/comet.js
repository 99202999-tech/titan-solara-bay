import {Mesh} from '../../src/core/mesh.js'
import {shell} from './comet-shell.js'
import {cabin} from './comet-cabin.js'
import {frontEnd,rearEnd} from './comet-fascia.js'
import {sideDetails,cometKits} from './comet-kit.js'
import {roadWheel,brakeCaliper} from './comet-wheel.js'

function pair(n){return {[-1]:new Mesh(n),1:new Mesh(n)}}
export function buildComet(){
  const body=new Mesh(24576),doors=pair(3072)
  const glass=new Mesh(512),panes=pair(192),lamps=new Mesh(768)
  shell(body,doors)
  cabin(body,doors,glass,panes)
  sideDetails(body,doors)
  rearEnd(body)
  frontEnd(body,lamps)
  const frontRim=new Mesh(4096),rearRim=new Mesh(4096),caliper=new Mesh(128)
  roadWheel(frontRim,0)
  roadWheel(rearRim,1)
  brakeCaliper(caliper)
  const kits=cometKits(),street=new Mesh(1024),rally=new Mesh(1536),decals=pair(96)
  kits.street(street)
  kits.rally(rally,decals)
  return {body,left:doors[-1],right:doors[1],glass,leftGlass:panes[-1],rightGlass:panes[1],lamps,
    frontRim,rearRim,caliper,street,rally,rallyLeft:decals[-1],rallyRight:decals[1]}
}
