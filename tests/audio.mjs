// npm run build && node tests/audio.mjs [--stress]
// No server, microphones or external URLs. Chrome decodes the deployed OGG
// bytes from the same local route as the rendering tests. The analyser taps
// the game's own master bus before the browser's physical output.
import {build} from 'esbuild'
import {testBrowser,dir} from './browser.mjs'
import assert from 'node:assert/strict'

const code=(await build({stdin:{resolveDir:dir,contents:`
  import {Sound,tracks} from './src/game/audio.js'
  import {game,step} from './tests/fixture.js'
  import {spawnVehicle} from './src/game/vehicles.js'
  const cfg={volume:62,music:36,fx:75,mute:false}
  const sound=new Sound(cfg)
  sound.menu()
  const sim=game('sandbox',{traffic:0,people:0})
  const cam={eye:[280,7,720],target:[280,6,714],first:false}
  const calls=[]
  sim.emit=(type,event)=>{
    if(type==='sfx'){calls.push(event);sound.sfx(event)}
  }
  const update=(dt=1/30)=>sound.update(sim,dt,cam)
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  let analyser
  const samples=new Float32Array(4096)
  function measure(){
    analyser.getFloatTimeDomainData(samples)
    let sum=0,peak=0,delta=0
    for(let i=0;i<samples.length;i++){
      const v=samples[i]
      sum+=v*v;peak=Math.max(peak,Math.abs(v))
      if(i)delta=Math.max(delta,Math.abs(v-samples[i-1]))
    }
    return {rms:Math.sqrt(sum/samples.length),peak,delta}
  }
  document.querySelector('button').onclick=()=>{
    sound.unlock()
    window.firstStream=sound.stream
    analyser=sound.ctx.createAnalyser()
    analyser.fftSize=samples.length
    sound.master.connect(analyser)
  }
  Object.assign(window,{sound,cfg,sim,step,tracks,update,wait,measure,cam,calls,spawnVehicle})
`},write:false,bundle:true,format:'iife',target:'chrome113'})).outputFiles[0].text
const {page,errors,warnings,requests,close}=await testBrowser({
  flags:['--autoplay-policy=document-user-activation-required']
})
try{
  await page.route('https://titan.test/_audio',route=>route.fulfill({
    contentType:'text/html',body:'<!doctype html><button>Start</button>'}))
  await page.goto('https://titan.test/_audio')
  await page.addScriptTag({content:code})
  assert.deepEqual(await page.evaluate(()=>[sound.playing,sound.ctx,sound.stream]),[false,null,null])
  assert.equal(requests.length,0)
  await page.click('button')
  await page.waitForFunction(()=>sound.playing&&sound.ctx.state==='running'&&sound.stream.currentTime>.2)
  console.log('Chrome',await page.evaluate(()=>[navigator.userAgent,sound.ctx.sampleRate]))
  const radio=[]
  const edge=[]
  for(let i=0;i<5;i++){
    if(i>0)await page.evaluate(i=>sound.radio(i),i)
    await page.waitForFunction(i=>sound.playing&&sound.stream.currentTime>.19&&
      sound.stream.currentSrc.endsWith(tracks[i].file),i)
    const r=await page.evaluate(i=>({id:tracks[i].id,seconds:sound.stream.duration,
      durationError:Math.abs(sound.stream.duration-tracks[i].duration),
      same:firstStream===sound.stream,loop:sound.stream.loop,...measure()}),i)
    assert.ok(r.durationError<.06&&r.same&&r.loop&&r.rms>.00015&&r.peak<1,JSON.stringify(r))
    radio.push(r)
    // Seek near the real boundary and let Chrome loop the stream itself.
    await page.evaluate(()=>{sound.stream.currentTime=sound.stream.duration-.32})
    await page.waitForFunction(()=>sound.playing&&sound.stream.currentTime<2&&sound.stream.currentTime>.09)
    const rms=await page.evaluate(()=>measure().rms)
    assert.ok(rms>.00015,'silent station after looping: '+r.id)
    edge.push(rms)
  }
  console.log('Streamed tracks',radio,'Post-loop RMS',edge)
  const cueSizes=await page.evaluate(async()=>{
    const names=['complete','record','discover','fail','cash','checkpoint','confirm','back','tick']
    const sizes={}
    for(const k of names){
      const b=await sound.cue(k)
      sizes[k]=b.length*b.numberOfChannels*4
    }
    return sizes
  })
  console.log('Cue PCM bytes',Object.values(cueSizes).reduce((a,b)=>a+b,0))
  assert.equal(Object.keys(cueSizes).length,9)
  const game=await page.evaluate(async()=>{
    sound.radio(-1)
    sound.pause(false)
    const p={x:280,z:715,y:5.09,dir:-Math.PI/2}
    const put=(key,opts)=>{
      sim.vehicle=Object.assign(spawnVehicle(key,p,'player'),opts)
      sim.vehicles=[sim.vehicle]
      update()
    }
    const tone=()=>sound.scene.layers.get('engine')?.src.playbackRate.value
    const voices=()=>[...sound.scene.layers.keys()]
    const reading=async(ms=235)=>{await wait(ms);return {...measure(),voices:voices(),rate:tone()}}
    update()
    const idle=await reading()
    step(sim,1.7,{gas:1,sprint:true})
    update()
    const accel=await reading()
    const matrix={}
    for(const key of ['moto','freight','jet','heli']){
      put(key,{speed:18,rpm:.76,rotorSpeed:.96})
      matrix[key]=await reading()
    }
    put('comet',{speed:25,rpm:.61,slip:.71,brake:true})
    sim.weather.change('storm',true)
    const law=spawnVehicle('patrol',{x:292,z:714,y:5.1,dir:0},'law')
    const npc=spawnVehicle('cab',{x:270,z:714,y:5.1,dir:0},'traffic')
    sim.vehicles.push(law,npc)
    sim.wanted.level=3
    sim.wanted.units=[law]
    update(.26)
    const chase=await reading()
    sim.vehicle.x=0;sim.vehicle.z=-1730;sim.vehicle.y=25
    update(.26)
    const tunnel=sound.scene.tunnel
    sim.wanted.clear()
    sim.vehicles=[]
    sim.vehicle=null
    sim.weather.change('clear',true)
    Object.assign(sim.player,p)
    update(.26)
    step(sim,.42,{gas:1,yaw:0})
    update(.26)
    const footsteps=await reading(78)
    const garage=sim.plan.rooms.find(b=>b.room.type==='garage')
    Object.assign(sim.player,{x:garage.x,z:garage.z,y:garage.y})
    update(.26)
    const workshop=voices().includes('shopFan')
    Object.assign(sim.player,{x:321,z:966,y:0,ground:-4,swimming:true})
    update(.26)
    step(sim,1.44,{gas:1,yaw:0})
    update(.26)
    const swim=await reading(95)
    const samples=[]
    for(const event of ['door','horn','jump','land','crash','siren','thunder','photo']){
      sound.sfx(event)
      await wait(97)
      samples.push([event,measure()])
    }
    const voicesInUse=sound.scene.shots.size
    const cacheBytes=[...sound.scene.clips.values()].reduce((s,b)=>s+b.length*4,0)
    return {idle,accel,matrix,chase,tunnel,footsteps,workshop,swim,calls,samples,voicesInUse,cacheBytes}
  })
  console.log('Scene',JSON.stringify(game))
  assert.ok(game.idle.rms>.001&&game.idle.rate<game.accel.rate)
  assert.ok(game.accel.voices.includes('nitro')&&game.accel.rms>game.idle.rms)
  for(const s of Object.values(game.matrix))assert.ok(s.rms>.001&&s.peak<1)
  assert.ok(game.matrix.jet.voices.includes('wakeL')&&game.matrix.heli.voices.includes('rotor'))
  for(const k of ['patrol','backup','rainL','pass','skid'])assert.ok(game.chase.voices.includes(k),k)
  assert.ok(game.tunnel&&game.workshop&&game.swim.voices.includes('foam'))
  assert.ok(game.calls.includes('step')&&game.calls.includes('splash'))
  for(const [,s] of game.samples)assert.ok(s.peak>0&&s.peak<1)
  assert.ok(game.voicesInUse<=46&&game.cacheBytes<4*1024*1024)
  const paused=await page.evaluate(async()=>{
    sound.pause(true)
    await wait(650)
    const stopped=measure()
    sound.ui('confirm')
    await wait(107)
    const confirm=measure()
    await wait(361)
    sound.sfx('shutter')
    await wait(97)
    return {stopped,confirm,shutter:measure(),layers:sound.scene.layers.size}
  })
  console.log('Pause',paused)
  assert.ok(paused.stopped.peak<.0001&&paused.confirm.rms>.0001&&paused.shutter.rms>.0001&&paused.layers===0)
  // Controls preserve a single stream through rapid switching, ducking and
  // page backgrounding. Short UI sounds remain available while paused.
  const mixer=await page.evaluate(async()=>{
    for(let i=0;i<30;i++)sound.radio(i%5)
    sound.radio(0)
    await wait(420)
    const ducked=sound.music.gain.value
    sound.pause(false)
    await wait(450)
    const full=sound.music.gain.value
    cfg.volume=24;cfg.music=17;cfg.fx=13;sound.sync()
    await wait(490)
    return {ducked,full,music:sound.music.gain.value,fx:sound.fx.gain.value,
      main:sound.master.gain.value,playing:sound.playing,same:firstStream===sound.stream}
  })
  console.log('Mixer',mixer)
  assert.ok(mixer.ducked<mixer.full*.55&&mixer.playing&&mixer.same)
  assert.ok(Math.abs(mixer.main-.24)<.01&&Math.abs(mixer.fx-.13)<.01&&mixer.music<mixer.full)
  await page.evaluate(()=>{sound.menu();sound.hidden(true)})
  await page.waitForFunction(()=>!sound.playing&&sound.ctx.state==='suspended'&&sound.stream.paused)
  await page.evaluate(()=>sound.hidden(false))
  await page.waitForFunction(()=>sound.playing&&sound.ctx.state==='running')
  await page.evaluate(()=>{cfg.mute=true;sound.sync()})
  await page.waitForFunction(()=>!sound.playing&&!sound.effects&&sound.ctx.state==='suspended')
  await page.evaluate(()=>{cfg.mute=false;cfg.music=0;sound.sync()})
  await page.waitForFunction(()=>sound.ctx.state==='running'&&!sound.playing&&sound.effects)
  await page.evaluate(()=>{cfg.fx=0;sound.sync()})
  await page.waitForFunction(()=>sound.ctx.state==='suspended'&&!sound.effects)
  await page.evaluate(()=>{cfg.music=36;sound.sync()})
  await page.waitForFunction(()=>sound.playing&&!sound.effects&&sound.ctx.state==='running')
  if(process.argv.includes('--stress'))await stress(page)
  await page.evaluate(()=>{cfg.volume=0;sound.sync()})
  await page.waitForFunction(()=>sound.ctx.state==='suspended'&&!sound.playing)
  await page.evaluate(()=>{sound.dispose();sound.dispose()})
  await page.waitForFunction(()=>!sound.playing&&!sound.stream&&sound.ctx.state==='closed')
  assert.deepEqual(errors,[])
  console.log('Passed. Asset requests',requests.length,'warnings',warnings)
} finally {await close()}


