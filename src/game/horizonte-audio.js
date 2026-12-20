// TITAN • Radio Horizonte. The score and the field recorder are generated in
// the browser. The two halves of each cue last exactly as long as the missing
// tape. Playing the result as a single buffer keeps the rhythm off the RAF loop.
const RATE=24000
const beat=17/32
export const cycle=34
export const themes=['pier','studio','afterdark','danger','loss','dawn']
export const tapeCues=['play','stop','rewind','signal','cut','ferry','photo','onair']

// Fixed seeds keep the music, wow and mechanical noises out of the game's RNG.
function random(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)|0
    return seed/2147483648
  }
}

// Eight half-phrases of eight beats. Notes are MIDI pitches with the bass
// below four close voices. The boat's call E, F#, C# fits across every reprise.
const chords={
  D:[38,57,61,64,66], d:[38,54,57,61,68], m:[38,53,57,59,64],
  A:[33,56,59,61,64], a:[37,57,59,64,68], U:[40,57,61,66,71],
  F:[30,57,61,64,68], f:[30,52,57,59,66], G:[32,54,59,62,68],
  E:[40,56,59,61,66], e:[40,56,59,62,66],
  B:[35,54,57,61,64], S:[37,56,59,61,66], H:[37,53,56,59,61],
  C:[37,56,59,64,68], T:[35,56,59,62,64]
}
// [beat, MIDI, sustain, optional emphasis]. Space between the two voices
// leaves room for the second voice to answer on the off-beat.
const phrases={
  call:[[.38,76,.36,.91],[1.38,78,.4,.82],[2.38,73,3.54,1.08],[6.76,71,.52,.65]],
  echo:[[.36,76,.34,.81],[1.32,78,.34,.7],[2.38,73,1.92],[4.9,69,.85,.66],[6.4,71,.54,.73],[7.34,73,1.18,.75]],
  faded:[[.48,76,.42],[1.6,78,.57,.72],[2.7,73,4.7,.91]],
  down:[[.85,69,2.1,.9],[3.56,68,1.1,.82],[5.49,66,2,.81]],
  water:[[.47,69,1.89],[3.31,73,.53,.74],[4.27,71,2.39,.86],[7.45,64,.92,.72]],
  step:[[1.56,68,.59,.65],[2.48,69,1.06],[4,64,2.66,.86]],
  float:[[.82,73,2.18,.85],[3.51,76,.48,.75],[4.53,71,2.1],[7,68,.66,.82]],
  foam:[[.44,78,2.2],[3.55,76,.68,.78],[4.65,73,1.56,.91],[6.87,69,.57,.72]],
  hush:[[1.66,73,2.9,.78],[6.5,68,.96,.72]],
  key:[[.44,69,.42,.71],[1.4,71,.56,.67],[2.36,64,2.58],[5.91,69,.46,.64],[6.91,68,.81,.62]],
  flicker:[[.51,73,1.13],[2.37,71,.74,.72],[3.52,68,1.81],[6.23,66,1.53,.61]],
  wake:[[.48,68,.54],[1.44,71,.67,.91],[2.38,73,2.26],[5.08,76,.69,.78],[6.46,78,1.76,.92]],
  dusk:[[.45,76,.6],[1.56,73,1.46,.86],[3.41,71,.49,.59],[4.42,68,2.72,.94]],
  fall:[[.45,73,1.89],[3.39,71,.62,.75],[4.52,68,1.15,.88],[6.19,64,1.22,.72]],
  low:[[.37,64,.29],[1.37,66,.31,.89],[2.37,61,1.66],[4.42,61,.19,.61],[5.42,64,.31,.69],[6.42,63,1.42,.72]],
  tense:[[.41,69,.62,.8],[1.44,68,1.96,.79],[4.58,64,.59,.67],[5.48,66,1.68,.74]],
  crack:[[.29,71,.49,.85],[1.3,69,.32,.72],[2.24,68,1.73,.98],[5.61,65,1.35,.76]],
  strain:[[1.08,62,2.53,.77],[4.56,64,1.24,.81],[6.5,66,1.74,.65]],
  swell:[[.46,71,1.78],[3.53,73,.81,.75],[4.67,76,2.85]],
  blue:[[.47,73,1.92,.93],[3.64,71,.58,.81],[4.6,69,2.88,.75]],
  end:[[1.54,68,1.46,.7],[3.51,66,2.26,.66],[6.63,64,.73,.59]],
  mist:[[1.5,64,.38,.72],[2.46,66,.49,.58]],
  home:[[.41,73,2.09],[3.4,71,.5,.75],[4.42,69,2.45,.93],[7.41,73,.58,.76]],
  rise:[[.38,69,1.02],[1.87,73,.43,.83],[2.74,76,1.93],[5.43,78,.54,.71],[6.42,80,1.68,.89]],
  sun:[[.32,81,1.75,1.04],[2.87,78,.64,.78],[3.78,76,2.24,.96],[6.9,73,.78,.7]],
  shore:[[.44,71,.34,.72],[1.4,73,.52,.75],[2.36,69,2.8],[5.55,68,1.16,.71]],
  close:[[.37,73,.47],[1.4,71,.43,.71],[2.45,68,2.78,.93],[6.25,69,.48,.63],[7.2,71,.64,.8]],
  rest:[]
}
const pieces={
  pier:     ['DaBEFAdE','call water foam end echo step swell hush'],
  studio:   ['FADEBaDS','call key flicker rest faded down float end'],
  afterdark:['FCdBfADC','call dusk water step low wake foam fall'],
  danger:   ['fSGHFDGH','low tense strain crack call down strain crack'],
  loss:     ['DaBCFmBS','faded blue rest hush mist step strain rest'],
  dawn:     ['ADEFaDBE','call rise sun home echo foam shore close']
}

