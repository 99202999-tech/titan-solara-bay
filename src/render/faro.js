// Lightweight Horizonte desk. The same instrument and moving pivots as the
// Unity room, in the original GLB's right-handed, Y-up coordinate system.
import {readGLB} from '../core/glb.js'
import {Mesh,STRIDE} from '../core/mesh.js'
import {DEG,TAU,clamp,transform} from '../core/math.js'

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 normalAO;
layout(location=2) in vec4 color;
uniform mat4 model;
uniform mat3 camera;
uniform vec3 eye;
uniform vec4 lens;
uniform vec4 signalData;
out vec3 p;
out vec3 normal;
out vec4 surface;
flat out int kind;
void main(){
  p=(model*vec4(position,1.)).xyz;
  // Sink the active transport key into the faceplate, keeping its painted stripe.
  float key=-.064+.024*signalData.w;
  if(abs(p.x-key)<.0105&&abs(p.y-.054)<.0145&&p.z>.1009)p.z-=.0038;
  normal=mat3(model)*normalAO.xyz;
  surface=vec4(color.rgb,normalAO.w);
  kind=int(round(color.a*255.));
  vec3 q=camera*(p-eye);
  const float near=.025,far=13.;
  gl_Position=vec4(q.xy*lens.xy,((far+near)*q.z-2.*far*near)/(far-near),q.z);
}`

const fragment=`#version 300 es
precision highp float;
in vec3 p;
in vec3 normal;
in vec4 surface;
flat in int kind;
uniform vec3 eye;
uniform vec4 lens;
uniform vec4 signalData;
out vec4 outColor;

