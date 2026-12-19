// Real browser callbacks, normal simulation, compare presets without dev hooks.
import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fresh,storageBase} from '../src/game/profile.js'
const width=Number(process.env.WIDTH)||1280,height=Number(process.env.HEIGHT)||720
const gpu=process.env.GPU==='1'
for(const preset of process.argv.slice(2)){
 const {page,go,errors,close,snap}=await testBrowser({width,height,gpu,url:process.env.WEBSITE||undefined})
 try{
    await go()
    const saved=JSON.stringify({...fresh('sandbox'),money:72390,day:8,intro:true})
    const slot=storageBase+'sandbox'
    await page.evaluate(([slot,data])=>localStorage.setItem(slot,data),[slot,saved])
    await page.click('[data-menu=settings]')
    await page.click('[data-act="preset:'+preset+'"]')
    await page.selectOption('[data-opt="backend"]',{label:gpu?'WebGPU':'WebGL 2'})
    await page.click('[data-act="s-tab:test"]')
    await page.click('[data-act=bench]')
    await page.waitForFunction(()=>localStorage.getItem('titan.benchmark')||!document.querySelector('#dialogs').hidden,null,{timeout:210000})
    const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('titan.benchmark')))
    if(!data)throw Error(await page.locator('#dialogs').innerText())
    assert.equal(data.renderer,gpu?'WebGPU':'WebGL 2')
    assert.equal(data.scenes.length,5)
    assert.ok(data.scenes.every(s=>s.frames&&s.finalFrame.size[1]<=1080&&s.finalFrame.size[0]<=1920))
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),slot),saved,'Sandbox stayed byte-for-byte identical')
    assert.deepEqual(errors,[])
    const filename='route-'+preset+'-'+(gpu?'gpu':'gl')+'-'+width
    await writeFile(result+'/'+filename+'.json',JSON.stringify(data,null,2))
    await snap(filename)
    console.log(filename,JSON.stringify(data.all))
 }finally{await close()}
}
