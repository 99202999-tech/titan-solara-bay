import {clamp, lerp, random, hash, mod, TAU, PI} from '../core/math.js'
import {icon} from './icons.js'

// Solara Arcade. Simulation state is independent of the canvas resolution.
// Only the arcade's final scores and wins persist. A radio lock is handed
// straight to the current mission and never pays a cabinet prize.
const names = ['turbo', 'lumen']
const scores = new Intl.NumberFormat('nl-NL')
const number = n => scores.format(Math.floor(n))
const {sin,cos,abs,min,max,round,floor} = Math
const hintKey = label => '<kbd>'+label+'</kbd>'
const button = (cmd,body,extra='') => '<button type="button" class="sarc-btn '+extra+'" data-ta="'+cmd+'">'+body+'</button>'
const backButton = (cmd='back',label='Terug') => button(cmd,hintKey('Esc')+'<span>'+label+'</span>','sarc-back')
const pulseIcon = '<svg aria-hidden="true" viewBox="0 0 42 32" width="42" height="32"><path d="M2 14v4m6-10v16M15 4v24M22 1v30M29 6v20m6-15v10m5-7v4" stroke="currentColor" stroke-width="3"/></svg>'
const logo = '<span class="sarc-logo"><b>Arcade</b><i>Solara</i></span>'
function title(key) {
  return key==='turbo'
    ? '<span class="sarc-title sarc-turbo"><b>Turbo</b><i>89</i></span>'
    : '<span class="sarc-title sarc-lumen"><b>Lumen</b><i></i></span>'
}
const announce = (element,txt) => {
  if(element && element.textContent!==String(txt))element.textContent=txt
}

// The car on the tape deck: three coastal sections, with an unbroken,
// reachable line of lightning pickups through the moving traffic.
const stages = [
  {name:'Playa', distance:650, speed:43, rows:7},
  {name:'Distrito Neón', distance:795, speed:51, rows:10},
  {name:'Cabo Faro', distance:940, speed:60, rows:14}
]
const distance = stages.reduce((s,p)=>s+p.distance,0)
const splits=[stages[0].distance,distance-stages[2].distance,distance]
const traffic = ['#56d8e2','#f8ce45','#af93fa','#faf7e3','#4da5ed','#ff8357']

class Turbo {
  constructor(seed,pro,sound) {
    this.pro=pro
    this.sound=sound
    this.lane=this.target=1
    this.meters=this.clock=this.passed=this.bonus=this.streak=this.gems=this.collected=0
    this.boost=this.hit=this.repeat=this.held=this.chain=this.section=0
    this.lives=3
    this.message=''
    this.notice=0
    this.stageStart=0
    this.objects=[]
    this.burst=null
    this.finished=false
    const rng=random(seed)
    let line=1,from=0
    stages.forEach(({distance,rows},level)=>{
      const count=rows+(pro?2:0)
      for(let j=0;j<count;j++){
        const d=from+(j+1)*distance/(count+.36)
        const old=line
        if(j>0||level>0) {
          line=old===0?1:old===3?2:old+(rng()<.5?1:-1)
          if(level===0&&j===1)line=2
          if(level===0&&j===2)line=2
        }
        // Never block the pickup lane or demand a jump across two lanes.
        const slots=[0,1,2,3].filter(i=>i!==line)
        const blockers=1+Number(j%3!==0||level>0)+Number((pro||level===2)&&j%3===2)
        this.objects.push({d,lane:line,gem:true})
        for(let i=0;i<blockers;i++) {
          const index=!i&&line!==old&&j%3!==0?slots.indexOf(old):rng.int(0,slots.length-1)
          const lane=slots.splice(index,1)[0]
          this.objects.push({d,lane,color:rng.pick(traffic),body:rng.int(0,3)})
        }
      }
      from+=distance
    })
  }
  get score() { return floor(this.meters)+this.bonus }
  get speed() {
    return stages[this.section].speed*(this.pro?1.19:1)*(this.boost>0?1.49:this.hit>1?.58:1)
  }
  label(text,t=.83) {
    this.message=text; this.notice=t
  }
  steer(dir) {
    this.target=clamp(this.target+dir,0,3)
    this.repeat=.29
    this.held=dir
  }
  ignite() {
    if(this.finished||this.boost>0)return
    if(this.gems<3) {
      this.label('Verzamel nog '+(3-this.gems)+' '+(this.gems===2?'bliksemschicht':'bliksemschichten'))
      return
    }
    this.boost=3.65; this.gems=0
    this.hit=0
    this.sound('confirm')
    this.label('Turbo!',.62)
  }
  step(dt,dir) {
    if(this.finished)return
    this.clock+=dt
    this.notice=max(0,this.notice-dt)
    this.boost=max(0,this.boost-dt)
    this.hit=max(0,this.hit-dt)
    if(!dir)this.held=0
    if(dir && (this.held!==dir||(this.repeat-=dt)<=0)) {
      this.steer(dir)
      this.repeat=.217
    }
    this.lane+=clamp(this.target-this.lane,-7.4*dt,7.4*dt)
    this.meters=min(distance,this.meters+this.speed*dt)
    const s=stages[this.section]
    if(this.section<2&&this.meters>=this.stageStart+s.distance) {
      this.stageStart+=s.distance
      this.section++
      this.sound('checkpoint')
      this.label(stages[this.section].name,1.08)
    }
    // Crossing a row is evaluated once, at the player bumper, even with
    // short rendering stalls. The opening is wider than the car sprite.
    while(this.passed<this.objects.length&&this.objects[this.passed].d<=this.meters) {
      const o=this.objects[this.passed++]
      const gap=abs(o.lane-this.lane)
      if(o.gem) {
        if(gap<.46) {
          this.collected++
          this.streak++
          this.chain=max(this.chain,this.streak)
          const points=130*min(5,1+floor(this.streak/3))
          this.bonus+=points
          this.burst={at:this.clock,lane:o.lane,points,col:gold}
          o.taken=true
          const ready=this.gems===2
          this.gems=min(3,this.gems+1)
          if(ready&&this.boost===0)this.label('Turbo klaar')
          this.sound(ready?'checkpoint':'tick')
        }else this.streak=0
      } else if(gap<.55) {
        if(this.boost>0) {
          o.taken=true
          this.bonus+=220
          this.burst={at:this.clock,lane:o.lane,points:220,col:cyan}
        }else if(!this.hit) {
          this.hit=1.84; this.lives--; this.streak=0
          this.burst={at:this.clock,lane:o.lane,points:0,col:rose}
          this.label(this.lives===1?'Laatste kans':'Schade!',.72)
          this.sound('back')
          if(!this.lives){this.finished=true;return}
        }
      } else this.bonus+=25
    }
    this.finished=this.meters>=distance
  }
}

