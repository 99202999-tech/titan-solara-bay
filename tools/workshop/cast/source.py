"""Read the CC0 MPFB hm08 data. Only the head and neck are used."""
from pathlib import Path
from collections import defaultdict
import gzip, numpy as np

ROOT=Path(__file__).resolve().parent
DATA=ROOT/'refs/mpfb'
def model():
    v,vt,faces=[],[],defaultdict(list)
    group=''
    for line in (DATA/'3dobjs/base.obj').read_text().splitlines():
        if line.startswith('g '): group=line.split()[1]
        elif line.startswith('v '): v.append([float(c) for c in line.split()[1:]])
        elif line.startswith('vt '): vt.append([float(c) for c in line.split()[1:3]])
        elif line.startswith('f '):
            face=[tuple(int(c)-1 for c in p.split('/')[:2]) for p in line.split()[1:]]
            faces[group].append(face)
    return np.array(v),np.array(vt),faces

def delta(file):
    with gzip.open(DATA/f'targets/{file}.target.gz','rt') as stream:
        return np.loadtxt(stream).reshape(-1,4)

def indices(faces):
    return np.unique([f[0] for face in faces for f in face])

def shape(v,weights):
    result=v.copy()
    for name,weight in weights.items():
        g=delta(name)
        result[g[:,0].astype(int)]+=g[:,1:]*weight
    return result

def landmarks(v,faces):
    return {k:v[indices(f)].mean(0) for k,f in faces.items() if k.startswith('joint-')}

def coordinates(v,faces):
    marks=landmarks(v,faces)
    l,r=marks['joint-l-eye'],marks['joint-r-eye']
    midpoint=(l+r)/2
    scale=64.7/np.linalg.norm(r-l)
    return (v-midpoint)*np.array([-scale,scale,-scale])+np.array([0,84.2,-85.7])

DEFAULT={
 'macrodetails/caucasian-male-young':.287,
 'macrodetails/caucasian-male-old':.713,
 'head/head-age-incr':.145
}
def source(weights=DEFAULT):
    v,uv,faces=model()
    v=coordinates(shape(v,weights),faces)
    return v,uv,faces

if __name__=='__main__':
    v,uv,faces=source()
    print('Geometry in mm. +Y up, -Z forward.')
    faceids=indices(faces['body'])
    sel=faceids[v[faceids,1]>-119]
    print('Head', len(sel),len(faces['body']),v[sel].min(0),v[sel].max(0))
    for group in ('joint-head','joint-head-2','joint-neck','joint-jaw','joint-mouth','joint-l-eye','joint-r-eye',
        'helper-l-eye','helper-upper-teeth','helper-lower-teeth','helper-tongue'):
        ids=indices(faces[group])
        p=v[ids]
        print(group, len(ids), np.round(p.mean(0),1), np.round(p.ptp(0) if hasattr(p,'ptp') else np.ptp(p,0),1))
    for h in range(-120,225,12):
        ids=sel[np.abs(v[sel,1]-h)<6.01]
        if len(ids):
            p=v[ids]
            print(h,len(p),round(p[:,0].max(),1),round(p[:,2].min(),1),round(p[:,2].max(),1))
