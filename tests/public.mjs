// Public smoke test with real keyboard input and a clean Chrome profile.
import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=process.env.WEBSITE||'https://titan-solara-bay.pages.dev/'
const gpu=process.env.GPU==='1'
const {browser,page,go,snap,close,errors,warnings}=await testBrowser({width:1280,height:720,gpu,url})
const responses=[]
page.on('response',r=>responses.push([new URL(r.url()).pathname,r.status()]))
const wait=async s=>page.locator(s).first().waitFor({state:'visible',timeout:85000})
const press=code=>page.keyboard.press(code)
const click=act=>page.locator('[data-act="'+act+'"]').first().click({timeout:15000})
const current=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('titan.solara.v3.story')))
const proof={url,chrome:browser.version(),api:gpu?'WebGPU':'WebGL 2'}
try{
 await go()
 await wait('#main-nav [data-menu=play]')
 assert.equal(await page.evaluate(()=>typeof window.titan),'undefined')
 await snap('public-home')
 await page.click('#main-nav [data-menu=settings]')
 assert.equal(await page.locator('#quality-options button').count(),8)
 if(gpu){
    await click('preset:Low')
    await page.selectOption('[data-opt=backend]',{label:'WebGPU'})
 }else if(process.env.PRESET)await click('preset:'+process.env.PRESET)
 await press('Escape')
 await page.click('#main-nav [data-menu=play]')
 await page.waitForFunction(()=>!document.querySelector('#hud').hidden||!document.querySelector('#dialogs').hidden,null,{timeout:85000})
 if(await page.isVisible('#dialogs'))throw Error(await page.locator('#dialogs').innerText())
 await wait('#vehicle-name')
 await page.waitForTimeout(1200)
 const original=await current()
 proof.start=original.spawn
 console.log(proof)
 await page.keyboard.down('w')
 await page.waitForFunction(()=>parseInt(document.querySelector('#velocity').textContent)>21,null,{timeout:75000})
 await page.keyboard.up('w')
 await press('Backquote')
 await wait('#monitor')
 proof.monitor=await page.locator('#monitor').innerText()
 proof.speed=await page.locator('#velocity').innerText()
 await snap('public-drive'+(gpu?'-gpu':''))
 assert.match(proof.monitor,gpu?/WebGPU/:/WebGL 2/)
 await press('c')
 await page.waitForTimeout(1200)
 await snap('public-fp'+(gpu?'-gpu':''))
 await press('m')
 await wait('#panel.full-panel')
 await page.waitForTimeout(450);await snap('public-map')
 await press('Escape');await wait('#hud')
 await press('j');await wait('#panel .job-pick')
 proof.story=await page.locator('.job-pick').count()
 assert.equal(proof.story,19)
 await press('Escape')
 await press('g');await wait('.g-stage')
 proof.vehicles=await page.locator('.g-item').count()
 assert.equal(proof.vehicles,12)
 await click('mod:engine')
 await press('Escape')
 await press('Escape')
 await wait('.pause-layout')
 await click('save')
 const saved=await current()
 proof.end=saved.spawn
 proof.engine=saved.garage.comet.engine
 assert.ok(saved.spawn.x<original.spawn.x)
 assert.equal(proof.engine,1)
 await page.reload()
 await wait('#main-nav [data-menu=play]')
 assert.equal((await page.locator('#main-nav [data-menu=play]').textContent()).trim(),'Doorgaan')
 assert.equal((await current()).garage.comet.engine,1)
 proof.restored=true
 for(const name of ['/','/main.js','/worker.js','/titan.css'])assert.ok(responses.some(([path,status])=>path===name&&status===200),name)
 proof.networkErrors=responses.filter(([path,status])=>status>=400)
 proof.jsErrors=errors
 proof.requests=responses.length
 console.log(JSON.stringify(proof))
 console.log(warnings.filter(s=>!s.includes('ReadPixels')).slice(0,4))
 assert.deepEqual(proof.networkErrors,[])
 assert.deepEqual(errors,[])
 await writeFile(result+'/online'+(gpu?'-gpu':'')+'.json',JSON.stringify(proof,null,2))
}finally{await close()}