// Lumen uses a random spanning tree. The number of terminals is fixed at
// twice (nodes - 1), so powering every node also rules out dangling cables.
const ports=[1,2,4,8]
const clockwise = bits=>((bits<<1)&15)|(bits>>3)
function turns(mask,goal) {
  for(let i=0;i<4;i++) {
    if(mask===goal)return i
    mask=clockwise(mask)
  }
  return 0
}
class Circuit {
  constructor(seed,level,pro) {
    const rng=random(seed)
    this.n=4+level+Number(pro)
    const n=this.n, count=n*n
    this.source=floor(n/2)*n+floor((n-1)/2)
    this.neighbors=Array.from({length:count},(_,i)=>[
      i<n?-1:i-n, i%n===n-1?-1:i+1, i>=count-n?-1:i+n, i%n===0?-1:i-1])
    const goal=this.goal=Array(count).fill(0)
    const live=[this.source],edges=[]
    const grow=i=>{
      this.neighbors[i].forEach((j,d)=>{if(j>=0&&!goal[j])edges.push([i,j,d])})
    }
    grow(this.source)
    while(edges.length) {
      const k=!goal[this.source]?0:rng.int(0,edges.length-1)
      const [i,j,d]=edges.splice(k,1)[0]
      if(goal[j])continue
      goal[i]|=ports[d]
      goal[j]|=ports[(d+2)%4]
      live.push(j)
      grow(j)
    }
    this.cells=goal.slice()
    const canTurn=live.filter(i=>i!==this.source&&goal[i]!==15)
    const countOff=min(canTurn.length,round(count*(.34+level*.118+(pro?.06:0))))
    this.optimal=0
    this.cursor=canTurn[0]
    for(let i=0;i<countOff;i++){
      const index=canTurn.splice(i?rng.int(0,canTurn.length-1):0,1)[0]
      const steps=level?rng.int(1,3):rng.pick([1,3])
      for(let j=0;j<steps;j++)this.cells[index]=clockwise(this.cells[index])
      if(this.cells[index]===goal[index])this.cells[index]=clockwise(this.cells[index])
      const cost=turns(this.cells[index],goal[index])
      this.optimal+=min(cost,4-cost)
    }
    this.undoStack=[]
    this.hint=-1
    this.hints=this.moves=0
    this.trace()
  }
  get score() {
    return max(120,900+125*this.cells.length-max(0,this.moves-this.optimal)*45-this.hints*155)
  }
  get done() { return this.powered.size===this.cells.length }
  trace() {
    const seen=this.powered=new Set([this.source])
    for(const i of seen) {
      this.neighbors[i].forEach((j,d)=>{
        if(j>=0 && this.cells[i]&ports[d] && this.cells[j]&ports[(d+2)%4])seen.add(j)
      })
    }
  }
  spin(i,reverse) {
    if(this.done||i===this.source||this.cells[i]===15)return false
    this.undoStack.push([i,this.cells[i]])
    this.moves++
    const next=clockwise(this.cells[i])
    this.cells[i]=reverse?clockwise(clockwise(next)):next
    if(this.cells[this.hint]===this.goal[this.hint])this.hint=-1
    this.trace()
    return true
  }
  undo() {
    if(this.done||!this.undoStack.length)return false
    const [i,bits]=this.undoStack.pop()
    this.cells[i]=bits; this.cursor=i
    this.moves=max(0,this.moves-1); this.hint=-1
    this.trace()
    return true
  }
  suggest() {
    // Following the boundary of the currently powered component gives the
    // player an immediate visual change without solving the network for them.
    const options=[]
    for(const i of this.powered) {
      options.push(i,...this.neighbors[i].filter(j=>j>=0))
    }
    const target=options.find(i=>this.cells[i]!==this.goal[i])??this.cells.findIndex((v,i)=>v!==this.goal[i])
    if(target>=0) {
      if(target!==this.hint)this.hints++
      this.cursor=this.hint=target
    }
  }
}

// A repeating sweep means there is no timer to run out. Holding the tuning
// button catches the next pulse. Explicit assistance works without timing.
class Receiver {
  constructor(job,sound) {
    const channel=job?.task?.index,step=job?.live?.step||0
    this.frequency=channel===12?[97.9,100.3,101.7][step%3]:channel===9?93.7:channel===18?104.1:89.1
    this.sound=sound
    this.count=this.errors=this.sweep=this.hold=this.feedback=this.cooldown=this.idle=0
    this.held=this.assist=false
    this.text='Zoek de puls'
  }
  get pos(){return 1-abs(1-mod(this.sweep,2))}
  get width(){return min(.235,.123+this.errors*.031+max(this.idle-5,0)*.021)}
  get ready(){return abs(this.pos-.5)<=this.width}
  get done(){return this.count===3}
  press() {
    if(this.done)return
    this.held=true; this.hold=0
    if(this.feedback>0||this.cooldown>0)return
    if(this.ready)this.lock()
    else {
      this.errors++;this.cooldown=.34
      this.text=mod(this.sweep,1)<.5?'Te vroeg':'Te laat'
      this.sound('tick')
    }
  }
  release() {this.hold=0;this.held=false}
  lock() {
    if(this.done||this.feedback>0)return
    this.count++
    this.feedback=this.done?.81:.38
    this.cooldown=0;this.idle=0
    this.sweep=floor(this.sweep)+.5
    this.text=this.done?'Verbonden':this.held&&this.hold<.3&& !this.assist?'Raak!':'Vastgezet'
    this.sound(this.done?'confirm':'checkpoint')
  }
  step(dt) {
    if(this.held)this.hold+=dt
    if(this.feedback>0){
      this.feedback=max(0,this.feedback-dt)
      if(this.feedback===0&&!this.done)this.sweep=floor(this.sweep)+1
      return
    }
    if(this.done)return
    this.idle+=dt
    const was=this.ready
    this.sweep+=dt/(1.94-.16*this.count)
    if((this.assist||this.hold>.42)&&this.ready) {
      this.lock()
      return
    }
    if(!was&&this.ready)this.sound('tick')
    this.cooldown=max(0,this.cooldown-dt)
    if(this.cooldown===0)this.text=this.ready?'Nu!':this.assist||this.hold>.42?'Afstemmen…':this.idle>5?'Houd vast voor hulp':'Wacht op de puls'
  }
}