// Export the arrangement for deterministic tests and accessible cue timing.
export function arrange(theme){
  const piece=Object.hasOwn(pieces,theme)?pieces[theme]:null
  if(!piece)return []
  const [changes,sequence]=piece
  const lines=sequence.split(' ')
  const records=[],rnd=random(1969+themes.indexOf(theme))
  const urgent=theme==='danger',night=theme==='afterdark',bright=theme==='dawn'
  const indoor=theme==='studio',soft=theme==='loss',pier=theme==='pier'
  for(let i=0;i<8;i++){
    const [root,...h]=chords[changes[i]]
    const second=i>=4
    const put=(part,t,n,gate,v,pan=0,human=.011)=>{
      const at=(i*8+t)*beat+rnd()*human
      records.push({part,at:(at+cycle)%cycle,n,gate:gate*beat,v:v*(1+.042*rnd()),pan})
    }
    const lead=night||indoor?'tine':urgent?'string':'felt'
    for(const [t,n,len,v=1] of phrases[lines[i]]){
      const note=soft&&i<2||indoor&&i<4||pier&&i===0?n-12:n
      const swing=night&&(Math.floor(t)&1)?.083:0
      put(lead,t+swing,note,len,v*(soft?.91:urgent?.77:1),.065)
      if((pier||bright)&&second&&len>=1.8)put('string',t+.11,n-12,len*.93,v*.27,-.23)
    }
    // Chord bloom, with the highest strings entering slightly after the lows.
    for(let k=0;k<4;k++){
      const pan=[-.31,.26,-.53,.49][k]
      if(!indoor||k<2||second){
        const part=soft||urgent?'string':'pad'
        put(part,.057*k-.24,h[k],urgent?5.86:soft?7.46:7.08,(bright?.38:indoor?.18:soft?.27:.31)*(k>1?.84:1),pan)
      }
    }
    if(urgent){
      // A low off-centre double pulse and a cut on the last bar keep space
      // for the human voice and for the effects that punctuate each scene.
      for(let j=0;j<4;j++){
        const t=2*j
        if(i===7&&j===3)continue
        put('bass',t,root,.88,.76)
        put('thump',t,43,.56,j%2?.54:.74)
        put('thump',t+.61,40,.38,.41)
        if(j%2||second)put('nylon',t+1.49,h[(i+j)%3],.38,.42,-.24)
        if(second)put('brush',t+1,60,.66,.59,.28)
        if(j===3||j===1)put('bass',t+1.35,root+12,.35,.37)
      }
      continue
    }
    if(night||bright){
      for(const [j,t] of [0,2.56,4.04,6.53].entries()){
        put('bass',t,j===3?h[0]-12:root,j%2?.71:1.88,j%2?.41:.76)
        if(j%2===0)put('thump',t,42,.53,bright?.36:.52)
        put('brush',t+.58,58,.81,bright?.45:.31,j%2?.22:-.23)
      }
    }else{
      put('bass',.04,root,soft?5.83:5.09,soft?.45:.64)
      if(!soft)put('bass',5.51,root+12,1.46,.32)
    }
    if(pier||bright){
      const shape=i%2?[1,0,2,3,1,2]:[0,2,1,3,2,1]
      for(const [j,t] of [.03,1.57,2.49,3.6,5.04,6.6].entries()){
        const finger=shape[j]
        put('nylon',t,h[finger],1.51,[.71,.48,.5,.41,.59,.46][j],-.37+.079*finger)
      }
      if(bright||second)put('tine',7.05,h[3]+12,1.37,.26,.38)
    }else if(indoor){
      // An answering part, offset like the two heads on an old deck.
      for(const [j,t] of [0,3.54,5.99].entries()){
        if(i===3&&j===1)continue
        put('felt',t,h[j],1.32,.42,-.38)
        put('felt',t+.09,h[j+1],1.39,.31,-.34)
        put('tine',t+.82,h[j]+12,.8,.205,.48)
      }
    }else if(night){
      for(const t of [1.53,4.58,7.53]){
        put('nylon',t,h[0],.78,.37,-.34)
        put('nylon',t+.06,h[2],.69,.33,-.28)
        put('brush',t+.46,53,.55,.44,.17)
      }
    }else{
      put('felt',.02,root+12,4.24,.52,-.17)
      put('felt',.34,h[0],3.7,.39,-.13)
      if(i!==6)put('felt',4.41,h[second?1:2],2.65,.42,.21)
      if(!i||i===5)put('felt',5.2,h[3],2.29,.29,.27)
    }
  }
  return records.sort((a,b)=>a.at-b.at)
}


