"""Fast off-screen OpenGL ES material checks between Chromium captures."""
import os,ctypes as C
from pathlib import Path
root=Path(__file__).parent.resolve()
(root/'tmp').mkdir(exist_ok=True)
(root/'out').mkdir(exist_ok=True)
os.environ.update(EGL_PLATFORM='surfaceless',LIBGL_ALWAYS_SOFTWARE='true',LP_NUM_THREADS='1',MESA_SHADER_CACHE_DIR=str(root/'tmp'),XDG_CACHE_HOME=str(root/'tmp'))
E=C.CDLL('libEGL.so.1')
G=C.CDLL('libGL.so.1')
P=C.c_void_p
I=C.c_int
U=C.c_uint
F=C.c_float
B=C.c_char_p
def function(lib,name,result,*args):
    f=getattr(lib,name)
    f.restype=result
    f.argtypes=args
    return f
def ef(name,result,*args):return function(E,'egl'+name,result,*args)
def gf(name,result,*args):return function(G,'gl'+name,result,*args)
def ints(*values):return (I*len(values))(*values)
def require(ret):
    if not ret:raise RuntimeError('EGL error '+hex(ef('GetError',I)()))
    return ret
def context(w,h):
    d=require(ef('GetDisplay',P,P)(None))
    require(ef('Initialize',I,P,P,P)(d,None,None))
    require(ef('BindAPI',I,I)(0x30a0))
    cfg=P();n=I()
    end=0x3038
    attrs=ints(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,end)
    choose=ef('ChooseConfig',I,P,P,P,I,P)
    require(choose(d,attrs,C.byref(cfg),1,C.byref(n)))
    assert n.value
    surf=require(ef('CreatePbufferSurface',P,P,P,P)(d,cfg,ints(0x3057,w,0x3056,h,end)))
    ctx=require(ef('CreateContext',P,P,P,P,P)(d,cfg,None,ints(0x3098,3,end)))
    require(ef('MakeCurrent',I,P,P,P,P)(d,surf,surf,ctx))
    print(gf('GetString',B,U)(0x1f02),gf('GetString',B,U)(0x1f01),flush=True)
    return d,surf,ctx

def obj(name):
    handle=U()
    gf('Gen'+name,None,I,P)(1,C.byref(handle))
    return handle.value
def shader(kind,source):
    ptr=gf('CreateShader',U,U)(kind)
    code=B(source.encode('utf8'))
    gf('ShaderSource',None,U,I,P,P)(ptr,1,C.byref(code),None)
    gf('CompileShader',None,U)(ptr)
    status=I()
    gf('GetShaderiv',None,U,U,P)(ptr,0x8b81,C.byref(status))
    if not status.value:
        text=C.create_string_buffer(8192)
        gf('GetShaderInfoLog',None,U,I,P,P)(ptr,len(text),None,text)
        raise ValueError(text.value)
    return ptr
def program(vs,fs):
    p=gf('CreateProgram',U)()
    attach=gf('AttachShader',None,U,U)
    attach(p,shader(0x8b31,vs))
    attach(p,shader(0x8b30,fs))
    gf('LinkProgram',None,U)(p)
    code=I()
    gf('GetProgramiv',None,U,U,P)(p,0x8b82,C.byref(code))
    if not code.value:
        text=C.create_string_buffer(8192)
        gf('GetProgramInfoLog',None,U,I,P,P)(p,len(text),None,text)
        raise ValueError(text.value)
    return p
def verify():
    e=gf('GetError',U)()
    if e:raise ValueError('GL err '+hex(e))
def sync():
    gf('Finish',None)()
    verify()