float sat(float v){return clamp(v,0.,1.);}
float grain(vec2 uv) {
  vec3 a=fract(uv.xyx*vec3(.1031,.1027,.1099));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float wood(vec2 uv){
  float twist=sin(16.*uv.x+1.9*sin(17.*uv.y))+.17*sin(59.*uv.x+31.*uv.y);
  float annual=sin(350.*uv.y+twist*1.9);
  float pores=grain(floor(uv*vec2(27.,640.)));
  float bands=sin(49.*uv.y+twist*.5);
  return .87+.065*annual+.18*pores+.08*bands;
}
float contact(vec2 at, vec2 scale) {
  vec2 q=at/scale;
  return exp2(-dot(q,q));
}
void main() {
  vec3 n=normalize(normal),v=normalize(eye-p);
  if(dot(n,v)<0.)n=-n;
  float level=signalData.x;
  vec3 base=surface.rgb*surface.rgb;
  vec3 lightPos=vec3(-.464,.289,-.168)-p;
  float bulb=1./(1.+23.*dot(lightPos,lightPos));
  vec3 key=normalize(vec3(-.77,.91,.67));
  vec3 rim=normalize(vec3(.81,.43,-.41));
  vec3 lights=vec3(.15,.202,.292)+vec3(.078,.09,.116)*n.y;
  lights+=vec3(.96,.81,.65)*sat(dot(n,key));
  lights+=vec3(.195,.59,.63)*sat(dot(n,rim));
  lights+=vec3(2.8,1.31,.48)*bulb*(.19+sat(dot(n,normalize(lightPos))));
  vec3 lit=base*lights;
  if(kind==34){
    // Soft contact pools anchor the recorder case and its separate feet.
    vec2 gap=max(abs(p.xz)-vec2(.216,.062),0.);
    float shade=1.-.92*contact(gap,vec2(.068,.053));
    float foot=length(abs(p.xz)-vec2(.193,.053));
    shade*=.15+.85*smoothstep(.011,.026,foot);
    shade*=.04+.96*smoothstep(.052,.105,length(p.xz-vec2(.35,.015)));
    shade*=.13+.87*smoothstep(.067,.115,length(p.xz-vec2(-.49,-.216)));
    vec2 archive=max(abs(p.xz-vec2(-.405,.012))-vec2(.092,.082),0.);
    shade*=1.-.96*contact(archive,vec2(.026,.024));
    vec2 pool=p.xz-vec2(-.464,-.168);
    vec3 shine=vec3(1.,.51,.18)*contact(pool,vec2(.23,.28));
    lit=(lit+shine*.31)*wood(p.xz)*shade;
    lit+=vec3(.13,.21,.23)*contact(p.xz-vec2(.64,-.42),vec2(.49,.36))*shade;
  } else if(kind==35){
    // Segment peaks move in step with the mechanical VU meters.
    float bar=round((abs(p.x)-.374)/.014);
    float wave=.7+.22*sin(bar*.74+signalData.y*3.+sign(p.x)*1.6)+.08*cos(bar*.97-sign(p.x)*signalData.y*2.7);
    float line=sat(level*wave+.085+signalData.z*.08);
    float row=floor((p.y-.263)*125.);
    float on=smoothstep(row,row+.68,line*8.);
    vec3 tint=row>=6.?vec3(1.,.26,.051):vec3(.067,.99,.73);
    lit=tint*(.013+on*1.15);
  } else if(kind==36){
    lit=base*(1.9+.08*level);
  } else if(kind==37){
    // Slotted acoustic panels and the tungsten wash on the back wall.
    lit*=.68+.21*grain(floor(p.xy*768.));
    lit+=vec3(.33,.125,.027)*bulb;
    lit+=vec3(.008,.088,.113)*contact(p.xy-vec2(.48,.43),vec2(.4,.51));
    lit+=vec3(.061,.029,.008)*exp2(-26.*abs(p.y-.089));
    if(abs(p.x)>3.96)lit*=.71+.29*smoothstep(-.4,.15,cos(71.*p.z));
  } else if(kind==4){
    lit=base*(1.22+level*.53);
    if(p.x>0.)lit=mix(lit,vec3(.039,1.48,.93),signalData.z);
  } else {
    bool metal=kind==2;
    float coat=metal?.91:(kind==13?.53:(kind==10?.027:.069));
    vec3 refl=reflect(-v,n);
    // Occlusion in front of the inset reel wells, around the hubs and knobs.
    if(abs(p.x)<.225 && p.z>.08 && p.z<.113) {
      float hub=length(vec2(abs(p.x),p.y)-vec2(.112,.217));
      if(p.z<.0901)lit*=.28+.72*smoothstep(.095,.112,hub);
      if(p.z<.109)lit*=.49+.51*smoothstep(.033,.048,hub);
      if(p.y<.081 && p.z<.096) {
        float knobs=min(min(length(p.xy-vec2(.098,.057)),length(p.xy-vec2(.14,.057))),
                        length(p.xy-vec2(.181,.057))-.004);
        lit*=.34+.66*smoothstep(.013,.029,knobs);
      }
    }
    float fres=pow(1.-sat(dot(n,v)),4.);
    float box=smoothstep(.72,.96,1.-abs(refl.x+.3))*smoothstep(.1,.77,refl.y);
    vec3 studio=mix(vec3(.044,.075,.12),vec3(.57,.74,.92),smoothstep(-.35,1.,refl.y));
    vec3 tint=metal?.21+.79*base:vec3(1.);
    lit=mix(lit,studio*tint,coat*(.28+fres*.54));
    float spec=pow(sat(dot(n,normalize(key+v))),18.+88.*coat);
    float blue=pow(sat(dot(n,normalize(rim+v))),16.);
    lit+=vec3(1.,.79,.57)*tint*(spec+.52*box)*(.032+coat*1.22);
    lit+=vec3(.14,.66,.85)*(blue*.51+fres*.35)*(.12+coat*.77);
    // Angled softboxes sweep across the brushed metal as the lens orbits.
    float softbox=abs(refl.x+.59*refl.y+.12);
    float strip=1.-smoothstep(.012,.14,softbox);
    float window=1.-smoothstep(.015,.33,abs(refl.x-.53*refl.y-.24));
    lit+=tint*(vec3(1.,.82,.61)*strip*.75+vec3(.29,.64,.85)*window*.51)*coat*coat;
    lit*=.61+.39*smoothstep(.007,.062,p.y);
    if(metal) {
      float scratch=grain(floor(vec2(p.x*185.+p.z*371.,p.y*1870.)));
      lit*=.881+.168*scratch;
      lit+=vec3(1.,.59,.23)*pow(sat(dot(refl,normalize(lightPos))),16.)*bulb;
    }
  }
  if(p.z>.08 && p.z<.105 && p.x>.163) {
    float rec=contact(p.xy-vec2(.205,.097),vec2(.009));
    lit+=mix(vec3(1.,.174,.02),vec3(.037,1.,.64),signalData.z)*rec*(.2+.22*level);
  }
  lit*=surface.a;
  // A soft tungsten halo, only on rays passing in front of the bulb.
  float along=dot(v,lightPos);
  vec3 radial=lightPos-v*along;
  lit+=vec3(.63,.258,.06)*smoothstep(-.018,.052,along)*exp2(-dot(radial,radial)*174.);
  vec2 screen=gl_FragCoord.xy*lens.zw-.5;
  float vignette=1.-.72*dot(screen,screen);
  vec3 color=sqrt(max(vec3(0.),lit/(.88+.25*lit)));
  outColor=vec4(color*vignette,1.);
}`

// Batch all static set dressing into one mesh. Distances are in metres.
function studio(){
  const m=new Mesh(8192)
  const brass=0xc48e4b,black=0x18161d
  const disc=(x,z,y,r1,r2,h,color,kind=2,n=22)=>
    m.tube([x,y,z],[x,y+h,z],r1,n,color,kind,r2)
  // Smooth spun enamel. The profile includes the rolled lip and tapered neck.
  function shade(x,z){
    const profile=[[.305,.104],[.312,.104],[.351,.078],[.384,.059],[.397,.046],[.401,.037]]
    const sides=44,first=m.count
    for(let i=0;i<profile.length;i++) {
      const [y,r]=profile[i]
      const a=profile[Math.max(i-1,0)],b=profile[Math.min(i+1,profile.length-1)]
      const slope=Math.atan2(a[1]-b[1],b[0]-a[0])
      for(let j=0;j<sides;j++){
        const c=Math.cos(TAU*j/sides),s=Math.sin(TAU*j/sides)
        m.vert(x+r*c,y,z+r*s,c*Math.cos(slope),Math.sin(slope),s*Math.cos(slope),0x105252,13)
        const u=first+i*sides+j,v=first+i*sides+(j+1)%sides
        if(i)m.index(u-sides,u,v).index(u-sides,v,v-sides)
      }
    }
  }

  m.box(0,-.029,.13,3,.058,1.34,0x84442a,34)
  m.box(0,-.045,.804,3,.006,.003,brass,2)
  m.box(0,-.139,.08,2.95,.162,1.31,0x502e20,10)
  // Even the maximum portrait orbit stays inside the booth.
  m.box(0,1.72,-.582,8.2,5.05,.09,0x142334,37)
  m.box(0,-.21,.1,12,.05,12,0x151925,37)
  for(const s of [-1,1])m.box(s*4,1.72,2.2,.07,5.05,5.6,0x1b2b38,37)
  for(let i=-40;i<=40;i++) {
    const tone=i%3===0?0x293746:i%3===1?0x252b37:0x263244
    m.box(i*.065,1.78,-.52,.038,3.8,.045,tone,37)
  }
  m.box(0,.036,-.474,7.95,.075,.05,0x34262a,10)
  m.box(0,.075,-.447,7.95,.006,.008,brass,2)
  m.box(0,.083,-.449,7.95,.004,.004,0xf6a456,36)

  // A small brass reading lamp behind the archive boxes.
  disc(-.49,-.216,0,.082,.078,.014,black,10)
  disc(-.49,-.216,.014,.078,.057,.006,brass)
  disc(-.49,-.216,.02,.057,.026,.004,0x115252,13)
  disc(-.49,-.216,.024,.021,.011,.018,brass)
  disc(-.49,-.216,.042,.006,.006,.366,brass)
  const neck=[[-.49,.407,-.216],[-.486,.424,-.209],[-.478,.428,-.193],
    [-.469,.428,-.177],[-.464,.421,-.168],[-.464,.406,-.168]]
  for(let i=1;i<neck.length;i++){
    m.tube(neck[i-1],neck[i],.006,9,brass,2,.006,false)
    if(i<neck.length-1)m.ellipsoid(neck[i],[.006,.006,.006],8,5,brass,2)
  }
  shade(-.464,-.168)
  disc(-.464,-.168,.301,.104,.105,.006,brass,2,44)
  disc(-.464,-.168,.298,.097,.097,.003,0xffc97e,36,44)
  disc(-.464,-.168,.4,.042,.028,.008,brass,2,40)
  m.ellipsoid([-.464,.297,-.168],[.032,.021,.032],16,8,0xffda96,36)

  for(let i=0;i<3;i++){
    const box=m.child(),c=[0x304d54,0x9a4634,0xc0a37c][i]
    box.box(0,-.003,0,.193,.018,.172,c,10)
    box.box(0,.0085,0,.196,.0065,.174,c,10)
    box.box(0,0,.0875,.151,.014,.0014,0xeed4a6)
    box.box(-.038,0,.0886,.053,.0014,.0008,0x473236)
    for(let j=0;j<=i;j++)box.box(.063-j*.006,0,.0886,.003,.009,.0008,0x914531)
    box.box(-.033,.012,.0,.064,.0004,.145,0xeed4a6)
    box.box(-.07,.012,.0,.007,.0004,.145,0x914531)
    m.add(box,[-.405+i*.004,.012+i*.024,.012-i*.007],[0,[.025,-.054,.077][i],0])
  }
  disc(-.397,-.002,.0724,.062,.062,.0076,black,10)
  disc(-.397,-.002,.08,.063,.063,.002,0xbab5a5,2,36)
  disc(-.397,-.002,.082,.012,.012,.003,brass)
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    disc(-.397+Math.sin(a)*.039,-.002+Math.cos(a)*.039,.082,.012,.012,.0006,0x462e25,10,14)
  }

  // Rounded microphone cord, starting at the GLB's rear socket.
  const path=[[.478,-.014],[.505,-.003],[.56,-.017],[.593,-.066],
    [.596,-.14],[.558,-.238],[.51,-.312],[.474,-.458]]
  for(let pass=0;pass<2;pass++){
    const smooth=[path[0]]
    for(let i=1;i<path.length;i++)for(const t of [.25,.75])
      smooth.push(path[i].map((v,j)=>t*v+(1-t)*path[i-1][j]))
    path.splice(0,path.length,...smooth,path.at(-1))
  }
  for(let i=0;i<path.length;i++){
    const [x,z]=path[i],a=path[i-1]||path[i],b=path[i+1]||path[i]
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),start=m.count
    for(let j=0;j<7;j++){
      const c=Math.cos(TAU*j/7)
      const u=c*Math.sin(angle),v=Math.sin(TAU*j/7),w=-c*Math.cos(angle)
      m.vert(x+.0033*u,.0034+.0033*v,z+.0033*w,u,v,w,0x202035,10)
      const p=start+j,q=start+(j+1)%7
      if(i)m.index(p-7,q-7,q).index(p-7,q,p)
    }
  }

  // Two banks of moving level indicators with recessed brass surrounds.
  for(const s of [-1,1]){
    m.box(.486*s,.296,-.476,.281,.111,.042,0x87694a,2)
    m.box(.486*s,.296,-.452,.271,.101,.008,black,10)
    for(let i=0;i<17;i++)for(let j=0;j<8;j++){
      const x=s*(.374+i*.014),y=.267+j*.008,z=-.447
      m.quad([x-.005,y-.0025,z],[x+.005,y-.0025,z],
        [x+.005,y+.0025,z],[x-.005,y+.0025,z],0xffffff,35)
    }
  }
  return m
}


function program(gl) {
  const result=gl.createProgram()
  const shaders=[]
  try {
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      shaders.push(shader)
      gl.shaderSource(shader,src)
      gl.compileShader(shader)
      gl.attachShader(result,shader)
    }
    gl.linkProgram(result)
    if(!gl.getProgramParameter(result,gl.LINK_STATUS)){
      throw Error(shaders.map(s=>gl.getShaderInfoLog(s)).join(' ')+gl.getProgramInfoLog(result))
    }
    return result
  } catch(error) {
    gl.deleteProgram(result)
    throw error
  } finally {
    for(const shader of shaders)gl.deleteShader(shader)
  }
}

// No private frame loop. The parent owns transport, camera input and audio.
export async function createFaro(canvas,signal) {
  const response=await fetch('./models/horizonte.glb',{signal})
  if(!response.ok)throw Error('Faro-model ontbreekt ('+response.status+')')
  const data=await response.arrayBuffer()
  signal?.throwIfAborted()
  const gl=canvas.getContext('webgl2',{
    alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'low-power'
  })
  if(!gl)throw Error('WebGL 2 is niet beschikbaar voor de studio')

  const parts=new Map(),uniform={}
  const pose=new Float32Array(16),view=new Float32Array(9)
  let shader=null,disposed=false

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
    try {
      const meshes=readGLB(data)
      for(const name of ['recorder','mic','spool','vu']){
        if(!meshes.has(name))throw Error('Faro mist een onderdeel ('+name+')')
      }
      meshes.set('room',studio())
      shader=program(gl)
      for(const name of ['model','camera','eye','lens','signalData']){
        uniform[name]=gl.getUniformLocation(shader,name)
      }
      for(const [name,mesh] of meshes) {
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
      gl.disable(gl.CULL_FACE)
      gl.disable(gl.BLEND)
      gl.clearColor(.065,.083,.114,1)
    } catch(error) {
      release()
      throw error
    }
  }

  function place(name,x=0,y=0,z=0,rz=0,ry=0,width=1) {
    const part=parts.get(name)
    gl.uniformMatrix4fv(uniform.model,false,transform(x,y,z,0,ry,rz,width,1,1,pose))
    gl.bindVertexArray(part.vao)
    gl.drawElements(gl.TRIANGLES,part.count,part.type,0)
  }

  function draw({cursor=0,strength=0,playing=false,moving=0,yaw=0,pitch=.107,zoom=.86,done=false,time=0}={}) {
    if(disposed||gl.isContextLost())return
    if(!shader)setup()
    const w=canvas.clientWidth||canvas.width||960
    const h=canvas.clientHeight||canvas.height||540
    const scale=Math.min(globalThis.devicePixelRatio||1,1280/w,720/h)
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    gl.viewport(0,0,width,height)
    gl.useProgram(shader)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)

    const aspect=width/height,focal=1/Math.tan(19.5*DEG)
    const distance=clamp(zoom,.47,1.46)*clamp(1.35/aspect,1,2.8)
    // Keep portrait views above the tabletop even at the lowest elevation.
    pitch=Math.max(clamp(pitch,-.07,.79),Math.asin(-.137/distance))
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
    const center=.03*clamp((zoom-.47)/.39)
    gl.uniform3f(uniform.eye,center+sy*cp*distance,.183+sp*distance,.067+cy*cp*distance)
    view[0]=cy;view[1]=-sy*sp;view[2]=-sy*cp
    view[3]=0;view[4]=cp;view[5]=-sp
    view[6]=-sy;view[7]=-cy*sp;view[8]=-cy*cp
    gl.uniformMatrix3fv(uniform.camera,false,view)
    gl.uniform4f(uniform.lens,focal/aspect,focal,1/width,1/height)

    cursor=clamp(cursor)
    let level=.19+.74*clamp(strength)+Math.sin(time*11.4)*.06+Math.sin(time*22.2)*.032
    if(!playing&&!moving)level*=.77
    if(done)level=.81+.074*Math.sin(time*9)
    const key=moving<0?1:moving>0?3:playing?2:0
    gl.uniform4f(uniform.signalData,clamp(level),time,done?1:0,key)
    for(let i=0;i<2;i++){
      const side=i*2-1
      const angle=i===0?-cursor*(1870+470*cursor):47-cursor*(2920-470*cursor)
      place('spool',side*.112,.217,.105,angle*DEG)
      const needle=38-76*level+Math.sin(time*18+i*2)*2.1
      place('vu',-.145+side*.031,.041,.102,needle*DEG,0,1.38)
    }
    place('mic',.35,0,.015,0,-23*DEG)
    place('recorder')
    place('room')
    gl.bindVertexArray(null)
  }

  function lost(e){
    e.preventDefault()
    shader=null
    parts.clear()
  }
  function dispose() {
    if(disposed)return
    disposed=true
    signal?.removeEventListener('abort',dispose)
    canvas.removeEventListener('webglcontextlost',lost)
    release()
    // The deck removes its canvas immediately after abort. Retire that GL
    // context before Chrome needs to evict the main game's older context.
    // A canvas kept on the page remains reusable by a new createFaro call.
    if(canvas.isConnected)queueMicrotask(()=>{
      if(!canvas.isConnected&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()
    })
  }
  setup()
  canvas.addEventListener('webglcontextlost',lost)
  signal?.addEventListener('abort',dispose,{once:true})
  return {draw,dispose}
}

