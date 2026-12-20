// Real browser interactions from three save points. No dev hooks.
import {testBrowser,result} from './browser.mjs'
import {PRESETS,configKey} from '../src/core/config.js'
import {fresh,storageBase} from '../src/game/profile.js'
import {stalls,photoSpot,wheelStop} from '../src/game/pier.js'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
const preset=process.argv[2]||'Potato'
const gpu=!!process.env.GPU
const {page,go,snap,errors,warnings,requests,close}=await testBrowser({
 width:Number(process.env.WIDTH)||960,height:Number(process.env.HEIGHT)||540,gpu,url:process.env.TITAN_PUBLIC||'https://titan.test/'
})
const save=storageBase+'story'
const press=key=>page.keyboard.press(key)
const wait=async(fn,timeout=160000)=>page.waitForFunction(fn,null,{timeout})
const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),save)
const log={}
const capture=async name=>snap('seventh-'+preset+'-'+name)
async function start(spot,pier){
 const data={...fresh('story'),intro:true,pier,spawn:{...spot,y:spot.y??4.7,key:'comet',driving:false,dir:spot.dir??Math.PI}}
 const config={autoQuality:false,preset,...PRESETS[preset],backend:gpu?'WebGPU':'WebGL 2',dynamic:false,limit:30,subtitles:true,subtitleLanguage:'nl',volume:45}
 // Let the previous game save on pagehide before switching slots.
 await go('pier.css')
 await page.evaluate(([k,s,c,v])=>{localStorage.setItem(k,JSON.stringify(s));localStorage.setItem(c,JSON.stringify(v))},[save,data,configKey,config])
 await go()
 await page.click('[data-menu=play]')
 await wait(()=>!document.querySelector('#hud')?.hidden)
}
try{
 await go()
 if(!process.env.PHOTO_ONLY){
    await start(stalls[0],{stamps:10,track:true})
    await wait(()=>document.querySelector('#prompt')?.innerText.includes('Citrus'))
    await capture('stall')
    await press('e')
    await page.waitForSelector('.hal-ticket')
    assert.equal(await page.locator('.hal-mark.inked').count(),2)
    await capture('menu')
    await page.click('[data-act=punch]')
    await wait(()=>document.querySelector('#speaker')?.innerText.includes('twintig zomers'))
    await capture('dialogue')
    log.stamps=(await state()).pier
    assert.equal(log.stamps.stamps,11)
    console.log('Stamp and Dutch caption',log.stamps)
 }
 await start(photoSpot,{stamps:63,track:true})
 await wait(()=>document.querySelector('#prompt')?.innerText.includes('Photograph Hal'))
 await press('b')
 await wait(()=>document.querySelector('#photo-subject')?.classList.contains('ready'))
 await capture('photo')
 await press('Space')
 await wait(()=>document.querySelector('#photo-ui')?.hidden)
 log.photo=(await state()).pier
 assert.equal(log.photo.photo,true);assert.equal(log.photo.complete,false)
 console.log('Photograph stored',log.photo)
 if(!process.env.PHOTO_ONLY){
    await start(wheelStop,log.photo)
    await wait(()=>document.querySelector('#prompt')?.innerText.includes('Ferris wheel'))
    await press('e')
    await wait(()=>document.querySelector('#speaker')?.innerText.includes('op zijn tenen'))
    await press('c')
    await capture('ride')
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.pier?.complete,save,{timeout:460000})
    log.result=(await state()).pier
    await press('f')
    console.log('Last turn',log.result)
 }
 assert.deepEqual(errors,[])
 await writeFile(path.join(result,'seventh-'+preset+'.json'),JSON.stringify({log,errors,warnings:warnings.slice(0,4),voices:requests.filter(u=>u.includes('cues/pier/'))},null,2))
}catch(e){
 console.log(await page.evaluate(()=>document.body.innerText.slice(-1300)))
 await capture('failure');throw e
}finally{await close()}

