// Production regression. No settings, progress, backup or photos are copied to the server.
import {testBrowser} from './browser.mjs'
import {fresh,storageBase} from '../src/game/profile.js'
import assert from 'node:assert/strict'
const {page,errors,go,close}=await testBrowser({width:800,height:450,url:process.env.WEBSITE||undefined})
try{
 await go()
 const state={}
 for(const mode of ['story','sandbox'])for(const ext of ['','.bak']){
    const s=fresh(mode)
    s.intro=true;s.money+=2353;s.day=ext?5:6;s.spawn.x=199.3;s.climate.type='storm'
    state[storageBase+mode+ext]=JSON.stringify(s)
 }
 await page.evaluate(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v)},state)
 const read=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(state))
 await page.click('[data-menu=settings]')
 await page.click('[data-act="s-tab:test"]')
 for(const cancel of [true,false]){
   await page.click('[data-act=bench]')
   await page.locator('#bench').waitFor({state:'visible',timeout:85000})
   if(cancel)await page.keyboard.press('Escape')
   await page.locator('#panel [data-act=bench]').waitFor({state:'visible',timeout:150000})
   const slots=await read()
   assert.ok(Object.keys(state).every(k=>state[k]===slots[k]),'Original progress and both backup slots kept')
   assert.equal(await page.evaluate(()=>!!localStorage.getItem('titan.benchmark')),!cancel)
   console.log(cancel?'Aborted':'Finished','benchmark, all 4 slots identical')
 }
 assert.deepEqual(errors,[])
}finally{await close()}