// Harmonic spectra for bass, bowed parts, kick and the supporting pads.
const spectra={
  nylon:[1,.46,.39,.19,.015,-.09,-.116,-.094,-.032,.011,.04,.031],
  pad:[1,.29,.24,.073,.064,.04,.021,.022,.009],
  string:[1,.46,.31,.16,.12,.115,.051,.047,.03,.021,.027,.014,.006,.011,.007],
  bass:[1,.56,.27,.117,.058,.086,.036,.026,.008,.02],
  thump:[1,.27,.142,.08,.022]
}
function gain(ctx,dest,value=1){
  const g=ctx.createGain()
  g.gain.value=value
  if(dest)g.connect(dest)
  return g
}
// Keep the arithmetic self-contained for both the inline worker and the
// cooperative fallback. No external URL, network permission or build step.
function mixer(RATE,cycle,spectra){
  // Band-limited tables keep upper partials below Nyquist at 24 kHz.
  const TABLE=4096
  const hz=midi=>440*2**((midi-69)/12)
  const TAU=2*Math.PI,beat=17/32
  let seed=17089
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed/2147483648}
  let bank
  function waveBank(){
    if(bank)return bank
    const tables={},rnd=random
    const sine=Float32Array.from({length:TABLE},(_,i)=>Math.sin(TAU*i/TABLE))
    for(const [name,partials] of Object.entries(spectra)){
      const a=tables[name]=new Float32Array(TABLE+1)
      let top=0
      for(let k=1;k<=partials.length;k++){
        const offset=k>1?Math.round(rnd()*213):0
        for(let j=0;j<TABLE;j++)a[j]+=sine[(j*k+offset)&4095]*partials[k-1]
      }
      for(let i=0;i<TABLE;i++)top=Math.max(top,Math.abs(a[i]))
      for(let i=0;i<TABLE;i++)a[i]/=top
      a[TABLE]=a[0]
    }
    bank=tables
    return tables
  }
  const duration=cycle*RATE
  function oscillator(l,r,table,start,freq,amp,attack,decay,sustain,gate,release,pan,bow,kick){
    let j=start%duration
    const step=freq*TABLE/RATE
    const left=amp*Math.sqrt(.5*(1-pan)),right=amp*Math.sqrt(.5*(1+pan))
    const rise=Math.ceil(attack*RATE),fall=Math.ceil(Math.max(attack+.008,gate)*RATE)
    const length=(sustain>0?fall:Math.min(fall,Math.ceil(RATE*(attack+decay*9))))+Math.ceil(release*RATE)
    const drift=Math.exp(-1/(RATE*decay)),damp=Math.exp(-9/(RATE*release))
    let p=0,level=0,sweep=1
    // Small blocks share a tape speed. Bowed parts also vary intonation.
    for(let offset=0;offset<length;offset+=128){
      const t=(offset+start)/RATE
      const wow=.00103*Math.sin(TAU*t*.74)+(bow?.0027*Math.sin(TAU*(4.38+pan*.53)*t+freq):0)
      const advance=step*(1+wow),end=Math.min(length,offset+128)
      for(let i=offset;i<end;i++){
        if(i<rise)level=(i+1)/rise
        else if(i<fall)level=sustain+(level-sustain)*drift
        else level*=damp
        const k=p|0
        const tone=(table[k]+(table[k+1]-table[k])*(p-k))*level
        p+=advance*(kick?.78+sweep:1)
        if(kick)sweep*=.9981
        if(p>=TABLE)p-=TABLE
        l[j]+=tone*left;r[j]+=tone*right
        if(++j>=duration)j=0
      }
    }
  }

  function brush(l,r,start,v,pan,rnd){
    const n=RATE*.287
    const a=Math.sqrt(.5*(1-pan)),b=Math.sqrt(.5*(1+pan))
    let lp=0,lo=0,swell=0,j=start%duration
    for(let i=0;i<n;i++){
      const u=i/n
      if(i%127===0)swell=rnd()*.41+.83
      lp+=.53*(rnd()-lp)
      lo+=.33*(lp-lo)
      const tick=(lp-lo)*swell*Math.min(1,u*7)*(1-u)**3*v*.076
      l[j]+=tick*a;r[j]+=tick*b
      if(++j>=duration)j=0
    }
  }

  // One short mono work buffer is reused for every note. Damped two-pole
  // recurrences combine each sinusoidal partial with its own decay, so the
  // tight loop performs no trigonometry, no branches and no stereo panning.
  const body=new Float32Array(RATE*5)
  function mode(freq,volume,angle,attack,decay,gate,release){
    if(freq>11000||volume<.0004)return 0
    const w=TAU*freq/RATE,C=2*Math.cos(w)
    const slow=Math.exp(-1/(RATE*decay)),fast=Math.exp(-1/(RATE*release))
    const b=C*slow,c=slow*slow,y=C*fast,z=fast*fast
    const audible=Math.log(volume/.000021)
    const length=Math.min(body.length,Math.ceil(RATE*(gate+Math.max(0,audible-gate/decay)*release)),Math.ceil(RATE*decay*audible))
    const fall=Math.min(length,Math.ceil(gate*RATE))
    const rise=Math.min(fall,Math.ceil(attack*RATE))
    let p=volume*Math.sin(angle),q=volume*Math.sin(angle-w)/slow
    for(let i=0;i<rise;i++){
      const s=b*p-c*q
      q=p;p=s
      body[i]+=s*i/rise
    }
    for(let i=rise;i<fall;i++){
      const s=b*p-c*q
      q=p;p=s
      body[i]+=s
    }
    q*=slow/fast
    for(let i=fall;i<length;i++){
      const s=y*p-z*q
      q=p;p=s
      body[i]+=s
    }
    return length
  }
  function panNote(l,r,start,length,pan){
    const left=Math.sqrt(.5*(1-pan)),right=Math.sqrt(.5*(1+pan))
    let j=start%duration
    for(let i=0;i<length;i++){
      l[j]+=left*body[i];r[j]+=right*body[i]
      body[i]=0
      if(++j>=duration)j=0
    }
  }

  // A felt piano, a lightly fingered nylon string and a tine piano share
  // dampers. The upper modes decay faster. Steel strings stretch the upper
  // partials slightly sharp while a plucked string loses energy at its nodes.
  function strings(l,r,start,freq,v,gate,pan,part,rnd){
    const guitar=part==='nylon',tine=part==='tine',felt=part==='felt'
    const range=Math.pow(350/freq,.32)
    const strength=(guitar?.104:tine?.098:.119)*v*range
    const length=guitar?.44:tine?.93:.86
    const pedal=gate+(guitar?.09:tine?.145:.15)
    const angle=rnd()*.41,contact=.169+.018*rnd()
    let last=0
    const hit=(f,p,a,d,end=pedal,release=.09,phase=angle)=>{
      last=Math.max(last,mode(f,p*strength,phase,a,d,end,release))
    }
    const tone=guitar?[1,.58,.35,.19,.15,.13,.094,.069,.061,.041]:
      tine?[1,.117,.088,.045,.02,.063,.071,.016]:
      [1,.51,.28,.16,.17,.115,.063,.029,.016,.047,.034,.028]
    const bend=guitar?.000009:tine?.00012:.00017/range
    for(let i=0;i<tone.length;i++){
      const k=i+1
      const node=guitar?Math.sin(k*contact*Math.PI)/Math.sin(contact*Math.PI):1
      const power=tone[i]*node*(i<2?1:.35+.62*v)
      const decay=length*range/(1+i*(guitar?.43:tine?.37:.97))
      const modeHz=freq*k*Math.sqrt(1+bend*(k*k-1))
      hit(modeHz,Math.abs(power),.004+.005/k,decay,pedal,.126,
        angle+(felt&&i>0?1.63:.21)*rnd()+(node<0?Math.PI:0))
    }
    if(!guitar){
      const offset=1.0025+.0009*rnd()
      hit(freq*offset,felt?.54:.39,.024,length*range*1.25,pedal,.225,-.47)
      if(!tine){
        hit(freq*.9977,.32,.018,length*range*1.4,pedal,.19,.86)
        hit(freq*1.994,.21,.01,length*.57,pedal,.17,-1.62)
        hit(freq*3.014,.14,.006,length*.35,pedal,.13,1.3)
        hit(93+4*rnd(),.18,.007,.046)
        hit(119+11*rnd(),.12,.006,.052)
      }else hit(freq*6.992,.21,.003,.098)
    }
    hit((guitar?108:157)+21*rnd(),.18,.003,.031)
    hit((guitar?289:344)+17*rnd(),.114,.002,.023)
    // Hammer and finger noise radiated by the soundboard.
    let low=0
    for(let i=0;i<1250;i++){
      const a=rnd()
      low+=.35*(a-low)
      const s=1-i/1250
      const contact=felt?low*.55:(a-low*.4)*(guitar?.15:.081)
      body[i]+=contact*s**3*strength*Math.min(1,i/39)
    }
    panNote(l,r,start,Math.max(1250,last),pan)
  }

  function playNote(l,r,w,note,rnd){
    const {part,at,n,v,gate,pan}=note
    const start=Math.round(at*RATE)
    const freq=hz(n)*(1+rnd()*.0007)
    const play=(type,multiple,volume,attack,decay,sustain,release,x=pan,lag=0)=>{
      oscillator(l,r,w[type],start+Math.round(RATE*lag),freq*multiple,volume*v,
        attack,decay,sustain,gate,release,x,type==='string',type==='thump')
    }

    switch(part){
      case 'brush':brush(l,r,start,v,pan,rnd);break
      case 'felt':
      case 'tine':
      case 'nylon':
        strings(l,r,start,freq,v,gate,pan,part,rnd);break
      case 'pad':
      case 'string':{
        const bowed=part==='string'
        const attack=Math.min(.57*gate,bowed?.19:.54)
        play(part,.99839,bowed?.101:.081,attack,.83,bowed?.58:.76,bowed?1.13:1.71)
        play('pad',1.0024,.078,attack*1.37,.89,.73,1.47,-pan+.027,.017)
        break
      }
      case 'bass':
        play('bass',1,.131,.022,.48,.29,.32)
        play('nylon',2.001,.027,.009,.19,.008,.22)
        break
      case 'thump':
        play('thump',.66,.142,.005,.054,0,.12)
        break
    }
  }
  // Four incommensurate delay lines mix with an orthogonal matrix. Each loses
  // the same 60 dB after the chosen room time. Pre-roll from the tail preserves
  // the stereo reflections, even at the seam in the tape.
  function* room(l,r,theme){
    const dry=theme==='studio',soft=theme==='loss'
    const rt=dry?.99:soft?2.57:2.08,wet=dry?.176:soft?.38:.295
    const loss=n=>.5*Math.exp(-6.908*n/(RATE*rt))
    const a=new Float32Array(907),b=new Float32Array(1097),c=new Float32Array(1259),d=new Float32Array(1499)
    const ga=loss(a.length),gb=loss(b.length),gc=loss(c.length),gd=loss(d.length)
    const tap=Math.round((dry?.75:1.5)*beat*RATE)
    const u=new Float32Array(tap),v=new Float32Array(tap),echo=dry?.14:soft?.044:.095
    let A=0,B=0,C=0,D=0,L=0,R=0
    let ia=0,ib=0,ic=0,id=0,it=0
    let sum=0,peak=0
    for(let offset=-4*RATE;offset<duration;offset+=16384){
      const end=Math.min(duration,offset+16384)
      for(let i=offset;i<end;i++){
        const t=i<0?i+duration:i
        L+=.65*(l[t]-L);R+=.65*(r[t]-R)
        const x=u[it],y=v[it]
        u[it]=L;v[it]=R
        if(++it===tap)it=0
        A+=.6*(a[ia]-A);B+=.58*(b[ib]-B)
        C+=.62*(c[ic]-C);D+=.55*(d[id]-D)
        a[ia]=L+ga*(A+B+C+D)
        b[ib]=R+gb*(A-B+C-D)
        c[ic]=.63*L+.18*y+gc*(A+B-C-D)
        d[id]=-.6*R-.16*x+gd*(A-B-C+D)
        if(++ia===a.length)ia=0
        if(++ib===b.length)ib=0
        if(++ic===c.length)ic=0
        if(++id===d.length)id=0
        if(i>=0){
          const p=l[i]+(A-C+D*.41)*wet+.73*echo*y
          const q=r[i]+(B+D-C*.37)*wet+echo*x
          l[i]=p;r[i]=q
          sum+=p*p+q*q
          peak=Math.max(peak,Math.abs(p),Math.abs(q))
        }
      }
      yield
    }
    const aim=soft?.066:theme==='danger'?.093:.081
    const scale=Math.min(.69/(peak||1),aim/Math.sqrt(sum/(2*duration)||1))
    for(let i=0;i<duration;i++){
      l[i]*=scale;r[i]*=scale
      if((i&131071)===0)yield
    }
  }


  // A complete note or a short section of the room response between yields.
  return function* mix(theme,notes,l,r){
    const w=waveBank()
    for(const note of notes){
      playNote(l,r,w,note,random)
      yield
    }
    yield* room(l,r,theme)
  }
}

