"""Measure the open lower neck rim relative to the costume's moving throat."""
import numpy as np
from pathlib import Path
from blender_neck import sculpt,throat
from argparse import ArgumentParser
ap=ArgumentParser()
ap.add_argument('--predict',action='store_true')
ap.add_argument('ids',nargs='*',default=['12','0'])
args=ap.parse_args()
root=Path(__file__).parent
for style in args.ids:
    stage=(root/'out' if style=='12' else root/'out'/style) if args.predict else root/'studio'/style
    with open(stage/'head.bin','rb') as f:
        nv,nt=np.fromfile(f,'<u4',2)
        v=np.fromfile(f,'<f4',int(nv)*40).reshape(-1,40)
        t=np.fromfile(f,'<u4',int(nt)*3).reshape(-1,3)
    skin=v[:,11]==0
    t=t[skin[t[:,0]]]
    pt=v[:,:3].copy()
    if args.predict:
        src=v[skin].copy()
        pt[skin]=sculpt(style,pt[skin],src,0)
        v[skin]=src
    p,ix=np.unique(pt,axis=0,return_inverse=True)
    t=ix.reshape(-1)[t]
    edges,n=np.unique(np.sort(np.stack((t,np.roll(t,1,1)),2).reshape(-1,2),1),axis=0,return_counts=True)
    rid=np.unique(edges[n==1])
    b=p[rid]; b=b[b[:,1]<0]
    def clearance(points):
        x,y,z=points.T
        rx,rz,mid=throat(style,y)
        rho=np.sqrt((x/rx)**2+((z-mid)/rz)**2)
        return (1.-rho)*np.minimum(rx,rz)
    print(style,'rim',len(b),b.min(0).round(2),b.max(0).round(2),'clearance (mm)',np.percentile(clearance(b),[0,50,100]).round(2),flush=True)
    assert np.min(clearance(b))>8.
    # Intentional stress range around the head pivot. This checks geometric
    # clearance at overlap, not material appearance or the live costume rig.
    pressure=[]
    for yaw in [-.27,0.,.27]:
        for pitch in [-.115,0.,.115]:
            cy,sy=np.cos(yaw),np.sin(yaw)
            cp,sp=np.cos(pitch),np.sin(pitch)
            Ry=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
            Rx=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])
            pressure.append(np.min(clearance(b@(Ry@Rx).T)))
    print('Minimum stress clearance (mm) over 9 yaw/pitch pairs',round(min(pressure),3),flush=True)
    assert min(pressure)>0
    waist=skin&(v[:,1]<-12)&(v[:,1]>-46)
    distance=clearance(pt[waist])
    weights=v[waist,13][np.abs(distance)<1.9]
    print('Blend fraction along shared surface',np.percentile(weights,[0,20,50,80,100]).round(3),flush=True)
    assert np.median(weights)>.78
    a,b=p[edges[:,0]],p[edges[:,1]]
    for y in range(6,-55,-6):
        keep=(a[:,1]-y)*(b[:,1]-y)<=0
        pp=a[keep];qq=b[keep]; q=pp+(qq-pp)*((y-pp[:,1])/(qq[:,1]-pp[:,1]+1.e-10))[:,None]
        if not len(q):continue
        x,h,z=q.T
        print('%4d %5.1f %7.1f %7.1f'%(y,max(abs(x)),min(z),max(z)))

