import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {mkdir,readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
export const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
export const result=path.resolve(process.env.TITAN_RESULTS||path.join(dir,'.cache','results'))
export async function testBrowser({width=1280,height=720,gpu=false,dev=false,flags=[],url='https://titan.test/'}={}) {
 const executablePath=process.env.CHROME||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
 await mkdir(result,{recursive:true})
 const browser=await chromium.launch({executablePath,headless:true,args:[
   '--enable-unsafe-swiftshader',
   ...(gpu?['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-features=Vulkan,UseSkiaRenderer','--use-vulkan=swiftshader']:[]),
   ...flags]})
 const context=await browser.newContext({viewport:{width,height},locale:'nl-NL'})
 const page=await context.newPage()
 const errors=[],warnings=[],requests=[]
 page.on('console',msg=>{
  if(msg.type()==='error')errors.push(msg.text())
  if(msg.type()==='warning')warnings.push(msg.text())
  if(msg.type()==='error'||dev)console.log(msg.type()+':',msg.text().slice(0,2000))
 })
 page.on('pageerror',err=>{errors.push(err.stack);console.error(err.stack)})
 // Local fixture, no HTTP server and no external network requests.
 if(url.startsWith('https://titan.test/'))await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),root=path.join(dir,'dist')
  const file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname))
  requests.push(u.pathname)
  if(u.origin!=='https://titan.test'||!file.startsWith(root+path.sep)||!existsSync(file))return route.fulfill({status:404,body:'Niet gevonden'})
  const range=route.request().headers().range
  if(range){
    const src=await readFile(file)
    const [a,b]=range.slice(6).split('-'),i=Number(a),j=b?Number(b):src.length-1
    return route.fulfill({status:206,contentType:'audio/ogg',body:src.subarray(i,j+1),headers:{'accept-ranges':'bytes','content-range':'bytes '+i+'-'+j+'/'+src.length}})
  }
  return route.fulfill({path:file})
 })
 async function go(suffix=''){
   await page.goto(url+suffix)
   await page.evaluate(()=>document.fonts.ready)
 }
 async function snap(name){return page.screenshot({path:path.join(result,name+'.png'),animations:'disabled',timeout:145000})}
 return {page,browser,go,snap,errors,warnings,requests,close:()=>browser.close()}
}