def frame(w,h,style,shots):
    import numpy as np
    from PIL import Image
    from time import process_time,monotonic
    start=process_time()
    stage=root/'out' if str(style)=='12' else root/'out'/str(style)
    if os.getenv('STUDIO')=='1':stage=root/'studio'/str(style)
    maps=root/'tmp'/'atlas-study'/str(style) if os.getenv('ATLAS_TRIAL')=='1' else stage
    context(w,h)
    vs=(root/'portrait.vert').read_text()
    fs=(root/'portrait.frag').read_text()
    pre=program(vs,'#version 300 es\nprecision highp float;void main(){}')
    main=program(vs,fs)
    if os.getenv('PACKED')=='1' or not (stage/'head.bin').is_file():
        import subprocess
        blob=subprocess.check_output(['node',str(root/'studio-decode.mjs'),str(style)])
        nv,nt,solid=map(int,np.frombuffer(blob,'<u4',3))
        assert len(blob)==12+nv*160+nt*12
        vertices=np.frombuffer(blob,'<f4',nv*40,12).reshape(nv,40)
        tri=np.frombuffer(blob,'<u4',nt*3,12+nv*160)
        if os.getenv('ATLAS_TRIAL')!='1':
            maps=(root/'studio' if os.getenv('STUDIO')=='1' else root)/'public'/'cast'/str(style)
    else:
        with (stage/'head.bin').open('rb') as file:
            nv,nt=np.fromfile(file,'<u4',2)
            vertices=np.fromfile(file,'<f4',nv*40).reshape(nv,40)
            tri=np.fromfile(file,'<u4',nt*3)
        solid=int(np.count_nonzero(vertices[tri[::3],11]!=7)*3)
    vao=obj('VertexArrays')
    gf('BindVertexArray',None,U)(vao)
    for arr,target in ((vertices,0x8892),(tri,0x8893)):
        gf('BindBuffer',None,U,U)(target,obj('Buffers'))
        gf('BufferData',None,U,C.c_ssize_t,P,U)(target,arr.nbytes,arr.ctypes.data,0x88e4)
    offset=0
    for i,components in enumerate([3,3,2,4,4,3,3,3,3,3,3,3,3]):
        gf('EnableVertexAttribArray',None,U)(i)
        gf('VertexAttribPointer',None,U,I,U,U,I,P)(i,components,0x1406,0,160,offset)
        offset+=components*4
    verify()
    tex2=0x0de1
    rgba=0x1908
    ubyte=0x1401
    framebuffer=0x8d40
    depth=0x1902
    bindFBO=gf('BindFramebuffer',None,U,U)
    frameDepth=obj('Framebuffers')
    for slot,name in enumerate(['skin.png','detail.png',None]):
        gf('ActiveTexture',None,U)(0x84c0+slot)
        img=obj('Textures')
        gf('BindTexture',None,U,U)(tex2,img)
        texImage=gf('TexImage2D',None,U,I,I,I,I,I,U,U,P)
        params={0x2801:0x2703 if name else 0x2601,0x2800:0x2601,0x2802:0x812f,0x2803:0x812f}
        if name:
            data=np.ascontiguousarray(Image.open(maps/name),np.uint8)
            assert data.shape[-1]==4
            texImage(tex2,0,0x8058,data.shape[1],data.shape[0],0,rgba,ubyte,data.ctypes.data)
            gf('GenerateMipmap',None,U)(tex2)
        else:
            texImage(tex2,0,0x81a6,1024,1024,0,depth,0x1405,None)
            params.update({0x884c:0x884e,0x884d:0x0203})
        for k,value in params.items():gf('TexParameteri',None,U,U,I)(tex2,k,value)
        verify()
    screen=0
    if os.getenv('AA','1')=='1':
        screen=obj('Framebuffers')
        bindFBO(framebuffer,screen)
        for attach,fmt in [(0x8ce0,0x8058),(0x8d00,0x81a6)]:
            rb=obj('Renderbuffers')
            gf('BindRenderbuffer',None,U,U)(0x8d41,rb)
            gf('RenderbufferStorageMultisample',None,U,I,U,I,I)(0x8d41,4,fmt,w,h)
            gf('FramebufferRenderbuffer',None,U,U,U,U)(framebuffer,attach,0x8d41,rb)
        assert gf('CheckFramebufferStatus',U,U)(framebuffer)==0x8cd5
        resolve=obj('Framebuffers')
        bindFBO(framebuffer,resolve)
        gf('ActiveTexture',None,U)(0x84c3)
        colorTex=obj('Textures')
        gf('BindTexture',None,U,U)(tex2,colorTex)
        texImage(tex2,0,0x8058,w,h,0,rgba,ubyte,None)
        gf('TexParameteri',None,U,U,I)(tex2,0x2801,0x2600)
        gf('FramebufferTexture2D',None,U,U,U,U,I)(framebuffer,0x8ce0,tex2,colorTex,0)
        assert gf('CheckFramebufferStatus',U,U)(framebuffer)==0x8cd5
    bindFBO(framebuffer,frameDepth)
    gf('FramebufferTexture2D',None,U,U,U,U,I)(framebuffer,0x8d00,tex2,img,0)
    gf('DrawBuffers',None,I,P)(1,ints(0))
    gf('ReadBuffer',None,U)(0)
    assert gf('CheckFramebufferStatus',U,U)(framebuffer)==0x8cd5
    verify()
    gf('Enable',None,U)(0x0b71)
    gf('DepthFunc',None,U)(0x0203)
    gf('BlendFunc',None,U,U)(0x0302,0x0303)
    viewport=gf('Viewport',None,I,I,I,I)
    clear=gf('Clear',None,U)
    colorMask=gf('ColorMask',None,U,U,U,U)
    depthMask=gf('DepthMask',None,U)
    draw=gf('DrawElements',None,U,I,U,P)
    def normal(v):
        return v/np.linalg.norm(v)
    def look(at,eye):
        z=normal(eye-at);x=normal(np.cross([0,1,0],z));y=np.cross(z,x)
        v=np.eye(4)
        v[:3,:3]=np.stack((x,y,z))
        v[:3,3]=-v[:3,:3]@eye
        return v
    def uniform(program,name,value):
        k=gf('GetUniformLocation',I,U,B)(program,name.encode('utf8'))
        if k<0:return
        if isinstance(value,int):gf('Uniform1i',None,I,I)(k,value)
        elif isinstance(value,float):gf('Uniform1f',None,I,F)(k,value)
        elif isinstance(value,np.ndarray) and value.shape==(4,4):
            buffer=np.ascontiguousarray(value.T,np.float32)
            gf('UniformMatrix4fv',None,I,I,U,P)(k,1,0,buffer.ctypes.data)
        else:
            n=len(value)
            gf('Uniform'+str(n)+'f',None,I,*([F]*n))(k,*value)
    def setProgram(prog,vp,opt):
        gf('UseProgram',None,U)(prog)
        uniform(prog,'vp',vp)
        uniform(prog,'channels',[opt.get(k,0) for k in ('blink','mouth','round','smile')])
        uniform(prog,'expression',[opt.get(k,0) for k in ('brow','focus')])
    print('loaded',nv,nt,'cpu seconds',round(process_time()-start,3),flush=True)
    for opt in shots:
        before=process_time()
        center=np.array(opt.get('center',[0.,67.,-11.]))
        yaw,pitch=np.radians([opt.get('yaw',14),opt.get('pitch',2)])
        dist=opt.get('distance',720)
        eye=center+dist*np.array([np.sin(yaw)*np.cos(pitch),np.sin(pitch),-np.cos(yaw)*np.cos(pitch)])
        f=1/np.tan(np.radians(opt.get('fov',26.5))*.5)
        projection=np.array([[f*h/w,0,0,0],[0,f,0,0],[0,0,-2304/2296,-18400/2296],[0,0,-1,0]])
        vp=projection@look(center,eye)
        key=normal(np.array(opt.get('key',[-.558,.672,-.693])))
        focus=np.array([0,64,-12])
        ortho=np.diag([1/171,1/171,-2/846,1])
        ortho[2,3]=-946/846
        lightVP=ortho@look(focus,focus+key*500)
        gf('Disable',None,U)(0x0be2)
        depthMask(1)
        bindFBO(framebuffer,frameDepth)
        viewport(0,0,1024,1024)
        clear(0x0100)
        setProgram(pre,lightVP,opt)
        draw(4,solid,0x1405,None)
        bindFBO(framebuffer,screen)
        viewport(0,0,w,h)
        gf('ClearColor',None,F,F,F,F)(.206,.292,.325,1.)
        clear(0x4100)
        colorMask(0,0,0,0)
        setProgram(pre,vp,opt)
        draw(4,solid,0x1405,None)
        colorMask(1,1,1,1)
        depthMask(0)
        setProgram(main,vp,opt)
        for k,val in {'lightVP':lightVP,'pigment':0,'surface':1,'shadow':2,'eye':eye,'key':key,'sunColor':opt.get('sun',[1.296,1.016,.826]),
          'gain':float(opt.get('gain',.778)),'normalScale':float(opt.get('normalScale',1.13)),'test':float(opt.get('test',0)),
          'target':opt.get('target',[.104,.035])}.items():
            uniform(main,k,val)
        draw(4,solid,0x1405,None)
        if solid<len(tri):
            gf('Enable',None,U)(0x0be2)
            draw(4,len(tri)-solid,0x1405,solid*4)
        sync()
        if os.getenv('AA','1')=='1':
            bindFBO(0x8ca9,resolve)
            bindFBO(0x8ca8,screen)
            gf('ReadBuffer',None,U)(0x8ce0)
            gf('BlitFramebuffer',None,I,I,I,I,I,I,I,I,U,U)(0,0,w,h,0,0,w,h,0x4000,0x2600)
            verify()
            bindFBO(framebuffer,resolve)
        out=np.empty((h,w,4),np.uint8)
        gf('ReadPixels',None,I,I,I,I,U,U,P)(0,0,w,h,rgba,ubyte,out.ctypes.data)
        verify()
        if np.ptp(out[:,:,0])<64 or np.ptp(out[:,:,1])<35:raise ValueError('Empty framebuffer: '+str(out[h//2,w//2]))
        if not opt['name'] or not all(c.isalnum() or c in '-._' for c in opt['name']):
            raise ValueError('Provide a filename without path components')
        name='mesa-'+opt['name']+'.png'
        Image.frombytes('RGBA',(w,h),out.tobytes(),'raw','RGBA',0,-1).save(root/'out'/name,compress_level=2)
        print(name,round(process_time()-before,3),'cpu seconds',flush=True)
if __name__=='__main__':
    import json
    frame(int(os.getenv('W','374')),int(os.getenv('H','438')),os.getenv('CAST','12'),json.loads(os.getenv('SHOTS','[{"name":"web"}]')))
