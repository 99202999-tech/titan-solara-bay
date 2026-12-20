// npm run build && node tests/horizonte-audio.mjs [--stress]
// Uses Chrome's own Web Audio renderer, with requests confined to local dist.
import {build} from 'esbuild'
import {testBrowser,dir} from './browser.mjs'
import assert from 'node:assert/strict'

const source=(await build({stdin:{resolveDir:dir,contents:`
 import {Sound} from './src/game/audio.js'
 import {renderScore,Horizonte,recorderPCM,themes,tapeCues,cycle} from './src/game/horizonte-audio.js'
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const cfg={music:100,fx:0,volume:100,mute:false}
 const sound=new Sound(cfg)
 let analyser
 // On software-only runners the audio device can advance more slowly
 // than wall time. Compare envelopes on the clock which drives the gain.
 async function listen(ms){
   const end=sound.ctx.currentTime+ms/1000,limit=performance.now()+12000
   while(sound.ctx.currentTime<end){
     if(performance.now()>limit)throw Error('Web Audio clock stalled')
     await wait(19)
   }
 }
 const values=new Float32Array(4096)
 const counters={created:0,ready:0,terminated:0}
 const Native=window.Worker
 window.Worker=class extends Native{
   constructor(...args){
     super(...args)
     counters.created++
     this.addEventListener('message',()=>counters.ready++)
   }
   terminate(){counters.terminated++;super.terminate()}
 }
 function power(a){
   let sum=0,peak=0
   for(const v of a){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
   return {rms:Math.sqrt(sum/a.length),peak}
 }
 function measured(){
   analyser.getFloatTimeDomainData(values)
   return power(values)
 }
 document.querySelector('button').onclick=()=>{
   sound.radio(-1)
   sound.pause(false)
   sound.story('pier')
   sound.unlock()
   analyser=sound.ctx.createAnalyser()
   analyser.fftSize=values.length
   sound.master.connect(analyser)
 }
 Object.assign(window,{renderScore,Horizonte,recorderPCM,Sound,themes,tapeCues,cycle,wait,listen,cfg,sound,counters,power,measured})
`},write:false,bundle:true,format:'esm',target:'chrome113',minify:true})).outputFiles[0].text
const {page,errors,warnings,requests,close}=await testBrowser({
 flags:['--autoplay-policy=document-user-activation-required']
})
try{
  await page.route('https://titan.test/_horizonte',route=>route.fulfill({
    contentType:'text/html',body:'<!doctype html><button>Start</button>'}))
  await page.goto('https://titan.test/_horizonte')
  await page.addScriptTag({type:'module',content:source})
  await page.waitForFunction(()=>window.themes)
  console.log('Chrome',await page.evaluate(()=>navigator.userAgent))
  const renders=[]
  for(const name of await page.evaluate(()=>themes)){
    const take=await page.evaluate(async name=>{
      const t=performance.now()
      const buf=await renderScore(name)
      const elapsed=performance.now()-t
      const l=buf.getChannelData(0),r=buf.getChannelData(1)
      const rate=buf.sampleRate,n=buf.length
      let cross=0,sum=0,quiet=1
      for(let i=0;i<n;i++){
        cross+=l[i]*r[i]
        sum+=l[i]*l[i]+r[i]*r[i]
      }
      for(let i=0;i<n;i+=rate/2)quiet=Math.min(quiet,power(l.subarray(i,i+rate/2)).rms)
      // Let Chrome loop through an actual boundary. Start exactly 1/4 s
      // before the end so we can compare the first and last sample, too.
      const ctx=new OfflineAudioContext(2,rate/2,rate)
      const src=ctx.createBufferSource()
      src.buffer=buf;src.loop=true
      src.connect(ctx.destination)
      src.start(0,cycle-.25)
      const result=await ctx.startRendering()
      const edge=result.getChannelData(0),half=rate/4
      const seam=Math.abs(edge[half]-edge[half-1])
      const error=Math.max(Math.abs(edge[half]-l[0]),Math.abs(edge[half-1]-l[n-1]))
      if(name==='pier')window.reference=buf
      return {name,elapsed,rate,length:n,memory:n*8,seam,error,quiet,correlation:2*cross/sum,
        left:power(l),right:power(r),start:power(l.subarray(0,n/2)),answer:power(l.subarray(n/2))}
    },name)
    renders.push(take)
    assert.equal(take.length,take.rate*34)
    assert.ok(take.memory<=7*1024*1024&&take.quiet>.004)
    assert.ok(take.seam<.05&&take.error<.0001)
    assert.ok(take.correlation>.3&&take.correlation<.987)
    for(const v of [take.left,take.right,take.start,take.answer]){
      assert.ok(v.peak<.71&&v.rms>.04&&v.rms<.13)
    }
  }
  console.log('Scores',JSON.stringify(renders))
  const worker=await page.evaluate(async()=>{
    const active=window.Worker
    window.Worker=undefined
    const rerender=await renderScore('pier')
    window.Worker=active
    let error=0
    for(let k=0;k<2;k++){
      const a=reference.getChannelData(k),b=rerender.getChannelData(k)
      for(let i=0;i<a.length;i++)error=Math.max(error,Math.abs(a[i]-b[i]))
    }
    window.reference=null
    const completed={...counters}
    const abort=new AbortController()
    const pending=renderScore('afterdark',abort.signal)
    await wait(8);abort.abort()
    const cancelled=(await pending)===null
    return {completed,current:{...counters},error,cancelled}
  })
  console.log('Worker',worker)
  assert.deepEqual(worker.completed,{created:6,ready:6,terminated:6})
  assert.equal(worker.current.created,worker.current.terminated)
  assert.ok(worker.cancelled&&worker.error<.000005)
  const clips=await page.evaluate(async()=>{
    const results={}
    for(const name of tapeCues){
      const ctx=new OfflineAudioContext(2,3*24000,24000)
      const m=ctx.createGain(),fx=ctx.createGain()
      m.connect(ctx.destination);fx.connect(ctx.destination)
      const deck=new Horizonte(ctx,m,fx,ctx.createGain(),ctx.createGain())
      deck.effects=true
      const first=deck.tape(name),again=deck.tape(name)
      const result=await ctx.startRendering()
      const sample=result.getChannelData(0)
      results[name]={first,again,...power(sample),end:power(sample.subarray(24000*2.85)).rms}
      deck.dispose()
    }
    return results
  })
  console.log('Recorder',JSON.stringify(clips))
  for(const [name,r] of Object.entries(clips)){
    assert.ok(r.first&&!r.again)
    assert.ok(r.rms>.01&&r.peak<.69,name)
    assert.ok(name==='play'?r.end>.002:r.end<.018,name)
  }
  const unavailable=await page.evaluate(()=>{
    const ac=window.AudioContext
    try{
      window.AudioContext=undefined
      const s=new Sound({music:0,volume:100,fx:100,mute:false})
      s.radio(-1);s.pause(false);s.unlock()
      s.story('dawn')
      const outcome=[s.ctx,s.tape('signal')]
      s.story(null);s.dispose()
      return outcome
    }finally{window.AudioContext=ac}
  })
  assert.deepEqual(unavailable,[null,false])
  assert.deepEqual(requests,[])
  await page.click('button')
  await page.waitForFunction(()=>sound.horizonte?.song&&sound.ctx.state==='running')
  const score=await page.evaluate(async()=>{
    const deck=sound.horizonte
    const first=deck.song
    await listen(520)
    const meter=measured()
    sound.story('pier')
    const same=first===deck.song
    sound.pause(true)
    const offset=deck.cursor
    await wait(120)
    const silence=!deck.voices.size
    sound.pause(false)
    await listen(260)
    return {same,meter,offset,silence,resume:measured(),reused:first.src.buffer===deck.song?.src.buffer}
  })
  console.log('Score while radio disabled',score)
  assert.ok(score.same&&score.silence&&score.reused&&score.offset>.1&&score.resume.rms>.002&&score.meter.rms>.005)
  assert.deepEqual(requests,[])
  await page.evaluate(()=>{
    sound.story(null)
    cfg.music=100;cfg.fx=85
    sound.primeStory('studio')
  })
  await page.waitForFunction(()=>sound.horizonte.ready&&sound.horizonte.bank.size===9)
  const prime=await page.evaluate(async()=>{
    const deck=sound.horizonte,music=deck.ready
    await listen(1210)
    const station=sound.station.gain.value
    const silent=measured()
    const active=deck.song!=null
    const error=[...deck.bank].reduce((error,[id,buf])=>{
       const a=buf.getChannelData(0),b=recorderPCM(id)
       for(let i=0;i<a.length;i++)error=Math.max(error,Math.abs(a[i]-b[i]))
       return error
    },0)
    const before=counters.created
    sound.story('studio')
    const ignored=!sound.primeStory('dawn')
    const reused=deck.song?.src.buffer===music
    await listen(160)
    return {station,silent,active,error,ignored,reused,extra:counters.created-before}
  })
  console.log('Prepared score',prime)
  assert.ok(prime.station>.94&&!prime.active&&prime.silent.peak<.00015)
  assert.ok(prime.error<.000005&&prime.reused&&prime.ignored&&prime.extra===0)
  const clues=await page.evaluate(async()=>{
    cfg.music=0;cfg.fx=100;sound.sync()
    await listen(350)
    const silent=measured()
    const accept=sound.tape('play')
    await listen(805)
    const hiss=measured()
    sound.pause(true)
    await listen(300)
    const paused=measured(),reject=!sound.tape('signal')
    sound.pause(false)
    await listen(310)
    const resumed=measured()
    sound.tape('stop')
    await listen(730)
    const stopped=measured()
    return {silent,accept,hiss,paused,reject,resumed,stopped}
  })
  console.log('FX only',clues)
  assert.ok(clues.accept&&clues.reject&&clues.hiss.rms>.001&&clues.resumed.rms>.001)
  for(const v of [clues.silent,clues.paused,clues.stopped])assert.ok(v.peak<.00015)
  const interruption=await page.evaluate(async()=>{
    const deck=sound.horizonte
    sound.tape('signal')
    await listen(612)
    sound.pause(true)
    const offset=deck.bookmark?.pos
    sound.hidden(true);await wait(95)
    sound.hidden(false)
    await listen(220)
    const silent=measured()
    const before=sound.ctx.currentTime
    sound.pause(false)
    const after=sound.ctx.currentTime
    const resumed=[...deck.voices].find(v=>v.kind==='signal'&&!v.ending)
    // The hardware clock may advance between the call and our assertion.
    // The saved offset must put the new start within the call itself.
    const expected=resumed?.start+offset
    const drift=Math.max(0,before-expected,expected-after)
    await listen(720)
    const long=measured()
    sound.pause(true)
    sound.story(null)
    sound.pause(false)
    await listen(240)
    return {offset,silent,drift,long,forgotten:!deck.bookmark&&!deck.voices.size}
  })
  console.log('Recording interrupted by pause and tab switch',interruption)
  assert.ok(interruption.offset>.55&&interruption.offset<2.1&&interruption.drift<1/24000)
  assert.ok(interruption.silent.peak<.00015&&interruption.long.rms>.004&&interruption.forgotten)
  await page.evaluate(()=>{
    cfg.music=55;sound.radio(0)
    sound.story('studio')
  })
  await page.waitForFunction(()=>sound.playing&&sound.horizonte.song)
  const radios=await page.evaluate(async()=>{
    const deck=sound.horizonte,a=sound.stream
    await listen(530)
    const attenuation=sound.station.gain.value
    sound.tape('ferry')
    await listen(160)
    sound.tape('stop')
    await listen(410)
    const recovered=deck.score.gain.value
    sound.tape('onair')
    await listen(125)
    const duck=deck.score.gain.value
    sound.hidden(true)
    await wait(126)
    const hidden=[sound.playing,deck.voices.size]
    sound.hidden(false)
    await listen(240)
    const resumed=!!deck.song
    sound.story(null)
    await listen(1690)
    return {attenuation,recovered,duck,hidden,resumed,level:sound.station.gain.value,same:sound.stream===a,
      active:sound.playing,count:deck.voices.size,forgotten:!deck.ready&&!deck.pending}
  })
  console.log('Radio hand-off',radios)
  assert.deepEqual(radios.hidden,[false,0])
  assert.ok(radios.recovered>.94)
  assert.ok(radios.attenuation<.04&&radios.duck<.54&&radios.level>.97)
  assert.ok(radios.resumed&&radios.same&&radios.active&&radios.forgotten&&!radios.count)
  if(process.argv.includes('--stress')){
    const load=await page.evaluate(async()=>{
      cfg.music=100;cfg.fx=100
      const deck=sound.horizonte
      let max=0,peak=0,accepted=0
      for(let i=0;i<512;i++){
        if(!(i%8))sound.story(themes[Math.floor(i/8)%themes.length])
        if(i%49===40)sound.pause(true)
        if(i%49===43)sound.pause(false)
        if(i%157===131)sound.hidden(true)
        if(i%157===138)sound.hidden(false)
        if(i%99===53||i%99===57){cfg.mute=i%99===53;sound.sync()}
        if(sound.tape(tapeCues[i%tapeCues.length]))accepted++
        max=Math.max(max,deck.voices.size)
        if(i%4===0){
          peak=Math.max(peak,measured().peak)
          await wait(13)
        }
      }
      sound.story(null);sound.radio(-1);sound.pause(true)
      await listen(1150)
      return {accepted,max,peak,remaining:deck.voices.size,meter:measured(),pending:!!deck.pending||!!deck.heating,
        retained:!!deck.ready,workers:{...counters},samples:deck.bank.size,
        bytes:[...deck.bank.values()].reduce((s,b)=>s+b.length*4,0)}
    })
    console.log('Stress',load)
    assert.ok(load.accepted>32&&load.max<=9&&load.peak<.99)
    assert.ok(!load.remaining&&!load.pending&&!load.retained&&load.meter.peak<.0001)
    assert.equal(load.workers.created,load.workers.terminated)
    assert.ok(load.bytes<1.45*1024*1024&&load.samples<=9)
  }
  await page.evaluate(()=>{sound.menu();sound.dispose();sound.dispose()})
  await page.waitForFunction(()=>sound.ctx.state==='closed')
  assert.deepEqual(errors,[])
  console.log('Passed. Asset requests',Array.from(new Set(requests)),'warnings',warnings)
}finally{await close()}

