import {story} from './story.js'
import {scenes} from './cinema.js'
// Only file scenes the player has already reached. An old edition of an
// episode can be complete even if that build did not yet have a cutscene.
export function availableScenes(save,job){
 const complete=save.jobs[job.id]?.count>0||job.index<save.story
 const last=complete?job.steps.length:save.trip?.id===job.id?save.trip.step:0
 return job.steps.filter((step,i)=>i<last&&step.who&&scenes[step.id])
}
export function lookupScene(save,id){
 for(const job of story){
   const stage=availableScenes(save,job).find(s=>s.id===id)
   if(stage)return stage
 }
}
// A paused world is shared read-only. Dialogue, pose, time and atmospheric
// state live in a short-lived view. There is deliberately no save method.
const shootAt={pier:17.61,studio:17.8,print:10.1,port:16.5,hull:14.5,pits:17.37,
   faro:17.58,pitstop:17.9,sands:17.81,splice:19.1,summit:6.25,live:18.11}
export function playback(sim,stage){
 return {
  cfg:sim.cfg,save:{choices:{...sim.save.choices},ending:sim.save.ending,radio:sim.save.radio},
  jobs:{stage},time:sim.time,frame:sim.frame,people:sim.people.filter(p=>p.fixed),
  vehicles:sim.vehicles.filter(v=>v.owner==='public'&&v!==sim.vehicle),
  player:{...sim.player},vehicle:null,focus:stage,weather:{hour:shootAt[stage.id]||17.5,rain:0,cloud:.19,mist:0,flash:0},
  walls:sim.walls,floorAt:sim.floorAt.bind(sim)
 }
}

