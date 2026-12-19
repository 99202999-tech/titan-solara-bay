// Run node scripts/build.mjs --dev first
import assert from 'node:assert/strict'
import {testBrowser} from './browser.mjs'
const {page,go,snap,close,errors,warnings}=await testBrowser({width:1366,height:768})
try{
 await go()
 await snap('menu-final')
 await page.click('[data-menu=settings]')
 for(const k of ['picture','details','keys','test','save','audio','look']){
    await page.locator('[data-act="s-tab:'+k+'"]').click({timeout:4000})
    await snap('ui-'+k)
 }
 await page.click('[data-act="s-tab:picture"]')
 for(const name of ['Low','Medium','High','Ultra','Extreme','Cinematic','Custom','Potato']){
   await page.click('[data-act="preset:'+name+'"]')
   assert.equal(await page.evaluate(()=>titan.cfg.preset),name)
 }
 await page.click('[data-act="recommend"]')
 await page.keyboard.press('Escape')
 await page.click('[data-menu=cube]')
 await page.waitForFunction(()=>['fatal','world'].includes(titan.state),null,{timeout:85000})
 console.log(await page.evaluate(()=>[titan.state,titan.hw.calibration,titan.cfg.preset]))
 await page.evaluate(()=>titan.menu('pause'))
 async function view(id,tag='',args={}){
    await page.evaluate(([id,args])=>titan.panels.replace(id,args),[id,args])
    await page.waitForTimeout(id==='garage'?1500:130)
    const result=await page.evaluate(()=>{
       const el=document.querySelector('#panel')
       return [el.scrollWidth-innerWidth,el.scrollHeight-innerHeight,el.innerText.slice(0,22).replace(/\n/g,' ')]
    })
    console.log(id,tag,result)
    await snap('ui-'+id+tag)
 }
 for(const id of ['pause','jobs','sandbox','quick','radio','log','help','shop','bank','cafe','album','credits','map','arcade','garage'])await view(id)
 await page.evaluate(()=>titan.panels.replace('pause'))
 await page.setViewportSize({width:390,height:844})
 for(const id of ['settings','pause','jobs','sandbox','quick','garage'])await view(id,'-phone')
 await page.setViewportSize({width:1024,height:600})
 for(const id of ['garage','jobs','quick','settings'])await view(id,'-small')
 console.log(warnings.filter(x=>!x.includes('ReadPixels')).slice(0,3))
 assert.deepEqual(errors,[])
}finally{await close()}
