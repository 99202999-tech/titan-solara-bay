"""Offline mesh compiler for the animated browser portrait."""
from pathlib import Path
import numpy as np, struct
from cache import get_head,root,stage,STYLE
from head import sumrows
from cast_profiles import ACTORS,rgb8
actor=ACTORS.get(STYLE)
SKIN,EYE,FIBER,ENAMEL,GUM,METAL,CLOTH,GLASS,HAIR,TEAR=range(10)
PI=np.pi
def normalized(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1.e-10)
def sn(v,e):return np.sign(v)*np.abs(v)**e
def make_normals(positions,tri):
    a=positions[tri]
    n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0])
    q=sumrows(np.repeat(n,3,axis=0),tri.ravel(),len(positions))
    return normalized(q)
def triangle_grid(rows,columns,wrap=True):
    ids=np.arange(rows*columns).reshape(rows,columns)
    a=ids[:-1]
    b=np.roll(a,-1,1)
    if not wrap:a=a[:,:-1];b=b[:,:-1]
    return np.stack((a,b,b+columns,b+columns,a+columns,a),axis=2).reshape(-1,3)
def pose(r=0):
    c=np.cos(r);s=np.sin(r)
    return np.array([[c,0,s],[0,1,0],[-s,0,c]])
class Mesh:
    def __init__(self):
        self.parts=[];self.count=0
    def add(self,p,n,tri,kind,tint=(255,255,255),uv=(0,0),extra=(0,0,0,0),deltas=None,changes=None):
        data=np.zeros((len(p),40),np.float32)
        data[:,:3]=p
        data[:,3:6]=n
        data[:,6:8]=uv
        data[:,8:11]=np.array(tint)/255.
        data[:,11]=kind
        data[:,12:16]=extra
        if deltas is not None:data[:,16:34]=deltas
        if changes is not None:data[:,34:40]=changes
        self.parts.append((data,np.asarray(tri,np.uint32)+self.count))
        self.count+=len(p)
        return data
    def bulb(self,center,radii,kind,tint=(255,255,255),sides=20,bands=12,exponent=1.,angle=0,extra=(0,0,0,0),motion=None):
        t=np.repeat(np.linspace(-PI/2+.0001,PI/2-.0001,bands+1),sides)
        u=np.tile(np.arange(sides)*2*PI/sides,bands+1)
        p0=np.column_stack((np.sin(u)*np.cos(t),np.sin(t),-np.cos(u)*np.cos(t)))
        mat=pose(angle).T
        p=center+(sn(p0,exponent)*radii)@mat
        n=normalized((sn(p0,2-exponent)/radii)@mat)
        tri=triangle_grid(bands+1,sides)[:,::-1]
        a=self.add(p,n,tri,kind,tint,np.column_stack((u,t)),extra)
        if motion is not None:motion(a)
        return a
    def save(self,path):
        data=np.concatenate([m for m,t in self.parts])
        tri=np.concatenate([t for m,t in self.parts])
        assert tri.max()<len(data) and tri.min()>=0 and np.all(np.isfinite(data))
        temp=path.with_suffix('.tmp')
        with temp.open('wb') as out:
            out.write(struct.pack('<II',len(data),len(tri)))
            out.write(data.astype('<f4').tobytes())
            out.write(tri.astype('<u4').tobytes())
        temp.replace(path)
        print(path.name,len(data),'vertices',len(tri),'triangles',path.stat().st_size,'bytes',flush=True)
def add_face(m,p,n,uv,sample,tri):
    q=p[:,0:3].copy()
    d=p[:,3:].copy()
    d[:,0:3]*=actor.blink if actor else .966 if STYLE=='9' else .883 if STYLE=='0' else .804 # the MPFB closure target overshoots a mature orbital opening
    d[:,3:6]*=actor.jaw if actor else .407 if STYLE=='9' else .465
    d[:,6:9]*=.426
    # Close the resting seam between the lips. Keep the fully open endpoint.
    seal=actor.seal if actor else .188 if STYLE=='9' else .067
    q-=seal*d[:,3:6]
    d[:,3:6]*=1.+seal
    # Preserve the eyelid's outward rotation around the globe, including on closure.
    n0=make_normals(q,tri)
    near=np.abs(q[:,0])<52
    def delta(j):
        rotated=make_normals(q+d[:,j:j+3],tri)
        return (rotated-n0)*near[:,None]
    return m.add(q,n,tri,SKIN,uv=uv,deltas=d,changes=np.column_stack((delta(0),delta(3))))
def eye(m,sign):
    c=np.array([32.765*sign,actor.eye_y if actor else 82.79 if STYLE=='9' else 82.64 if STYLE=='0' else 81.33,-78.38])
    r=[16.18,14.44,15.23]
    if actor:
        tint=np.array(rgb8(actor.iris))/np.array([116.,106.,82.])
        tint*=255./tint.max()
    else:tint=(139,183,255) if STYLE=='9' else (255,203,173) if STYLE=='0' else (255,255,255)
    a=m.bulb(c,r,EYE,tint=tint,sides=44,bands=30)
    a[:,12:15]=(a[:,:3]-c)/r
    a[:,15]=sign
