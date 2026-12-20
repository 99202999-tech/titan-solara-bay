// Real player input, no teleporting or simulation hooks. Also runs on production.
import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const {page,go,snap,errors,warnings,close}=await testBrowser({
 width:Number(process.env.WIDTH)||1280,height:Number(process.env.HEIGHT)||720,gpu:!!process.env.GPU,
 url:process.env.TITAN_PUBLIC||'https://titan.test/'
})
const press=key=>page.keyboard.press(key)
const wait=async(fn,timeout=50000)=>page.waitForFunction(fn,undefined,{timeout})
const saveState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('titan.solara.v3.story')))
const start=async()=>{
  await page.click('[data-menu=play]')
  await page.waitForSelector('#hud:not([hidden])',{timeout:95000})
}
let record={}
try{
 await go()
 await start()
 await wait(()=>document.querySelector('#vehicle-action')?.innerText.toLowerCase().includes('uitstappen'))
 await page.waitForTimeout(1400)
 await snap('boarding-start')
 await page.click('#vehicle-action')
 await wait(()=>!document.querySelector('#stamina').hidden)
 await wait(()=>document.querySelector('#vehicle-action')?.innerText.toLowerCase().includes('instappen')&&!document.querySelector('#vehicle-action').hidden)
 await snap('boarding-out')
 const parked=await saveState()
 assert.ok(!parked.spawn.driving&&parked.parked?.key==='comet')
 record.parked=parked.parked
 await press('c')
 await page.keyboard.down('w')
 await page.waitForTimeout(750)
 await page.keyboard.up('w')
 await page.waitForTimeout(420)
 await press('c')
 await snap('boarding-walk')
 await press('Escape')
 await page.click('[data-act=save]')
 const state=await saveState()
 assert.ok(state.stats.walked>.04)
 record.walked=state.stats.walked
 await page.reload()
 await start()
 await wait(()=>document.querySelector('#vehicle-action')?.innerText.toLowerCase().includes('instappen')&&!document.querySelector('#vehicle-action').hidden)
 await snap('boarding-resume')
 await press('f')
 await wait(()=>!document.querySelector('#tach').hidden)
 await snap('boarding-in')
 const after=await saveState()
 assert.ok(after.spawn.driving)
 assert.ok(!after.parked)
 assert.equal(after.spawn.key,'comet')
 assert.ok(Math.hypot(after.spawn.x-parked.parked.x,after.spawn.z-parked.parked.z)<.06)
 await page.keyboard.down('w')
 await wait(()=>parseInt(document.querySelector('#velocity').textContent)>25)
 await page.keyboard.up('w')
 await press('f')
 await wait(()=>!document.querySelector('#stamina').hidden)
 await snap('boarding-autostop')
 record.autostop=await saveState().then(s=>s.parked)
 assert.ok(record.autostop&&record.autostop.x<record.parked.x)
 assert.deepEqual(errors,[])
 record={...record,errors,warnings:warnings.filter(w=>!w.includes('ReadPixels'))}
 await writeFile(path.join(result,'boarding.json'),JSON.stringify(record,null,2))
 console.log(record)
}catch(e){
 await snap('boarding-failed').catch(()=>{})
 console.log((await page.locator('body').innerText()).slice(-800))
 throw e
}finally{await close()}

