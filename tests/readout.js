import {Renderer} from '../src/render/renderer.js'
import {probe,preferences,applyPreset} from '../src/core/config.js'
import {plant} from '../src/assets/flora.js'
window.measurePipelines=async gpu=>{
  const hw=probe(),cfg=preferences(hw,true)
  applyPreset(cfg,'Potato')
  cfg.scale=100;cfg.dynamic=false;cfg.meter=2;cfg.backend=gpu?'WebGPU':'WebGL 2'
  const issues=[]
  const r=await Renderer.create(document.getElementById('scene'),cfg,hw,msg=>issues.push(msg))
  const b=r.backend
  document.getElementById('home').hidden=true
  const road=r.model(m=>m.box(0,-.03,0,50,.05,30,0x535360,17))
  const tree=r.model(m=>plant(m,'fan',0,1,false))
  const eye={eye:[0,3.8,6],target:[0,2.4,0]}
  const weather={hour:11.2,cloud:.1,rain:.2,mist:0}
  const out=[]
  for(const [aa,hdr,count,shadow,detail,scans] of [['Off',false,2,0,.68,0],['MSAA',false,2,512,1,512],
        ['MSAA+FXAA',true,2,512,1,512],['FXAA',true,2,512,.68,0],['Off',false,2,0,.5,0]]){
      Object.assign(cfg,{aa,hdr,shadow,detail,scans,reflection:shadow?.25:0,probe:shadow?(hdr?192:128):0})
      for(let i=0;i<count;i++){
         const batch=r.begin(eye,weather,i,1/60,{probe:{x:0,y:0,z:0,dir:0}})
         await r.photos.ready
         await b.trees.ready
         batch.world(road,7|r.probe.mask)
         batch.place(tree,-1.7,0,-2,0,.66)
         r.end()
         if(b.device)await b.device.queue.onSubmittedWorkDone()
         if(b.gl)b.gl.finish()
         await new Promise(resolve=>requestAnimationFrame(resolve))
      }
      out.push({aa,hdr:b.hdr,mode:b.name,samples:b.msaa?4:1,glError:b.gl?.getError(),probe:b.street.size,timer:b.timer.kind,
         serial:b.timer.serial,median:b.timer.median(),textures:b.textures?.length,size:b.targetBytes,canopy:b.trees.current,layerCount:r.photos.loaded,
         photos:r.photos.problems,treeError:b.trees.error,issues:[...issues]})
  }
  r.dispose()
  return {out,issues}
}

