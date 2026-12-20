// Standalone browser test. The actual FARO decoders and English recordings
// run against the local build. The sound output is muted downstream of Voice.
import {build} from 'esbuild'
import {testBrowser,dir} from './browser.mjs'
import {cuts,peaks} from '../src/game/tapes.js'
import {scenes} from '../src/game/cinema.js'
import assert from 'node:assert/strict'

for(const line of cuts.flatMap(t=>t.lines).filter(l=>l.speaker==='Dani Marín')){
  const take=Object.values(scenes).flatMap(s=>s.lines).find(l=>l.clip===line.clip)
  assert.equal(line.en,take.en)
  assert.equal(line.nl,take.nl)
}

const code=(await build({write:false,bundle:true,target:'chrome113',format:'iife',
 stdin:{resolveDir:dir,contents:`
  import {openDeck} from './src/ui/deck.js'
  import {preferences,storePreferences} from './src/core/config.js'
  import {Voice} from './src/game/voice.js'
  const cfg=preferences({preset:'Low'})
  cfg.reduced=true
  const sound={cfg,story(){},tape(){},pause(){}}
  const voice=new Voice(sound)
  const played=window.played=[]
  const start=voice.resume.bind(voice)
  voice.resume=()=>{
     const before=voice.active
     start()
     if(!before&&voice.active){
        if(!voice.current.data.bins.some(v=>v>0))throw Error('Silent recording')
        played.push(voice.current.path)
        // SwiftShader can take longer than a short line to draw a frame
        // on shared CPUs. Pause on the actual source start, not a frame.
        if(window.pauseOnStart!=null){
           const btn=document.querySelector('[data-clip="'+window.pauseOnStart+'"]')
           window.pauseOnStart=null
           queueMicrotask(()=>{
              if(voice.current?.path==='archief/teo')window.dispatchEvent(new Event('blur'))
              else btn.click()
           })
        }
     }
  }
  window.app={cfg,sound,voice,state:'world',get canDrive(){return this.state==='world'},
    controls:{clear(){},unlockPointer(){}},hud:{root:document.querySelector('#hud')},
    sim:{save:{seen:[]},jobs:{stage:{type:'studio'},step:0,next(){this.step++}}},
    monitor:{hide(){}},persist(){},saveOptions(){storePreferences(cfg)},
    resume(){this.state='world';voice.pause(false)}
  }
  document.querySelector('#start').onclick=()=>{
    const ctx=sound.ctx=new AudioContext()
    const out=sound.fx=ctx.createGain()
    out.gain.value=0;out.connect(ctx.destination)
    ctx.resume()
  }
  window.reel=(channel,lite)=>{
    openDeck(app,{channel})
    if(lite)app.deck.light()
  }
  for(const name of ['keydown','keyup'])window.addEventListener(name,e=>{
    if(app.deck?.key(e.code,name==='keydown',e))e.preventDefault()
  })
 `}})).outputFiles[0].text