function background(make){
  self.onmessage=({data})=>{
    const {rate,theme,notes,period,waves}=data
    if(data.names){
      const sample=make(rate,data.levels,data.keys)
      const clips=data.names.map(sample)
      self.postMessage(clips,clips.map(clip=>clip.buffer))
      return
    }
    const l=new Float32Array(rate*period),r=new Float32Array(l.length)
    const synth=make(rate,period,waves)
    for(const _ of synth(theme,notes,l,r)){}
    self.postMessage([l,r],[l.buffer,r.buffer])
  }
}

function threaded(make,params,signal){
  if(typeof Worker==='undefined')return null
  return new Promise((resolve,reject)=>{
    const script='('+background.toString()+')('+make.toString()+')'
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
    let worker
    const cancel=()=>finish(null)
    function finish(data,error){
      signal?.removeEventListener('abort',cancel)
      worker?.terminate()
      URL.revokeObjectURL(url)
      if(error)reject(error)
      else resolve(data)
    }
    try{
      worker=new Worker(url,{name:'Horizonte'})
      signal?.addEventListener('abort',cancel,{once:true})
      worker.onmessage=e=>finish(e.data)
      worker.onerror=e=>{e.preventDefault();finish(null,new Error(e.message))}
      worker.onmessageerror=()=>finish(null,new Error('PCM'))
      worker.postMessage(params)
    }catch(error){finish(null,error)}
  })
}

