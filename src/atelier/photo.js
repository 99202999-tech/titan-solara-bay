// An independent, on-demand WebGL 2 view onto TITAN's actual .glb parts.
// Normalized workspace units keep a 35 mm camera and a 16 m stage equally
// precise. All object-space animation is performed before the normalization.
import {mat4} from 'gl-matrix'
import {STRIDE} from '../core/mesh.js'
import {transform} from '../core/math.js'
import {readGLB} from '../core/glb.js'
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 normalAO;
layout(location=2) in vec4 color;
layout(location=3) in vec2 st;
out vec2 tex;
uniform mat4 vp,model;
uniform vec3 tint;
out vec3 p,n,base;
out float ao;
flat out int kind;
void main(){
  tex=st;
  p=(model*vec4(position,1.)).xyz;
  n=mat3(model)*normalAO.xyz;
  ao=normalAO.w;
  kind=int(round(color.a*255.));
  vec3 srgb=kind==1?color.rgb*tint:color.rgb;
  base=pow(srgb,vec3(2.2));
  gl_Position=vp*vec4(p,1.);
}`
const shared=`
precision highp float;
precision highp sampler2DShadow;
uniform sampler2DShadow lamp;
uniform mat4 light;
uniform vec3 eye;
uniform float mood;
out vec4 outColor;
const vec3 key=vec3(-.486664,.811107,.324443);
float occlusion(vec3 p,float bias){
 vec3 uv=(light*vec4(p,1.)).xyz*.5+.5;
 if(any(greaterThan(abs(uv-.5),vec3(.499))))return 1.;
 float s=0.;
 vec2 px=1./vec2(textureSize(lamp,0));
 for(int i=0;i<6;i++){
   float t=float(i)*2.399963;
   vec2 offset=vec2(cos(t),sin(t))*sqrt(float(i)+.33)*.84;
   s+=texture(lamp,vec3(uv.xy+offset*px,uv.z-bias));
 }
 return s/6.;
}
vec3 film(vec3 z){
 z=max(vec3(0.),z);
 // Luminance-preserving knee, with a second compression on bright colors.
 z=z*(1.015+.11*z)/(1.+.65*z);
 return pow(clamp(z,0.,1.),vec3(.4545));
}`
const fs=`#version 300 es
${shared}
in vec3 p,n,base;
in vec2 tex;
in float ao;
flat in int kind;
uniform float pulse;
float sat(float v){return clamp(v,0.,1.);}
float band(vec3 r,vec3 axis,float span){
 return 1.-smoothstep(.0,span,abs(dot(r,normalize(axis))));
}
vec3 card(vec3 r,float rough){
 float b=.05+rough*.43;
 vec3 refl=mix(vec3(.021,.028,.05),vec3(.42,.51,.61),sat(.51+r.y*.55));
 refl+=vec3(.96,.61,.41)*band(r,vec3(.21,1.,.04),b)*1.48;
 refl+=vec3(1.,.92,.74)*band(r,vec3(1.,-.24,.36),b*.61)*1.82;
 refl+=vec3(.6,.81,1.)*band(r,vec3(.4,.04,.68),b*.84);
 return refl;
}
vec3 softbox(vec3 l,vec3 normal,vec3 v,vec3 albedo,vec3 f0,float rough,float size){
 vec3 h=normalize(l+v);
 float nh=sat(dot(normal,h)),nl=sat(dot(normal,l)),nv=sat(dot(normal,v)),vh=sat(dot(v,h));
 float r=max(rough,size),alpha=r*r,a2=alpha*alpha;
 float den=nh*nh*(a2-1.)+1.;
 float D=a2/(3.141593*den*den+.00001);
 float k=.5*alpha;
 float G=1./max(.001,4.*mix(nv,1.,k)*mix(nl,1.,k));
 vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
 return ((1.-F)*albedo+D*G*F)*nl;
}
void main(){
 vec3 N=normalize(n),V=normalize(eye-p);
 if(dot(V,N)<0.)N=-N;
 if(kind==50){
    vec3 R=reflect(-V,N);
    float f=.055+.885*pow(1.-sat(dot(V,N)),5.);
    float a=clamp(.646-ao*.66+f,.22,.975);
    vec3 col=card(R,.155)*(.036+f)*mix(.86,.43,mood)+vec3(.012,.024,.044);
    outColor=vec4(film(col/a),a);return;
 }
 float metallic=kind==2?.91:kind==13?.34:kind==3?.56:kind==1?.29:.05;
 float rough=kind==2?.235:kind==3?.096:kind==10?.88:kind==13?.31:kind==1?.22:.48;
 float em=kind==4?1.:kind==5?.81:0.;
 float nv=sat(dot(V,N));
 vec3 r=reflect(-V,N);
 vec3 F=mix(vec3(.046),base,metallic);
 vec3 a=base*(1.-metallic);
 float nl=max(0.,dot(N,key));
 float sha=occlusion(p+.00061*N,.00037+.0009*(1.-nl));
 vec3 top=mix(vec3(.28,.225,.182),vec3(.36,.436,.554),.5+.5*N.y);
 vec3 c=top*a*ao;
 c+=card(r,rough)*(F+.52*(1.-F)*pow(1.-nv,5.))*(.96-.55*rough)*ao;
 c+=softbox(key,N,V,a,F,rough,.36)*vec3(1.47,1.25,1.014)*(.15+.85*sha);
 c+=softbox(normalize(vec3(.79,.43,-.65)),N,V,a,F,rough,.255)*vec3(.68,1.21,1.53);
 c+=softbox(normalize(vec3(-.9,.26,-.64)),N,V,a,F,rough,.29)*vec3(.96,.47,.29);
 c+=softbox(normalize(vec3(.38,.47,1.)),N,V,a,F,rough,.47)*vec3(.31,.36,.42);
 if(kind==1){
   float fres=.052+.88*pow(1.-nv,5.);
   c=.74*c+.93*base*max(0.,N.y*.29+.74)*(.38+.5*sha)+card(r,.139)*fres*.844;
 }
 if(kind==36){
   int id=int(floor(.5*(tex.x+.5)));
   float ridges=cos(tex.x*157.0796)*.16+sin(tex.y*18.85)*.111;
   c=(base+vec3(.017,.015,.013))*(.21+sat(nl)*.35+ridges)+card(r,.19)*.035;
   if(id==0||id==5)c+=vec3(.77,.016,.004)*(.7+ridges)*(.11+mood*2.);
   if(id==6)c+=vec3(2.4,1.95,1.12)*(.76+ridges)*mood;
   if(id==7||id==8)c+=base*.52*mood;
   if(id==9)c=base*(.71+mood*.7);
 }
 c*=mix(1.,.31,mood);
 c+=em*(base+vec3(.025))*(1.27+.26*pulse+1.11*mood);
 outColor=vec4(film(c*1.04),1.);
}`
const backdrop=`#version 300 es
${shared}
uniform mat4 inv;
uniform vec3 contact;
in vec2 uv;
float grain(vec2 q){
 vec3 p=fract(vec3(q.xyx)*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
void main(){
 vec4 a=inv*vec4(uv*2.-1.,1.,1.);
 vec3 ray=normalize(a.xyz/a.w-eye);
 vec2 d=(uv-vec2(.535,.551))*vec2(1.36,1.);
 float g=exp(-3.77*dot(d,d));
 vec3 teal=mix(vec3(.16,.29,.36),vec3(.079,.12,.19),mood);
 vec3 col=mix(vec3(.038,.063,.099),teal,g);
 if(ray.y<-.001){
    vec3 floorPos=eye-ray*(eye.y-contact.y)/ray.y;
    vec2 pf=floorPos.xz;
    float radius=dot(pf,pf);
    vec3 floorColor=mix(vec3(.104,.164,.206),vec3(.283,.399,.43),exp(-1.61*radius));
    floorColor*=mix(1.,.64,mood);
    if(radius<2.8) {
       float shadow=occlusion(floorPos,.0003);
       vec2 q=pf/max(contact.xz,vec2(.006));
       float ao=exp(-1.24*dot(q,q));
       floorColor*=mix(.53,1.,shadow)*(1.-.78*ao);
    }
    col=mix(col,floorColor,smoothstep(0.,.21,-ray.y)*exp(-.31*radius));
 }
 col+=(grain(gl_FragCoord.xy)-.5)*.021;
 outColor=vec4(col,1.);
}`
const full=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(uv*2.-1.,.999,1.);
}`
const depth=`#version 300 es
precision highp float;
void main(){}`
const contacts={comet:[.235,.46],faro:[.58,.22],nine:[.436,.24],alba:[.42,.206],brisa:[.369,.36],turbo:[.25,.25],live:[.55,.305]}
const ident=mat4.create()
function program(gl,v,f){
 const p=gl.createProgram()
 for(const [type,txt] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,txt);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(p,sh);gl.deleteShader(sh)
 }
 gl.linkProgram(p)
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 const locations={}
 for(const k of ['vp','inv','light','eye','contact','mood','model','tint','pulse','lamp'])locations[k]=gl.getUniformLocation(p,k)
 return {p,...locations}
}
function upload(gl,piece){
 const {vertices,indices}=piece.freeze?piece.freeze():piece
 const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
 for(let i=0;i<4;i++)gl.enableVertexAttribArray(i)
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,STRIDE,0)
 gl.vertexAttribPointer(1,4,gl.BYTE,true,STRIDE,12)
 gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,STRIDE,16)
 gl.vertexAttribPointer(3,2,gl.FLOAT,false,STRIDE,20)
 gl.bindVertexArray(null)
 return {vao,vb,ib,len:indices.length,type:indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT}
}
export class PhotoStudio{
 constructor(canvas){
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'})
    if(!gl)throw Error('WebGL 2 is unavailable')
    this.canvas=canvas
    const dbg=gl.getExtension('WEBGL_debug_renderer_info')
    this.soft=!!dbg&&/swiftshader|llvmpipe|basic render/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
    const shader=source=>this.soft?source.replace(/float s=0\.;[^]*?return s\/6\.;/,'return texture(lamp,vec3(uv.xy,uv.z-bias));'):source
    this.main=program(gl,vs,shader(fs));this.sun=program(gl,vs,depth);this.sky=program(gl,full,shader(backdrop))
    this.parts=new Map()
    const size=this.mapSize=this.soft?768:1536
    this.tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,this.tex)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size)
    for(const [k,v] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],
       [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
       [gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    this.buffer=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.tex,0)
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer')
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    this.light=mat4.ortho(mat4.create(),-1.11,1.11,-1.11,1.11,.009,3.8)
    mat4.multiply(this.light,this.light,mat4.lookAt(mat4.create(),[-.9,1.5,.6],[0,0,0],[0,1,0]))
    gl.enable(gl.DEPTH_TEST)
 }
 load(bytes,packed=false){
    this.clear();this.shadowFrame=null
    const data=packed?Object.entries(bytes):readGLB(bytes)
    for(const [name,m] of data)this.parts.set(name,upload(this.gl,m))
 }
 available(){
    const gl=this.gl
    if(!this.fence)return true
    if(gl.clientWaitSync(this.fence,0,0)===gl.TIMEOUT_EXPIRED)return false
    gl.deleteSync(this.fence);this.fence=null
    return true
 }
 clear(){
    const gl=this.gl
    if(this.fence)gl.deleteSync(this.fence)
    this.fence=null
    for(const obj of this.parts.values()){
       gl.deleteBuffer(obj.ib);gl.deleteBuffer(obj.vb);gl.deleteVertexArray(obj.vao)
    }
    this.parts.clear()
 }
 dispose(){
    const gl=this.gl
    this.clear()
    for(const mat of [this.main,this.sun,this.sky])gl.deleteProgram(mat.p)
    gl.deleteFramebuffer(this.buffer);gl.deleteTexture(this.tex)
 }
 render(item,state){
   const {pitch,yaw,t,parts,zoom,mood,amp}=state
   const {gl,canvas,main,sun,sky,light,mapSize}=this
   const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
   const scale=Math.min(1920/w,1080/h,devicePixelRatio||1,this.soft?1000/w:1.75,this.soft?720/h:1.75)
   const width=Math.round(w*scale),height=Math.round(h*scale)
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   const aspect=width/height,vfov=item.id==='comet'?.362:.509
   const tall=item.id==='turbo'
   const coverage=tall?Math.min(item.fill,aspect*1.12):Math.min(1.048,aspect*item.fill)
   const r=(1+parts*.164)/(2*Math.tan(vfov*.5)*coverage*zoom)+.123
   const eye=[r*Math.sin(yaw)*Math.cos(pitch),r*Math.sin(pitch),r*Math.cos(yaw)*Math.cos(pitch)]
   const vp=mat4.perspective(mat4.create(),vfov,aspect,.027,25)
   mat4.multiply(vp,vp,mat4.lookAt(mat4.create(),eye,[0,0,0],[0,1,0]))
   const obj=[],center=item.center,k=1/item.size
   const root=transform(-center[0]*k,-center[1]*k,-center[2]*k,0,0,0,k)
   const add=(name,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent=ident,tint=0xffffff)=>{
      const mesh=this.parts.get(name)
      if(!mesh)throw Error('Part not found: '+name)
      const m=transform(x,y,z,rx,ry,rz)
      mat4.multiply(m,parent,m);mat4.multiply(m,root,m)
      obj.push({mesh,m,tint,glass:name.toLowerCase().endsWith('glass')})
   }
   item.pose(add,t,parts,amp,state)
   function partsPass(shader){
     let glassPass=false
     for(const {mesh,m,tint,glass} of obj){
       if(glass&&shader===sun)continue
       if(glass&&!glassPass){
         gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
         gl.depthMask(false);glassPass=true
       }
       gl.uniformMatrix4fv(shader.model,false,m)
       if(shader.tint)gl.uniform3f(shader.tint,(tint>>16)/255,(tint>>8&255)/255,(tint&255)/255)
       gl.bindVertexArray(mesh.vao)
       gl.drawElements(gl.TRIANGLES,mesh.len,mesh.type,0)
     }
     if(glassPass){gl.depthMask(true);gl.disable(gl.BLEND)}
     gl.bindVertexArray(null)
   }
   // The camera is free to orbit, but most shadows are stationary. Only
   // update the light pass for moving parts or the exploded assembly.
   const shadowKey=(item.id==='comet'?mood.toFixed(3)+'/'+state.kit+'/':'')+parts.toFixed(3)+'/'+(item.id==='live'?Math.floor(t*9):item.id==='turbo'?Math.floor(t*5):0)
   if(this.shadowFrame!==shadowKey){
    this.shadowFrame=shadowKey
    gl.bindTexture(gl.TEXTURE_2D,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.buffer)
   gl.viewport(0,0,mapSize,mapSize)
   gl.clear(gl.DEPTH_BUFFER_BIT)
   gl.useProgram(sun.p)
   gl.uniformMatrix4fv(sun.vp,false,light)
   partsPass(sun)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   }
   gl.viewport(0,0,width,height)
   gl.clear(gl.DEPTH_BUFFER_BIT)
   gl.bindTexture(gl.TEXTURE_2D,this.tex)
   for(const mat of [sky,main]){
      gl.useProgram(mat.p)
      gl.uniformMatrix4fv(mat.light,false,light)
      gl.uniform3fv(mat.eye,eye)
      gl.uniform1i(mat.lamp,0)
      gl.uniform1f(mat.mood,mood)
      if(mat===sky){
         gl.uniformMatrix4fv(mat.inv,false,mat4.invert(mat4.create(),vp))
         const [x,z]=contacts[item.id]
         gl.uniform3f(mat.contact,x,-(center[1]+(item.id==='alba'?.042:0))*k-.00036,z)
         gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST)
      }else{
         gl.uniform1f(mat.pulse,.5+.5*Math.sin(t*2.9))
         gl.uniformMatrix4fv(mat.vp,false,vp)
         partsPass(main)
      }
   }
   this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   gl.flush()
   return {triangles:obj.reduce((n,p)=>n+p.mesh.len/3,0),parts:obj.length}
 }
}

