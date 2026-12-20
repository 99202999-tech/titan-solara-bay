"""One-off comparison of 1024 × 2048 pigment and detail atlases."""
import io,os,time
from pathlib import Path
import numpy as np
from PIL import Image
import bake
base=Path(__file__).parent.resolve()
slot=os.getenv('CAST','12')
target=base/'tmp'/'atlas-study'/slot
target.mkdir(parents=True,exist_ok=True)
bake.stage=target
limit=2_730_000
if not (target/'detail.png').exists():bake.bake(1024)
for name in ('skin','detail'):
    src=target/(name+'.png')
    raw=target/(name+'-full.png')
    if not raw.exists():raw.write_bytes(src.read_bytes())
    original=np.asarray(Image.open(raw),dtype=np.int16)
    steps=[(1,1,1,1),(1,1,2,2),(2,1,2,2),(2,2,2,2),(2,2,2,4),(2,2,4,4)]
    for step in steps:
        q=np.array(step,dtype=np.int16)
        data=np.minimum(((original+q//2)//q)*q,255).astype(np.uint8)
        f=io.BytesIO()
        Image.fromarray(data).save(f,format='PNG',compress_level=6)
        b=f.getvalue()
        error=np.abs(data-original)
        peak=error.max((0,1));mean=np.mean(error,(0,1)).round(3)
        print(name,step,len(b),'peak',peak,'mean',mean,flush=True)
        if len(b)<=limit:
            src.write_bytes(b)
            break
    else:raise ValueError('File exceeds the deployment budget')

