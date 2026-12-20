"""Bake only the head's UV islands into two positive-alpha RGBA PNGs."""
from cache import get_head,root,stage,STYLE
import numpy as np
from PIL import Image
import ctypes,sys,time,subprocess
def bake(w=1024):
    begin=time.monotonic()
    h=2*w
    lib=root/'tmp/bake.so'
    if not lib.exists() or lib.stat().st_mtime<(root/'bake.cpp').stat().st_mtime:
        subprocess.run(['g++','-O3','-ffast-math','-shared','-fPIC','-o',str(lib),str(root/'bake.cpp')],check=True)
    b=ctypes.CDLL(str(lib))
    def call(op,*args):
        op(*[a.ctypes.data_as(ctypes.c_void_p) if isinstance(a,np.ndarray) else a for a in args])
    p,n,uv,sample,tri=get_head()
    v,n,uv,sample=[np.ascontiguousarray(m,np.float32) for m in (p[:,:3],n,uv,sample)]
    tri=np.ascontiguousarray(tri,np.int32)
    ao=np.zeros(len(v),np.float32)
    call(b.ambient,len(v),len(tri),v,n,tri,ao)
    print('AO',len(v),len(tri), np.percentile(ao,[0,20,50,80,100]).round(3),round(time.monotonic()-begin,3),flush=True)
    def asset(name):
        sex='female' if STYLE=='9' else 'male'
        age='old' if STYLE=='12' else 'young'
        s=root/'refs/system'/f'{age}_{name}skinned_{sex}_diffuse.png'
        source=Image.open(s)
        assert source.size==(2048,2048)
        return np.ascontiguousarray(source.convert('RGB'),np.uint8)
    fair,dark=asset('light'),asset('dark')
    albedo=np.empty((h,w,4),np.uint8)
    details=np.empty((h,w,4),np.uint8)
    call(b.atlas,w,h,len(v),len(tri),v,n,uv,sample,tri,ao,fair,dark,albedo,details,int(STYLE))
    print('Baked',w,h,round(time.monotonic()-begin,3),flush=True)
    for name,pix in [('skin',albedo),('detail',details)]:
        path=stage/(name+'.png')
        Image.fromarray(pix).save(path,compress_level=2)
        print(name,path.stat().st_size,'min alpha',pix[:,:,3].min(),flush=True)
    for anchor in ([0,40,-112],[35,54,-91],[37,112,-95],[0,10,-102],[32,86,-95],[80,85,5],[2,143,-80],[-50,31,-81]):
        j=np.argmin(np.sum((v-anchor)**2,axis=1))
        x,y=np.int32(uv[j]*[w,h])
        print(anchor,v[j].round(1),[x,y],albedo[y,x],details[y,x])
    print("Elapsed seconds",round(time.monotonic()-begin,3))
if __name__=='__main__':bake(*(int(a) for a in sys.argv[1:]))
