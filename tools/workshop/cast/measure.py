"""Landmark survey for a new actor before sculpting and fitting in Blender."""
import numpy as np,sys,json
import head,cache
from cast_profiles import ACTORS
for slot in list(sys.argv[1:]) or ACTORS:
    head.STYLE=cache.STYLE=slot
    p,n,uv,sample,tri=cache.get_head()
    v=p[:,:3]
    x,y,z=v.T
    a=np.abs(x)
    seam=(a<.84)&(y>0)&(y<34)&(z<-88)
    lower=seam&(n[:,1]>.6)&(p[:,7]<-13)
    upper=seam&(n[:,1]<-.6)&(p[:,7]>-3.)
    def pos(mask):
        if not mask.any():return -1
        return np.argmin(np.where(mask,z,999.))
    mouth=np.array([pos(lower),pos(upper)])
    orbit=(np.abs(a-32.5)<.97)&(z<-80)&(y>68)&(y<96)
    lower_lid=orbit&(n[:,1]>.72)&(y<84)
    upper_lid=orbit&(n[:,1]<-.72)&(y>83)
    lids=np.array([pos(lower_lid),pos(upper_lid)])
    print(slot,'mouth y,z',np.round(np.column_stack((y[mouth],z[mouth],p[mouth,7])),1).tolist(),
        'depth',round(float(z[seam].min()),1),'eye y,z',np.round(np.column_stack((y[lids],z[lids],p[lids,4])),1).tolist(),
        'extents',v.max(0).round(1).tolist(),flush=True)

