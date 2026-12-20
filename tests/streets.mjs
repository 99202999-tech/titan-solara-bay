import {build} from 'esbuild'
import {testBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const code=(await build({entryPoints:['tests/streets.js'],write:false,bundle:true,format:'iife'})).outputFiles[0].text
const preset=process.argv[2]||'Medium',gpu=!!process.env.GPU
const {page,go,snap,errors,warnings,close}=await testBrowser({gpu,width:Number(process.env.WIDTH)||1152,height:Number(process.env.HEIGHT)||648,dev:!!process.env.LOG})
try{
  await go();await page.addScriptTag({content:code})
  console.log(await page.evaluate(([gpu,preset,aa])=>window.initStreet(gpu,preset,aa),[gpu,preset,process.env.AA]))
  const shots={
    tickets:{pier:[-352.021,5.219,844.904,-346.416,5.51,838.84],h:17.713,fov:54},
    citrus:{pier:[-367.974,4.891,796.799,-373.626,5.341,802.748],h:14.24,fov:54},
    counter:{pier:[-370.75,4.734,802.43,-373.905,4.71,800.932],h:9.48,fov:39},
    piernight:{pier:[-355.02,4.739,829.97,-345.84,5.3,841.68],h:18.85,fov:57},
    welcome:{pier:[-357.54,4.751,771.84,-359.88,7.3,802.29],h:16.732,fov:49},
    lucerolive:{pier:[-350.439,4.946,849.82,-358.538,20.87,899.34],h:18.376,fov:49},
    lumina:{lucero:[-301,11,865],fov:48,h:17.2},sunwheel:{lucero:[-306,15,881],fov:53,h:18.58},
    fair:{lucero:[-422,26,942],fov:44,h:10.7},ride:{ride:'inside',angleAt:Math.PI,angle:-46,h:17.24},
    boarding:{ride:'inside',angleAt:.074,angle:-5,h:13},
    gondola:{ride:'outside',angleAt:2.31,angle:-41,h:17.55},
    c12:{studio:true},c12day:{studio:true,h:13},c12glow:{studio:true,h:18.65},c12rain:{studio:true,h:17.3,rain:.85},c12dawn:{studio:true,h:6.25},
    spawn:{},day:{h:13},gold:{h:16.8,back:5.4,fov:58},skylight:{x:235,z:720,h:18.16,angle:-75},
    vista:{x:249,z:712,angle:-46,h:16.5,back:3.1,fov:57},neon:{x:248,z:702,angle:-41,h:19.2,back:6.1,fov:47},
    fpplain:{fp:true,probe:0},rear:{fp:true,patrol:8},cabin:{fp:true,patrol:11,h:18.91},fp:{fp:true},skyline:{x:760,z:960,alt:114,key:'heli',angle:-34},
    downtown:{x:3,z:318,h:13,angle:0},bridge:{x:-1680,z:125,h:17.06,angle:90},
    night:{x:4,z:330,h:21,angle:0,rain:.78},
    port:{x:1100,z:479,h:10,angle:106},sea:{x:705,z:874,h:14.5,alt:.14,angle:-70,key:'jet'},
    beach:{x:430,z:759,h:15.65,angle:-94},airport:{x:2290,z:440,h:11.2,angle:0},
    track:{x:1710,z:-1610,h:11,angle:0},forest:{x:-1138,z:-1594,h:12,angle:-18},
    peak:{x:-298,z:-2188,h:13,angle:145},desert:{x:2330,z:-2380,h:15.5,angle:150},
    hillside:{x:2,z:-1530,h:11.2,angle:157},slope:{x:1,z:-1470,h:14.2,angle:-46},rocks:{x:-2,z:-1526,h:11,angle:-148},
    tunnel:{x:3,z:-1690,h:16,angle:0},exit:{x:2,z:-2288,h:13,angle:0},portal:{x:2,z:-1510,h:12,angle:0}
  }
  for(const name of (process.argv.length>3?process.argv.slice(3):Object.keys(shots))){
    const stat=await page.evaluate(opts=>window.show(opts),shots[name])
    console.log(name,stat)
    assert.equal(stat.backend,gpu?'WebGPU':'WebGL 2')
    assert.ok(!stat.glError)
    assert.deepEqual(stat.issues,[])
    await snap('city-'+preset+(gpu?'-gpu':'')+'-'+name)
  }
  console.log('warnings',warnings.filter(w=>!w.includes('ReadPixels')).slice(0,4))
  assert.deepEqual(errors,[])
} finally {await close()}