// Original artwork drawn in a 540-unit projection. Static backdrops are
// cached on first draw, avoiding repeated gradients and skyline geometry.
const ink='#070e20',paper='#fff6d8',cyan='#51f8eb',gold='#ffd45c',rose='#ff5066'
function fill(c,col,x,y,w,h) {
  c.fillStyle=col
  c.fillRect(x,y,w,h)
}
function grad(c,y1,y2,...colors) {
  const g=c.createLinearGradient(0,y1,0,y2)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function line(c,x,y,u,v,col,width=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function shape(c,col,...pts) {
  c.beginPath()
  c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  c.closePath();c.fillStyle=col;c.fill()
}
function oval(c,x,y,rx,ry,col,angle=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU)
  c.fillStyle=col;c.fill()
}
function halo(c,x,y,r,col) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  oval(c,x,y,r,r,g)
}
function star(c,x,y,s,col) {
  shape(c,col,x-s,y,x-.19*s,y-.18*s,x,y-1.42*s,x+.19*s,y-.18*s,x+s,y,x+.19*s,y+.18*s,x,y+1.42*s,x-.19*s,y+.18*s)
}
function skyDots(c,w,h,n,rng) {
  for(let i=0;i<n;i++) {
    const x=rng(0,w),y=rng(0,h),r=rng(.3,1.3)
    const col=rng.pick(['#fff6d8','#aebcfc','#77d8da','#ffffffa8'])
    if(i%13===0)star(c,x,y,r*2.7,col)
    else fill(c,col,x,y,r,r)
  }
}
function palm(c,x,y,size,dir,col,edge) {
  c.save()
  c.translate(x,y)
  c.scale(size*dir,size)
  shape(c,col,-4,0,-3,-35,2,-64,10,-97,13,-97,7,-63,4,-35,5,0)
  line(c,3,-44,11,-94,edge,1)
  c.translate(11,-96)
  for(let i=0;i<9;i++){
    const a=PI*.23-PI*1.46*i/8
    c.save()
    c.rotate(a)
    c.scale(.72+.18*sin(i*7.7),i>4?-1:1)
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(22,-15,49,6)
    c.lineTo(32,1);c.lineTo(30,4);c.lineTo(18,1)
    c.lineTo(16,3);c.lineTo(0,1)
    c.fillStyle=col;c.fill()
    for(let j=0;j<7;j++) {
      const px=6+j*4.4,py=-2-.1*j+.062*j*j
      const k=7-j*.44
      shape(c,col,px,py,px+5,py,px+6+k,py+k*1.34,px+3,py+5)
    }
    c.restore()
  }
  c.restore()
}
const skies=[
 ['#211642','#9d2b63','#ff604b','#ffb260','#a54c68','#542358','#35163f','#f04d76'],
 ['#080d2c','#34145c','#882784','#ed4f99','#502573','#251d52','#1a1640','#45e8ff'],
 ['#131945','#2b619d','#f17286','#ffd279','#775077','#342257','#202349','#ffc462']
]
function sunset(c,w,h,stage,preview=false) {
  const p=skies[stage],rng=random(.44+stage)
  fill(c,grad(c,0,h,p[0],p[1],p[2],p[3]),0,0,w,h+1)
  skyDots(c,w,h*.63,round(w*.09),rng)
  const r=min(h*.42,w*.212),x=w*(preview?.512:.61),y=h-r*.52
  halo(c,x,y,r*2.1,stage===1?'#98c9fb99':'#ffb643c4')
  c.save()
  c.beginPath();c.arc(x,y,r,0,TAU);c.clip()
  fill(c,grad(c,y-r,y+r,...(stage===1?['#c4fff9','#7bdef6','#b146ff']:['#fff8b6','#ffdb62','#ff6281'])),x-r,y-r,2*r,2*r)
  for(let i=0;i<7;i++)fill(c,p[2],x-r,y-r*.05+r*i*.116,r*2,1.4+r*i*.007)
  c.restore()
  for(let j=0;j<2;j++) {
    let lastY=h*.83
    for(let i=-1;i<w+50;i+=31) {
      const nextY=h*(.84+j*.061)+sin(i*.027+j)*13+rng(-16,10)
      shape(c,p[4+j],i,lastY,i+31,nextY,i+32,h,i,h)
      lastY=nextY
    }
  }
  let bx=-16
  while(bx<w) {
    const width=rng(7,22)
    const height=h*rng(.05,.37)*(abs(bx-x)<r*.82?.46:1)*(stage===1?1.32:stage===2?.35:1)
    const top=h-height
    fill(c,p[5],bx,top,width,height+1)
    fill(c,p[6],bx+(bx>x?width*.27:0),top,width*.73,height)
    if(rng()<.36) {
      fill(c,p[6],bx+width*.24,top-5,width*.47,5)
      fill(c,p[6],bx+width*.47,top-15,1,13)
      fill(c,rose,bx+width*.47,top-16,1.65,1.65)
    }
    for(let j=0;j<height*.37;j++)fill(c,rng()<.66?'#ffbb6c':'#94d4ed',bx+floor(rng(1,width-2)/3)*3,top+floor(rng(1,height)/4)*4,1.48,1.82)
    bx+=width+rng(-2,3)
  }
  fill(c,'#190f31',0,h-4,w,6)
}
// Landmarks mirror the routes in Solara. The skyline, water and foreground
// trees are rasterized once per sector and reused on subsequent frames.
function shoreline(c,w,y,level) {
  const rng=random(level+3.18),edge=skies[level][7]
  const pm='#17142f'
  for(let i=0;i<220;i++){
    const x=rng(-52,w),d=rng(0,1)**2
    c.globalAlpha=.32*(1-d)
    fill(c,rng.pick([paper,edge,'#bc82ff']),x,y+1+d*176,rng(2,31)*(1+d*2),rng(.46,1.56))
  }
  c.globalAlpha=1
  if(level===0) {
    const x=w*.212,r=min(51,w*.079),h=y-r*.94
    for(let i=0;i<2;i++) {
      c.beginPath();c.arc(x,h,r*(i?.86:1),0,TAU)
      c.strokeStyle=i?pm:paper;c.lineWidth=max(.91,r*.042);c.stroke()
    }
    for(let i=0;i<18;i++) {
      const a=i/18*TAU,u=x+r*sin(a),v=h+r*cos(a)
      line(c,x,h,u,v,i%2?edge:paper,r*.028)
      oval(c,u,v+.07*r,r*.078,r*.079,pm)
      fill(c,i%3===0?cyan:gold,u-r*.058,v+r*.043,r*.116,r*.054)
    }
    for(const s of [-1,1])line(c,x,h,x+s*.54*r,y+6,pm,r*.11)
    oval(c,x,h,r*.16,r*.16,edge)
    oval(c,x,h,r*.087,r*.087,paper)
    line(c,0,y+6,w*.34,y+6,pm,6)
    for(let i=0;i<32;i++) {
      const u=i*w*.34/32
      line(c,u,y+8,u,y+13,pm,3)
      fill(c,i%2?gold:paper,u,y+4,2,2)
    }
  } else if(level===1){
    for(const side of [-1,1]){
      const l=w*(side<0?.069:.701),r=w*.227
      const h=min(79,r*.55)
      for(const x of [l,l+r]) {
        fill(c,pm,x-4,y-h-8,8,h+17)
        fill(c,edge,x-4,y-h-5,1.9,h+11)
        fill(c,rose,x-1.6,y-h-11,3.2,3.2)
      }
      let a=l-r/2,b=y-.19*h
      for(let i=-9;i<=30;i++) {
        const t=i/20,x=l+t*r,k=y-h*(.19+.81*(2*mod(t,1)-1)**2)
        line(c,a,b,x,k,edge,2)
        line(c,x,k,x,y-4,'#56e8f977',1)
        fill(c,paper,x-1,k-1,2.4,2.4)
        a=x;b=k
      }
      fill(c,pm,side===1?w*.66:0,y-6,w*.34,6)
    }
  } else {
    const x=w*.224,s=min(1.13,w/742)
    c.save();c.translate(x,y+7);c.scale(s,s)
    shape(c,pm,-x/s,0,-x/s,-49,-89,-43,-66,-30,-24,-39,18,-39,39,-24,71,-20,96,0)
    shape(c,'#332046',-39,-29,26,-32,41,-17,63,-14,76,-2,31,-16)
    shape(c,paper,-14,-39,-9,-112,9,-112,14,-39)
    for(let i=0;i<3;i++) {
      const y=-52-i*24,k=13-1.54*i
      shape(c,'#fa3e5a',-k,y,k,y,k-.81,y-11,-k+.81,y-11)
    }
    shape(c,'#471c4868',0,-39,0,-112,9,-112,14,-39)
    fill(c,pm,-15,-113,30,5)
    fill(c,pm,-10,-127,20,16)
    fill(c,paper,-7,-124,14,9)
    shape(c,pm,-14,-126,0,-139,14,-126)
    shape(c,'#fff6bb57',1,-120,224,-152,224,-108)
    halo(c,0,-120,32,'#fff6c2dd')
    fill(c,pm,-3,-52,6,13)
    c.restore()
  }
}
function palmAtlas(edge) {
  const sprite=document.createElement('canvas')
  sprite.width=456;sprite.height=528
  palm(sprite.getContext('2d'),200,516,4,1,'#14112e',edge)
  return sprite
}
function drawPalm(c,sprite,x,y,s,dir) {
  c.save()
  c.translate(x,y);c.scale(dir*s,s)
  c.drawImage(sprite,-50,-129,114,132)
  c.restore()
}
function galaxy(c,w,h,preview) {
  const rng=random(.37)
  fill(c,grad(c,0,h,'#030923','#251355','#58358a','#253673','#10173e'),0,0,w,h)
  const x=w*(preview?.65:.22),y=h*(preview?.443:.41)
  const r=min(h*(preview?.236:.237),w*.23)
  halo(c,x,y,r*2.29,'#4e86ffc9')
  halo(c,x-r*1.5,y+r*.53,r*2.42,'#e644bb63')
  skyDots(c,w,h*.87,round(w*.283),rng)
  c.save();c.translate(x,y);c.rotate(-.27)
  for(let i=0;i<5;i++){
    c.strokeStyle=[cyan,'#a5efff65','#e6ceff6a','#c284ffa6',cyan][i]
    c.lineWidth=r*(i%2?.052:.011)
    c.beginPath();c.ellipse(0,0,r*(1.71+i*.12),r*(.245+i*.025),0,0,TAU);c.stroke()
  }
  const sphere=c.createRadialGradient(-r*.37,-r*.62,r*.04,.07*r,.1*r,r*1.21)
  ;['#bafff7','#55ceeb','#5047b1','#252061','#151843'].forEach((col,i)=>sphere.addColorStop(i/4,col))
  oval(c,0,0,r,r,sphere)
  c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip()
  for(let i=0;i<22;i++){
    const t=rng(-1,1)*r
    fill(c,rng()<.5?'#23135922':'#b0e8ff15',-r,t,r*2,rng(.012,.065)*r)
  }
  c.restore()
  for(let i=0;i<5;i++) {
    c.strokeStyle=[cyan,'#98dcff8c','#e6ceff7a','#b780fc',cyan][i]
    c.lineWidth=r*(i%2?.048:.013)
    c.beginPath();c.ellipse(0,0,r*(1.71+i*.12),r*(.245+i*.025),0,0,PI);c.stroke()
  }
  oval(c,r*1.36,-r*.44,r*.089,r*.089,'#ffe9a8')
  c.restore()
  // The terminal tiles float above a silhouette of fractured basalt.
  for(let i=0;i<w+35;i+=32) {
    const sy=h*(.739+rng(-.06,.17))-(i/w-.5)**2*h*.27
    shape(c,rng.pick(['#1c225c','#293679','#41216b']),i-35,h,i+9,sy,i+49,h)
    shape(c,'#101735',i+9,sy,i+50,h,i+13,h)
    line(c,i+9,sy,i-7,lerp(sy,h,.36),'#8972d4',1.45)
  }
  if(preview) {
    for(let i=0;i<10;i++){
      const a=w*(.081+i*.094)
      const b=h*(.68+sin(i*1.28)*.101)
      const nx=a+w*.094,ny=h*(.68+sin((i+1)*1.28)*.101)
      if(i<9){
        line(c,a,b,nx,b,cyan,4)
        line(c,nx,b,nx,ny,cyan,4)
      }
      const col=i===4?gold:cyan
      halo(c,a,b,44,i===4?'#ffc126c7':'#4dfff3ac')
      oval(c,a,b,14,14,col)
      oval(c,a,b,9,9,ink)
      if(i===4)star(c,a,b,6,paper)
      else oval(c,a,b,4,4,col)
    }
  }
}
function background(c,w,h,mode) {
  if(mode==='lumen')return galaxy(c,w,h,false)
  const horizon=h*.642
  sunset(c,w,horizon,mode==='tune'?2:1)
  const bottom=grad(c,horizon,h,'#1c3159','#111230','#090c1e')
  fill(c,bottom,0,horizon,w,h-horizon)
  const rng=random(.012)
  for(let i=0;i<90;i++) {
    const y=rng(horizon,h)
    fill(c,rng.pick(['#7ef9fb54','#f144865e','#9780e333']),rng(-50,w),y,rng(20,130),rng(.4,2.1))
  }
  for(const s of [-1,1]) {
    const x=s>0?w:0
    palm(c,x-.027*w*s,h*.732,h*.00555,-s,'#080d25','#4c294b')
    palm(c,x-.096*w*s,h*.682,h*.00334,-s,'#110f2b','#61385b')
  }
}

