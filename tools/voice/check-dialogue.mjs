// Check precisely the generated cast IDs. No directory scan or guest audio.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {testBrowser,dir} from '../../tests/browser.mjs'

const source=path.resolve(process.argv[2]||path.join(dir,'public','cues','dialogue'))
const script=JSON.parse(await readFile(path.join(dir,'tools','voice','cast.json'),'utf8'))
const ids=script.map(line=>line.id)
assert.equal(ids.length,new Set(ids).size)
assert.ok(ids.length>0&&ids.every(id=>id!=='pier-answer'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)))

const {page,errors,warnings,requests,close}=await testBrowser({})
try{
  console.log(await page.evaluate(()=>navigator.userAgent))
  const report=[]
  let total=0
  for(let offset=0;offset<ids.length;offset+=6){
    const files=[]
    for(const id of ids.slice(offset,offset+6)){
      const buffer=await readFile(path.join(source,id+'.ogg'))
      assert.equal(buffer.subarray(0,4).toString(),'OggS',id)
      total+=buffer.length
      files.push({id,data:buffer.toString('base64')})
    }
    const group=await page.evaluate(async files=>{
      // ITU-R BS.1770 K weighting and gated mean square, mono at 48 kHz.
      function loudness(a){
        function section(input,b0,b1,b2,a1,a2){
          const out=new Float64Array(input.length)
          let y1=0,y2=0,x1=0,x2=0
          for(let i=0;i<out.length;i++){
            const x=input[i], y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2
            out[i]=y
            y2=y1;y1=y;x2=x1;x1=x
          }
          return out
        }
        const pre=section(a,1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585)
        const hp=section(pre,1,-2,1,-1.99004745483398,.99007225036621)
        const blocks=[]
        for(let i=0;i<=Math.max(0,hp.length-19200);i+=4800){
          let energy=0
          for(let s=i;s<Math.min(hp.length,i+19200);s++)energy+=hp[s]*hp[s]
          if(energy/19200>10**((-70+.691)/10))blocks.push(energy/19200)
        }
        const mean=v=>v.reduce((sum,n)=>sum+n,0)/v.length
        const follow=mean(blocks)/10
        return -.691+10*Math.log10(mean(blocks.filter(v=>v>=follow)))
      }
      const measured=[]
      for(const rate of [48000,44100]){
        let frames=0
        const decoder=new OfflineAudioContext(1,1,rate)
        const clips=[]
        for(const {id,data} of files){
          const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
          const audio=await decoder.decodeAudioData(bytes.buffer)
          clips.push({id,audio,start:frames})
          frames+=audio.length
        }
        const ctx=new OfflineAudioContext(1,frames,rate)
        for(const {audio,start} of clips){
          const voice=ctx.createBufferSource()
          voice.buffer=audio
          voice.connect(ctx.destination)
          voice.start(start/rate)
        }
        const rendered=(await ctx.startRendering()).getChannelData(0)
        for(const {audio,id,start} of clips){
          const a=rendered.subarray(start,start+audio.length)
          let peak=0,sum=0,first=a.length,last=0,quiet=0,gap=0
          for(let n=0;n<a.length;n++){
            const abs=Math.abs(a[n])
            peak=Math.max(peak,abs)
            sum+=abs*abs
            if(abs>.016){
              first=Math.min(first,n)
              last=n
              quiet=0
            }else quiet++
            gap=Math.max(gap,quiet)
          }
          measured.push({id,rate,channels:audio.numberOfChannels,seconds:audio.duration,
            peak,rms:Math.sqrt(sum/a.length),start:first/rate,end:(a.length-last)/rate,
            gap:gap/rate,edge:Math.max(Math.abs(a[0]),Math.abs(a.at(-1))),
            lufs:rate===48000?loudness(a):null})
        }
      }
      return measured
    },files)
    report.push(...group)
  }
  const main=report.filter(v=>v.rate===48000)
  const timing=Object.fromEntries(main.map(v=>[v.id,+v.seconds.toFixed(6)]))
  const span=name=>[Math.min(...main.map(v=>v[name])),Math.max(...main.map(v=>v[name]))]
  const summary={
    count:main.length,decodes:report.length,totalBytes:total,seconds:main.reduce((sum,x)=>sum+x.seconds,0),
    loudness:span('lufs'),averageLUFS:main.reduce((sum,x)=>sum+x.lufs,0)/main.length,
    peak:span('peak'),leadingSilence:span('start'),trailingSilence:span('end'),largestGap:span('gap'),
    duration:span('seconds'),warnings
  }
  console.log(JSON.stringify(summary))
  const issues=[]
  for(const v of report){
    if(!(v.channels===1&&v.seconds>.32&&v.seconds<14&&v.peak>.095&&v.peak<.82&&
       v.rms>.027&&v.rms<.17&&v.start<.29&&v.end<.42&&v.gap<.79&&v.edge<.04&&
       (v.rate!==48000||Math.abs(v.lufs+21)<1.2)&&Math.abs(v.seconds-timing[v.id])<.003)){
      issues.push(v)
    }
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(requests,[])
  assert.equal(report.length,2*ids.length)
  assert.ok(total<=6_000_000)
  assert.deepEqual(issues,[])
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(timing,null,2)+'\n')
  console.log('Cast replay passed at 44.1 and 48 kHz.')
}finally{await close()}

