"""Bake only the head's UV islands into two positive-alpha RGBA PNGs."""
from cache import get_head,root,stage,STYLE
import numpy as np
from PIL import Image
from cast_fit import library,profile_skin
from cast_profiles import ACTORS,FEMALE,rgb8
import ctypes,sys,time,subprocess
def contact(v,n,uv,tri,base,detail):
    """Apply the shared root mask once, after the skin pass."""
    if STYLE not in ACTORS:return
    from groom import soft_roots
    actor=ACTORS[STYLE]
    h,w,_=base.shape
    assert base.shape==detail.shape and base.dtype==detail.dtype==np.uint8
    assert base.flags.c_contiguous and detail.flags.c_contiguous
    # Keep writable buffers and the inputs alive for the entire C call.
    p=np.ascontiguousarray(v[:,:3],np.float32)
    tc=np.ascontiguousarray(uv,np.float32)
    faces=np.ascontiguousarray(tri,np.int32)
    cover=soft_roots(p,n,tc)
    dye=np.array([rgb8(actor.hair),rgb8(actor.hair)],np.float32)
    if actor.cut=='ash':dye[0]*=.552
    if actor.cut=='grey':dye[0]*=.736
    assert cover.shape==(len(v),4) and np.isfinite(cover).all()
    buffers=[p,tc,faces,cover,dye,base,detail]
    library().roots(w,h,len(p),len(faces),*[ctypes.c_void_p(a.ctypes.data) for a in buffers])

def bake(w=1024):
    begin=time.monotonic()
    h=2*w
    b=library()
    def call(op,*args):
        op(*[a.ctypes.data_as(ctypes.c_void_p) if isinstance(a,np.ndarray) else a for a in args])
    p,n,uv,sample,tri=get_head()
    v,n,uv,sample=[np.ascontiguousarray(m,np.float32) for m in (p[:,:3],n,uv,sample)]
    tri=np.ascontiguousarray(tri,np.int32)
    ao=np.zeros(len(v),np.float32)
    call(b.ambient,len(v),len(tri),v,n,tri,ao)
    print('AO',len(v),len(tri), np.percentile(ao,[0,20,50,80,100]).round(3),round(time.monotonic()-begin,3),flush=True)
    def asset(name):
        sex='female' if STYLE in FEMALE else 'male'
        def load(age):
            s=root/'refs/system'/f'{age}_{name}skinned_{sex}_diffuse.png'
            with Image.open(s) as source:
                assert source.size==(2048,2048)
                return source.convert('RGB')
        fraction=np.clip((ACTORS[STYLE].age-31)/25.,0.,1.) if STYLE in ACTORS else float(STYLE=='12')
        surface=load('young') if fraction==0 else load('old') if fraction==1 else Image.blend(load('young'),load('old'),fraction)
        return np.ascontiguousarray(surface,np.uint8)
    fair,dark=asset('light'),asset('dark')
    albedo=np.empty((h,w,4),np.uint8)
    details=np.empty((h,w,4),np.uint8)
    look=profile_skin(STYLE,v,sample,fair,dark)
    call(b.atlas,w,h,len(v),len(tri),v,n,uv,sample,tri,ao,fair,dark,albedo,details,int(STYLE),look)
    contact(v,n,uv,tri,albedo,details)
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