// Optional longer run. Measure the main-thread update cost on this browser,
// independent of GPU and audio-render-thread timings. No frame-rate inference.
async function stress(page){
  const report=await page.evaluate(async()=>{
    const result={frames:0,events:0,maxLayers:0,maxShots:0,maxLevel:0,muted:0}
    const p={x:280,z:715,y:5.09,dir:-Math.PI/2}
    const models=['comet','hatch','cab','saloon','dune','volt','van','freight','patrol','moto','jet','heli']
    const cues=['crash','horn','door','siren','thunder','shutter','complete','record','fail','confirm','tick','cash','checkpoint','discover','back']
    const put=key=>{
      sim.vehicle=Object.assign(spawnVehicle(key,p,'player'),{
        speed:24,rpm:.55,rotorSpeed:.7,slip:.41,boosting:true
      })
      sim.vehicles=[sim.vehicle]
      sim.weather.change('storm',true)
      sim.wanted.level=4
      for(let i=0;i<82;i++){
        const car=spawnVehicle(i<6?'patrol':'cab',{x:292+i*1.1,z:706+i*.36,y:5.2,dir:-.72},i<6?'law':'traffic')
        car.vx=-3;car.vz=-1;car.speed=5
        sim.vehicles.push(car)
      }
    }
    const updates=[]
    sound.pause(false)
    cfg.volume=100;cfg.music=100;cfg.fx=100
    sound.sync()
    for(let i=0;i<1500;i++){
      if(i%30===0)put(models[i/30%models.length])
      if(i%113===0)sound.radio((i/113)%5)
      if(i%163===145)sound.pause(true)
      if(i%163===150)sound.pause(false)
      if(i%375===311)sound.hidden(true)
      if(i%375===319)sound.hidden(false)
      if(i%375===252){cfg.mute=true;sound.sync()}
      if(i%375===259){cfg.mute=false;sound.sync()}
      if(i%7===0){
        sound.sfx(cues[(i/7)%cues.length])
        result.events++
      }
      sim.vehicle.rpm=.5+.46*Math.sin(i*.108)
      sim.vehicle.speed=26+12*Math.sin(i*.068)
      sim.vehicle.boosting=i%51>39
      sim.input={gas:i%50>10}
      const start=performance.now()
      update(1/60)
      updates.push(performance.now()-start)
      result.maxLevel=Math.max(result.maxLevel,measure().peak)
      result.maxLayers=Math.max(result.maxLayers,sound.scene.layers.size)
      result.maxShots=Math.max(result.maxShots,sound.scene.shots.size)
      if(!sound.effects)result.muted++
      result.frames++
      await new Promise(resolve=>requestAnimationFrame(resolve))
    }
    sound.pause(true)
    sound.radio(-1)
    await wait(2450)
    result.remaining=[sound.scene.layers.size,sound.scene.shots.size,sound.voices.size,measure().rms]
    result.cache=[sound.scene.clips.size,sound.buffers.size]
    updates.sort((a,b)=>a-b)
    const sum=updates.reduce((a,b)=>a+b)
    result.updateMs={mean:sum/result.frames,p95:updates[Math.floor(result.frames*.95)],
      p99:updates[Math.floor(result.frames*.99)],max:updates.at(-1)}
    return result
  })
  console.log('Stress',report)
  assert.equal(report.frames,1500)
  assert.ok(report.maxLevel<.99&&report.maxLevel>.035)
  assert.ok(report.maxLayers<=25&&report.maxShots<=46)
  assert.ok(report.cache[0]<=14&&report.cache[1]===9)
  assert.deepEqual(report.remaining,[0,0,0,0])
}