// A wedge silhouette, tail louvres and independent body colours distinguish
// traffic from the red player car even at the cabinet preview resolution.
function spriteCar(c,x,y,w,color,body,hero,boost,steer=0) {
  c.save();c.translate(x,y);c.scale(w/160,w/160)
  const high=body===3?29:body===1?8:0
  oval(c,0,-1,88,9,'#060617b3')
  if(hero)oval(c,0,-1,79,6,boost?'#4ef3edce':'#f9416285')
  c.rotate(steer*.041)
  for(const s of [-1,1])fill(c,'#090a18',s*59-14,-32,28,33)
  shape(c,color,-79,-16,-80,-43,-62,-54,-49,-77-high,49,-77-high,62,-54,80,-43,79,-16,69,-6,-69,-6)
  shape(c,'#ffffff8c',-73,-46,-62,-54,-49,-77-high,49,-77-high,49,-73-high,-47,-73-high,-60,-51,65,-51,78,-44)
  shape(c,'#0c1027',-56,-51,-46,-73-high,46,-73-high,56,-51)
  shape(c,'#2d3454',-54,-55,-45,-72-high,34,-72-high,-34,-55)
  if(hero||body===2) {
    for(let i=0;i<4;i++)fill(c,'#050a1a',-46-i*2,-69+i*5,92+i*4,2.45)
  }
  if(body===1) {
    fill(c,'#f9ab35',-18,-85-high,36,9)
    fill(c,'#ffe392',-15,-83-high,30,7)
  }
  if(body===3) {
    line(c,0,-51,0,-73-high,color,4)
    line(c,0,-49,0,-11,'#08132e87',1.8)
  }
  shape(c,'#20113383',-79,-25,79,-25,77,-14,69,-6,-69,-6,-77,-14)
  shape(c,'#0d1023',-76,-43,76,-43,74,-26,-74,-26)
  if(hero) {
    fill(c,'#260f20',-72,-54,144,6)
    fill(c,'#ff8368',-73,-55,145,2)
  }
  for(const s of [-1,1]) {
    const tx=s*50
    fill(c,'#ff294f',tx-22,-40,44,12)
    if(hero) {
      fill(c,'#ffdf95',tx-22,-39,44,2.4)
      fill(c,'#801032',tx-22,-34,44,2)
      fill(c,'#ff9164',tx-22,-31,44,2)
    }
    if(boost) {
      shape(c,cyan,tx-7,-11,tx+7,-11,tx+12,26,tx+3,21,tx,45,tx-3,23,tx-8,25)
      shape(c,paper,tx-5,-9,tx+5,-9,tx,17)
    }
    fill(c,'#151326',tx-12,-15,25,7)
    fill(c,'#847388',tx-9,-14,8,5)
  }
  fill(c,ink,-29,-26,58,18)
  fill(c,'#fff2c9',-16,-23,32,12)
  if(hero){
    c.fillStyle='#201730'
    c.font='900 9px orbitron, sans-serif';c.textAlign='center'
    c.fillText('T89',0,-14)
  }
  c.restore()
}
function bolt(c,x,y,r,time) {
  const h=r*(.86+.14*cos(time*6))
  y+=.08*r*sin(4*time)
  oval(c,x,y,r*.78,r*.17,'#11061c90')
  shape(c,'#ff8b27',x-h,y-1.34*r,x,y-2.61*r,x+h,y-1.34*r,x,y-.16*r)
  shape(c,'#fed34c',x-h*.88,y-1.36*r,x,y-2.52*r,x+h*.88,y-1.36*r,x,y-.35*r)
  shape(c,paper,x-h*.76,y-1.42*r,x,y-2.47*r,x+h*.68,y-1.53*r,x,y-2.18*r)
  shape(c,ink,x+.13*h,y-2.05*r,x-.48*h,y-1.21*r,x-.048*h,y-1.21*r,x-.21*h,y-.606*r,x+.5*h,y-1.55*r,x+.11*h,y-1.55*r)
}

function drawing(canvas,kind,game,clock,reduced) {
  if(!canvas?.width||!canvas.height)return
  const w=540*canvas.width/canvas.height,h=540
  const c=canvas.getContext('2d',{alpha:false})
  c.setTransform(canvas.height/540,0,0,canvas.height/540,0,0)
  if(kind==='receiver')return scope(c,w,h,game,clock,reduced)
  if(kind==='preview-lumen')return galaxy(c,w,h,true)
  if(kind!=='road'&&kind!=='preview-road')return background(c,w,h,kind)
  const preview=kind==='preview-road'
  const stage=game?.section||0
  const horizon=preview?241:w<500?223:198
  const base=h*(preview?.892:w<500?.74:.813)
  const half=min(w*.475,h*.863)
  const meters=game?.meters??clock*14
  const p=skies[stage]
  if(canvas._stage!==stage||!canvas._sky||canvas._sky.width!==canvas.width||canvas._sky.height!==canvas.height){
    const sky=canvas._sky=document.createElement('canvas')
    sky.width=canvas.width;sky.height=canvas.height
    const a=sky.getContext('2d',{alpha:false})
    a.scale(sky.height/h,sky.height/h)
    sunset(a,w,horizon,stage,preview)
    fill(a,grad(a,horizon,h,p[7],p[5],p[6],'#110d27'),0,horizon,w,h-horizon)
    shoreline(a,w,horizon,stage)
    if(stage!==1)canvas._palm=palmAtlas(p[7])
    canvas._stage=stage
  }
  c.drawImage(canvas._sky,0,0,w,h)
  const bend=half*(preview?.055:reduced?.031:.208)*sin(meters*.0063)
  function project(z) {
    const q=32/(z+32)
    return {x:w*.5+bend*(1-q)*(.57+.43*min(1.58,q)),w:q*half,y:horizon+(base-horizon)*q}
  }
  function strip(a,b,left,right,color) {
    shape(c,color,a.x+left*a.w,a.y-.38,a.x+right*a.w,a.y-.38,b.x+right*b.w,b.y+.38,b.x+left*b.w,b.y+.38)
  }
  const step=5.1
  let a=project(63*step-meters%step)
  strip(project(Infinity),a,-1.06,1.06,'#181b38')
  for(let j=62;j>=-4;j--) {
    const z=j*step-meters%step
    const b=project(z)
    const mark=(j+floor(meters/step))%2===0
    if(mark)fill(c,'#371b4c23',0,a.y,w,b.y-a.y)
    strip(a,b,-1.06,1.06,mark?'#171a36':'#181b38')
    for(const s of [-1,1]) {
      strip(a,b,s*.993,s*1.065,mark?p[7]:paper)
      strip(a,b,s*.947,s*.962,game?.boost?cyan:'#f9a5d7')
    }
    if(mark)for(let k=-1;k<=1;k++)strip(a,b,k*.5-.007,k*.5+.007,game?.boost?cyan:'#8185b7')
    a=b
  }
  if(!preview)for(const d of splits) {
    const z=d-meters
    if(z>275||z< -19)continue
    for(let i=0;i<3;i++){
      const a=project(z+3.6-i*1.6),b=project(z+2-i*1.6)
      for(let j=0;j<20;j++)strip(a,b,(j-10)*.094,(j-9)*.094,(i+j)%2?ink:d===distance?paper:cyan)
    }
  }
  for(let i=10;i>=0;i--) {
    const z=34*i+25-meters%34
    const {x,y,w:width}=project(z)
    if(y>h+26)continue
    for(const s of [-1,1]) {
      const u=x+s*width*1.183
      if(stage===1) {
        const ey=y-.652*width
        fill(c,ink,u-width*.014,ey,width*.029,y-ey)
        line(c,u,ey,u-s*width*.221,ey-.082*width,ink,width*.032)
        line(c,u-s*width*.121,ey-.049*width,u-s*width*.217,ey-.08*width,cyan,width*.016)
      } else drawPalm(c,canvas._palm,u,y,width*.00593,-s)
      fill(c,p[7],x+s*width*1.089,y-width*.065,width*.029,width*.065)
      fill(c,paper,x+s*width*1.089,y-width*.083,width*.029,width*.029)
    }
  }
  const demo=[
    {d:36,lane:3,color:'#ffcd5c',body:1},{d:47,lane:1,gem:true},
    {d:72,lane:0,color:'#4be4d9',body:0},{d:131,lane:2,color:'#e6e5fa',body:3}
  ]
  const objects=game?.objects||demo
  for(let i=objects.length-1;i>=0;i--) {
    const obj=objects[i]
    const z=(obj.d-(game?.meters||0))*(obj.gem?1:.734)
    if(obj.taken||z>316||z< -13)continue
    const b=project(z)
    const x=b.x+(obj.lane-1.5)*.5*b.w
    if(obj.gem)bolt(c,x,b.y,b.w*.098,reduced?0:clock)
    else spriteCar(c,x,b.y,b.w*.301,obj.color,obj.body,false,false)
  }
  const heroX=w*.5+((game?.lane??1.45)-1.5)*.5*half
  if(game?.boost&&!reduced) {
    for(let i=0;i<19;i++) {
      const z=80-mod(clock*109+i*31,96),u=project(z),v=project(z+8),lane=sin(i*13.611)
      line(c,u.x+u.w*lane,u.y,v.x+v.w*lane,v.y,'#6ffcfb94',2)
    }
  }
  if(game?.hit>0&&!reduced)c.globalAlpha=.73+.18*cos(clock*16)
  spriteCar(c,heroX,base,half*.343,'#ff3933',0,true,!!game?.boost,(game?.target||0)-(game?.lane||0))
  c.globalAlpha=1
  const burst=game?.burst
  if(burst&&!reduced) {
    const progress=(clock-burst.at)/.58
    if(progress<0||progress>=1)return
    const x=w*.5+(burst.lane-1.5)*.5*half,y=base-.172*half
    c.save()
    c.globalAlpha=min(1,(1-progress)*2.8)
    for(let i=0;i<11;i++) {
      const a=i/11*TAU,r=(.071+progress*(.32+.076*sin(i*8.6)))*half
      star(c,x+cos(a)*r,y+sin(a)*r*.69,half*.016*(1-progress),i%3?burst.col:paper)
    }
    if(burst.points){
      c.fillStyle=burst.col;c.strokeStyle=ink
      c.textAlign='center';c.lineWidth=4
      c.font='900 italic '+max(16,half*.057)+'px barlow-condensed,sans-serif'
      const ty=y-(.047+.135*progress)*half
      c.strokeText('+'+burst.points,x,ty)
      c.fillText('+'+burst.points,x,ty)
    }
    c.restore()
  }
}

