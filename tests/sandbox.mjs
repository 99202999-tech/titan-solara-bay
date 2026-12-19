// Check streaming of both 4096 atlases over the deployed site; resolution
// of the viewport stays deliberately modest for CPU rendering in CI.
import {testBrowser,result} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const url=process.env.WEBSITE||'https://titan-solara-bay.pages.dev/'
const {browser,page,go,snap,close,warnings,errors}=await testBrowser({width:960,height:540,url})
const parts=new Set(),failed=[]
page.on('response',r=>{
  const path=new URL(r.url()).pathname
  if(path.includes('4096.webp.')&&r.status()===200)parts.add(path)
  if(r.status()>=400)failed.push(path)
})
page.setDefaultTimeout(75000)
const key=k=>page.keyboard.press(k)
const click=a=>page.locator('[data-act="'+a+'"]').first().click()
const visible=async s=>page.locator(s).first().waitFor({state:'visible'})
try{
 await go()
 await page.click('[data-menu=settings]')
 await click('preset:Extreme')
 await key('Escape')
 await page.click('[data-menu=cube]')
 await visible('#vehicle-name')
 await key('k')
 await visible('[data-opt=weather]')
 await page.selectOption('[data-opt=weather]','storm')
 await click('tod:22.3')
 await click('resume')
 await visible('#hud')
 await key('Backquote');await visible('#monitor')
 const monitor=await page.locator('#monitor').innerText()
 await snap('sandbox-extreme')
 assert.match(monitor,/Extreme/)
 assert.equal(parts.size,4)
 assert.ok(!warnings.some(w=>w.includes('Materiaalstream')))
 await key('Escape')
 await click('go:settings')
 await click('preset:Potato')
 await key('Escape')
 await click('resume')
 await key('g')
 await click('car:heli');await click('call')
 await visible('#hud')
 await visible('#altitude')
 await page.keyboard.down('e');await page.waitForTimeout(2100);await page.keyboard.up('e')
 await key('Escape')
 await click('save')
 const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('titan.solara.v3.sandbox')))
 assert.equal(save.params.weather,'storm')
 assert.equal(save.spawn.key,'heli')
 assert.equal(Object.keys(save.garage).length,12)
 assert.equal(await page.evaluate(()=>localStorage.getItem('titan.solara.v3.story')),null)
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
 const proof={chrome:browser.version(),url,monitor,parts:Array.from(parts),weather:save.params.weather,vehicle:save.spawn.key,storyUntouched:true,failed,errors}
 console.log(proof)
 await writeFile(result+'/sandbox.json',JSON.stringify(proof,null,2))
}finally{await close()}
