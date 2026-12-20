import {testBrowser,result} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const width=+process.env.WIDTH||1366,height=+process.env.HEIGHT||768
const {page,go,snap,errors,warnings,close}=await testBrowser({width,height,dev:true,url:process.env.TITAN_PUBLIC||'https://titan.test/'})
const ready=id=>page.waitForFunction(id=>document.querySelector('canvas').dataset.model===id,id,{timeout:135000})
page.setDefaultTimeout(125000)
const table=[]
try{
  if(process.env.QUIET)await page.emulateMedia({reducedMotion:'reduce'})
  const selected=process.env.SELECT
  await go('atelier/index.html'+(selected?'#'+selected:''))
  for(const id of selected?[selected]:['faro','alba','nine','brisa','turbo','live','comet']){
    if(!selected&&id!=='faro')await page.click('#list [data-model='+id+']')
    await ready(id)
    await snap('collection-'+width+'-'+id)
    const stat=await page.evaluate(()=>({
       title:document.querySelector('h1').innerText,count:document.querySelector('#triangles').textContent,
       pieces:document.querySelector('#pieces').textContent,
       overflow:document.documentElement.scrollWidth-innerWidth,
       error:document.querySelector('canvas').getContext('webgl2').getError()
    }))
    console.log(id,stat)
    assert.equal(stat.error,0)
    assert.ok(stat.overflow<2)
    assert.ok(+stat.count.replaceAll(',','')>5000)
    table.push({id,...stat})
    if(id==='comet'){
       await page.click('#light')
       await page.click('#split')
       await page.click('[aria-label=Pacific]')
       await page.click('#kit');await page.click('#kit')
       await page.waitForTimeout(1570)
       await snap('collection-'+width+'-comet-doors')
       assert.equal(await page.locator('#kit').innerText(),'Rally')
       assert.equal(await page.locator('[aria-label=Pacific]').getAttribute('aria-pressed'),'true')
    }
    if(id==='alba'||id==='live'){
       await page.click('#split')
       await page.waitForTimeout(1250)
       await snap('collection-'+width+'-'+id+'-open')
    }
  }
  await page.keyboard.press('ArrowRight')
  await ready('faro')
  await page.click('#light')
  await page.click('#rotate')
  await page.waitForTimeout(770)
  await snap('collection-'+width+'-night')
  await page.click('#reset')
  await page.click('#cc')
  await page.click('#voice')
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>.08&&!document.querySelector('#sub').hidden&&document.querySelector('#sub').textContent.includes('vader'))
  await snap('collection-'+width+'-nl')
  await page.click('#cc')
  assert.ok(await page.locator('#sub').isHidden())
  await page.evaluate(()=>document.querySelector('audio').pause())
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(400)
  await snap('collection-390')
  await page.click('#list [data-model="live"]')
  await ready('live')
  await snap('collection-390-stage')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
  assert.deepEqual(errors,[])
  assert.deepEqual(warnings.filter(w=>!/ReadPixels/.test(w)),[])
  await writeFile(path.join(result,'collection.json'),JSON.stringify({width,height,table,errors},null,2))
}catch(e){
  console.log((await page.locator('body').innerText()).slice(0,600),warnings.slice(-5))
  await snap('collection-error')
  throw e
} finally{await close()}