function scope(c,w,h,signal,t,reduced) {
  const fine=clamp(w/1500,.52,1.17)
  const x=signal.pos*w,y=h*.539
  const col=signal.ready?cyan:paper
  const left=w*(.5-signal.width),right=w-left
  fill(c,grad(c,0,h,'#041222','#073144','#061826'),0,0,w,h)
  for(let i=0;i<=36;i++){
    const xx=w*i/36
    line(c,xx,0,xx,h,i%3?'#1a475750':'#3487965d',fine*1.3)
    line(c,xx,0,xx,i%3?16:37,i%3?'#57a8b7':'#8ce9e7',fine*2.66)
  }
  for(let i=1;i<8;i++)line(c,0,i*h/8,w,i*h/8,'#28718775',fine*1.4)
  fill(c,'#30f2d638',left,0,right-left,h)
  for(const u of [left,right])line(c,u,0,u,h,cyan,3*fine)
  line(c,w*.5,0,w*.5,h,'#abfbf7',2*fine)
  const peak=1-abs(signal.pos-.5)*2
  const speed=reduced?0:t
  const count=240
  for(let j=0;j<3;j++){
    c.beginPath()
    for(let i=0;i<=count;i++) {
      const u=i/count
      const shape=sin(u*PI)*(.45+.55*peak)
      const id=j*1.623
      const tone=sin(u*10*PI+speed*3.4+id)*.68+sin(u*22*PI-speed*5.7+id)*.27
      const hum=sin(u*116*PI+speed*8.6+id)*.07*(1-peak)
      const v=y+h*.224*(tone*shape+hum)
      if(i===0)c.moveTo(0,v)
      else c.lineTo(u*w,v)
    }
    c.strokeStyle=j===2?cyan:j===1?'#95e6f977':'#3be5ed42'
    c.lineWidth=(j===2?5:3)*fine
    c.stroke()
  }
  const bw=w/77
  for(let i=0;i<77;i++){
    const v=(.48+.38*sin(i*1.02+speed*5.4)+.14*sin(i*.27+speed*6))*h*.173*(.47+peak*.53)
    fill(c,i/77<signal.pos?'#48e8ca99':'#3a8b9b93',i*bw,h-v,bw*.612,v)
  }
  const glow=c.createLinearGradient(x-31*fine,0,x+31*fine,0)
  glow.addColorStop(0,'#ffd56d00');glow.addColorStop(.5,'#ffcb6877');glow.addColorStop(1,'#ffd56d00')
  fill(c,glow,x-31*fine,0,62*fine,h)
  line(c,x,0,x,h,signal.ready?paper:gold,8*fine)
  shape(c,gold,x-29*fine,0,x+29*fine,0,x,51)
  oval(c,x,y,24*fine,24*fine,col)
  oval(c,x,y,12*fine,12*fine,ink)
}

const steering={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1}
const directions={ArrowUp:0,KeyW:0,ArrowRight:1,KeyD:1,ArrowDown:2,KeyS:2,ArrowLeft:3,KeyA:3}
const confirmKeys=['Enter','NumpadEnter','Space','KeyE']
const controls=new Set([...Object.keys(directions),...confirmKeys,'KeyP','Escape','KeyH','KeyQ','KeyZ','KeyR','KeyT','Backspace'])
const directionNames=['noord','oost','zuid','west']
const stampLabel=(game,pro)=>'<span class="sarc-chip">'+(game==='turbo'?'Kustrace':'Lichtpuzzel')+(pro?' · Pro':'')+'</span>'
const surface=(kind,extra='')=>'<canvas class="sarc-art" data-canvas="'+kind+'" '+extra+' aria-hidden="true"></canvas>'
const replayHeader=()=>'<header class="sarc-bar">'+logo+backButton('lounge','Spellen')+'</header>'
const stepLine=(control,label)=>'<p><span>'+control+'</span><span>'+label+'</span></p>'

function glyph(mask,source) {
  const tips=['32 0','64 32','32 64','0 32']
  const d=ports.map((p,i)=>p&mask?'M32 32L'+tips[i]:'').join('')
  const node=source
    ? '<circle cx="32" cy="32" r="15" class="sarc-origin"/><path class="sarc-star" d="M32 20L35 29L44 32L35 35L32 44L29 35L20 32L29 29Z"/>'
    : '<circle cx="32" cy="32" r="8" class="sarc-node"/><circle cx="32" cy="32" r="3" class="sarc-pin"/>'
  return '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="sarc-track" d="'+d+'"/><path class="sarc-wire" d="'+d+'"/>'+node+'</svg>'
}

