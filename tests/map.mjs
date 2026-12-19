// Standalone map checks. Uses local game assets, no network or renderer.
// From the project root, run npm run build followed by node tests/map.mjs.
import {build} from 'esbuild'
import {testBrowser,dir} from './browser.mjs'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'

const markup=`<!DOCTYPE html><html lang="nl"><meta charset="utf-8">
  <link rel="stylesheet" href="/fonts/local.css">
  <link rel="stylesheet" href="/titan.css">
  <body><main id="game"><section id="panel"></section>
  <div id="minis" hidden style="display:grid;grid-template-columns:repeat(3,190px);gap:8px;width:588px;padding:1px">
  ${Array.from({length:6},()=>'<canvas style="width:190px;height:135px"></canvas>').join('')}</div>
  </main></body></html>`
const entry=`
  import {game,step} from './tests/fixture.js'
  import {Atlas} from './src/ui/map.js'
  import {landings,district} from './src/world/geo.js'
  const root=document.getElementById('panel')
  const events=[]
  const calls={back:()=>events.push('back'),resume:()=>events.push('resume'),job:id=>events.push(id),sound:cue=>events.push('sfx-'+cue)}
  window.boot=mode=>{
    window.atlas?.dispose()
    const sim=game(mode,{mapRotate:true})
    const t=performance.now()
    const atlas=new Atlas(sim)
    const construct=performance.now()-t
    atlas.open(root,calls)
    Object.assign(window,{sim,atlas,landings,calls,events,step,district})
    return {construct,open:performance.now()-t-construct}
  }
  window.boot('story')
  addEventListener('keydown',e=>{if(window.atlas.key(e.code))e.preventDefault()})
`
const code=(await build({stdin:{contents:entry,resolveDir:dir},bundle:true,format:'iife',write:false,target:'chrome113'})).outputFiles[0].text
const {page,go,snap,close,errors,warnings}=await testBrowser({width:1280,height:720})
const css=await readFile(path.join(dir,'public','titan.css'),'utf8')
const animation=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const click=key=>page.locator('[data-atlas="'+key+'"]').first().click()
const choose=key=>page.locator('[data-point="'+key+'"]').first().click()
const evalSim=fn=>page.evaluate(fn)
const capture=async name=>{await animation();await snap('map-'+name)}
try{
 await page.route('https://titan.test/',route=>route.fulfill({contentType:'text/html',body:markup}))
 await page.route(/^https:\/\/titan\.test\/[\w-]+\.css$/,async route=>{
   const name=path.basename(new URL(route.request().url()).pathname)
   return route.fulfill({contentType:'text/css',body:name==='titan.css'?css:await readFile(path.join(dir,'public',name),'utf8')})
 })
 await go()
 await page.addScriptTag({content:code})
 await page.waitForSelector('.ta-surface',{timeout:20000})
 await capture('story')
 console.log('Story',await evalSim(()=>({view:atlas.view,points:atlas.points.length,circles:atlas.circles.length,first:sim.jobs.task.id,player:atlas.project(sim.focus)})))
 assert.ok(await evalSim(()=>atlas.categoryMap.area.length===20&&atlas.categoryMap.area.every(p=>district(p.x,p.z)===p.area)))
 assert.ok(await evalSim(()=>new Set(atlas.points.map(p=>p.id)).size===atlas.points.length))
 assert.ok(await evalSim(()=>atlas.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.dist)&&p.name)))
 const racePoint=await evalSim(()=>{const g=atlas.circles.find(g=>g.p.key==='race');return [g.u,g.v]})
 await page.mouse.click(...racePoint)
 assert.equal(await evalSim(()=>atlas.highlight.key),'race')
 await click('dismiss')
 await page.keyboard.press('/')
 await page.locator('.ta-find input').fill('cafe')
 await capture('search')
 assert.ok(await evalSim(()=>atlas.categoryMap.search.some(p=>p.name==='Café Mar')))
 assert.ok(await evalSim(()=>atlas.circles.find(g=>g.p.name==='Café Mar')?.r>0))
 await page.locator('.ta-find input').fill('garage')
 await page.keyboard.press('Enter')
 assert.equal(await evalSim(()=>atlas.highlight.service),'garage')
 await click('legend')
 await choose('area')
 await capture('areas')
 await click('legend')
 await click('fit')
 await capture('fit')
 await click('focus')
 await capture('player')
 await click('objective')
 await capture('goal')
 await click('dismiss')
 await choose('race')
 await capture('races')
 await choose('race-16')
 await capture('circuit')
 await click('job')
 assert.equal(await evalSim(()=>events.at(-1)),'race-16')
 await click('legend')
 await choose('travel')
 await choose('travel-centro')
 await capture('locked')
 assert.equal(await page.locator('[data-atlas="travel"]').count(),0)
 await click('route')
 assert.equal(await evalSim(()=>events.at(-1)),'resume')
 assert.ok(await evalSim(()=>sim.save.waypoint&&sim.route.length>2))
 await page.keyboard.press('Delete')
 assert.ok(await evalSim(()=>!sim.save.waypoint&&sim.objective?.x===-340))
 await click('legend')
 await choose('tape')
 await capture('tapes-locked')
 assert.equal(await evalSim(()=>atlas.categoryMap.tape.length),0)
 await page.keyboard.press('Home')
 await animation()
 const k=await evalSim(()=>atlas.view.k)
 await page.mouse.move(709,325)
 await page.mouse.wheel(0,-470)
 await animation()
 assert.ok(await evalSim(()=>atlas.view.k)>k)
 const x=await evalSim(()=>atlas.view.x)
 await page.mouse.down()
 await page.mouse.move(794,338,{steps:5})
 await page.mouse.up()
 await animation()
 assert.ok(await evalSim(()=>atlas.view.x)<x)
 assert.equal(await evalSim(()=>sim.save.waypoint),null)
 const gps=[874,480]
 await page.mouse.click(...gps)
 await capture('waypoint')
 assert.ok(await evalSim(()=>sim.save.waypoint&&sim.objective?.type==='marker'))
 await click('clear')
 assert.equal(await evalSim(()=>sim.save.waypoint),null)
 console.log('Sandbox',await evalSim(()=>boot('sandbox')))
 await choose('travel')
 await choose('travel-centro')
 await capture('fast-travel')
 await click('travel')
 assert.equal(await evalSim(()=>events.at(-1)),'resume')
 assert.ok(await evalSim(()=>sim.focus.x===landings[1].x&&sim.focus.z===landings[1].z))
 await evalSim(()=>{
   sim.save.perks.tracker=true;sim.save.found.push(sim.explore.tapes[0].id)
   atlas.open(document.getElementById('panel'),calls)
 })
 await choose('tape')
 assert.equal(await evalSim(()=>atlas.categoryMap.tape.length),63)
 await capture('tapes')
 await page.keyboard.press(']')
 assert.ok(await evalSim(()=>atlas.highlight.key==='tape'))
 await page.keyboard.press('Enter')
 assert.ok(await evalSim(()=>sim.save.waypoint&&events.at(-1)==='resume'))
 await evalSim(()=>boot('story'))
 for(const [width,height] of [[1920,1080],[900,600],[390,844],[812,375]]){
   await page.setViewportSize({width,height})
   await animation()
   await evalSim(()=>atlas.open(document.getElementById('panel'),calls))
   await capture(width+'x'+height)
   if(width<720||height<465){
     await click('toggle')
     await capture('legend-'+width)
     await choose('service')
     await choose('s0')
     await capture('selected-'+width)
   }
 }
 // Two simultaneous touch contacts should zoom around their midpoint,
 // without placing a waypoint when either finger leaves the screen.
 const session=await page.context().newCDPSession(page)
 await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3})
 const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const hand=(x,id)=>({x,y:168,id})
 const beforePinch=await evalSim(()=>atlas.view.k)
 await touch('touchStart',hand(450,1),hand(562,2))
 await touch('touchMove',hand(405,1),hand(607,2))
 await touch('touchEnd')
 await animation()
 assert.ok(await evalSim(()=>atlas.view.k)>beforePinch)
 assert.equal(await evalSim(()=>sim.save.waypoint),null)
 await session.detach()
 await page.setViewportSize({width:600,height:310})
 const bench=await evalSim(()=>{
   atlas.close()
   const box=document.getElementById('minis')
   box.hidden=false
   const c=[...box.children]
   atlas.mini(c[0],sim.focus.dir)
   sim.cfg.mapRotate=false
   atlas.mini(c[1],sim.focus.dir)
   sim.save.perks.tracker=true
   sim.cfg.mapRotate=true
   sim.setWaypoint(300,-1200)
   atlas.mini(c[2],.54)
   sim.jobs.stop('',true)
   sim.wanted.add(4,'',true)
   step(sim,5)
   atlas.mini(c[3],.3)
   sim.moveTo('heli',{x:0,z:-1830,y:420},{loan:true})
   atlas.mini(c[4],0)
   sim.moveTo('jet',{x:-345,z:956},{loan:true})
   atlas.mini(c[5],Math.PI*.82)
   const start=performance.now()
   for(let i=0;i<120;i++)atlas.mini(c[5],Math.PI*.82+i*.01)
   return {iterations:120,ms:performance.now()-start,dimensions:[c[5].width,c[5].height]}
 })
 console.log('Minimap CPU submission',bench)
 await capture('mini')
 const clean=await evalSim(()=>{
   const root=document.getElementById('panel')
   const c=document.createElement('canvas')
   root.append(c)
   atlas.mini(c,0)
   const size=c.width
   for(let i=0;i<8;i++){
     atlas.mini(c,i*.6)
     atlas.open(root,calls)
     const oldButton=root.querySelector('[data-atlas="back"]')
     atlas.close()
     oldButton.click()
   }
   return c.width===size&&!events.includes('back')&&atlas.key('Enter')===false
 })
 assert.equal(clean,true)
 await evalSim(()=>atlas.dispose())
 assert.equal(await page.locator('.ta-map').count(),0)
 assert.deepEqual(errors,[])
 console.log('All checks passed',warnings)
} finally {await close()}

