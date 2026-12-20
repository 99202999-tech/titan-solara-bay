// BRISA 87 is an independent, on-demand WebGL 2 view. All dimensions in the
// scene are metres. The radio face points towards +Z, the cassette label up.
import {mat4,vec3} from 'gl-matrix'
import {Mesh,STRIDE} from '../core/mesh.js'
import {readGLB} from '../core/glb.js'
import {apply,clamp,ease,lerp,transform} from '../core/math.js'

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 normalAO;
layout(location=2) in vec4 color;
uniform mat4 vp,model;
uniform vec2 press;
out vec3 p,n,albedo;
flat out int kind;
void main(){
  p=(model*vec4(position,1.)).xyz;
  n=mat3(model)*normalAO.xyz;
  albedo=color.rgb*color.rgb*normalAO.w;
  kind=int(round(color.a*255.));
  // Sink the face, glyph and moulded lip together. The key base remains fixed.
  if(press.x>=0.&&abs(p.y+.01724)<.0046 && abs(p.x-(press.x-3.)*.01541)<.0074
      && p.z>.0007 && p.z<.0035)p.z-=.00135*press.y;
  gl_Position=vp*vec4(p,1.);
}`

const fragment=`#version 300 es
precision highp float;
in vec3 p,n,albedo;
flat in int kind;
uniform vec3 eye;
uniform vec4 meter; // two audio bands, backlight and tuner position
uniform vec4 tape; // centre and yaw, used for the moving contact shadow
uniform vec2 pixel;
out vec4 outColor;
float sat(float v){return clamp(v,0.,1.);}
float grain(vec2 uv) {
  vec3 t=fract(uv.xyx*vec3(.1031,.1027,.1099));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
float pool(vec2 uv,vec2 size){
  vec2 q=uv/size;
  return exp2(-dot(q,q));
}
float boxShadow(vec2 v,vec2 bounds,float radius){
  vec2 gap=max(abs(v)-bounds,vec2(0.));
  return exp2(-dot(gap,gap)/(radius*radius));
}
float walnut(vec2 uv){
  float t=uv.y+.9*sin(.032*uv.x+.07*uv.y)+1.2*sin(uv.y*.14+.7*sin(.037*uv.x));
  float rings=.092*sin(1.05*t)+.06*sin(.44*t)+.04*sin(3.75*t);
  float pores=grain(floor(vec2(.12*uv.x,2.4*t)));
  return .93+rings+.13*pores;
}
vec3 environment(vec3 r){
  // Three softboxes in the convex trim rings and knurled dial edges.
  float left=1.-smoothstep(.049,.31,abs(r.x+.34*r.y+.6));
  float roof=1.-smoothstep(.033,.23,abs(r.y-.13*r.x-.43));
  float strip=1.-smoothstep(.019,.15,abs(r.x-.75*r.y-.16));
  return mix(vec3(.032,.026,.023),vec3(.33,.51,.61),smoothstep(.01,.7,r.y))
    +vec3(1.,.65,.31)*left*1.28+vec3(.9,.91,1.)*roof*.71+vec3(.27,.75,1.)*strip*.92;
}
void main(){
  vec3 q=p*1000.,v=normalize(eye-p),normal=normalize(n);
  if(dot(normal,v)<0.)normal=-normal;
  vec3 warm=normalize(vec3(-.84,.93,.6)),cool=normalize(vec3(.91,.42,-.22));
  float key=sat(dot(normal,warm)),edge=sat(dot(normal,cool));
  vec3 diffuse=vec3(.34,.44,.55)+normal.y*.08+vec3(1.,.68,.37)*key
                +vec3(.22,.69,.79)*edge;
  vec3 lit=albedo*diffuse;
  float on=meter.z;
  if(kind==34){
    // Walnut desktop. Two penumbras anchor the receiver. The cassette
    // shadow rotates and softens with its height as it lifts off the desk.
    vec2 gap=q.xz+vec2(0.,57.);
    float shade=(1.-.89*boxShadow(gap,vec2(88.,57.),5.25))
                *(1.-.61*boxShadow(gap-vec2(16.,-8.),vec2(85.,46.),33.));
    float c=cos(tape.w),s=sin(tape.w);
    vec2 d=mat2(c,s,-s,c)*(q.xz-tape.xz*1000.);
    float h=max(0.,19.+tape.y*1000.);
    shade*=1.-.98*boxShadow(d,vec2(49.,31.),3.8+h*.78)*exp2(-h*.065);
    shade*=1.-.61*boxShadow(d-vec2(6.+h*.4,-2.),vec2(45.,28.),9.+h*.6);
    float hit=pool(q.xz-vec2(-115.,51.),vec2(86.,113.));
    float blue=pool(q.xz-vec2(125.,-49.),vec2(62.,122.));
    lit=(albedo*(.75+.51*hit)+vec3(.39,.15,.019)*hit+vec3(.008,.19,.28)*blue)
        *walnut(q.xz)*shade;
    lit+=vec3(.005,.037,.026)*pool(q.xz,vec2(63.,17.))*on;
    lit+=vec3(.08,.053,.03)*pool(q.xz-vec2(-20.,120.),vec2(125.,39.))*shade;
    lit*=.70+.3*smoothstep(-.9,.97,v.x*1.65+.74);
    lit+=shade*vec3(.09,.17,.22)*pool(q.xz-vec2(75.,21.),vec2(38.,32.));
  }else if(kind==35){
    // Bar segments receive the live spectrum from the game's media stream.
    float unit=floor((abs(q.x)-1.)/5.);
    float mag=mix(meter.x,meter.y,step(0.,q.x));
    float bright=smoothstep(unit,unit+1.,mag*18.);
    lit=albedo*(.043+bright*1.72*on);
  }else if(kind==36){
    lit=albedo*1.75;
  }else if(kind==37){
    float side=.47+.53*sat(normal.z);
    float uplight=exp2(-abs(q.y-13.)*.055);
    lit=albedo*side*(.81+.21*grain(floor(q.xy*3.)));
    lit+=side*(vec3(.246,.102,.017)*pool(q.xy-vec2(-116.,33.),vec2(80.,101.))
              +vec3(.008,.113,.17)*pool(q.xy-vec2(146.,65.),vec2(93.,99.)));
    lit+=uplight*vec3(.126,.04,.004);
  }else if(kind==4){
    lit=albedo*(.41+1.97*on);
  }else{
    bool metal=kind==2;
    float coat=metal?.84:(kind==13?.34:(kind==10?.014:.04));
    vec3 r=reflect(-v,normal);
    float fres=pow(1.-sat(dot(v,normal)),4.);
    vec3 tint=metal?.1+.9*albedo:vec3(1.);
    float spec=pow(sat(dot(normal,normalize(warm+v))),18.+88.*coat);
    float rim=pow(sat(dot(normal,normalize(cool+v))),28.);
    lit=mix(lit,environment(r)*tint,(.56+fres*.43)*coat);
    lit+=tint*(vec3(.98,.71,.45)*spec+vec3(.14,.55,.69)*rim)*(.044+coat);
    lit+=vec3(.16,.48,.65)*fres*(.16+coat*.51);
    if(metal){
      lit*=.88+.20*grain(floor(vec2(q.x*.74+q.z*3.,q.y*5.)));
      if(q.z<-4.&&q.y>22.) {
        float glow=pool(q.xz-vec2(-95.,-19.),vec2(73.,47.));
        float cyan=pool(q.xz-vec2(93.,-94.),vec2(50.,110.));
        lit=lit*vec3(.27,.336,.415)+vec3(.31,.165,.058)*glow+vec3(.047,.36,.35)*cyan;
        lit+=vec3(.10,.19,.181)*pool(q.xz-vec2(8.,-118.),vec2(50.,67.))*1.35*on;
        lit*=.93+.096*grain(floor(vec2(q.x*.33,q.z*2.7)));
      }
    }
    if(abs(q.x)<90.&&q.z>.02&&q.z<13.7){
      vec2 groove=vec2(abs(q.x)-71.5,q.y);
      if(length(groove)<14.6){
        float radial=dot(groove,groove);
        float glow=.5+.5*cos(.17*groove.x+.24*groove.y+.009*radial);
        lit*=.65+.55*glow;
        if(metal)lit+=vec3(.8,.71,.64)*pow(glow,3.)*tint*2.;
      }
    }
    if(abs(q.x)<90.&&q.z>-.45&&q.z<3.8){
      float knob=length(vec2(abs(q.x)-71.5,q.y));
      lit*=.18+.82*smoothstep(12.,17.,knob);
      if(q.z<.7&&abs(q.x)<55.){
        float edge=min(abs(q.y+17.2)-4.5,abs(q.y-13.5)-7.2);
        lit*=.38+.62*smoothstep(-.8,2.7,edge);
      }
      // Tinted glass over the printed scale, with a bright moving pointer.
      if(abs(q.x)<53.&&abs(q.y-13.5)<6.2&&q.z<1.){
        float light=pool(q.xy-vec2(meter.w,13.5),vec2(1.4,8.));
        lit=albedo*(.27+.94*on)+vec3(.002,.047,.044)*on;
        lit+=vec3(.43,.079,.011)*light*on;
        lit+=vec3(.035,.076,.073)*smoothstep(-2.,3.,q.y-14.)*on;
      }
    }
    // Deep transport throat, dark hubs and a little bounce on the fascia.
    if(abs(q.x)<52.5&&abs(q.y+3.)<7.2&&q.z<0.)lit*=.04+.56*exp2(q.z*.31);
    lit*=.58+.42*smoothstep(-25.,-14.,q.y);
    lit+=vec3(.044,.018,.006)*sat(-normal.y)*sat((q.z+20.)/32.);
    if(q.z>0.&&q.z<2.)lit+=vec3(.55,.049,.004)*pool(q.xy-vec2(62.98,19.5),vec2(2.7))*on;
  }
  vec2 xy=gl_FragCoord.xy*pixel-.5;
  float vignette=1.-.71*dot(xy,xy);
  vec3 mapped=sqrt(max(vec3(0.),lit/(.89+.31*lit)));
  outColor=vec4(mapped*vignette,1.);
}`

// Separate the level segments so an idle receiver needs only 32 small LEDs.
function booth(){
  const m=new Mesh(4096)
  m.box(0,-.038,.106,2,.026,1.3,0x874631,34)
  m.box(0,.26,-.176,2,.75,.03,0x111722,37)
  for(let i=-45;i<=45;i++){
    const c=i%2?0x243546:0x273b4d
    m.box(i*.013,.24,-.151,.0086,.53,.019,c,37)
  }
  m.box(0,-.006,-.14,2,.038,.009,0x182233,10)
  m.box(0,.013,-.135,2,.002,.003,0xd39847,2)
  m.box(0,.015,-.135,2,.0014,.002,0xf19543,36)
  m.box(0,.037,-.14,.176,.013,.018,0x4c5d6a,2)
  m.box(0,.037,-.13,.174,.011,.003,0x101523,10)
  for(const s of [-1,1])m.box(.083*s,.037,-.128,.001,.005,.001,0xffba57,36)
  return m
}
function segments(){
  const m=new Mesh(128)
  for(let i=0;i<16;i++)for(const side of [-1,1]){
    const x=(i*5+3.45)*side*.001,c=i<10?0x3cd8be:i<14?0xffae49:0xf05231
    m.quad([x-.00195,.0348,-.128],[x+.00195,.0348,-.128],[x+.00195,.0392,-.128],[x-.00195,.0392,-.128],c,35)
  }
  return m
}

function link(gl){
  const program=gl.createProgram(),shaders=[]
  try{
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      shaders.push(shader)
      gl.shaderSource(shader,src)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      throw Error(shaders.map(s=>gl.getShaderInfoLog(s)).join(' ')+gl.getProgramInfoLog(program))
    }
    return program
  }catch(error){
    gl.deleteProgram(program)
    throw error
  }finally{
    for(const shader of shaders)gl.deleteShader(shader)
  }
}

export const homeLens={yaw:-.124,pitch:.289,zoom:1}

// Invert the actual draw matrices. Picking stays aligned with the label,
// knobs, scale and switches when the listener orbits or changes zoom.
function pick(ray,inverseTape,loose,u,v){
  const a=vec3.transformMat4([], [2*u-1,1-2*v,-1],ray)
  const b=vec3.transformMat4([], [2*u-1,1-2*v,1],ray)
  const plane=(a,b,z)=>{
    const t=(z-a[2])/(b[2]-a[2])
    return [lerp(a[0],b[0],t),lerp(a[1],b[1],t)]
  }
  if(loose){
    const [x,y]=plane(apply(inverseTape,a),apply(inverseTape,b),.0056)
    if(Math.abs(x)<.052&&Math.abs(y)<.0335)return {action:'load'}
  }
  const [dx,dy]=plane(a,b,.011)
  if(Math.hypot(Math.abs(dx)-.0715,dy)<.0158)return {action:dx<0?'volume':'dial'}
  const [x,y]=plane(a,b,.0025)
  if(Math.abs(x)<.055){
    if(y>.005&&y<.023)return {action:'scale',frequency:88+20*clamp((x+.041)/.082)}
    if(y<=.005&&y>-.0115)return {action:'load'}
    if(y<=-.0115&&y>-.024){
      const key=clamp(Math.round(x/.01541)+3,0,6)
      return {action:['band','prev','play','next','pause','load','loud'][key],key}
    }
  }
  return {action:'orbit'}
}

export async function createBrisa(canvas,signal,redraw,software=false){
  const res=await fetch('./models/radio.glb',{signal})
  if(!res.ok)throw Error('BRISA receiver unavailable ('+res.status+')')
  const bytes=await res.arrayBuffer()
  signal.throwIfAborted()
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'})
  if(!gl)throw Error('WebGL 2 unavailable')
  const parts=new Map(),uniform={}
  const vp=mat4.create(),view=mat4.create(),ray=mat4.create(),inverseTape=mat4.create()
  const model=mat4.create(),shell=mat4.create()
  let shader=null,loose=false,backlight=1,marker=0,last=null

  function release(){
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
    gl.useProgram(null)
    for(const {vao,vertices,indices} of parts.values()){
      gl.deleteVertexArray(vao)
      gl.deleteBuffer(vertices)
      gl.deleteBuffer(indices)
    }
    parts.clear()
    if(shader)gl.deleteProgram(shader)
    shader=null
  }

  function setup(){
    last=null
    try{
      const data=readGLB(bytes)
      for(const name of ['radio','radioDial','radioNeedle','cassette','cassetteSpool']){
        if(!data.has(name))throw Error('Missing BRISA part '+name)
      }
      data.set('booth',booth())
      data.set('leds',segments())
      shader=link(gl)
      for(const name of ['vp','eye','meter','tape','pixel','model','press']){
        uniform[name]=gl.getUniformLocation(shader,name)
      }
      for(const [name,mesh] of data){
        const {vertices,indices}=mesh.freeze()
        const part={vao:gl.createVertexArray(),vertices:gl.createBuffer(),indices:gl.createBuffer(),
          count:indices.length,type:indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT}
        parts.set(name,part)
        gl.bindVertexArray(part.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,part.vertices)
        gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,part.indices)
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
        for(let i=0;i<3;i++)gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,STRIDE,0)
        gl.vertexAttribPointer(1,4,gl.BYTE,true,STRIDE,12)
        gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,STRIDE,16)
      }
      gl.bindVertexArray(null)
      gl.bindBuffer(gl.ARRAY_BUFFER,null)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.clearColor(.051,.07,.092,1)
    }catch(error){
      release()
      throw error
    }
  }

  function place(name,matrix){
    const part=parts.get(name)
    gl.uniformMatrix4fv(uniform.model,false,matrix)
    gl.bindVertexArray(part.vao)
    gl.drawElements(gl.TRIANGLES,part.count,part.type,0)
  }
  // A fixed camera lets a slower renderer redraw only the changed control.
  // Project the whole motion envelope, including protruding dial edges.
  function clip(left,right,bottom,top){
    let x0=1,y0=1,x1=-1,y1=-1
    for(const x of [left,right])for(const y of [bottom,top])for(const z of [-.001,.016]){
      const [u,v]=vec3.transformMat4([],[x,y,z],vp)
      x0=Math.min(x0,u);x1=Math.max(x1,u)
      y0=Math.min(y0,v);y1=Math.max(y1,v)
    }
    const w=canvas.width/2,h=canvas.height/2
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(Math.floor((x0+1)*w)-3,Math.floor((y0+1)*h)-3,Math.ceil((x1-x0)*w)+7,Math.ceil((y1-y0)*h)+7)
  }
  function draw({lens=homeLens,frequency=89.2,volume=.36,light=1,insert=0,
                 spin=0,bass=0,treble=0,key=-1,pressure=0,dynamic=false}={}){
    if(signal.aborted||gl.isContextLost())return
    if(!shader)setup()
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1
    const {pitch,yaw,zoom}=lens
    const steady=software&&last&&last.w===w&&last.h===h&&pitch===last.pitch&&yaw===last.yaw&&
      zoom===last.zoom&&last.light===light&&last.insert===insert&&(insert===0||insert===1)
    // Keep fine dial markings sharp while tuning, even on the CPU fallback.
    const scale=software&&dynamic&&!steady?Math.min(1,464/w,280/h):Math.min(Math.max(1.25,devicePixelRatio),1440/w,900/h)
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
    const partial=steady&&width===canvas.width&&height===canvas.height
    if(partial){
      const dial=frequency!==last.frequency,gain=volume!==last.volume,keys=key!==last.key||pressure!==last.pressure
      if(!dial&&!gain&&!keys){meter(bass,treble);return}
      clip(gain?-.086:-.056,dial?.086:keys?.056:-.055,keys?-.024:-.015,dial?.022:.015)
    }
    if(software)last={w,h,pitch,yaw,zoom,light,insert,frequency,volume,key,pressure}
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    gl.viewport(0,0,width,height)
    gl.useProgram(shader)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)

    const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw)
    const dist=.333,aspect=width/height
    const center=[.004*(1-insert),-.005+.015*insert,.001]
    const eye=[center[0]+dist*cp*sy,center[1]+dist*sp,center[2]+dist*cp*cy]
    const radius=Math.max(.072,.122/aspect)/(zoom*(1+.11*insert))
    mat4.perspective(vp,2*Math.atan(radius/dist),aspect,.038,1.49)
    mat4.lookAt(view,eye,center,[0,1,0])
    mat4.multiply(vp,vp,view)
    mat4.invert(ray,vp)
    const needle=.0041*(frequency-98)
    gl.uniformMatrix4fv(uniform.vp,false,vp)
    gl.uniform3fv(uniform.eye,eye)
    backlight=light
    marker=needle*1000
    gl.uniform4f(uniform.meter,bass,treble,backlight,marker)
    gl.uniform2f(uniform.pixel,1/width,1/height)
    gl.uniform2f(uniform.press,key,pressure)

    // First lift and centre, then feed the cassette straight into the rails.
    // Keep the label up and rotate the hubs around their local spindle axes.
    const align=ease(.03,.51,insert),feed=ease(.5,1,insert)
    const x=.023*(1-align),y=lerp(-.01893,-.003,ease(0,.36,insert))
    const z=lerp(.069,.041,align)-.0745*feed,angle=-.195*(1-align)
    transform(x,y,z,-Math.PI/2,angle,0,1,1,1,shell)
    mat4.invert(inverseTape,shell)
    loose=insert<.8
    gl.uniform4f(uniform.tape,x,y,z,angle)
    place('radio',mat4.identity(model))
    place('radioDial',transform(-.0715,0,.0018,0,0,2.24-4.48*volume,1,1,1,model))
    place('radioDial',transform(.0715,0,.0018,0,0,2.24-.224*(frequency-88),1,1,1,model))
    place('radioNeedle',transform(needle,.0135,.0024,0,0,0,1,1,1,model))
    place('cassette',shell)
    for(const s of [-1,1]){
      transform(.02125*s,.004,0,0,0,.44*s-spin*(1+s*.08),1,1,1,model)
      place('cassetteSpool',mat4.multiply(model,shell,model))
    }
    place('booth',mat4.identity(model))
    if(partial)gl.disable(gl.SCISSOR_TEST)
    place('leds',model)
    gl.bindVertexArray(null)
  }

  // With the camera still, keep the color/depth buffers and update just the
  // level display. LEQUAL preserves any occlusion from the receiver itself.
  function meter(bass,treble){
    if(signal.aborted||gl.isContextLost()||!shader)return
    gl.uniform4f(uniform.meter,bass,treble,backlight,marker)
    place('leds',model)
    gl.bindVertexArray(null)
  }

  function lost(e){
    e.preventDefault()
    shader=null
    parts.clear()
  }
  function dispose(){
    release()
    // Opening and closing the panel many times must not evict the world GL.
    queueMicrotask(()=>{if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()})
  }
  try{setup()}catch(error){dispose();throw error}
  canvas.addEventListener('webglcontextlost',lost,{signal})
  canvas.addEventListener('webglcontextrestored',redraw,{signal})
  signal.addEventListener('abort',dispose,{once:true})
  return {draw,meter,pick:(u,v)=>pick(ray,inverseTape,loose,u,v)}
}