export class Arcade {
  constructor(sim) {
    this.sim=sim
    this.runs=0
    this.selected=0
    this.pro=false
    this.sound=cue=>this.actions?.sound?.(cue)
  }
  open(container,actions,game='arcade') {
    this.close()
    this.actions=actions
    this.held=new Set()
    this.blocked=new Set()
    this.pointers=new Map()
    this.clock=0;this.last=null;this.tab=false
    this.overlay=null
    this.mode=''
    this.reduced=!!(this.sim.cfg?.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches)
    const root=this.root=document.createElement('section')
    root.className='sarc-root'
    root.setAttribute('aria-label',game==='tune'?'Radio-ontvanger':'Solara Arcade')
    root.tabIndex=-1
    container.replaceChildren(root)
    const signal=(this.abort=new AbortController()).signal
    const listen=(node,type,handler)=>node.addEventListener(type,handler,{signal})
    listen(root,'pointerover',event=>{
      const card=event.target.closest('[data-card]')
      if(this.mode==='lounge'&&card&&event.pointerType!=='touch')this.select(Number(card.dataset.card))
    })
    listen(root,'focusin',event=>{
      const cell=event.target.closest('[data-cell]')
      const card=event.target.closest('[data-card]')
      if(this.mode==='lounge'&&card)this.select(Number(card.dataset.card))
      if(this.mode==='lumen'&&cell&&!this.overlay)this.point(Number(cell.dataset.cell))
    })
    listen(root,'contextmenu',event=>{
      event.preventDefault()
      const cell=event.target.closest('[data-cell]')
      if(cell&&this.mode==='lumen'&&!this.overlay)this.rotate(Number(cell.dataset.cell),true)
    })
    listen(root,'pointerdown',event=>{
      this.tab=false
      if(event.button!==0||this.overlay)return
      const el=event.target.closest('[data-hold]')
      if(!el)return
      let action=el.dataset.hold
      if(action==='road')action=event.clientX<el.getBoundingClientRect().left+el.clientWidth/2?'left':'right'
      event.preventDefault()
      this.pointers.set(event.pointerId,action)
      el.setPointerCapture?.(event.pointerId)
      this.handle(action)
    })
    const release=e=>{
      const action=this.pointers.get(e.pointerId)
      this.pointers.delete(e.pointerId)
      if(action==='lock'&&!this.holdingTune())this.receiver?.release()
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(root,type,release)
    listen(root,'click',event=>{
      const el=event.target.closest('[data-ta]')
      if(!el||el.disabled||el.dataset.hold&&event.detail!==0)return
      this.handle(el.dataset.ta,el)
      if(el.dataset.ta==='lock')this.receiver?.release()
    })
    const inactive=()=>{
      this.dropInputs();this.blocked.clear();this.last=null
      if(!this.overlay&&['turbo','lumen'].includes(this.mode))this.pause()
    }
    listen(window,'blur',inactive)
    listen(document,'visibilitychange',()=>{
      if(document.hidden)inactive()
      else this.last=null
    })
    this.resize=new ResizeObserver(()=>this.fit())
    this.resize.observe(root)
    if(game==='tune')this.tune()
    else this.lounge()
    this.frame=now=>{
      if(!this.root)return
      const dt=this.last===null?0:min(.1,max(0,(now-this.last)*.001))
      this.last=now
      if(!this.overlay&&!document.hidden) {
        this.clock+=dt
        if(this.mode==='turbo')this.updateRace(dt)
        if(this.mode==='tune')this.updateTune(dt)
      }
      if(this.root)this.raf=requestAnimationFrame(this.frame)
    }
    this.raf=requestAnimationFrame(this.frame)
  }
  close() {
    this.abort?.abort()
    this.resize?.disconnect()
    if(this.raf!=null)cancelAnimationFrame(this.raf)
    this.root?.remove()
    this.root=this.art=this.resize=this.raf=this.actions=this.frame=this.abort=null
    this.cells=this.receiver=this.run=this.board=this.overlay=null
    this.mode=''
    this.held?.clear()
    this.blocked?.clear()
    this.pointers?.clear()
  }
  exit(success=false) {
    if(!this.root)return
    if(!success)this.sound('back')
    const callback=this.actions?.[success?'success':'back']
    this.close()
    callback?.()
  }
  dropInputs() {
    for(const code of this.held)this.blocked.add(code)
    this.held?.clear()
    this.pointers?.clear()
    this.receiver?.release()
  }
  holdingTune() {
    return confirmKeys.some(k=>this.held.has(k))||[...this.pointers.values()].includes('lock')
  }
  $(sel){return this.root?.querySelector(sel)}
  mount(mode,html) {
    this.dropInputs()
    this.overlay=null;this.tab=false
    this.mode=mode
    this.art=null
    this.root.dataset.screen=mode
    this.root.innerHTML=html
    this.root.focus({preventScroll:true})
    this.fit()
  }
  fit() {
    if(!this.root)return
    for(const canvas of this.root.querySelectorAll('canvas[data-canvas]')) {
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h)continue
      const maxPixels=this.sim.cfg?.preset==='Low'?1100000:2200000
      const density=min(window.devicePixelRatio||1,Math.sqrt(maxPixels/(w*h)),2)
      const width=max(1,round(w*density)),height=max(1,round(h*density))
      if(canvas.width!==width||canvas.height!==height) {
        canvas.width=width;canvas.height=height
      }
      const kind=canvas.dataset.canvas
      const target=kind==='road'?this.run:kind==='receiver'?this.receiver:null
      drawing(canvas,kind,target,this.clock,this.reduced)
    }
  }
  best(id) {
    return Number(this.sim.save.records['arcade-'+id])||0
  }
  lounge() {
    this.run=this.receiver=this.board=this.cells=null
    const wins=this.sim.save.stats.arcade
    const goal=wins>=3?number(wins)+' gewonnen':wins+' / 3 gewonnen'
    const cards=names.map((key,i)=>{
      const record=this.best(key)
      return '<button type="button" class="sarc-card" data-ta="'+key+'" data-card="'+i+'">'+
        '<span class="sarc-panel"><span class="sarc-cart">'+surface(i?'preview-lumen':'preview-road')+title(key)+'</span>'+
        '<span class="sarc-record"><strong>'+icon(i?'sun':'car')+(i?'Lichtpuzzel':'Kustrace')+'</strong>'+
        '<span>'+icon('trophy')+' Record <b>'+number(record)+'</b></span></span></span>'+
        '<span class="sarc-play">'+icon('play')+' Spelen</span></button>'
    }).join('')
    this.mount('lounge',
      surface('lounge')+'<div class="sarc-shade"></div>'+
      '<header class="sarc-bar"><div class="sarc-wins">'+icon('trophy')+'<span>'+goal+'</span></div>'+backButton('back','Sluiten')+'</header>'+
      '<div class="sarc-hall"><h2>'+logo+'</h2><div class="sarc-cards">'+cards+'</div></div>'+
      '<div class="sarc-foot"><span>'+hintKey('A')+hintKey('D')+' Kiezen</span><span>'+hintKey('Enter')+' Spelen</span></div>')
    this.select(this.selected,false)
  }
  select(i,audio=true) {
    i=mod(i,names.length)
    if(this.selected!==i&&audio)this.sound('tick')
    this.selected=i
    this.root.querySelectorAll('[data-card]').forEach((el,k)=>el.classList.toggle('chosen',k===i))
  }
  instructions(game) {
    this.selected=names.indexOf(game)
    this.game=game
    const race=game==='turbo'
    const pro=!!this.sim.save.stats.arcade
    if(!pro)this.pro=false
    const copy=race?
      '<p class="sarc-lead">Haal de finish in drie etappes. Na drie botsingen lig je eruit.</p>'+
      '<div class="sarc-lines">'+
        stepLine(hintKey('A')+hintKey('D'),'Wissel van rijstrook of tik links en rechts.')+
        stepLine(icon('spark'),'Pak drie bliksemschichten om op te laden.')+
        stepLine(hintKey('Spatie'),'Zet de turbo aan en breek door het verkeer.')+'</div>':
      '<p class="sarc-lead">Verbind alle tegels met de zon. Herstel drie netwerken zonder tijdslimiet.</p>'+
      '<div class="sarc-lines">'+
        stepLine(icon('sun'),'Tik op een tegel om hem te draaien.')+
        stepLine(hintKey('WASD'),'Kies een tegel. Draai met spatie of Q.')+
        stepLine(hintKey('H'),'Vraag een hint. Met minder zetten en hints scoor je hoger.')+'</div>'
    this.mount('intro',
      surface(race?'preview-road':'preview-lumen')+'<div class="sarc-intro-shade"></div>'+replayHeader()+
      '<div class="sarc-intro"><h2>'+title(game)+'</h2>'+copy+
      '<div class="sarc-row">'+button('start',icon('play')+' Starten '+hintKey('Enter'),'sarc-primary')+
        (pro?button('pro',hintKey('T')+'<span data-level></span>','sarc-level'):'')+'</div></div>')
    this.showLevel()
  }
  showLevel() {
    announce(this.$('[data-level]'),this.pro?'Pro':'Normaal')
    this.$('[data-ta="pro"]')?.setAttribute('aria-pressed',String(this.pro))
  }
  start() {
    this.seed=hash(this.sim.save.stats.arcade+71,++this.runs,83)
    this.score=this.level=this.totalHints=this.moves=0
    this.sound('confirm')
    if(this.game==='turbo')this.race()
    else this.puzzle()
  }
  race() {
    this.countdown=2.4
    this.run=new Turbo(this.seed,this.pro,this.sound)
    this.mount('turbo',
      surface('road','data-hold="road"')+
      '<div class="sarc-racehud"><div class="sarc-points"><small>Score</small><strong data-score></strong><div class="sarc-shields">'+
      [0,1,2].map(()=>icon('shield')).join('')+'</div></div>'+
      '<div class="sarc-course"><span data-sector></span><i><b></b></i><small data-distance></small></div>'+
      '<button class="sarc-btn sarc-pause" type="button" data-ta="pause" aria-label="Pauze">'+icon('pause')+'<span>Pauze</span></button></div>'+
      '<div class="sarc-banner" aria-live="polite"></div>'+
      '<div class="sarc-speed"><b data-speed>0</b> km/u</div>'+
      '<div class="sarc-chain">'+icon('spark')+'<b data-gems></b></div>'+
      '<div class="sarc-drive">'+
      '<button class="sarc-control" type="button" data-ta="left" data-hold="left" aria-label="Rijstrook links">'+hintKey('A')+' Links</button>'+
      '<button class="sarc-control sarc-boost" type="button" data-ta="boost"><span>'+icon('spark')+' Turbo '+hintKey('Spatie')+'</span>'+
      '<span class="sarc-battery"><i></i><i></i><i></i></span></button>'+
      '<button class="sarc-control" type="button" data-ta="right" data-hold="right" aria-label="Rijstrook rechts">Rechts '+hintKey('D')+'</button></div>')
    this.art=this.$('canvas[data-canvas="road"]')
    this.raceHUD()
  }
  updateRace(dt) {
    const run=this.run
    if(this.countdown>0) {
      const was=Math.ceil(this.countdown/.8)
      this.countdown=max(0,this.countdown-dt)
      if(was!==Math.ceil(this.countdown/.8))this.sound(this.countdown?'tick':'confirm')
      if(!this.countdown)run.label('Start!',.61)
      this.raceHUD()
      return
    }
    const touches=[...this.pointers.values()]
    const left=this.held.has('ArrowLeft')||this.held.has('KeyA')||touches.includes('left')
    const right=this.held.has('ArrowRight')||this.held.has('KeyD')||touches.includes('right')
    run.step(dt,Number(right)-Number(left))
    drawing(this.art,'road',run,run.clock,this.reduced)
    this.raceHUD()
    if(run.finished)this.finish(run.lives>0,run.score)
  }
  raceHUD() {
    const r=this.run
    announce(this.$('[data-score]'),number(r.score))
    announce(this.$('[data-sector]'),(r.section+1)+' / 3 · '+stages[r.section].name)
    announce(this.$('[data-distance]'),number(distance-r.meters)+' m')
    announce(this.$('[data-speed]'),this.countdown?0:round(r.speed*3.6))
    announce(this.$('[data-gems]'),r.collected+' · '+r.streak+' op rij')
    this.$('.sarc-course b').style.transform='scaleX('+r.meters/distance+')'
    this.$('.sarc-shields').setAttribute('aria-label',r.lives+' levens')
    this.$('.sarc-shields').querySelectorAll('svg').forEach((e,i)=>e.classList.toggle('off',i>=r.lives))
    this.$('.sarc-boost').classList.toggle('on',r.gems>=3||r.boost>0)
    this.$('.sarc-battery').querySelectorAll('i').forEach((e,i)=>e.classList.toggle('full',r.boost?r.boost*3/3.65>i:r.gems>i))
    const b=this.$('.sarc-banner')
    const copy=this.countdown?String(Math.ceil(this.countdown/.8)):r.notice?r.message:''
    announce(b,copy)
    b.hidden=!copy
    b.classList.toggle('sarc-countdown',!!this.countdown)
  }
  puzzle() {
    const b=this.board=new Circuit(hash(this.runs,this.level,this.sim.save.stats.arcade+99),this.level,this.pro)
    const buttons=b.cells.map((v,i)=>'<button type="button" class="sarc-cell" data-ta="turn" data-cell="'+i+'"></button>').join('')
    this.mount('lumen',
      surface('lumen')+'<div class="sarc-deep"></div>'+
      '<header class="sarc-bar">'+stampLabel('lumen',this.pro)+backButton('pause','Pauze')+'</header>'+
      '<div class="sarc-puzzle"><div class="sarc-instructions"><h2>'+title('lumen')+'</h2>'+
      '<p>Draai de tegels tot alle lijnen licht krijgen van de zon.</p>'+
      '<div class="sarc-panelstats"><div><small>Netwerk</small><b>'+(this.level+1)+' / 3</b></div>'+
      '<div><small>Verbonden</small><b data-wired></b></div><div><small>Score</small><b data-price></b></div></div>'+
      '<div class="sarc-puzzletip" aria-live="polite"></div>'+
      '<div class="sarc-row">'+button('undo',hintKey('Z')+' Terugzetten')+button('hint',hintKey('H')+' Hint')+'</div>'+
      '</div><div class="sarc-square"><div class="sarc-board" style="--cells:'+b.n+'" aria-label="Tegelveld">'+buttons+'</div></div></div>'+
      '<div class="sarc-foot"><span>'+hintKey('WASD')+' Kiezen</span><span>'+hintKey('Spatie')+' Draaien</span><span>'+hintKey('Q')+' Linksom</span></div>')
    this.cells=[...this.root.querySelectorAll('.sarc-cell')]
    this.showBoard()
  }
  point(index) {
    const b=this.board
    if(!b||!this.cells)return
    this.cells[b.cursor].classList.remove('here')
    this.cells[b.cursor].tabIndex=-1
    this.cells[index].classList.add('here')
    this.cells[index].tabIndex=0
    b.cursor=index
    if(document.activeElement?.hasAttribute('data-cell')&&document.activeElement!==this.cells[index]){
      this.cells[index].focus({preventScroll:true})
    }
  }
  showBoard(message) {
    const b=this.board
    this.cells.forEach((el,i)=>{
      const mask=b.cells[i],lit=b.powered.has(i),source=i===b.source
      const dirs=directionNames.filter((v,j)=>mask&ports[j])
      const name='Tegel '+(floor(i/b.n)+1)+', '+(i%b.n+1)
      if(el.dataset.mask!==String(mask)){
        el.dataset.mask=mask
        el.innerHTML=glyph(mask,source)
      }
      el.classList.toggle('lit',lit)
      el.classList.toggle('here',i===b.cursor)
      el.classList.toggle('origin',source)
      el.classList.toggle('tip',i===b.hint)
      el.tabIndex=i===b.cursor?0:-1
      el.setAttribute('aria-label',name+(source?' · zon':lit?' · verbonden':' · zonder stroom')+' · '+dirs.join(', '))
    })
    this.$('[data-ta="undo"]').disabled=!b.undoStack.length
    announce(this.$('[data-wired]'),b.powered.size+' / '+b.cells.length)
    announce(this.$('[data-price]'),number(this.score+b.score))
    const count=b.hint>=0?turns(b.cells[b.hint],b.goal[b.hint]):0
    const txt=count?'Draai de gele tegel '+count+'× rechtsom.':message||b.moves+' '+(b.moves===1?'zet':'zetten')+' · '+b.hints+' '+(b.hints===1?'hint':'hints')
    announce(this.$('.sarc-puzzletip'),txt)
  }
  rotate(i,reverse=false) {
    const b=this.board
    b.cursor=i
    if(!b.spin(i,reverse)){
      this.showBoard(i===b.source?'De zon staat vast.':'Dit kruispunt staat vast.')
      return
    }
    this.showBoard()
    if(!b.done) {
      this.sound('tick')
      if(!this.reduced)this.cells[i].querySelector('svg').animate([
        {transform:'rotate('+(reverse?90:-90)+'deg)'},{transform:'rotate(0)'}],{duration:142,easing:'ease-out'})
      return
    }
    this.moves+=b.moves; this.totalHints+=b.hints; this.score+=b.score
    if(this.level===2)this.finish(true,this.score)
    else {
      this.sound('checkpoint')
      this.dialog('next','Netwerk hersteld',
        'Alle '+b.cells.length+' tegels branden. Je krijgt '+number(b.score)+' punten.',
        button('next','Volgende '+hintKey('Enter'),'sarc-primary'))
    }
  }
  tune() {
    this.receiver=new Receiver(this.sim.jobs,this.sound)
    this.mount('tune',
      surface('tune')+'<div class="sarc-shade"></div>'+
      '<header class="sarc-bar"><div class="sarc-fm">'+pulseIcon+'Solara FM</div>'+backButton()+'</header>'+
      '<div class="sarc-receive"><h2 data-song></h2>'+
      '<p>Tik drie keer op de maat, telkens als de naald in het verlichte vak staat.</p>'+
      '<div class="sarc-stereo"><div class="sarc-stereohead">'+
      '<div class="sarc-frequency"><span data-frequency></span><small>MHz</small></div>'+
      '<div class="sarc-stations"><span class="sarc-locks"><i></i><i></i><i></i></span><strong aria-live="polite" data-locks></strong></div></div>'+
      '<button class="sarc-scope" data-ta="lock" data-hold="lock" type="button" aria-label="Signaal vastzetten">'+
      surface('receiver')+'<strong data-timing></strong></button>'+
      '<div class="sarc-module"><div class="sarc-grille"></div>'+
      '<button class="sarc-dial" data-ta="lock" data-hold="lock" type="button">'+hintKey('Spatie')+'<span>Afstemmen</span></button>'+
      '<div class="sarc-grille"></div></div></div>'+
      '<div class="sarc-tunehelp"><span>Houd ingedrukt voor hulp</span>'+button('assist',hintKey('H')+'<span>Automatisch</span>','sarc-assist')+'</div></div>')
    this.art=this.$('canvas[data-canvas="receiver"]')
    announce(this.$('[data-song]'),this.sim.jobs?.stage?.title||'Stem de ontvanger af')
    this.tuneHUD()
  }
  updateTune(dt) {
    const a=this.receiver
    a.step(dt)
    if(a.done&&a.feedback===0)return this.exit(true)
    this.tuneHUD()
  }
  tuneHUD() {
    const r=this.receiver
    drawing(this.art,'receiver',r,this.clock,this.reduced)
    announce(this.$('[data-timing]'),r.text)
    announce(this.$('[data-frequency]'),(r.frequency+(r.pos-.5)*2).toFixed(1).replace('.',','))
    announce(this.$('[data-locks]'),r.count+' / 3')
    const assist=this.$('.sarc-assist')
    assist.classList.toggle('on',r.assist)
    assist.setAttribute('aria-pressed',String(r.assist))
    announce(assist.querySelector('span'),r.assist?'Handmatig':'Automatisch')
    this.$('.sarc-stereo').classList.toggle('sync',r.ready||r.feedback>0)
    this.$('.sarc-dial').classList.toggle('held',r.held)
    this.$('.sarc-locks').querySelectorAll('i').forEach((e,i)=>e.classList.toggle('on',r.count>i))
  }
  dialog(id,heading,detail,buttons,kicker='Solara Arcade') {
    this.dropInputs();this.overlay=id;this.tab=false
    for(const child of this.root.children)child.inert=true
    const box=document.createElement('div')
    box.className='sarc-overlay'
    box.setAttribute('role','dialog')
    box.setAttribute('aria-modal','true')
    box.setAttribute('aria-label',heading)
    box.innerHTML='<div class="sarc-modal"><small>'+kicker+'</small><h2>'+heading+'</h2>'+
      '<div class="sarc-message">'+detail+'</div><div class="sarc-row">'+buttons+'</div></div>'
    this.root.append(box)
    this.root.focus({preventScroll:true})
  }
  pause() {
    if(this.overlay||!this.root)return
    this.dialog('pause','Pauze',
      'Als je naar de spellen teruggaat, vervalt deze ronde.',
      button('resume',icon('play')+' Verder '+hintKey('Enter'),'sarc-primary')+button('lounge','Spellen'))
  }
  resume() {
    if(this.overlay!=='pause')return
    this.overlay=null;this.tab=false;this.last=null
    this.$('.sarc-overlay')?.remove()
    for(const child of this.root.children)child.inert=false
    this.root.focus({preventScroll:true})
  }
  finish(win,score) {
    if(this.overlay==='finish')return
    const s=this.sim.save,id=this.game,best=this.best(id)
    const result=round(score*(this.pro?1.32:1))
    const record=result>best
    const cash=win?min(540,180+10*floor(result/640)+(this.pro?75:0)):0
    const xp=this.pro?78:56
    if(record)s.records['arcade-'+id]=result
    if(win){
      s.stats.arcade++
      this.sim.earn(cash,xp,false)
    }
    if(record||win)this.sim.saveNow?.()
    this.sound(win?record?'record':'complete':'fail')
    const data=id==='turbo'?
      number(this.run.meters)+' m · '+this.run.collected+(this.run.collected===1?' bliksemschicht':' bliksemschichten')+' · '+this.run.chain+' op rij':
      number(this.moves)+' zetten · '+this.totalHints+' '+(this.totalHints===1?'hint':'hints')
    const award=win?'<span class="sarc-award">+$ '+number(cash)+' · +'+xp+' XP</span>':''
    const pro=win&&s.stats.arcade===1?'<p>De prostand is vrijgespeeld.</p>':''
    this.dialog('finish',win?id==='turbo'?'Finish!':'Alle lichten aan!':'Uit de race',
      '<strong class="sarc-total">'+number(result)+'</strong><p>'+data+'</p>'+award+pro,
      button('again','Opnieuw '+hintKey('Enter'),'sarc-primary')+button('lounge','Spellen '+hintKey('Esc')),
      record?icon('trophy')+' Nieuw record':'Record · '+number(best))
  }
  handle(action,element) {
    switch(action) {
      case 'back':this.exit(this.mode==='tune'&&this.receiver.done);break
      case 'lounge':this.sound('back');this.lounge();break
      case 'turbo':case 'lumen':this.sound('confirm');this.instructions(action);break
      case 'pro':
        if(this.sim.save.stats.arcade){this.pro=!this.pro;this.showLevel();this.sound('tick')}
        break
      case 'start':case 'again':this.start();break
      case 'pause':this.sound('tick');this.pause();break
      case 'resume':this.sound('tick');this.resume();break
      case 'next':this.level++;this.sound('confirm');this.puzzle();break
      case 'undo':
        if(this.board.undo()){this.showBoard();this.sound('back')}
        break
      case 'hint':this.board.suggest();this.showBoard();this.sound('tick');break
      case 'turn':this.rotate(Number(element.dataset.cell));break
      case 'left':case 'right':
        this.run.steer(action==='left'?-1:1)
        if(this.countdown)drawing(this.art,'road',this.run,this.clock,this.reduced)
        break
      case 'boost':this.run.ignite();break
      case 'lock':this.receiver.press();this.tuneHUD();break
      case 'assist':
        this.receiver.assist=!this.receiver.assist
        this.tuneHUD();this.sound('tick')
        break
    }
  }
  key(code,down=true) {
    if(!this.root)return false
    if(code==='Tab'){this.tab=true;return false}
    if(!controls.has(code))return false
    if(!down) {
      this.blocked.delete(code)
      this.held.delete(code)
      if(this.mode==='tune'&&confirmKeys.includes(code)&&!this.holdingTune())this.receiver.release()
      return true
    }
    if(this.blocked.has(code))return true
    const repeat=this.held.has(code)
    this.held.add(code)
    if(repeat&&!(this.mode==='lumen'&&!this.overlay&&code in directions))return true
    const ok=confirmKeys.includes(code)
    const back=code==='Escape'||code==='Backspace'
    const el=document.activeElement
    if(this.tab&&ok&&el?.matches('button')&&this.root.contains(el)&&!el.inert) {
      if(el.dataset.ta==='lock')this.handle('lock')
      else el.click()
      return true
    }
    if(code in directions)this.tab=false
    if(this.overlay) {
      if(this.overlay==='pause'&&(back||ok||code==='KeyP'))this.handle('resume')
      else if(this.overlay==='next'&&ok)this.handle('next')
      else if(this.overlay==='finish'&&(ok||code==='KeyR'))this.handle('again')
      else if(back)this.handle('lounge')
      return true
    }
    if(back) {
      if(this.mode==='turbo'||this.mode==='lumen')this.handle('pause')
      else this.handle(this.mode==='intro'?'lounge':'back')
      return true
    }
    if(code==='KeyP'&&(this.mode==='turbo'||this.mode==='lumen')){
      this.handle('pause');return true
    }
    switch(this.mode) {
      case 'lounge':
        if(code in directions)this.select(this.selected+([0,3].includes(directions[code])?-1:1))
        else if(ok)this.handle(names[this.selected])
        break
      case 'intro':
        if(ok)this.handle('start')
        if(code==='KeyT')this.handle('pro')
        break
      case 'tune':
        if(ok)this.handle('lock')
        if(code==='KeyH')this.handle('assist')
        break
      case 'turbo':
        if(code in steering)this.handle(steering[code]===1?'right':'left')
        if(ok)this.handle('boost')
        break
      case 'lumen':
        if(code in directions) {
          const index=this.board.neighbors[this.board.cursor][directions[code]]
          if(index>=0)this.point(index)
        }
        if(ok||code==='KeyQ')this.rotate(this.board.cursor,code==='KeyQ')
        if(code==='KeyH')this.handle('hint')
        if(code==='KeyZ')this.handle('undo')
        break
    }
    return true
  }
}
