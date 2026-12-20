// Play the alternate answer, close the scene, and confirm the profile survived.
import {testBrowser,result} from './browser.mjs'
import {PRESETS,configKey} from '../src/core/config.js'
import {fresh,storageBase} from '../src/game/profile.js'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const width=+process.env.WIDTH||1152,height=+process.env.HEIGHT||648
const gpu=!!process.env.GPU,preset=process.argv[2]||'Potato'
const {page,go,snap,errors,warnings,close}=await testBrowser({width,height,gpu,url:process.env.TITAN_PUBLIC||'https://titan.test/'})
const press=key=>page.keyboard.press(key)
const wait=async(fn,timeout=68000)=>page.waitForFunction(fn,undefined,{timeout})
const capture=name=>snap('replay-'+preset+(gpu?'-gpu-':'-')+name)
const slot=storageBase+'story'
const profile=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot)
try{
 const c={autoQuality:false,backend:gpu?'WebGPU':'WebGL 2',preset,...PRESETS[preset],dynamic:false,limit:30,autoDialogue:false,subtitleLanguage:'en',subtitles:true,volume:60}
 const s={...fresh('story'),intro:true,story:19,choices:{trust:'rafa',chair:'invite',isa:'witness',ending:'studio'},ending:'studio'}
 await go()
 await page.evaluate(([k,c,j,s])=>{localStorage.setItem(k,JSON.stringify(c));localStorage.setItem(j,JSON.stringify(s))},[configKey,c,slot,s])
 await page.reload()
 await page.click('[data-menu=play]')
 await page.waitForSelector('#hud:not([hidden])',{timeout:95000})
 await press('Escape')
 await page.click('[data-act="go:log"]')
 await page.click('[data-act="logtab:case"]')
 await capture('case')
 assert.equal(await page.locator('.case-replay').count(),12)
 const before=await profile()
 for(const scene of ['pier','live']){
   await page.click('[data-act="rewind:'+scene+'"]')
   await page.waitForSelector('#film:not(.is-loading)',{timeout:54000})
   await page.waitForTimeout(1700)
   await capture(scene)
   await press('x')
   await page.waitForSelector('.film-pick:not([hidden])')
   await capture(scene+'-decide')
   await press(scene==='pier'?'2':'1')
   await wait(()=>!!document.querySelector('.film-pick[hidden]'))
   await page.waitForTimeout(700)
   if(scene==='pier'){
     await capture('other')
     await press('x')
   }else{
     await press('Escape')
     await page.waitForSelector('#film.is-paused')
     await press('q')
   }
   await page.waitForSelector('#panel:not([hidden])')
   assert.equal(await page.locator('.case-replay').count(),12)
   const check=await profile()
   for(const k of ['choices','ending','jobs','trip','money','xp'])assert.deepEqual(check[k],before[k],k)
 }
 await press('Escape')
 await press('Escape')
 await page.waitForSelector('#hud:not([hidden])')
 await page.waitForTimeout(1800)
 await capture('return')
 assert.deepEqual(errors,[])
 const report={width,height,preset,gpu,warnings:warnings.slice(0,4),errors,scenes:12,played:['pier','live'],saved:before.choices}
 console.log(report)
 await writeFile(path.join(result,'replay-'+preset+(gpu?'-gpu':'')+'.json'),JSON.stringify(report,null,2))
}catch(e){
 console.log((await page.locator('body').innerText()).slice(-800))
 await capture('error')
 throw e
} finally {await close()}

