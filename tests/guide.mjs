// Read the release guide through the ordinary Controls menu.
import {testBrowser} from './browser.mjs'
import assert from 'node:assert/strict'

const {page,go,snap,errors,close}=await testBrowser({width:1280,height:720})
try{
  await go()
  await page.click('[data-menu=settings]')
  await page.click('[data-act="s-tab:keys"]')
  await page.click('[data-act="go:help"]')
  const tips=page.locator('#panel .guide')
  const first=tips.filter({hasText:'Your first stop'})
  const stands=tips.filter({hasText:'The Seventh Face'})
  await first.waitFor({state:'visible'})
  assert.match(await first.textContent(),/Rafa/)
  assert.match(await stands.textContent(),/six stalls/)
  assert.match(await tips.filter({hasText:'Dutch'}).textContent(),/English or Dutch/)
  for(const [width,height] of [[1280,720],[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    await first.scrollIntoViewIfNeeded()
    const bad=await tips.evaluateAll(entries=>entries.filter(node=>node.scrollWidth>node.clientWidth+1).map(node=>node.innerText.slice(0,40)))
    assert.deepEqual(bad,[])
    await snap('quick-start-'+width)
    await stands.scrollIntoViewIfNeeded()
    const rect=await stands.boundingBox()
    assert.ok(rect?.y<height&&rect.y+rect.height>0)
  }
  assert.deepEqual(errors,[])
  console.log('Chrome guide OK at three window sizes')
}finally{await close()}

