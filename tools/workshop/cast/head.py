"""TITAN, rigged head study. Geometry uses millimetres and -Z forward."""
import numpy as np, os
STYLE=os.environ.get("CAST","12")
from source import model,shape,coordinates,indices,delta
EX='expression/units/caucasian/'
RAFA={
 'macrodetails/caucasian-male-young':.287,
 'macrodetails/caucasian-male-old':.58,
 'macrodetails/african-male-old':.133,
 'head/head-age-incr':.155,
 'head/head-square':.193,
 'chin/chin-width-incr':.28,
 'chin/chin-prominent-incr':.133,
 'nose/nose-curve-convex':.208,
 'nose/nose-nostrils-width-incr':.15,
 'nose/nose-hump-incr':.102,
 'eyes/l-eye-bag-incr':.268,
 'eyes/r-eye-bag-incr':.246,
 'cheek/r-cheek-bones-incr':.161,
 'cheek/l-cheek-bones-incr':.215,
 'mouth/mouth-laugh-lines-in':.15,
 'mouth/mouth-scale-horiz-incr':.072,
 'asym/asym-jaw-1-l':.081,
 'asym/asym-nose-1-l':.19,
 'asym/asym-mouth-2-r':.118,
 EX+'mouth-corner-puller':.042,
 EX+'eyebrows-right-up':.093
}
KAI={
 'macrodetails/caucasian-male-young':.725,
 'macrodetails/african-male-young':.145,
 'macrodetails/asian-male-young':.13,
 'head/head-rectangular':.162,
 'chin/chin-width-incr':.112,
 'chin/chin-height-incr':.092,
 'chin/chin-prominent-incr':.065,
 'nose/nose-curve-convex':.077,
 'nose/nose-width3-incr':.131,
 'nose/nose-nostrils-width-incr':.106,
 'eyes/l-eye-height2-incr':.075,
 'eyes/r-eye-height2-incr':.089,
 'eyebrows/eyebrows-angle-up':.086,
 'cheek/r-cheek-bones-incr':.143,
 'cheek/l-cheek-bones-incr':.11,
 'mouth/mouth-scale-horiz-incr':.041,
 'mouth/mouth-lowerlip-volume-incr':.121,
 'mouth/mouth-upperlip-volume-incr':.065,
 'asym/asym-jaw-1-l':.081,
 'asym/asym-nose-1-l':.116,
 'asym/asym-mouth-2-r':.147,
 EX+'mouth-corner-puller':.072,
 EX+'eyebrows-right-up':.031
}
MIRA={
 'macrodetails/caucasian-female-young':.672,
 'macrodetails/african-female-young':.204,
 'macrodetails/asian-female-young':.124,
 'head/head-oval':.18,
 'chin/chin-height-decr':.048,
 'chin/chin-width-decr':.115,
 'chin/chin-prominent-incr':.092,
 'nose/nose-curve-concave':.102,
 'nose/nose-width3-decr':.067,
 'eyes/l-eye-height2-incr':.119,
 'eyes/r-eye-height2-incr':.106,
 'eyebrows/eyebrows-angle-up':.104,
 'cheek/r-cheek-bones-incr':.138,
 'cheek/l-cheek-bones-incr':.183,
 'mouth/mouth-scale-horiz-incr':.057,
 'mouth/mouth-cupidsbow-incr':.094,
 'mouth/mouth-lowerlip-volume-incr':.109,
 'mouth/mouth-upperlip-volume-incr':.139,
 'asym/asym-jaw-1-l':.059,
 'asym/asym-nose-1-l':.122,
 'asym/asym-mouth-2-r':.116,
 EX+'mouth-corner-puller':.073,
 EX+'eyebrows-right-up':.067
}
from cast_profiles import anatomy
STYLES={'0':KAI,'9':MIRA,'12':RAFA,**anatomy()}
MORPHS=[
 ('blink', [('eye-left-closure',1),('eye-right-closure',1)]),
 ('talk', [('mouth-open',1),('mouth-elevation',.072)]),
 ('round', [('mouth-pursing',.966)]),
 ('smile', [('mouth-corner-puller',.626),('mouth-elevation',.157)]),
 ('brow', [('eyebrows-left-inner-up',.448),('eyebrows-right-inner-up',.261),
           ('eyebrows-left-up',.327),('eyebrows-right-up',.172)]),
 ('focus',[('eyebrows-left-down',.62),('eyebrows-right-down',.665)])]
def smooth(a,b,t):
    f=np.clip((t-a)/(b-a),0,1)
    return (3-2*f)*f*f

def contours(raw,faces):
    p=coordinates(raw,faces)
    x,y,z=p.T
    # Fit the stylized rig's pivot and the centre of its shirt opening.
    sc=smooth(-13,-72,y)
    chin=smooth(-38,-94,z)
    q=np.stack((x*(1+.012*smooth(-9,33,y)),84.15+(y-84.2)*.94,.907*z-.68),-1)
    # The upper neck turns with the head. Converge smoothly inside the shirt.
    q[:,0]=q[:,0]*(1-.505*sc**2)
    q[:,2]=q[:,2]*(1-.255*sc)+2*sc
    return q

def base():
    raw,uv,faces=model()
    actor=shape(raw,STYLES[STYLE])
    v=contours(actor,faces)
    controls=[v]
    for name,pairs in MORPHS:
        morph=shape(actor,{EX+k:w for k,w in pairs})
        controls.append(contours(morph,faces)-v)
    attrs=np.column_stack(controls)
    quads=np.asarray(faces['body'])
    sel=quads[v[quads[:,:,0],1].mean(1)>-56]
    vids,local=np.unique(sel[:,:,0],return_inverse=True)
    fi=local.reshape(-1,4)
    ui=sel[:,:,1]
    return v,attrs,uv,faces,vids,fi,ui

