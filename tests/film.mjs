// Real input through the release UI, beginning with a legitimate save at the pier.
import {testBrowser,result} from './browser.mjs'
import {PRESETS,configKey} from '../src/core/config.js'
import {story} from '../src/game/story.js'
import {fresh,storageBase} from '../src/game/profile.js'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const width=+process.env.WIDTH||1280,height=+process.env.HEIGHT||720
const gpu=!!process.env.GPU,preset=process.argv[2]||'Potato'
const {page,go,snap,errors,warnings,requests,close}=await testBrowser({width,height,gpu,url:process.env.TITAN_PUBLIC||'https://titan.test/'})
const press=key=>page.keyboard.press(key)
const wait=async(fn,timeout=50000)=>page.waitForFunction(fn,undefined,{timeout})
const saveState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('titan.solara.v3.story')))
const capture=name=>snap('film-'+preset+(gpu?'-gpu-':'-')+name)
const notes=[]
const response=[]
page.on('response',p=>{if(p.url().includes('cues/dialogue/')||p.url().includes('cues/archief/'))response.push([p.url().split('/').pop(),p.status()])})
try{
  const c={autoQuality:false,backend:gpu?'WebGPU':'WebGL 2',preset,...PRESETS[preset],dynamic:false,limit:30,autoDialogue:false,subtitleLanguage:'en',subtitles:true,volume:60}
  const job=story[0],step=job.steps.findIndex(st=>st.id==='pier')
  const s={...fresh('story'),intro:true,spawn:{x:-339,z:732.75,dir:Math.PI,y:5,key:'comet',driving:false},trip:{edition:2,id:job.id,step,time:18}}
  await go()
  await page.evaluate(([k,c,j,s])=>{localStorage.setItem(k,JSON.stringify(c));localStorage.setItem(j,JSON.stringify(s))},[configKey,c,storageBase+'story',s])
  await page.reload()
  await page.click('[data-menu=play]')
  await page.waitForSelector('#hud:not([hidden])',{timeout:95000})
  await page.waitForTimeout(1400)
  await capture('meeting')
  await press('e')
  await page.waitForSelector('#film',{timeout:15000})
  await capture('wide')
  await press('Space')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('six bucks'))
  await capture('first')
  await press('Escape')
  await page.waitForSelector('#film.is-paused')
  const stopped=await page.locator('.film-captions').innerText()
  await press('Space')
  await press('c')
  await wait(()=>document.querySelector('.film-cc').innerText.includes('NL'))
  await press('c')
  assert.equal(await page.locator('.film-captions').isHidden(),true)
  await press('c')
  await wait(()=>document.querySelector('.film-cc').innerText.includes('EN'))
  console.log('pause & cc',stopped)
  await press('Space');await press('Space');await press('Space')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('Twenty')||document.querySelector('.film-captions')?.innerText.includes('twenty-seven'))
  await capture('reverse')
  await press('Space')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('waiting for me'))
  await capture('close')
  await press('Space')
  await wait(()=>document.querySelector('.film-captions')?.hidden)
  await capture('recorder')
  await press('Space');await press('Space')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('That’s my dad'))
  await press('r')
  await press('c')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('mijn vader'))
  await capture('guest-nl')
  await press('c')
  await press('c')
  await capture('guest')
  assert.ok(response.some(p=>p[0]==='pier-answer.ogg'&&p[1]===200))
  await press('x')
  await page.waitForSelector('.film-pick:not([hidden])')
  await capture('choice')
  await press('x')
  await press('Space')
  assert.equal(await page.locator('.film-pick').isVisible(),true)
  await press('1')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('Keep it'))
  await press('a')
  await wait(()=>document.querySelector('.film-auto')?.innerText==='Auto')
  await page.waitForSelector('#hud:not([hidden])',{timeout:70000})
  const saved=await saveState()
  assert.equal(saved.choices.trust,'rafa')
  assert.equal(saved.trip.step,step+1)
  await capture('back')
  notes.push({step:saved.trip.step,choice:saved.choices.trust,clips:response.length})
  assert.deepEqual(response.filter(q=>q[1]!==200),[])
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({notes,warnings:warnings.slice(0,2)}))
  await writeFile(path.join(result,'film-'+preset+(gpu?'-gpu':'')+'.json'),JSON.stringify({preset,gpu,width,height,notes,response,errors},null,2))
} catch(e){
 console.log((await page.locator('body').innerText()).slice(-800),JSON.stringify(response))
 await capture('error')
 throw e
} finally {await close()}
