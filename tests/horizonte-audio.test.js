import test from 'node:test'
import assert from 'node:assert/strict'
import {arrange,cycle,recorderPCM,tapeCues,themes} from '../src/game/horizonte-audio.js'
import {Sound} from '../src/game/audio.js'

const rate=24000
function rms(a,start=0,end=a.length/rate){
  const first=Math.round(start*rate),last=Math.round(end*rate)
  let power=0
  for(let i=first;i<last;i++)power+=a[i]*a[i]
  return Math.sqrt(power/(last-first))
}

test('Each original 34 second score has two distinct halves and opens with the three-note distress call',()=>{
  assert.equal(cycle,2*17)
  const signatures=new Set()
  for(const name of themes){
    const events=arrange(name)
    assert.deepEqual(events,arrange(name))
    assert.ok(events.length>=75&&events.length<250)
    for(const half of [0,1]){
      const notes=events.filter(n=>n.at>=17*half&&n.at<17*(half+1))
      signatures.add(notes.map(e=>e.part+e.n).join('-'))
    }
    const melody=events.filter(n=>n.pan===.065)
    assert.deepEqual(melody.slice(0,3).map(n=>n.n%12),[4,6,1])
    assert.ok(melody[2].gate>2.5*Math.max(melody[0].gate,melody[1].gate))
    for(const [i,n] of events.entries()){
      assert.ok(n.at>=0&&n.at<34&&(!i||n.at>=events[i-1].at))
      assert.ok(n.gate>0&&n.gate<5&&n.n>=30&&n.n<=86&&Math.abs(n.pan)<1)
      assert.ok(n.v>0&&n.v<1.17)
    }
  }
  assert.equal(signatures.size,themes.length*2)
  assert.deepEqual(arrange('constructor'),[])
})

test('All recorder samples are repeatable, finite and fade at the edges, under a fixed storage budget',()=>{
  let bytes=0
  for(const cue of [...tapeCues,'hiss']){
    const a=recorderPCM(cue)
    bytes+=a.byteLength
    assert.deepEqual(a,recorderPCM(cue))
    const power=rms(a)
    assert.ok(power>(cue==='hiss'?.003:.029)&&power<.09,cue+' RMS '+power)
    assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<.61))
    assert.ok(!a[0]&&!a.at(-1))
  }
  assert.equal(recorderPCM('constructor'),null)
  assert.ok(bytes<1.45*1024*1024,bytes)
})

test('Two short whistles, two actual gaps, then the long whistle at C sharp',()=>{
  const a=recorderPCM('signal')
  for(const [begin,end,expected] of [[.139,.28,659.26],[.61,.74,739.99],[1.2,1.9,554.37]]){
    assert.ok(rms(a,begin,end)>.055)
    const start=Math.round(begin*rate),stop=Math.round(end*rate)
    // Projection onto neighbouring semitones checks that the sound itself,
    // including the tape wobble, matches the written clue.
    const strength=semitone=>{
      const phase=2*Math.PI*expected*2**(semitone/12)/rate
      let x=0,y=0
      for(let i=start;i<stop;i++){
        x+=Math.sin(i*phase)*a[i]
        y+=Math.cos(i*phase)*a[i]
      }
      return Math.hypot(x,y)
    }
    assert.ok(strength(0)>5*Math.max(strength(-1),strength(1)))
  }
  assert.ok(rms(a,.395,.5)<.013)
  assert.ok(rms(a,.871,.997)<.013)
  assert.ok(rms(a,1.87,2.053)>.078)
  assert.ok(rms(a,2.29,2.38)<.004)
})

test('Dialogue does not require the player to enable audio or unlock a browser context',()=>{
  const sound=new Sound({volume:0,fx:0,music:0,mute:true})
  sound.unlock()
  sound.radio(-1)
  sound.pause(false)
  assert.equal(sound.primeStory('studio'),true)
  assert.equal(sound.theme,null)
  for(const name of themes)assert.equal(sound.story(name),true)
  assert.equal(sound.primeStory('afterdark'),false)
  assert.equal(sound.primed,null)
  for(const cue of tapeCues)assert.equal(sound.tape(cue),false)
  assert.equal(sound.story('constructor'),false)
  assert.equal(sound.story(null),true)
  assert.equal(sound.ctx,null)
  assert.equal(sound.stream,null)
  sound.dispose()
  assert.equal(sound.story('pier'),false)
})

