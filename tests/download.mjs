import {testBrowser,result} from './browser.mjs'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const url=process.env.WEBSITE||'https://titan-solara-bay.pages.dev/downloads/'
const {page,go,snap,close,errors}=await testBrowser({url})
try{
 await go()
 const meta=await page.evaluate(()=>fetch('./broncode.json').then(r=>r.json()))
 await snap('download')
 const [dl]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.locator('button').first().click()])
 const bytes=await readFile(await dl.path())
 assert.equal(bytes.length,meta.size)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256)
 console.log('Chrome verified',dl.suggestedFilename(),meta.size,meta.files)
 assert.deepEqual(errors,[])
}finally{await close()}
