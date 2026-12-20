// Standalone studio capture. It serves only our own local canvas on loopback.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'

export async function testBrowser({width,height,url,flags=[]}){
  if(new URL(url).hostname!=='127.0.0.1')throw Error('Studio captures must be local')
  const directory=path.resolve(process.env.TITAN_RESULTS||'out')
  await mkdir(directory,{recursive:true})
  const browser=await chromium.launch({
    executablePath:process.env.CHROME,
    headless:true,timeout:240000,
    args:['--enable-unsafe-swiftshader',...flags]
  })
  try{
    const context=await browser.newContext({viewport:{width,height}})
    await context.route('**/*',route=>{
      const target=new URL(route.request().url())
      if(target.origin!==new URL(url).origin)return route.abort()
      return route.continue()
    })
    const page=await context.newPage()
    const errors=[],warnings=[]
    page.on('console',message=>{
      if(message.type()==='error')errors.push(message.text())
      if(message.type()==='warning')warnings.push(message.text())
    })
    page.on('pageerror',err=>errors.push(err.stack))
    async function snap(name){
      if(!/^[A-Za-z0-9._-]+$/.test(name))throw Error('Use a filename without path components')
      if(Number(process.env.CANVAS)) {
        const uri=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'))
        if(!uri.startsWith('data:image/png;base64,'))throw Error('Readback failed')
        return writeFile(path.join(directory,name+'.png'),Buffer.from(uri.split(',')[1],'base64'))
      }
      return page.screenshot({path:path.join(directory,name+'.png'),animations:'disabled',timeout:330000})
    }
    return {page,snap,errors,warnings,close:()=>browser.close()}
  }catch(err){
    await browser.close()
    throw err
  }
}
