import {testBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
for(const gpu of [false,true]){
 const {page,go,snap,errors,close}=await testBrowser({gpu,width:1440,height:900})
 try{
  await go()
  console.log(await page.evaluate(async()=>{
    const gl=document.createElement('canvas').getContext('webgl2')
    const info=gl?.getExtension('WEBGL_debug_renderer_info')
    let adapter
    try{adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})}catch{}
    return {agent:navigator.userAgent,gl:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):false,webgpu:!!adapter,device:adapter?.info?.description||adapter?.info?.architecture}
  }))
  if(!gpu){
   for(const [width,height] of [[1440,900],[1366,768],[1024,768],[390,844],[844,390],[2100,900]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>document.fonts.ready)
    await snap('menu-'+width)
    for (const btn of await page.locator('#home button').all()) {
      const box=await btn.boundingBox()
      if(box)assert.ok(box.y>=0&&box.y+box.height<=height&&box.x>=0&&box.x+box.width<=width,'Clipped at '+width)
    }
   }
   await page.keyboard.press('ArrowDown')
   assert.equal(await page.locator('#main-nav .selected').innerText(),'SANDBOX')
  }
  assert.deepEqual(errors,[])
 }finally{await close()}
}
