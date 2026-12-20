// Real browser test of both signal decoders, through the player interface.
import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import {peaks,practice} from '../src/game/tapes.js'
import {configKey} from '../src/core/config.js'
const width=Number(process.env.WIDTH)||1280,height=Number(process.env.HEIGHT)||720
const {page,go,snap,errors,warnings,requests,close}=await testBrowser({
 width,height,gpu:!!process.env.GPU,url:process.env.TITAN_PUBLIC||'https://titan.test/'
})
page.setDefaultTimeout(90000)
const press=key=>page.keyboard.press(key)
const wait=async(fn,timeout=50000)=>page.waitForFunction(fn,undefined,{timeout})
const store=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('titan.solara.v3.story')))
const prefs=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),configKey)
const cc=lang=>page.click('.fd-cc [data-lang="'+lang+'"]')
const toStudio=async(lite=false)=>{
  await press('Tab')
  await page.click('[data-act="go:radio"]')
  const start=Date.now()
  await page.click('[data-act=studio]')
  if(lite)await page.click('.fd-intro [data-faro=lite]')
  await page.waitForSelector('.fd-intro',{state:'hidden'})
  const elapsed=Date.now()-start
  const engine=await page.locator('.fd-engine').innerText()
  console.log(engine,elapsed+'ms')
  assert.match(engine,lite?/WebGL/i:/Unity/i)
  await page.waitForTimeout(1400)
  return {elapsed,engine}
}
async function solve(n){
  const b=await page.locator('.fd-scope').boundingBox()
  console.log('Testing reel',n)
  await press('e')
  await wait(()=>/too early/i.test(document.querySelector('.fd-status')?.textContent))
  for(let i=0;i<3;i++){
     await page.mouse.click(b.x+b.width*peaks[n][i],b.y+b.height*.5)
     await wait(()=>document.querySelector('.on-signal'))
     if(i===1)await page.click('.fd-mark')
     else await press('e')
     await page.waitForFunction(k=>document.querySelectorAll('.fd-lines>.found').length===k,i+1)
  }
  await wait(()=>document.querySelector('.complete'))
}
const data={width,height}
try{
 await go()
 await page.click('[data-menu=play]')
 await page.waitForSelector('#hud:not([hidden])',{timeout:125000})
 assert.equal(requests.some(p=>p.includes('/studio/runtime/')),false)
 const before=await store()
 data.primary=await toStudio()
 await snap('studio-unity')
 await press('Space')
 await wait(()=>Number(document.querySelector('.fd-scope').getAttribute('aria-valuenow'))>.13)
 await press('Space')
 const box=await page.locator('.fd-stage').boundingBox(),x=box.x+box.width*.7,y=box.y+box.height*.5
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x-106,y+40,{steps:4})
 await page.mouse.up()
 await page.mouse.wheel(0,-110)
 await page.keyboard.down('d')
 await wait(()=>Number(document.querySelector('.fd-scope').getAttribute('aria-valuenow'))>1.5)
 await page.keyboard.up('d')
 await press('Home')
 await wait(()=>Number(document.querySelector('.fd-scope').getAttribute('aria-valuenow'))===0)
 await snap('studio-rotate')
 await solve(0)
 const notes=()=>page.locator('.fd-lines>.found>span').allTextContents()
 assert.deepEqual(await notes(),practice[0].lines.map(l=>l.en))
 await cc('nl')
 assert.deepEqual(await notes(),practice[0].lines.map(l=>l.nl))
 assert.equal((await prefs()).subtitleLanguage,'nl')
 assert.equal(await page.locator('.fd-finish span').textContent(),'Continue')
 await cc('off')
 assert.equal((await prefs()).subtitles,false)
 assert.equal((await prefs()).subtitleLanguage,'nl')
 await snap('studio-first')
 if(!process.env.STUDIO_QUICK){
   for(let i=1;i<=2;i++){
      await page.click('[data-faro=next]')
      await solve(i)
   }
 }
 await press('Enter')
 await page.waitForSelector('#hud:not([hidden])')
 await page.waitForSelector('.faro',{state:'detached'})
 const after=await store()
 data.reward=after.money-before.money
 data.completed=after.seen.filter(x=>x.startsWith('practice'))
 console.log(data)
 assert.equal(data.reward,175*(process.env.STUDIO_QUICK?1:3))
 data.lite=await toStudio(true)
 assert.equal(await page.locator('.fd-cc [data-lang="off"]').getAttribute('aria-pressed'),'true')
 await cc('en')
 assert.equal((await prefs()).subtitles,true)
 assert.equal((await prefs()).subtitleLanguage,'en')
 await snap('studio-light')
 await solve(0)
 await page.setViewportSize({width:412,height:860})
 await page.waitForTimeout(550)
 await snap('studio-small')
 await page.click('[data-faro=finish]')
 await page.waitForSelector('#hud:not([hidden])')
 assert.equal((await store()).money,after.money)
 await page.setViewportSize({width,height})
 await page.waitForSelector('.faro',{state:'detached'})
 const frames=page.frames()
 assert.equal(frames.length,1)
 assert.equal(requests.some(p=>p.includes('/cues/archief/')),false,'No story clips on practice reels')
 assert.equal(errors.length,0)
 console.log('Studio passed',errors.length,'errors',warnings.length,'warnings')
}finally{
 await writeFile(path.join(result,'studio.json'),JSON.stringify({...data,errors,warnings,requests:requests.filter(p=>p.includes('/studio/'))},null,2))
 await close()
}