def atlas(uv):
    u,v=uv.T
    head=(u>.635)&(v>.142)
    mouth=(u>.635)&~head
    neck=(u>.22)&(u<.55)
    socket=~(neck|head|mouth)
    out=np.zeros_like(uv)
    out[head]=(uv[head]-[.639,.143])*[2.795,1.3]+[.0005,.116]
    out[mouth]=(uv[mouth]-[.755,.01])*[2.708,.78]+[.51,.01]
    out[neck]=(uv[neck]-[.246,.88])*[1.23,.91]+[.005,.01]
    out[socket]=(uv[socket]-[.01,.54])*[1.17,1.0]+[.34,.01]
    return out

def unique_edges(quads):
    e=np.stack((quads,np.roll(quads,-1,axis=1)),-1).reshape(-1,2)
    ordered=np.sort(e,axis=1)
    edges,eid,ecount=np.unique(ordered,axis=0,return_inverse=True,return_counts=True)
    return edges,eid.reshape(-1,4),ecount

def sumrows(attr,labels,n):
    out=np.zeros((n,attr.shape[1]),attr.dtype)
    np.add.at(out,labels,attr)
    return out

def refine(attr,quads,mode='position'):
    # Catmull-Clark on manifold quad islands. Shared normal indices are split
    # at image seams only after geometric subdivision and shading.
    nv=len(attr)
    edges,eid,ecount=unique_edges(quads)
    ne=len(edges)
    face=attr[quads].mean(1)
    middle=attr[edges].mean(1)
    if mode=='uv':
        vert=attr
        edge=middle
    else:
        ef=sumrows(np.repeat(face,4,0),eid.ravel(),ne)
        edge=(2*middle+ef)*.25
        boundary=ecount==1
        edge[boundary]=middle[boundary]
        vf=sumrows(np.repeat(face,4,0),quads.ravel(),nv)
        ve=sumrows(np.repeat(middle,2,0),edges.ravel(),nv)
        degree=np.maximum(np.bincount(quads.ravel(),minlength=nv),1)[:,None]
        vert=((vf+2*ve)/degree+(degree-3)*attr)/degree
        sides=edges[boundary]
        outer=np.unique(sides)
        vert[outer]=attr[outer]*.75+sumrows(attr[sides[:,::-1]].reshape(-1,attr.shape[1]),sides.ravel(),nv)[outer]*.125
    kids=np.stack((quads,nv+eid,np.repeat((nv+ne+np.arange(len(quads)))[:,None],4,1),
        nv+np.roll(eid,1,1)),-1).reshape(-1,4)
    return np.concatenate((vert,edge,face)),kids

def normal(p,fi):
    a=p[fi]
    fn=np.cross(a[:,2]-a[:,0],a[:,3]-a[:,1])
    n=sumrows(np.repeat(fn,4,0),fi.ravel(),len(p))
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)

def compile_head(lod=1):
    v,attrs,uv,groups,vids,fi,ui=base()
    p=attrs[vids]
    uids,i=np.unique(ui,return_inverse=True)
    ui=i.reshape(-1,4)
    tc=uv[uids]
    for _ in range(lod):
        p,fi=refine(p,fi)
        tc,ui=refine(tc,ui,'uv')
    t=atlas(tc)
    assert t.min()>=0 and t.max()<=1, (t.min(0),t.max(0))
    n=normal(p[:,:3],fi)
    pairs,idx=np.unique(np.stack((fi.ravel(),ui.ravel()),-1),axis=0,return_inverse=True)
    verts,tverts=pairs.T
    quads=idx.reshape(-1,4)
    triangles=quads[:,[0,1,2,2,3,0]].reshape(-1,3)
    return p[verts],n[verts],t[tverts],tc[tverts],triangles

def study():
    v,attrs,uv,groups,vids,fi,ui=base()
    coords=uv[ui]
    centroids=coords.mean(1)
    p=attrs[vids,:3]
    print('Bounds',p.min(0),p.max(0))
    print('Islands',coords.min((0,1)),coords.max((0,1)))
    for part,selection in [('socket',centroids[:,0]<.08),('mouth',centroids[:,1]<.146),('neck',centroids[:,1]>.84)]:
        e,ei,count=unique_edges(fi[selection])
        seam=np.unique(e[count==1])
        ids=vids[seam]
        points=v[ids]
        print(part,len(seam),'seam',points.min(0),points.max(0))
        if part=='socket':
            mat=np.column_stack((2*points,np.ones(len(seam))))
            center=np.linalg.lstsq(mat,np.sum(points**2,1),rcond=None)[0][:3]
            print('LS globe',center,np.linalg.norm(points-center,axis=1).mean())
        if part!='neck':
            offset=attrs[ids,3:6] if part=='socket' else attrs[ids,6:9]
            for i,j in enumerate(ids):
                if part=='mouth' and points[i][0]<-.1: continue
                print(j,points[i].round(2),offset[i].round(2), (points[i]+offset[i]).round(2))
    for group in ('joint-r-eye','joint-l-eye','helper-r-eye','helper-upper-teeth','helper-lower-teeth','helper-tongue'):
        ids=indices(groups[group])
        p=attrs[ids,:3]
        print(group, p.min(0).round(2),p.max(0).round(2),p.mean(0).round(2),attrs[ids,6:9].mean(0).round(2))
    for j in range(len(MORPHS)):
        delta=attrs[vids,3+3*j:6+3*j]
        print(MORPHS[j][0],np.sum(np.linalg.norm(delta,axis=1)>.05),delta.min(0).round(2),delta.max(0).round(2))
if __name__=='__main__':study()
