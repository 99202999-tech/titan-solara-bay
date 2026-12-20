// Start from a real slot in a new Chrome profile. Interrupt after the
// decision, reload twice and check for a single transition back to driving.
import {testBrowser,result} from './browser.mjs'
import {PRESETS,configKey} from '../src/core/config.js'
import {story} from '../src/game/story.js'
import {fresh,storageBase} from '../src/game/profile.js'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const width=+process.env.WIDTH||960,height=+process.env.HEIGHT||540
const gpu=!!process.env.GPU,preset=process.argv[2]||'Potato'
const {page,go,snap,errors,warnings,close}=await testBrowser({width,height,gpu,url:process.env.TITAN_PUBLIC||'https://titan.test/'})
const press=key=>page.keyboard.press(key)
const wait=async(fn,timeout=140000)=>page.waitForFunction(fn,undefined,{timeout})
const storeKey=storageBase+'story'
const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storeKey)
const shots=[],requests=[]
const capture=async name=>{
   const id='pier-'+preset+(gpu?'-gpu':'')+'-'+name
   await snap(id);shots.push(id)
}
const play=async()=>{
  await page.reload()
  await page.click('[data-menu=play]')
  await wait(()=>!document.querySelector('#hud')?.hidden)
  await page.waitForTimeout(1400)
}
const start=async()=>{
  await press('e')
  await wait(()=>document.querySelector('#film:not(.is-loading)'))
}
page.on('response',p=>{
  if(/\/(cast|models|cues)\//.test(p.url()))requests.push([new URL(p.url()).pathname,p.status()])
})
try{
  const c={autoQuality:false,backend:gpu?'WebGPU':'WebGL 2',preset,...PRESETS[preset],dynamic:false,limit:30,autoDialogue:false,subtitleLanguage:'en',subtitles:true,volume:52,fineHair:true,portraits:!!process.env.PORTRAITS}
  const job=story[0],step=job.steps.findIndex(st=>st.id==='pier')
  const s={...fresh('story'),intro:true,spawn:{x:-339,z:732.75,dir:Math.PI,y:5,key:'comet',driving:false},trip:{edition:2,id:job.id,step,time:18}}
  await go()
  await page.evaluate(([k,c,j,s])=>{localStorage.setItem(k,JSON.stringify(c));localStorage.setItem(j,JSON.stringify(s))},[configKey,c,storeKey,s])
  await play()
  await start()
  await press('x')
  await wait(()=>document.querySelector('.film-pick:not([hidden])'))
  await press('1')
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('Keep it'))
  const cut=await state()
  assert.equal(cut.trip.step,step)
  assert.equal(cut.trip.reply,'trust')
  assert.equal(cut.choices.trust,'rafa')
  await play()
  await start()
  await wait(()=>document.querySelector('.film-captions')?.innerText.includes('Keep it'))
  assert.equal(await page.locator('#film').count(),1)
  await capture('reply')
  await press('x')
  await wait(()=>!document.querySelector('#film')&&!document.querySelector('#hud').hidden)
  await page.waitForTimeout(1100)
  const back=await state()
  assert.equal(back.trip.step,step+1)
  assert.equal(back.trip.reply,undefined)
  await capture('control')
  await play()
  await press('e')
  await page.waitForTimeout(1400)
  // The scene prompt has gone. A free E press now opens the Quick menu.
  await page.getByText('Quick menu',{exact:true}).filter({visible:true}).first().waitFor({state:'visible',timeout:45000})
  assert.equal(await page.locator('#film').count(),0)
  await press('Escape')
  await wait(()=>!document.querySelector('#hud')?.hidden)
  assert.equal(await page.locator('#hud:not([hidden])').count(),1)
  assert.ok(requests.filter(([p,status])=>p.endsWith('horizonte.glb')&&status<400).length>=1)
  await capture('resume')
  const final=await state()
  for(const sample of [cut,back,final]){
    assert.equal(sample.money,s.money)
    assert.equal(sample.xp,s.xp)
    assert.equal(sample.story,0)
    assert.equal(sample.choices.trust,'rafa')
  }
  assert.equal(final.trip.step,step+1)
  assert.equal(final.trip.id,job.id)
  assert.deepEqual(errors,[])
  const proof={preset,width,height,gpu,portraits:c.portraits,reply:cut.trip.reply,after:back.trip,reloaded:final.trip,
    cash:final.money,xp:final.xp,shots,requests,errors,warnings:warnings.filter(w=>!w.includes('ReadPixels'))}
  console.log(JSON.stringify(proof))
  await writeFile(path.join(result,shots[0].replace('reply','resume')+'.json'),JSON.stringify(proof,null,2))
}catch(e){
  console.log((await page.locator('body').innerText()).slice(-800))
  await capture('error').catch(()=>{})
  throw e
}finally{await close()}
