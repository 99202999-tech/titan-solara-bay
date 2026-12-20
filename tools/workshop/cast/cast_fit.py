"""Calibrate selected speech and eyelid landmarks on the actual mesh."""
import ctypes,subprocess
from pathlib import Path
import numpy as np
from cast_profiles import ACTORS,rgb8
root=Path(__file__).parent.resolve()

def library():
    lib=root/'tmp'/'bake.so'
    lib.parent.mkdir(exist_ok=True,parents=True)
    source=root/'bake.cpp'
    if not lib.exists() or lib.stat().st_mtime<source.stat().st_mtime:
        temp=lib.with_suffix('.tmp')
        subprocess.run(['g++','-O3','-ffast-math','-shared','-fPIC','-o',str(temp),str(source)],check=True)
        temp.replace(lib)
    b=ctypes.CDLL(str(lib))
    b.visible.restype=ctypes.c_float
    return b

def profile_skin(slot,p,tc,first,second):
    look=np.zeros(10,np.float32)
    if slot not in ACTORS:return look
    actor=ACTORS[slot]
    x,y,z=p.T
    cheeks=(np.abs(x)>23)&(np.abs(x)<53)&(y>43)&(y<73)&(z<-73)
    coords=tc[cheeks]
    assert len(coords)>20
    i,j=(np.clip(coords,0,.9999)*2048).astype(int).T
    pigment=actor.pigment
    sample=first[2047-j,i]*(1.-pigment)+second[2047-j,i]*pigment
    baseline=np.median(sample,axis=0)
    target=np.array(rgb8(actor.skin))*[1.115,1.076,1.056]+[2.2,2.4,1.6]
    # These two fair complexions have a much stronger cheek highlight than
    # the jaw samples used to match the neck. Preserve the surface texture.
    if slot=='7':target*=[.954,.857,.861]
    if slot=='5':target*=[.981,.842,.809]
    gain=np.clip(target/np.maximum(baseline,22),.58,1.55)
    age=np.clip((actor.age-25)/33.,0,1.08)
    makeup={'11':.93,'14':.79,'10':.75,'6':.29}.get(slot,.0)
    spot={'11':(41.,48.,.45),'14':(-36.8,43.7,.92),'6':(-27.,35.,.29),
          '10':(41.,37.,.46),'7':(-48.,54.,.61),'5':(42.,35.,1.62),'8':(38.,64.,.27)}[slot]
    look[:]=np.array([age,pigment,actor.lip,makeup,*gain,*spot],np.float32)
    print('Cast shader',slot,'sampled mean',baseline.round(1),'gain',gain.round(3),flush=True)
    return look

def fit(slot,mesh,make_normals):
    # The actuator's jaw and lid excursion vary with orbital opening and
    # facial proportions. A small depth rasterization supplies a direct fit.
    if slot not in ACTORS:return
    b=library()
    v=np.ascontiguousarray(np.concatenate([a for a,t in mesh.parts]),np.float32)
    index=np.ascontiguousarray(np.concatenate([t for a,t in mesh.parts]),np.int32)
    def visible(offset,weight):
        return b.visible(len(v),len(index),ctypes.c_void_p(v.ctypes.data),
                         ctypes.c_void_p(index.ctypes.data),offset,ctypes.c_float(weight))
    def solve(offset,sign,threshold,left,right):
        # Determine the earliest plausible closure. Avoid folding the moving
        # lip further into the face once the visible seam has disappeared.
        best=right
        if visible(offset,left*sign)<=threshold:return left
        if visible(offset,right*sign)>threshold:
            options=np.linspace(left,right,13)
            return min(options,key=lambda k:visible(offset,k*sign))
        for _ in range(8):
            mid=(left+right)*.5
            if visible(offset,mid*sign)<=threshold:
                best=mid;right=mid
            else:left=mid
        return best
    blink=solve(16,1,.125,.73,1.34)+.017
    closer=solve(19,-1,.4375,-.034,.163)+.009
    print('Cast actuators',slot,'blink',round(blink,5),'jaw trim',round(closer,5),
      'residual eye and lip area mm^2',visible(16,blink),visible(19,-closer),flush=True)
    for a,tri in mesh.parts:
        kind=int(a[0,11])
        if kind not in (0,3,4):continue
        old=a[:,:3].copy()
        a[:,16:19]*=blink
        a[:,:3]-=a[:,19:22]*closer
        if kind!=0:continue
        p=a[:,:3]
        mask=(np.abs(p[:,0])<53)[:,None]
        now=make_normals(p,tri)
        q=a[:,3:6]+(now-make_normals(old,tri))*mask
        a[:,3:6]=q/np.maximum(.00001,np.linalg.norm(q,axis=1,keepdims=True))
        for start,end in ((16,34),(19,37)):
            a[:,end:end+3]=(make_normals(p+a[:,start:start+3],tri)-now)*mask

