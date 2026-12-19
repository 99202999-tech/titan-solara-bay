import {RoadNet} from '../src/world/roads.js'
import {Terrain} from '../src/world/terrain.js'
import {Plan} from '../src/world/plan.js'
import {Simulation,restingInput} from '../src/game/game.js'
import {fresh} from '../src/game/profile.js'
import {PRESETS} from '../src/core/config.js'
let shared
export function fixture(){
 if(shared)return shared
 const roads=new RoadNet(),terrain=new Terrain(roads),plan=new Plan(terrain)
 return shared={roads,terrain,plan,walls:plan.walls}
}
export function game(mode='story',override={}){
 const world=fixture()
 const events=[]
 const cfg={...PRESETS.Low,autoSave:true,km:true,steering:1,trafficAssist:true,...override}
 const sim=new Simulation(world,cfg,typeof mode==='object'?mode:fresh(mode),(type,data)=>events.push({type,data}))
 sim.events=events
 return sim
}
export function step(sim,secs,user={},hz=60){
 const input={...restingInput,...user}
 for(let i=0;i<Math.round(secs*hz);i++)sim.update(input,1/hz)
 return sim
}