// No background threads left running after composition. Music uses just one
// stereo buffer (~6.23 MiB at 24 kHz) until the scene changes.
const breathe=()=>globalThis.scheduler?.yield?.()||new Promise(ok=>setTimeout(ok,0))
export async function renderScore(theme,signal){
  if(!themes.includes(theme))return null
  await breathe()
  if(signal?.aborted)return null
  const notes=arrange(theme)
  let channels
  try{channels=await threaded(mixer,{theme,notes,rate:RATE,period:cycle,waves:spectra},signal)}catch{}
  if(signal?.aborted)return null
  const buf=new AudioBuffer({numberOfChannels:2,length:RATE*cycle,sampleRate:RATE})
  if(channels){
    buf.copyToChannel(channels[0],0);buf.copyToChannel(channels[1],1)
  }else{
    // Chrome can prohibit blob workers in managed or embedded contexts.
    // Yield to input and graphics every few milliseconds on those systems.
    const synth=mixer(RATE,cycle,spectra)
    let start=performance.now()
    for(const _ of synth(theme,notes,buf.getChannelData(0),buf.getChannelData(1))){
      if(performance.now()-start>2.7){
        await breathe()
        if(signal?.aborted)return null
        start=performance.now()
      }
    }
  }
  return buf
}


// Portable cassette recorder and the recorded clues. All times are in
// seconds. Short spring and contact impulses are deliberately irregular.
const clues=new Set(['signal','ferry','onair'])
const levels={
  play:[.62,.038],stop:[.49,.044],rewind:[1.58,.052],cut:[.38,.043],
  signal:[2.38,.081],ferry:[2.94,.085],photo:[.83,.047],onair:[1.31,.064],
  hiss:[2.13,.0047]
}

