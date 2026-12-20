"""TFC1. Encode the staged mesh without the temporary stand-in wardrobe."""
from pathlib import Path
import numpy as np, struct, gzip, shutil, sys, os, time
root=Path(__file__).parent
def read(path):
    with path.open('rb') as f:
        nv,nt=np.fromfile(f,dtype='<u4',count=2)
        v=np.fromfile(f,dtype='<f4',count=40*nv).reshape(nv,40)
        t=np.fromfile(f,dtype='<u4').reshape(-1,3)
    assert len(t)==nt
    t=t[v[t[:,0],11]!=6]
    keep,indices=np.unique(t,return_inverse=True)
    a=np.ascontiguousarray(v[keep],np.float32)
    a[a[:,11]!=0,6:8]=0
    return a,indices.ravel().astype(np.uint32)
def chunk(v,idx):
    # Units per integer are extent/127 for each of the 24 channels.
    # Position is signed Q8.7 in millimetres. UV is unsigned normalized.
    assert np.abs(v[:,:3]).max()<255.99 and np.all(np.isfinite(v))
    scales=np.maximum(np.max(np.abs(v[:,16:]),axis=0),.005)/127
    transparent=(v[idx,11]==7)
    solid=int(np.sum(~transparent))
    assert np.all(~transparent[:solid]) and np.all(transparent[solid:])
    header=struct.pack('<4sIII',b'TFC1',len(v),len(idx),solid)+scales.astype('<f4').tobytes()
    assert len(header)==112
    extra=v[:,12:16].copy()
    extra[v[:,11]==3,1]/=8
    assert np.max(np.abs(extra))<1.005
    def push(x,typ,mult=1):
        return np.rint(x.T*mult).astype(typ).tobytes()
    vertices=b''.join([
        push(v[:,:3],'<i2',128),push(v[:,6:8],'<u2',65535),
        push(np.clip(v[:,3:6],-1,1),'i1',127),
        push(np.clip(v[:,8:11],0,1),'u1',255),
        push(v[:,11],'u1'),push(extra,'i1',127),push(v[:,16:]/scales,'i1')])
    assert len(vertices)==45*len(v)
    # Triangle strips and reused vertices become repeated short differences.
    diffs=np.diff(idx.astype(np.int32),prepend=0).astype('<i4')
    return header+vertices+bytes((-len(vertices))%4)+diffs.tobytes()
def pack(style='12',stage=None):
    stage=Path(stage) if stage else root/'out'
    base=root/'studio' if os.environ.get('STUDIO')=='1' else root
    dst=base/'public'/'cast'/style
    dst.mkdir(exist_ok=True,parents=True)
    v,idx=read(stage/'head.bin')
    src=chunk(v,idx)
    data=gzip.compress(src,compresslevel=5,mtime=0)
    print(f'{style} {len(v)} vertices {len(idx)//3} triangles, {len(src)} bytes packed, {len(data)} bytes gzipped',flush=True)
    assert len(data)<=2_730_000
    for name in ['detail.png','skin.png']:
        assert (stage/name).stat().st_size<=2_730_000
        shutil.copyfile(stage/name,dst/name)
    tmp=dst/'head.tmp'
    tmp.write_bytes(data)
    tmp.replace(dst/'face.bin')
if __name__=='__main__':pack(*sys.argv[1:])