const audioOnly=!!process.env.STUDIO_AUDIO_ONLY
const {page,go,snap,errors,close}=await testBrowser({
   flags:audioOnly?['--disable-webgl']:[],
   width:Number(process.env.WIDTH)||960,height:Number(process.env.HEIGHT)||600
})
page.setDefaultTimeout(75000)
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:55})
const press=key=>page.keyboard.press(key)
const activate=selector=>page.evaluate(sel=>document.querySelector(sel).click(),selector)
const click=key=>activate('[data-faro="'+key+'"]')
const cc=lang=>activate('[data-lang="'+lang+'"]')
const caption=()=>page.locator('.fd-caption span').textContent()
async function open(channel,lite){
   await page.evaluate(([n,l])=>reel(n,l),[channel,lite])
   await wait(()=>app.deck.ready)
   const engine=await page.locator('.fd-engine').textContent()
   assert.match(engine,audioOnly?/Audio/:lite?/WebGL 2/:/Unity/)
   assert.equal(await page.locator('.fd-side h1').textContent(),cuts[channel].title)
   console.log(cuts[channel].reel,engine)
}
async function closeReel(){
   await press('Escape')
   await page.waitForSelector('.faro',{state:'detached'})
   assert.ok(await page.evaluate(()=>!app.deck&&!app.voice.current&&!app.voice.suspended))
}
async function mark(channel,i,pause=false){
   const b=await page.evaluate(()=>document.querySelector('.fd-scope').getBoundingClientRect().toJSON())
   await page.mouse.click(b.x+b.width*peaks[channel][i],b.y+b.height*.5)
   await wait(()=>document.querySelector('.faro.on-signal'))
   if(pause)await page.evaluate(k=>{window.pauseOnStart=k},i)
   await click('mark')
   await wait(n=>app.deck.count===n,i+1)
   console.log('Found clip',i+1,await page.evaluate(()=>app.deck.cue?.mode||'note'))
}
async function paused(i){
   await wait(k=>app.deck.cue?.i===k&&app.deck.cue.mode==='paused',i)
   assert.ok(await page.evaluate(()=>!app.voice.active&&app.voice.suspended))
}
try{
   await page.route('https://titan.test/',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
     <html lang="en"><meta charset="utf-8"><link rel="stylesheet" href="/fonts/local.css">
     <link rel="stylesheet" href="/titan.css"><body><div id="game"><button id="start">Start</button><div id="hud"></div></div>`}))
   await go()
   await page.addScriptTag({content:code})
   await page.click('#start')
   for(const n of [0,1,2]){
      await open(n,audioOnly||n!==2)
      const story=cuts[n]
      for(let i=0;i<3;i++){
         const line=story.lines[i]
         await mark(n,i,!!line.clip)
         if(!line.clip)continue
         await paused(i)
         const path='archief/'+line.clip
         assert.equal(await page.evaluate(()=>played.at(-1)),path)
         assert.equal(await caption(),line.en)
         await cc('nl')
         assert.equal(await caption(),line.nl)
         assert.equal(await page.locator('.fd-caption').getAttribute('lang'),'nl')
         assert.equal(await page.locator('.fd-mark span').textContent(),'Mark')
         if(i===2&&!audioOnly)await snap('studio-archive-'+n)
         await cc('off')
         assert.equal(await caption(),'')
         await cc('en')
         const count=await page.evaluate(()=>played.length)
         await activate('[data-clip="'+i+'"]')
         await wait(c=>played.length===c+1,count)
         console.log(story.reel,line.clip,'resumed')
      }
      if(n===2){
         await wait(()=>app.deck.cue.mode==='replay')
         await click('play')
         await wait(()=>app.deck.cue.i===2&&app.deck.cue.mode==='replay')
         assert.deepEqual(await page.evaluate(()=>played.slice(-4)),['archief/negen','archief/kade','archief/lijn','archief/kind'])
      }
      await closeReel()
   }
   assert.deepEqual(await page.evaluate(()=>app.sim.save.seen),['archive','relay','splice'])
   assert.equal(await page.evaluate(()=>app.sim.jobs.step),3)
   // Muted entry and missing audio both preserve the text and puzzle logic.
   await page.evaluate(()=>{app.cfg.mute=true})
   await open(1,true)
   await cc('off')
   await mark(1,0)
   assert.equal(await caption(),'')
   await click('listen')
   assert.equal(await caption(),cuts[1].lines[0].en)
   await cc('nl')
   assert.equal(await caption(),cuts[1].lines[0].nl)
   await closeReel()
   assert.equal(await page.evaluate(()=>app.sim.jobs.step),3)
   if(audioOnly){
      await open(0,true)
      for(let i=0;i<3;i++)await mark(0,i)
      assert.ok(await page.evaluate(()=>app.deck.playEl.hidden))
      assert.equal(await caption(),cuts[0].lines[2].nl)
      await closeReel()
      assert.equal(await page.evaluate(()=>app.sim.jobs.step),4)
      assert.deepEqual(await page.evaluate(()=>app.sim.save.seen),['archive','relay','splice'])
   }
   await page.route('**/cues/archief/starter.ogg',r=>r.fulfill({contentType:'audio/ogg',body:'invalid'}))
   await page.evaluate(()=>{app.cfg.mute=false;app.voice.cache.clear()})
   await open(1,true)
   await mark(1,0)
   await wait(()=>app.deck.cue.mode==='unavailable')
   assert.equal(await caption(),cuts[1].lines[0].nl)
   await mark(1,1,true)
   await paused(1)
   for(const [width,height] of [[1280,720],[412,860],[320,568],[844,390],[568,320]]){
      await page.setViewportSize({width,height})
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('.fd-caption,.fd-side,.fd-mixer,.fd-cc,.fd-buttons button,.fd-leave')].filter(el=>{
         const b=el.getBoundingClientRect()
         return b.width&&(b.x<-.5||b.y<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)
      }).map(el=>el.className))
      assert.deepEqual(overflow,[],String(width)+'×'+height)
      if(!audioOnly&&(width===412||width===844))await snap('studio-caption-'+width)
   }
   // Let an old decode job finish after release. It may populate the small
   // cache, but it must never start a voice in the next scene.
   const before=await page.evaluate(()=>{
      const voice=app.voice,load=voice.load.bind(voice)
      voice.load=path=>new Promise(resolve=>{window.finishLoading=async()=>resolve(await load(path))})
      return played.length
   })
   await mark(1,2)
   await wait(()=>app.deck.cue.mode==='loading')
   await closeReel()
   await page.evaluate(async()=>{await finishLoading()})
   assert.equal(await page.evaluate(()=>played.length),before)
   assert.ok(await page.evaluate(()=>!app.voice.current))
   assert.deepEqual(errors,[])
   console.log('FARO archive passed',await page.evaluate(()=>[...new Set(played)]))
}catch(error){
   console.error(await page.evaluate(()=>({
      count:window.app?.deck?.count,position:window.app?.deck?.cursor,
      cue:window.app?.deck?.cue?.mode,played:window.played,audio:window.app?.sound?.ctx?.state
   })).catch(()=>null))
   throw error
}finally{await close()}