function recorder(RATE,levels,tapeCues){
  const TAU=2*Math.PI
  const clamp=x=>Math.min(1,Math.max(0,x))
  const hz=midi=>440*2**((midi-69)/12)
  const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed/2147483648}
  function strikes(a,rnd,events){
    for(const [offset,pitch,amount,bounce=.038] of events){
      const from=Math.round(offset*RATE),end=Math.min(a.length,Math.round((offset+bounce*5)*RATE))
      const fall=Math.exp(-1/(RATE*bounce))
      let body=amount,click=amount,air=0
      for(let i=from;i<end;i++){
        const phase=(i-from)*TAU*pitch/RATE
        const x=rnd()
        air+=.39*(x-air)
        // A sharp plastic catch, a contact ringing in the enclosure, and a
        // lower flexing spring with an independently damped second mode.
        const tone=Math.sin(phase)+.42*Math.sin(phase*1.713)
        a[i]+=click*(x-air)*1.15+body*(.87*air+.49*tone)
        body*=fall;click*=.983
      }
    }
  }

  function transport(a,kind,rnd){
    const spool=kind==='rewind',start=kind==='play',idle=kind==='hiss'
    let lp=0,slow=0,phase=0,leak=0
    for(let i=0;i<a.length;i++){
      const t=i/RATE,noise=rnd()
      lp+=.69*(noise-lp)
      slow+=.18*(lp-slow)
      if(idle){
        // Softly wandering tape bias and a little rumble. Exact integer
        // motor revolutions fit the loop. The hiss is aperiodic within it.
        const u=i/a.length
        a[i]=(lp-slow)*(.77+.21*Math.sin(TAU*3*u))+.062*Math.sin(TAU*105*u)+.033*Math.sin(TAU*211*u)
        continue
      }
      const turn=spool?clamp((t-.076)*3.2)*clamp((1.405-t)*6.13):start?clamp((t-.097)*5.4):clamp(1-t*6.8)
      const pressure=spool?turn:start?turn*clamp((.59-t)*4):turn
      const speed=(spool?223+124*turn+63*t:84+53*turn)*turn
      phase+=TAU*speed/RATE
      const shaft=Math.sin(phase)+.31*Math.sin(phase*2.013)+.17*Math.sin(phase*3.98)
      const rattling=1+.38*Math.sin(phase*.066)
      let sound=.144*shaft+.22*slow+.37*(lp-slow)
      if(spool){
        // A faint remnant of music leaks through the play head on rewind.
        leak+=TAU*1235*(1.12-.44*t)*turn/RATE
        const bleed=Math.max(0,Math.sin(phase*.021)-.37)
        sound+=.118*bleed*Math.sin(leak)+.081*bleed*Math.sin(leak*1.5)
      }
      a[i]+=pressure*sound*(spool?.73:.41)*rattling
    }
    if(start)strikes(a,rnd,[[0,1680,.39,.01],[.018,625,.44],[.053,303,.69],[.077,178,.89,.053],[.103,1071,.24,.009]])
    if(kind==='stop')strikes(a,rnd,[[0,226,.63],[.017,417,.82],[.052,1530,.47,.008],[.078,252,.96,.061],[.168,1031,.13]])
    if(spool)strikes(a,rnd,[[.008,1491,.53,.018],[.042,391,.82],[1.33,329,.66],[1.389,587,.52],[1.426,176,.68,.028]])
  }

  function call(a,rnd,kind){
    const fog=kind==='ferry',broadcast=kind==='onair'
    // Two short whistles and one long, with a small bend at each breath.
    // The station chime is an abbreviated version of the same three notes.
    const phrase=fog?[[.065,40,1.81,.95],[.102,47,1.75,.71],[.072,40.13,1.82,.33]]:
      broadcast?[[.136,76,.32,.72],[.29,78,.32,.61],[.446,73,.84,.83]]:
      [[.063,76,.276,.9],[.537,78,.293,.8],[1.036,73,1.074,1]]
    for(const [offset,n,duration,strength] of phrase){
      const first=offset*RATE|0,length=duration*RATE|0,step=TAU*hz(n)/RATE
      let phase=0,air=0,noisy=0,pressure=0,x=0,y=0
      const end=Math.min(a.length-first,length)
      for(let i=0;i<end;i++){
        const t=i/RATE,rem=duration-t
        const v=rnd()
        air+=.43*(v-air);noisy+=.17*(air-noisy)
        pressure+=.009*(air-pressure)
        const attack=clamp(t/(fog?.19:broadcast?.009:.042))
        const release=clamp(rem/(fog?.27:broadcast?.19:.076))
        const breath=attack*release
        const bend=broadcast?1:1-(fog?.087:.092)*(1-breath)**2
        const warble=fog?.0011*Math.sin(TAU*t*2.84):.004*Math.sin(TAU*t*4.766)
        phase+=step*(bend+warble+.011*pressure+.0014*Math.sin(TAU*t*9.41))
        let value
        if(fog){
          const body=.67*Math.sin(phase)+Math.sin(2*phase)+.74*Math.sin(3*phase)
          const reed=.43*Math.sin(4*phase)+.29*Math.sin(6*phase)+.16*Math.sin(7*phase)
          value=.58*body+breath*reed+.38*noisy
        }else if(broadcast){
          const chime=Math.sin(phase)+.4*Math.sin(phase*2.006)+.28*Math.sin(phase*2.998)
          value=chime*Math.exp(-3.45*t)+.18*Math.sin(phase*5.41)*Math.exp(-15*t)
        }else{
          // An airy fundamental and puff of filtered wind crossing the reed.
          const s=.097*v+1.909*x-.944*y
          y=x;x=s
          const wind=(.32*(air-noisy)+.19*x)*(1.63-breath)+.31*pressure
          const tone=Math.sin(phase)+.19*Math.sin(2*phase+.3)+.127*Math.sin(3*phase+.54)
          value=tone*(.74+.073*Math.sin(27*t)+1.2*pressure)+wind
        }
        a[i+first]+=value*breath*strength
      }
    }
    if(broadcast)strikes(a,rnd,[[0,467,.78],[.032,1372,.42,.015],[.081,251,.53]])
    // Quayside reflection. Filtering the return keeps the short notes distinct.
    const lag=Math.round((fog?.287:.108)*RATE)
    let wall=0
    for(let i=lag;i<a.length;i++){
      wall+=(fog?.23:.39)*(a[i-lag]-wall)
      a[i]+=wall*(fog?.48:broadcast?.11:.165)
    }
  }

  return function recorderPCM(kind){
    if(!Object.hasOwn(levels,kind))return null
    const [length,aim]=levels[kind]
    const a=new Float32Array(Math.round(length*RATE)),rnd=random(1989+tapeCues.indexOf(kind))
    if(kind==='cut'){
      strikes(a,rnd,[[0,2791,.53,.009],[.025,476,.39,.013],[.111,1045,.51,.015],[.143,247,.71,.023]])
    }else if(kind==='photo'){
      strikes(a,rnd,[[.005,690,.49,.022],[.021,125,.78],[.061,1290,.47,.011],[.099,368,.74],[.149,189,.55,.026]])
      for(let k=0;k<19;k++)strikes(a,rnd,[[.275+.016*k+.00022*k*k,810+rnd()*72,.131+.052*rnd(),.006]])
      strikes(a,rnd,[[.68,306,.39,.028]])
    }else if(kind==='ferry'||kind==='signal'||kind==='onair')call(a,rnd,kind)
    else transport(a,kind,rnd)
    // Plastic enclosure and the recorder's small paper speaker.
    const rolloff=kind==='hiss'?.79:kind==='signal'||kind==='ferry'?.87:.595
    let peak=0,sum=0,dc=0,paper=0
    for(let i=0;i<a.length;i++){
      paper+=rolloff*(a[i]-paper)
      dc+=.0032*(paper-dc)
      const v=(paper-dc)*Math.min(1,i/29,(a.length-1-i)/383)
      a[i]=v
      sum+=v*v;peak=Math.max(peak,Math.abs(v))
    }
    const scale=Math.min(.59/(peak||1),aim/Math.sqrt(sum/a.length||1))
    for(let i=0;i<a.length;i++)a[i]*=scale
    return a
  }


}
export const recorderPCM=recorder(RATE,levels,tapeCues)

