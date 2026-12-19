import {testBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const {page,go,snap,errors,close}=await testBrowser({width:1366,height:900,url:process.env.WEBSITE||'https://titan-solara-bay.pages.dev/rapport/'})
try{
 await go()
 await page.waitForSelector('#tabs button',{timeout:15000})
 await snap('rapport')
 let valid=await page.evaluate(async()=>{
   const all=[]
   for(const b of document.querySelectorAll('#tabs button')){
      b.click()
      const pair=document.querySelectorAll('figure img')
      await Promise.all([...pair].map(el=>el.decode()))
      all.push([...pair].every(im=>im.naturalWidth===1920&&im.naturalHeight===1080))
   }
   for(const im of document.querySelectorAll('#gallery img')){
     im.loading='eager'
     await im.decode();all.push(im.naturalWidth>700)
   }
   for(const a of document.querySelectorAll('a[href$=".json"]')){
     const r=await fetch(a.href);await r.json();all.push(r.ok)
   }
   return all
 })
 assert.equal(await page.locator('#tabs button').count(),6)
 assert.equal(await page.locator('#gallery img').count(),9)
 assert.ok(valid.every(Boolean))
 await page.locator('#slider').focus()
 await page.keyboard.press('ArrowRight')
 assert.equal(await page.locator('#compare').evaluate(x=>x.style.getPropertyValue('--split')),'40%')
 await page.setViewportSize({width:390,height:844})
 assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
 assert.deepEqual(errors,[])
 console.log('Report OK: 6 image comparisons, 9 gallery images, 390px, slider, JSON',await page.locator('#results tr').count())
}finally{await close()}
