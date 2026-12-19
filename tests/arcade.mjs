// Run after npm run build to make local fonts available. No game entry point,
// production bundle or HTTP server is needed for these component tests.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {testBrowser, dir} from './browser.mjs'
import path from 'node:path'

const {outputFiles}=await build({
  write:false,bundle:true,target:'chrome113',format:'esm',
  stdin:{resolveDir:dir,contents:`
    import {Arcade} from './src/ui/arcade.js'
    import {game} from './tests/fixture.js'
    const sim=window.sim=game('story')
    const arcade=window.arc=new Arcade(sim)
    const events=window.calls={back:0,success:0,sounds:[]}
    window.cabinet=game=>arcade.open(document.querySelector('#panel'),{
      sound:s=>events.sounds.push(s),
      back(){events.back++},
      success(){
        events.success++
        if(sim.jobs.stage?.type==='tune')sim.jobs.next()
      }
    },game)
    const keyboard=e=>{
      if(arcade.key(e.code,e.type==='keydown'))e.preventDefault()
    }
    window.addEventListener('keydown',keyboard)
    window.addEventListener('keyup',keyboard)
    window.tap=code=>{
      arcade.key(code,true)
      arcade.key(code,false)
    }
    cabinet()
  `}
})
const {page,go,snap,errors,warnings,close}=await testBrowser()
const press=key=>page.keyboard.press(key)
const click=key=>page.locator('[data-ta="'+key+'"]').click({timeout:3000})
const snapReady=async name=>{
  await page.evaluate(()=>document.fonts.ready)
  await snap('arcade-'+name)
}
const setSize=(width,height)=>page.setViewportSize({width,height})
const checkLayout=async screen=>{
  const clipped=await page.evaluate(()=>{
    const stack=[...document.querySelectorAll('.sarc-modal > *')].map(e=>e.getBoundingClientRect())
    if(stack.some((r,i)=>i>0&&stack[i-1].bottom>r.top+1))return ['modal-overlap']
    const selectors='.sarc-btn,.sarc-drive,.sarc-speed,.sarc-points,.sarc-tunehelp,.sarc-chip,.sarc-board,.sarc-wins,.sarc-title,.sarc-lines,.sarc-logo,.sarc-record,.sarc-modal,.sarc-stereo,.sarc-receive h2'
    return [...document.querySelectorAll(selectors)].filter(el=>{
      const r=el.getBoundingClientRect()
      if(!r.width||el.closest('[inert]'))return false
      return r.x< -1||r.y< -1||r.right>innerWidth+1||r.bottom>innerHeight+1
    }).map(el=>el.className)
  })
  assert.deepEqual(clipped,[],screen+' at '+JSON.stringify(page.viewportSize()))
}
const story=()=>page.evaluate(()=>[calls.back,calls.success,sim.jobs.live?.step??-1,arc.mode])
const progress=()=>page.evaluate(()=>({
  credits:sim.save.money,xp:sim.save.xp,wins:sim.save.stats.arcade,
  turbo:sim.save.records['arcade-turbo']||0,lumen:sim.save.records['arcade-lumen']||0
}))
const results={}
try {
  await page.route('https://titan.test/arcade-test',route=>route.fulfill({
    contentType:'text/html',body:`<!doctype html><html lang="nl"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/fonts/local.css"><link rel="stylesheet" href="/titan.css">
    <body><div id="game"><div id="panel"></div></div><script type="module" src="/arcade-test.mjs"></script>`
  }))
  await page.route('https://titan.test/arcade-test.mjs',route=>route.fulfill({
    contentType:'text/javascript',body:outputFiles[0].text
  }))
  await page.route(/^https:\/\/titan\.test\/[a-z]+\.css$/,route=>route.fulfill({
    path:path.join(dir,'public',new URL(route.request().url()).pathname)
  }))
  await go('arcade-test')
  await page.waitForSelector('.sarc-card',{timeout:5000})
  const initial=results.initial=await progress()
  await snapReady('lobby')
  await press('ArrowRight')
  assert.equal(await page.evaluate(()=>arc.selected),1)
  await press('Enter')
  assert.equal(await page.evaluate(()=>arc.mode),'intro')
  await snapReady('lumen-intro')
  await press('Space')
  assert.equal(await page.evaluate(()=>arc.board.n),4)
  const orig=await page.evaluate(()=>arc.board.cells)
  await press('Space')
  assert.notDeepEqual(await page.evaluate(()=>arc.board.cells),orig)
  await click('undo')
  assert.deepEqual(await page.evaluate(()=>arc.board.cells),orig)
  await click('hint')
  await snapReady('lumen')
  const target=await page.evaluate(()=>arc.board.hint)
  assert.ok(target>=0)
  await page.locator('[data-cell="'+target+'"]').click()
  assert.equal(await page.evaluate(()=>arc.board.moves),1)
  await press('Escape')
  assert.equal(await page.evaluate(()=>arc.overlay),'pause')
  await press('Enter')
  assert.equal(await page.evaluate(()=>arc.overlay),null)

  // Every puzzle is unsolved on spawn. Following its actual hints must
  // produce a connected, legal board, including the 7x7 expert circuits.
  results.boards=await page.evaluate(()=>{
    const Circuit=arc.board.constructor
    let boards=0
    for(let i=1;i<=200;i++)for(let level=0;level<3;level++)for(const pro of [false,true]){
      const b=new Circuit(i*73,level,pro)
      if(b.done)throw new Error('Already solved on spawn')
      while(!b.done&&b.moves<150) {
        b.suggest()
        if(!b.spin(b.hint,false))throw new Error('Unusable clue')
      }
      if(!b.done||b.powered.size!==b.n*b.n)throw new Error('Unsolvable network')
      boards++
    }
    return boards
  })
  const solve=()=>page.evaluate(()=>{
    for(let i=0;i<200&&!arc.overlay;i++){
      if(arc.board.hint<0)tap('KeyH')
      tap('Space')
    }
    return arc.overlay
  })
  for(let stage=0;stage<3;stage++){
    assert.equal(await solve(),stage===2?'finish':'next')
    if(stage!==2)await press('Enter')
    if(stage===1)await snapReady('lumen-level3')
  }
  await snapReady('lumen-win')
  await checkLayout('puzzle results')
  const puzzle=results.puzzle=await progress()
  assert.equal(puzzle.wins,initial.wins+1)
  assert.ok(puzzle.credits>initial.credits&&puzzle.lumen>0&&puzzle.xp>initial.xp)
  await press('Escape')
  await click('turbo')
  await snapReady('turbo-intro')
  await click('start')
  await press('ArrowRight')
  assert.equal(await page.evaluate(()=>arc.run.target),2)
  await click('left')
  assert.equal(await page.evaluate(()=>arc.run.target),1)
  await press('Escape')
  await snapReady('paused')
  await click('resume')
  const drive=(win,until=3000)=>page.evaluate(([win,until])=>{
    const race=arc.run
    for(let i=0;i<900&&!arc.overlay&&race.meters<until;i++) {
      const row=race.objects[race.passed+(win?0:1)]
      const goal=row?.lane??1
      while(goal!==race.target)tap(goal<race.target?'ArrowLeft':'ArrowRight')
      if(win&&race.gems===3&&!race.boost)tap('Space')
      arc.updateRace(.1)
    }
    return {overlay:arc.overlay,meters:race.meters,lives:race.lives,gems:race.collected}
  },[win,until])
  // Deterministic game time for long runs, real input and full redraws.
  await drive(true,48)
  await snapReady('turbo-playa')
  await drive(true,970)
  await snapReady('turbo-neon')
  await drive(true,1750)
  await snapReady('turbo-faro')
  const completed=await drive(true)
  assert.equal(completed.overlay,'finish')
  assert.ok(completed.lives>0&&completed.gems>20)
  await snapReady('turbo-win')
  await checkLayout('race results')
  const race=results.race=await progress()
  assert.equal(race.wins,puzzle.wins+1)
  assert.ok(race.credits>puzzle.credits&&race.turbo>0)
  await press('Enter')
  assert.equal((await drive(false)).lives,0)
  assert.deepEqual(await progress(),race)
  await click('lounge')
  await click('turbo')
  await press('t')
  await press('Enter')
  assert.ok(await page.evaluate(()=>arc.run.pro))
  assert.ok((await drive(true)).lives>0)
  const pro=results.pro=await progress()
  assert.equal(pro.wins,race.wins+1)
  assert.ok(pro.turbo>race.turbo)
  results.races=await page.evaluate(()=>{
    const Turbo=arc.run.constructor
    let count=0
    for(let seed=1;seed<=200;seed++)for(const expert of [true,false]){
      const race=new Turbo(seed*13,expert,()=>{})
      while(!race.finished){
        const row=race.objects[race.passed]
        if(row)race.steer(row.lane-race.target)
        if(race.gems===3&&!race.boost)race.ignite()
        race.step(.1,0)
      }
      if(race.lives<3||race.collected!==(expert?37:31))throw new Error('Unreachable pick-up line')
      count++
    }
    return count
  })
  await press('Escape')
  await snapReady('records')
  await press('Escape')
  assert.deepEqual(await story(),[1,0,0,''])

  // Three consecutive tuning stages. Escaping a channel never progresses it.
  await page.evaluate(()=>{
    sim.save.story=12
    sim.jobs.start('story-12',true)
    cabinet('tune')
  })
  await snapReady('fm')
  await click('back')
  assert.deepEqual(await story(),[2,0,0,''])
  const openTuner=()=>page.evaluate(()=>cabinet('tune'))
  await openTuner()
  await page.evaluate(()=>{
    tap('Space') // deliberate early press must not fail the mission
    if(arc.receiver.errors!==1)throw new Error('Early tap')
    for(let i=0;i<3;i++){
      for(let j=0;j<90&&(!arc.receiver.ready||arc.receiver.feedback);j++)arc.updateTune(.05)
      tap('Space')
    }
  })
  await snapReady('locked')
  await page.waitForFunction(()=>calls.success===1,null,{timeout:3500})
  assert.deepEqual(await story(),[2,1,1,''])
  await openTuner()
  await press('h')
  assert.equal(await page.evaluate(()=>arc.receiver.assist),true)
  await page.evaluate(()=>{for(let i=0;arc.root&&i<200;i++)arc.updateTune(.05)})
  assert.deepEqual(await story(),[2,2,2,''])
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3})
  const touch=async (type,selector)=>{
    const el=selector&&await page.locator(selector).boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:el?[{x:el.x+el.width/2,y:el.y+el.height/2}]:[]})
  }
  await setSize(390,844)
  await openTuner()
  await snapReady('fm-touch')
  await touch('touchStart','.sarc-dial')
  assert.equal(await page.evaluate(()=>arc.receiver.held),true)
  await page.waitForFunction(()=>calls.success===3,null,{timeout:9000})
  await touch('touchEnd')
  assert.deepEqual(await story(),[2,3,-1,''])
  await page.evaluate(()=>cabinet())
  await snapReady('touch')
  await touch('touchStart','[data-ta="lumen"]')
  await touch('touchEnd')
  await page.waitForSelector('[data-ta="start"]',{timeout:2000})
  await click('start')
  await snapReady('lumen-touch')
  assert.equal(await page.evaluate(()=>arc.board.n),5)
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false})
  results.sizes=[]
  for(const [w,h] of [[320,568],[390,844],[768,1024],[568,320],[844,390],[1024,768],[1280,720],[2560,1600]]){
    await setSize(w,h)
    await page.evaluate(()=>cabinet())
    await checkLayout('lobby')
    await page.evaluate(()=>arc.handle('lumen'))
    await checkLayout('instructions')
    await page.evaluate(()=>arc.handle('start'))
    await checkLayout('board')
    await page.evaluate(()=>arc.handle('pause'))
    await checkLayout('modal')
    await page.evaluate(()=>{arc.handle('lounge');arc.handle('turbo');arc.handle('start')})
    await checkLayout('race')
    if(w===390||w===844)await snapReady('race-'+w)
    await openTuner()
    await checkLayout('tune')
    if(w===320||w===844)await snapReady('fm-'+w)
    results.sizes.push([w,h])
  }
  const clean=await page.evaluate(()=>{
    arc.close()
    return !arc.root&&!arc.raf&&!arc.resize&&!arc.key('Space',true)&&!document.querySelector('.sarc-root')
  })
  assert.ok(clean,'Teardown')
  results.cues=await page.evaluate(()=>[...new Set(calls.sounds)])
  results.browserWarnings=warnings.length
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(results))
}finally{
  await close()
}