// Keep the dialogue mix separate from the existing reward ducking and menu
// sounds. This also lets the player disable music while retaining the clues.
function fade(control,to,time,rate){
  if(control.cancelAndHoldAtTime)control.cancelAndHoldAtTime(time)
  else{
    const v=control.value
    control.cancelScheduledValues(time)
    control.setValueAtTime(v,time)
  }
  control.setTargetAtTime(to,time,rate)
}

export class Horizonte {
  constructor(ctx,music,fx,radio,world){
    this.ctx=ctx
    this.radio=radio
    this.world=world
    this.fx=fx
    this.score=gain(ctx,music)
    this.bank=new Map()
    this.voices=new Set()
    this.theme=this.track=null
    this.ready=null
    this.song=null
    this.cursor=0
    this.effects=false
    this.bed=null
    this.transport=false
    this.bookmark=null
    this.focused=false
    this.next={}
    this.heating=null
  }
  async warm(){
    if(!this.effects||this.heating||this.bank.size>=tapeCues.length+1)return
    const build=this.heating=new AbortController()
    try{
      await breathe()
      if(build.signal.aborted)return
      const names=[...tapeCues,'hiss'].filter(name=>!this.bank.has(name))
      let pcm
      try{
        pcm=await threaded(recorder,{names,levels,keys:tapeCues,rate:RATE},build.signal)
      }catch{}
      if(!pcm||build.signal.aborted)return
      // Even if an interaction happened while rendering, keep only one copy
      // of that clip. On browsers without workers samples are made on demand.
      for(let i=0;i<names.length;i++)this.sample(names[i],pcm[i])
    }catch{
      // Preloading can be skipped if the device runs out of audio memory.
    }finally{
      if(this.heating===build)this.heating=null
    }
  }
  sample(name,data=null){
    if(!this.bank.has(name)){
      data??=recorderPCM(name)
      const buffer=this.ctx.createBuffer(1,data.length,RATE)
      buffer.copyToChannel(data,0)
      this.bank.set(name,buffer)
    }
    return this.bank.get(name)
  }
  play(buffer,kind,loop=false,pos=0){
    while(this.voices.size>=9){
      const quiet=[...this.voices].find(v=>v.ending||!v.loop)
      if(!quiet)break
      this.stop(quiet,0)
    }
    const ctx=this.ctx,t=ctx.currentTime,song=kind==='music'
    const src=ctx.createBufferSource()
    const fadeIn=loop||pos>0
    const out=gain(ctx,song?this.score:this.fx,fadeIn?0:1)
    src.buffer=buffer
    src.loop=loop
    if(fadeIn)out.gain.setTargetAtTime(1,t,song?.16:loop?.046:.007)
    src.connect(out)
    const voice={src,out,kind,loop,start:t-pos,ending:false}
    src.onended=()=>{
      this.voices.delete(voice)
      src.disconnect();out.disconnect()
    }
    this.voices.add(voice)
    src.start(t,pos)
    return voice
  }
  stop(v,duration){
    if(!v||v.ending&&duration>0)return
    v.ending=true
    const t=this.ctx.currentTime
    if(duration>0){
      fade(v.out.gain,0,t,duration/6)
      v.src.stop(t+duration)
    }else{
      v.src.stop()
      this.voices.delete(v)
      v.src.disconnect();v.out.disconnect()
    }
  }
  releaseCue(t){
    if(this.lowered&&(this.lowered===this.score.gain||!this.focused)){
      fade(this.lowered,1,t,.105)
    }
    this.lowered=null
  }
  clearTape(reset=true,hard=false,hold=false){
    const t=this.ctx.currentTime
    if(!hold||reset)this.bookmark=null
    for(const v of this.voices){
      if(v.kind==='music')continue
      // An interrupted clue resumes on its own sample after the pause. A
      // mechanical click or a finished recording must not be replayed.
      if(hold&&!reset&&!v.ending&&clues.has(v.kind)){
        const pos=Math.max(0,t-v.start)
        if(pos<v.src.buffer.duration-.13)this.bookmark={name:v.kind,pos}
      }
      this.stop(v,hard?0:.058)
    }
    this.bed=null
    if(reset||!hold)this.transport=false
    this.next={}
    this.releaseCue(t)
  }
  stopSong(changed,hard){
    this.pending?.abort()
    this.pending=null
    if(this.song){
      this.cursor=(this.ctx.currentTime-this.song.start)%cycle
      this.stop(this.song,hard?0:changed?.73:.085)
      this.song=null
    }
    if(changed){
      this.cursor=0
      this.ready=null
      this.failed=false
    }
  }
  async prepare(){
    const load=this.pending=new AbortController()
    try{
      const data=await renderScore(this.track,load.signal)
      if(this.pending!==load||!data)return
      this.ready=data
      if(this.theme)this.song=this.play(data,'music',true,this.cursor)
    }catch{
      if(this.pending!==load)return
      // An unavailable worker, unsupported audio output or resource limit
      // should never hold up a scene. Restore the station on render failure.
      this.failed=true
      this.focused=false
      fade(this.radio.gain,1,this.ctx.currentTime,.16)
      fade(this.world.gain,1,this.ctx.currentTime,.16)
    }finally{
      if(this.pending===load)this.pending=null
    }
  }
  sync({theme=null,primed=null,music=false,effects=false,hard=false,hold=false}){
    const track=theme||primed
    const changed=this.track!==track
    const ended=this.theme&&!theme
    if(changed||!music||ended)this.stopSong(changed,hard)
    this.theme=theme
    this.track=track
    if(!effects||ended)this.clearTape(!theme,hard,hold)
    this.effects=effects
    if(effects&&track)this.warm()
    else if(this.heating){
      this.heating.abort()
      this.heating=null
    }
    const focus=!!(theme&&(music||effects)&&!this.failed)
    if(focus!==this.focused||hard){
      this.focused=focus
      const t=this.ctx.currentTime
      fade(this.radio.gain,focus?.009:1,t,focus?.093:.33)
      fade(this.world.gain,focus?.47:1,t,.143)
    }
    if(effects){
      if(this.transport&&!this.bed)this.bed=this.play(this.sample('hiss'),'hiss',true)
      if(this.bookmark){
        const {name,pos}=this.bookmark
        this.bookmark=null
        this.recording(name,pos)
      }
    }
    if(track&&music&&!this.failed&&!this.song&&!this.pending){
      if(!this.ready)this.prepare()
      else if(theme)this.song=this.play(this.ready,'music',true,this.cursor)
    }
  }
  tape(name){
    const t=this.ctx.currentTime
    if(!this.effects||!tapeCues.includes(name)||this.next[name]>t)return false
    this.next[name]=t+.16
    if(['play','stop','rewind'].includes(name)){
      for(const v of this.voices)if(['play','rewind','hiss'].includes(v.kind)||clues.has(v.kind))this.stop(v,.053)
      this.releaseCue(t)
      this.transport=name==='play'
      this.bed=this.transport?this.play(this.sample('hiss'),'hiss',true):null
    }else if(name==='cut'&&this.bed){
      const p=this.bed.out.gain
      fade(p,0,t,.006);p.setTargetAtTime(1,t+.14,.023)
    }
    this.recording(name)
    return true
  }
  recording(name,pos=0){
    const clip=this.sample(name)
    if(clues.has(name)){
      const t=this.ctx.currentTime
      // Let the recording come forward. There is no timer to fire in a
      // different scene if the player advances early or changes the tab.
      for(const v of this.voices)if(clues.has(v.kind))this.stop(v,.069)
      this.releaseCue(t)
      const p=this.lowered=this.focused?this.score.gain:this.radio.gain
      fade(p,.32,t,.042)
      p.setTargetAtTime(1,t+Math.max(.055,clip.duration*.83-pos),.225)
    }
    this.play(clip,name,false,pos)
  }
  dispose(){
    this.sync({hard:true})
    for(const v of this.voices)this.stop(v,0)
    this.bank.clear();this.score.disconnect()
  }
}

