import {testBrowser} from './browser.mjs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const code=(await build({entryPoints:['src/game/convoy.js'],write:false,bundle:true,format:'iife',globalName:'Co'})).outputFiles[0].text
const {page:a,go,close,errors}=await testBrowser()
try{
 const b=await a.context().newPage()
 await go();await b.goto(a.url())
 for(const p of [a,b]){
    await p.addScriptTag({content:code})
    await p.evaluate(()=>{window.c=new Co.Convoy()})
 }
 async function start(p,role,text=''){
   return p.evaluate(async([role,text])=>{await c.begin(role,text);return c.code},[role,text])
 }
 const offer=await start(a,'invite')
 assert(offer.startsWith('TITAN1-'))
 const answer=await start(b,'join',offer)
 await a.evaluate(code=>c.accept(code),answer)
 for(const p of [a,b])await p.waitForFunction(()=>c.connected,null,{timeout:16000})
 await a.evaluate(()=>c.update({player:{style:1},focus:{x:12,y:4,z:320,dir:1,speed:30},vehicle:{key:'moto'}},.1))
 await b.waitForFunction(()=>c.other?.x===12)
 await b.evaluate(()=>c.update({player:{style:3,action:'walk'},focus:{x:90,y:2,z:201,dir:2,speed:4}},.1))
 await a.waitForFunction(()=>c.other?.x===90)
 assert.deepEqual(await a.evaluate(()=>[c.other.action,c.other.style,c.other.z]),['walk',3,201])
 assert.deepEqual(await b.evaluate(()=>[c.other.key,c.other.speed]),['moto',30])
 await b.evaluate(()=>c.close())
 await a.waitForFunction(()=>!c.connected)
 assert.deepEqual(errors,[])
 console.log('Chrome: two peers connected, vehicle and pedestrian state exchanged, graceful disconnect')
}finally{await close()}
