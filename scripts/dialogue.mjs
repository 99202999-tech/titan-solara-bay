// Authoring tool. Guest performances are recorded separately and never used
// as synthesis inputs. Only the licensed English cast is generated here.
import {scenes,clipFor} from '../src/game/cinema.js'
import {story} from '../src/game/story.js'
import {writeFile} from 'node:fs/promises'
const cast=[]
const add=(id,speaker,text,effect='clear')=>cast.push({id,speaker,text,effect})
for(const scene of Object.values(scenes))for(const l of scene.lines){
 if(!l.who||l.clip)continue
 if(!l.performance)add(clipFor(l).slice(9),l.who,l.en)
 if(l.who==='alex')add(clipFor(l,1).slice(9),'alexF',l.en)
}
for(const j of story){
 add('call-'+j.index,j.voice,j.brief,'radio')
 for(const [i,s] of j.steps.entries())if(s.line)add('call-'+j.index+'-'+i,j.voice,s.line,'radio')
}
if(new Set(cast.map(c=>c.id)).size!==cast.length||cast.some(c=>!/^[a-z0-9-]+$/.test(c.id)))throw Error('Invalid dialogue ids')
await writeFile('tools/voice/cast.json',JSON.stringify(cast,null,2)+'\n')
console.log('Performances',cast.length,cast.reduce((t,c)=>t+c.text.length,0),'characters')

