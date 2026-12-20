// Local Chrome verification. No microphone, website, speech model or dist required.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {testBrowser,dir} from '../../tests/browser.mjs'

const source=path.resolve(process.argv[2]||path.join(dir,'public','cues','archief'))
const keys=['negen','kade','lijn','kind','teo','starter','boek']
const recordings={}
for(const key of keys){
  const bytes=await readFile(path.join(source,key+'.ogg'))
  assert.equal(bytes.subarray(0,4).toString(),'OggS',key)
  assert.ok(bytes.length<60000,key+' archive size')
  recordings[key]=bytes.toString('base64')
}
const {page,errors,warnings,requests,close}=await testBrowser({})
try{
  const result=await page.evaluate(async data=>{
    const report=[]
    for(const rate of [24000,44100,48000]){
      const decoder=new OfflineAudioContext(1,1,rate)
      const clips=[]
      for(const [name,bytes] of Object.entries(data)){
        const encoded=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))
        const audio=await decoder.decodeAudioData(encoded.buffer)
        clips.push({name,audio})
      }
      const renderer=new OfflineAudioContext(1,clips.reduce((n,c)=>n+c.audio.length,0),rate)
      let frame=0
      for(const {audio} of clips){
        const src=renderer.createBufferSource()
        src.buffer=audio
        src.connect(renderer.destination)
        src.start(frame/rate)
        frame+=audio.length
      }
      const pcm=(await renderer.startRendering()).getChannelData(0)
      function peak(a){
        let max=0
        for(const v of a)max=Math.max(max,Math.abs(v))
        return max
      }
      let pos=0
      for(const {name,audio} of clips){
        const a=pcm.subarray(pos,pos+audio.length)
        let sq=0,gap=0,quiet=0
        for(const s of a){
          sq+=s*s
          quiet=Math.abs(s)<.035?quiet+1:0
          gap=Math.max(gap,quiet)
        }
        report.push({name,rate,seconds:audio.duration,channels:audio.numberOfChannels,
          rms:Math.sqrt(sq/a.length),peak:peak(a),edge:Math.max(Math.abs(a[0]),Math.abs(a.at(-1))),
          quiet:gap/rate,bytes:audio.length*4,front:peak(a.subarray(0,rate/2)),tail:peak(a.subarray(-rate/2))})
        pos+=audio.length
      }
      // Drop each context after one complete replay at the selected sample rate.
    }
    return {agent:navigator.userAgent,report}
  },recordings)
  console.log(result.agent)
  console.table(result.report.filter(c=>c.rate===24000).map(c=>({
    file:c.name,seconds:c.seconds.toFixed(3),peak:c.peak.toFixed(3),rms:c.rms.toFixed(3),
    maxPause:c.quiet.toFixed(3),edge:c.edge.toFixed(4)
  })))
  assert.equal(result.report.length,keys.length*3)
  for(const c of result.report){
    const detail=JSON.stringify(c)
    assert.equal(c.channels,1,detail)
    assert.ok(c.seconds>1.3&&c.seconds<7,detail)
    assert.ok(c.rms>.04&&c.rms<.14&&c.peak<.76,detail)
    assert.ok(c.front>.102&&c.tail>.09&&c.quiet<.94,detail)
    assert.ok(c.edge<.085,detail)
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(requests,[])
  if(process.argv[3]){
    const timing=Object.fromEntries(result.report.filter(c=>c.rate===24000).map(c=>[c.name,+c.seconds.toFixed(6)]))
    await writeFile(process.argv[3],JSON.stringify(timing,null,2)+'\n')
  }
  console.log('Passed at 24, 44.1 and 48 kHz. Warnings',warnings)
}finally{await close()}

