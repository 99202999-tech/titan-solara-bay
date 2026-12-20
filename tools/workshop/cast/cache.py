from pathlib import Path
import numpy as np
from head import compile_head,STYLE,STYLES
import json,hashlib
root=Path(__file__).parent
stage=root/'out' if STYLE=='12' else root/'out'/STYLE
stage.mkdir(exist_ok=True,parents=True)
def get_head():
    cache=root/'tmp'/('head-'+STYLE+'.npz')
    stamp=cache.with_suffix('.sha')
    recipe=hashlib.sha256(json.dumps(STYLES[STYLE],sort_keys=True).encode()).hexdigest()
    if not cache.exists() or not stamp.exists() or stamp.read_text()!=recipe or any((root/i).stat().st_mtime>cache.stat().st_mtime for i in ('head.py','source.py')):
        arrays=compile_head()
        np.savez(cache,*arrays)
        stamp.write_text(recipe)
    f=np.load(cache)
    return tuple(f[i] for i in f.files)
if __name__=='__main__':
    p,n,uv,tc,tri=get_head()
    v=p[:,:3]
    x,y,z=v.T
    print(len(v),len(tri),uv.min(0),uv.max(0))
    print("norm.nose",n[np.argmin(z)])
    for name,ids in [('eye',(abs(x-33)<.82)&(y>72)&(y<98)&(z<-70)),('mouth',(abs(x)<.66)&(abs(y-10)<11)&(z<-86))]:
        print(name)
        sel=np.argsort(y)
        sel=sel[ids[sel]]
        for j in sel[::max(1,len(sel)//30)]:
            print(j,v[j].round(1),n[j].round(2),tc[j].round(3),p[j,3:6].round(1),p[j,6:9].round(1))