def jaw(a):
    p=a[:,:3]
    x,y,z=p.T
    a[:,19]=-x*.017
    a[:,20]=-.125*(9-y)+.149*(z+6)
    a[:,21]=.118*(63-y)+.004*(x*x)/4
    a[:,:3]-=.067*a[:,19:22]
    a[:,19:22]*=1.067
def mouth(m):
    # Individually rounded incisors, canines and premolars follow a shallow arcade.
    for sign in (-1,1):
        for row in (1,-1):
            top=row==1
            arc=0.
            for j,width in enumerate(([8.22,6.35,6.22,5.62,5.02] if top else [5.82,5.44,5.75,5.22,4.92])):
                x=(arc+width*.5)*sign
                a=np.arcsin(x/31.5)
                h=(10.96 if top else 9.83)+(.57 if j==2 else -.55 if j==1 else 0)
                c=[x,(7.98 if top else 6.56)+h*.495*row+(.21 if sign==1 and j==1 else 0),
                    (-90.23 if top else -87.49)+(1-np.cos(a))*28]
                tooth=m.bulb(c,[width*.504,h*.54,2.788],ENAMEL,(202-3*j,191-4*j,166-4*j),sides=13,bands=8,exponent=.488,angle=-a*.95,motion=None if top else jaw)
                tooth[:,12]=np.clip((tooth[:,1]-c[1])*row/h+.5,0,1)
                tooth[:,13]=j
                arc+=width*np.cos(a*.94)
    m.bulb([0,5.15,-56.3],[21.5,5.71,25.11],GUM,(128,57,51),sides=16,bands=10,motion=jaw)
    m.bulb([0,10.22,-47.8],[29,20.56,20.4],GUM,(49,16,19),sides=18,bands=8)
    if STYLE=='9':
        for points,_ in m.parts:
            if int(points[0,11]) in (GUM,ENAMEL):
                points[:,1]+=9.25
                points[:,2]-=4.83
                points[:,0]*=.966
    elif actor:
        for points,_ in m.parts:
            if int(points[0,11]) in (GUM,ENAMEL):
                points[:,1]+=actor.lip-10.3
                points[:,2]+=actor.depth+106.9
                points[:,0]*=.969 if actor.female else 1.
def foundation(m):
    # The collar meets a fitted upper chest. The preview is never shown unclothed.
    def ring(rows,color,trim=False):
        angles=np.arange(60)*2*PI/60
        ps=[]
        for i,(y,x,z,d) in enumerate(rows):
            ps.append(np.column_stack((x*np.sin(angles),y-d*np.cos(angles)**2-3*np.sin(angles*4+i*.06),-z*np.cos(angles))))
        p=np.concatenate(ps)
        tri=triangle_grid(len(rows),60)[:,::-1]
        n=make_normals(p,tri)
        color=np.array(color)[None,:]*(1+.022*np.sin(.56*p[:,0])[:,None])
        return m.add(p,n,tri,CLOTH,color)
    ring([(-203,269,154,10),(-136,262,147,11),(-106,230,130,13),(-81,203,119,14),(-67,181,114,10),(-58,148,106,11),(-51,115,91,9),(-47,82,72,8),(-44,66,61,7)],rgb8(actor.dye) if actor else (76,120,168) if STYLE=='9' else (244,72,48) if STYLE=='0' else (235,211,167))
    ring([(-48,72,68,7),(-45,70,65,7),(-38,65,60,6),(-37,61,58,6),(-39,59,57,6),(-43,47,45,5),(-47,33,30,4),(-48,13,12,3)],rgb8(actor.trim) if actor else (245,227,202) if STYLE=='9' else (28,37,52) if STYLE=='0' else (114,41,53),True)
if __name__=='__main__':
    m=Mesh()
    p,n,uv,sample,tri=get_head()
    a=add_face(m,p,n,uv,sample,tri)
    for sign in (-1,1):eye(m,sign)
    mouth(m)
    if actor:
        from cast_fit import fit
        fit(STYLE,m,make_normals)
    foundation(m)
    from groom import beard,brows,lashes,scalp,frames,fringe,temple
    rng=np.random.default_rng(625688)
    if STYLE=='12':beard(m,a,tri,rng)
    elif STYLE=='0':
        from groom import stubble_mask
        line,upper=stubble_mask(a[:,:3])
        a[:,12]=np.maximum(line*.138,upper*.101)*(a[:,7]>.113)
    elif actor and actor.stubble:
        from groom import scruff
        scruff(m,a,tri,rng,actor)
    brows(m,a,tri,rng,1.52 if actor else 1.)
    lashes(m,a,rng)
    density={'layered':.441,'ash':.461,'short':.289,'grey':.298,'fade':.418,'tail':.531,'part':.679}
    scalp(m,a,tri,rng,density[actor.cut] if actor else .546 if STYLE=='9' else 1.)
    temple(m,a,tri,rng)
    if STYLE=='0':fringe(m,rng)
    if STYLE in ('0','12'):frames(m)
    m.save(stage/'head.bin')
