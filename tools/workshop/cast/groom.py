"""Sculpted and combed hair, rooted on the moving skin."""
import numpy as np
from mesh import normalized,PI,HAIR,FIBER,METAL,TEAR,GLASS,triangle_grid,sn,make_normals
from head import smooth,STYLE
from cast_profiles import ACTORS,rgb8
actor=ACTORS.get(STYLE)
cut=actor.cut if actor else ''
bob=STYLE=='9' or cut in ('layered','ash')
young=STYLE in ('0','9') or bool(actor and actor.age<42)
def length(v):return np.linalg.norm(v,axis=-1)
def mix(a,b,x):return a+(b-a)*x
def bell(x):return np.exp(-x*x)
def rand_surface(a,tri,rng,density,count):
    # Interpolate the facial rig along with the skin.  The beard follows the
    # lower lip, the lashes follow the upper lid, eyebrows follow the glabella.
    t=a[tri,:3]
    area=length(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]))*.5
    w=density[tri].mean(1)*area
    ids=rng.choice(len(tri),count,p=w/w.sum())
    r,s=rng.random((2,count))
    r=np.sqrt(r)
    b=np.column_stack((1-r,r*(1-s),r*s))
    sampled=np.einsum('ij,ijk->ik',b,a[tri[ids]])
    sampled[:,3:6]=normalized(sampled[:,3:6])
    return sampled
def strands(m,base,paths,shade,color,radii,motion=None,occ=None,roll=0):
    # Tapered, curved blades. Vertex normals rotate across each strand, giving
    # a continuous silk highlight even on the two-sided low-poly geometry.
    num,sections,_=paths.shape
    normal=normalized(np.broadcast_to(np.asarray(base)[:,None,:],paths.shape))
    tangent=normalized(np.gradient(paths,axis=1))
    across=normalized(np.cross(tangent,normal))
    if isinstance(roll,np.ndarray):
        across=normalized(across+normal*roll[:,None,None])
    elif roll:
        across=normalized(across+normal*roll)
    center=normalized(np.cross(across,tangent))
    normal=normalized(.61*normal+.39*center)
    scale=np.array(radii).reshape(num,sections,1)
    right=paths+across*scale
    left=paths-across*scale
    points=np.stack((left,right),axis=2).reshape(num,sections*2,3)[:,:-1].copy()
    points[:,-1]=paths[:,-1]
    soft=normalized(np.stack((normal-.29*across,normal+.29*across),axis=2)).reshape(num,sections*2,3)[:,:-1].copy()
    soft[:,-1]=normal[:,-1]
    width=sections*2-1
    strip=np.arange(width-2)
    side=strip%2
    faces=np.stack((strip+side,strip+1-side,strip+2),axis=1)
    tri=(np.arange(num)[:,None,None]*width+faces[None,:,:]).reshape(-1,3)
    rgb=np.broadcast_to(color[:,None,:],normal.shape)*np.asarray(shade)[None,:,None]
    rgb=np.repeat(rgb,2,axis=1)[:,:-1].reshape(-1,3)
    tangents=np.repeat(tangent,2,axis=1)[:,:-1].reshape(-1,3)
    if occ is None:occ=np.linspace(.52,1,sections)
    ao=np.broadcast_to(np.asarray(occ),(num,sections))
    attr=np.column_stack((np.repeat(ao,2,axis=1)[:,:-1].ravel(),tangents))
    rig=None if motion is None else np.repeat(motion,width,axis=0)
    return m.add(points.reshape(-1,3),soft.reshape(-1,3),tri,FIBER,np.clip(rgb,0,254),extra=attr,deltas=rig)
def stubble_mask(p):
    x,y,z=p.T
    a=np.abs(x)
    front=smooth(-4,-53,z)
    cutoff=-6.1+23.1*smooth(10,33,a)+.71*np.maximum(0,a-33)+.008*(a-36)**2*smooth(50,74,a)
    cutoff+=21*smooth(65,78,a)*smooth(-54,-30,z)
    cutoff+=5*bell(a/5)
    line=smooth(cutoff+3.7,cutoff-1.5,y)*smooth(-54,-33,y)*smooth(-9,-32,z)
    line*=smooth(-16,-65,z)+.59*smooth(54,73,a)
    line*=smooth(-40,-20,y)+smooth(-20,-40,y)*smooth(-17,-61,z)
    line*=1-smooth(5,12,y)*smooth(33,28,a)
    line*=1-smooth(31,59,y)*smooth(-28,-7,z)
    whisker=smooth(7,11,y)*smooth(32,23,y)*smooth(31,22,a)*smooth(-78,-96,z)
    low=15.3+.89*bell((a-9)/6)-.0124*a*a
    high=30.8-.0285*a*a+.086*a
    moustache=smooth(low-1.3,low+2,y)*smooth(high+1.6,high-1.1,y)*smooth(28,21,a)*smooth(-87,-99,z)
    moustache*=.94+.06*smooth(0,4,a)
    moustache*=smooth(9,12,y)
    return np.minimum(1.,line),moustache
def beard(m,a,tri,rng,quantity=1):
    line,upper=stubble_mask(a[:,:3])
    valid=(a[:,7]>.113)&(a[:,5]<.296)&((np.abs(a[:,0])>35)|(a[:,5]<-.39))
    line*=valid
    upper*=valid
    a[:,12]=np.maximum(line*.913,upper*.86)
    for isLip,mask,count in ((False,line,6050),(True,upper,990)):
        roots=rand_surface(a,tri,rng,mask,int(quantity*count))
        p,n=roots[:,:3],roots[:,3:6]
        d=stubble_mask(p)[int(isLip)]
        keep=(d>rng.random(len(d))*.312)&(roots[:,7]>.117)&((np.abs(p[:,0])>35)|(n[:,2]<-.33))
        roots=roots[keep]
        p,n=roots[:,:3],roots[:,3:6]
        x,y,z=p.T
        num=len(p)
        w=rng.random((8,num))
        # Near the chin the grain turns forward as it meets the jawline.
        swing=np.column_stack((np.tanh(x/6)*(.54 if isLip else -.239)+(w[1]-.5)*.603,
                    -.88-w[2]*.23,np.full(num,.14 if isLip else .32)+(w[4]-.5)*.42))
        swing=normalized(swing-n*np.sum(swing*n,1)[:,None])
        q=np.abs(x)
        if isLip:
            L=(5.3+w[0]*4.7)*(.862+.39*smooth(0,19,q))
            H=(1.61+w[3]*1.86)
            L=np.minimum(L,np.maximum(2.4,y-12.65+.0117*q*q))
            thickness=.139+w[6]*.211
        else:
            L=(3.91+w[0]*5.85)*(1+.242*smooth(16,-17,y))
            H=(1.82+w[3]*1.98)*(1+.26*smooth(16,-17,y))
            thickness=.163+w[6]*.239
        paths=np.stack((p-n*.516,p+swing*(.39*L)[:,None]+n*(.678*H)[:,None],
                     p+swing*L[:,None]+n*(H*(.51+.65*w[5]))[:,None]),axis=1)
        # Interleaved pepper and warm silver, with a white streak on each side.
        silver=.233+.43*bell((q-42)/12)+.293*smooth(20,-16,y)
        white=(w[7]<np.minimum(.78,silver)).astype(float)
        pepper=77+65*w[2]+26*w[1]
        grey=149+69*w[4]
        intensity=mix(pepper,grey,white)
        color=np.column_stack((intensity*1.019,intensity*.944,intensity*.871))
        if isLip:color*=np.array([.994,.958,.93])
        strand_width=thickness[:,None]*np.array([.68,1,0])[None,:]
        strands(m,n,paths,[.61,.91,1.04],color,strand_width,roots[:,16:34],occ=[.41,.806,.99],roll=w[5]-.5)
def scruff(m,a,tri,rng,actor):
    # A short, close-shaved layer. The underlying pigment is continuous,
    # separate tapered shafts carry the moving silhouette at the jaw.
    line,upper=stubble_mask(a[:,:3])
    valid=(a[:,7]>.113)&(a[:,5]<.39)&((np.abs(a[:,0])>35)|(a[:,5]<-.39))
    mask=np.maximum(line*.78,upper*.891)*valid
    a[:,12]=np.maximum(line*.365,upper*.413)*actor.stubble*valid
    count=int(2110+4010*actor.stubble)
    roots=rand_surface(a,tri,rng,mask,count)
    line,upper=stubble_mask(roots[:,:3])
    roots=roots[(np.maximum(line,upper)>rng.random(count)*.37)&(roots[:,7]>.113)]
    p,n=roots[:,:3],roots[:,3:6]
    x,y,z=p.T
    count=len(p)
    w=rng.random((8,count))
    swing=np.column_stack(((w[1]-.5)*.8+np.tanh(x/6)*np.where(y>11,.396,-.137),
                           -.88-w[2]*.23,.14+.39*w[5]))
    swing=normalized(swing-n*np.sum(swing*n,1)[:,None])
    l=((.34+.87*w[0]+.24*smooth(11,-12,y))*(.5+actor.stubble))[:,None]
    h=((.58+.91*w[3])*(.47+actor.stubble))[:,None]
    paths=np.stack((p-n*.13,p+swing*l*.31+n*h*.55,p+swing*l+n*h),1)
    grey=.017+.49*smooth(36,65,actor.age)
    silver=(w[5]<grey*(.731+smooth(32,56,np.abs(x))))[:,None]
    pepper=np.array(rgb8(actor.hair))*(.623+.631*w[6,:,None])
    tint=np.where(silver,np.array([203.,197.,185.])*(.54+.42*w[7,:,None]),pepper)
    tint=tint*.81+np.array(rgb8(actor.skin))*.19
    radii=(.065+.102*w[4,:,None])*np.array([.76,1.,0])
    strands(m,n,paths,[.61,.94,1.04],tint,radii,roots[:,16:34],occ=[.41,.84,.99],roll=w[5]-.5)

def lower_lashes(m,a,rng,sign):
    # Sparse secondary lashes arc down and outward. Infer the lower eyelid
    # rim from its up-facing normal and the motion under the upper lid.
    x,y,z=a[:,:3].T
    region=(a[:,17]>-1.1)&(z<-73)&(x*sign>0)&(y>73)&(y<82.1)&(a[:,4]>.18)
    q=a[region]
    if len(q)<12:return
    x0=np.arange(20.,48.,.764)
    x0+=rng.uniform(-.214,.214,len(x0))
    y0=77.33+.0226*(x0-33.8)**2
    score=(q[:,0]*sign-x0[:,None])**2+.446*(q[:,1]-y0[:,None])**2+.36*q[:,2]-.82*q[:,4]
    roots=q[np.argmin(score,axis=1)]
    p=roots[:,:3].copy()
    p[:,0]=x0*sign
    p[:,2]-=.173
    w=rng.random((5,len(p)))
    span=(.551+1.82*w[0])*(.34+.66*smooth(21.3,36.4,x0))
    dx=sign*span*(.14+.66*smooth(31,46,x0)+.46*(w[1]-.5))
    c=p+np.column_stack((dx*.27,-span*.22,-span*.637))
    end=p+np.column_stack((dx,-span*(.66+.22*w[2]),-span*.89))
    radii=(.061+.043*w[3])[:,None]*np.array([[.97,.78,0.]])
    tint=np.array([71.,52.,39.])*(.68+.62*w[4,:,None])
    strands(m,np.tile([0,-1.,-.12],(len(p),1)),np.stack((p,c,end),axis=1),[.77,.91,1],tint,radii,roots[:,16:34])

def face_samples(a,tri,targets):
    # Front-most intersection of rays in the tiny selected forehead region.
    p=a[:,:3]
    centre=p[tri].mean(1)
    keep=(abs(centre[:,0])<69)&(centre[:,2]<-57)&(centre[:,1]>81)&(centre[:,1]<115)
    tri=tri[keep]
    x=p[tri[:,0],:2]
    b=p[tri[:,1],:2]-x
    c=p[tri[:,2],:2]-x
    inv=1/(b[:,0]*c[:,1]-b[:,1]*c[:,0]+1e-8)
    out=[]
    for i in range(0,len(targets),96):
        vec=targets[i:i+96,None,:]-x[None,:,:]
        u=(vec[:,:,0]*c[:,1]-vec[:,:,1]*c[:,0])*inv
        v=(b[:,0]*vec[:,:,1]-b[:,1]*vec[:,:,0])*inv
        w=1-u-v
        z=np.where((w>=-.0001)&(u>=-.0001)&(v>=-.0001),w*p[tri[:,0],2]+u*p[tri[:,1],2]+v*p[tri[:,2],2],999)
        j=np.argmin(z,axis=1)
        ii=np.arange(len(j))
        bary=np.stack((w[ii,j],u[ii,j],v[ii,j]),axis=1)
        mask=z[ii,j]<0
        out.append(np.einsum('ij,ijk->ik',bary[mask],a[tri[j[mask]]]))
    return np.concatenate(out)
def brow_path(u,sign):
    """One arch definition feeds both the animated fibres and the atlas."""
    y=95.3+5.38*np.sin(u*2.822)-2.4*u+.45*sign+.47*sign*u
    if bob:y+=1.95+2.29*bell((u-.718)/.218)+.347*np.sin(u*19+.65*sign)
    thick=(2.18 if bob else 3.12)*(1.-u**2.5)+.353
    if actor:
        # Individual arch, medial lift and outer fade are independent from
        # the overall cranial shape.
        high,arch,peak,density={
            '11':(1.11,1.24,.519,.886),'14':(.11,.88,.636,.913),
            '10':(1.84,3.98,.712,.789),'6':(1.62,2.7,.638,.851),
            '7':(-.14,1.14,.596,1.),'8':(-.31,-.82,.437,1.18),
            '5':(.21,.62,.618,.992)}[STYLE]
        y+=high+arch*bell((u-peak)/.234)+.385*sign*bell((u-.35)/.31)
        thick*=density*(1.025-.212*smooth(.17,.921,u))
    return y,thick

def soft_roots(pos,n,uv):
    """Distances and root coverage for the continuous, mip-safe skin pass."""
    x,y,z=pos.T
    u=np.clip((np.abs(x)-13.5)/43.5,0.,1.)
    arch,span=brow_path(u,np.sign(x))
    arch+=np.interp(u,[0.,.26,.65,.89,1.],[1.22,.72,-.021,-.45,-1.05])
    span=span*.916+.836
    margin=hair_margin(pos)
    margin=np.where(((np.abs(x)>81.48)&(y<103.))|(y<12.),-7.5,margin)
    if actor.stubble:
        line,upper=stubble_mask(pos)
        valid=(uv[:,1]>.113)&(n[:,2]<.39)&((np.abs(x)>35)|(n[:,2]<-.39))
        beard=np.maximum(line*.897,upper)*actor.stubble*valid
    else:beard=np.zeros_like(x)
    return np.ascontiguousarray(np.column_stack((y-arch,span,margin,beard)),np.float32)

def brows(m,a,tri,rng,quantity=1):
    for sign in (-1,1):
        num=int(590*quantity)
        u=rng.random(num)
        y,thick=brow_path(u,sign)
        y+=rng.normal(0,.522,num)*thick
        targets=np.column_stack((sign*(11.7+43.5*u),y))
        roots=face_samples(a,tri,targets)
        num=len(roots)
        p,n=roots[:,:3],normalized(roots[:,3:6])
        x=np.abs(p[:,0])
        u=(x-11.7)/43.5
        w=rng.random((6,num))
        up=.924-1.558*u+.63*(w[1]-.5)
        direction=np.column_stack((sign*(.39+u*1.34+.42*w[0]),up,np.zeros(num)))
        tangent=normalized(direction-n*np.sum(direction*n,axis=1)[:,None])
        length=((2.87+4.49*w[3])*(.75+.39*u))[:,None]
        height=(.587+1.24*w[2])[:,None]
        if actor:
            length*=1-.146*smooth(.5,.91,u[:,None])
            height*=.621
        paths=np.stack((p-.214*n,p+tangent*length*.44+n*height*.628,
                    p+tangent*length+n*height+np.array((0,-1.,0))),1)
        grey=41+38*w[5]+53*(w[2]>.894)
        if young:grey=29+18*w[5]+8*w[2]
        if bob:grey=58+27*w[5]+14*w[2]
        tint=np.column_stack((grey*1.12,grey*.904,grey*.78))
        if bob:tint*=np.array([1.13,.909,.768])
        radius=(.163+.267*w[4])[:,None]*np.array([[.6,1,0]])
        if actor:
            radius*=.54-.143*smooth(.22,.96,u[:,None])
            base=np.array(rgb8(actor.hair),float)
            if cut=='ash':base*=.552
            if cut=='grey':base*=.736
            tint=base*(.733+.571*w[1,:,None]+.157*u[:,None])
            if actor.age>40:
                white=(w[2]>.991-.147*smooth(42,65,actor.age))
                tint[white]=tint[white]*.33+np.array([172,158,143])*(.442+.236*w[5,white,None])
        strands(m,n,paths,[.69,.997,1.14],tint,radius,roots[:,16:34],occ=[.55,.91,.98])
def lashes(m,a,rng):
    # The upper lash line is tracked by the most mobile row in the lid.
    for sign in (-1,1):
        x,y,z=a[:,:3].T
        region=(a[:,17]<-1.2)&(z<-70)&(x*sign>0)
        q=a[region]
        x0=np.arange(19.2,49.5,.43 if actor else .74)
        if actor:x0+=rng.uniform(-.183,.183,len(x0))
        score=.914*(q[:,0]*sign-x0[:,None])**2+q[:,17]+q[:,2]*.42
        roots=q[np.argmin(score,axis=1)]
        x,y,z=roots[:,:3].T
        p=roots[:,:3].copy()
        p[:,0]=x0*sign
        p[:,2]-=.472
        num=len(p)
        w=rng.random((4,num))
        swing=.32+.766*smooth(21.3,42.4,x0)
        length=(1.42+1.421*w[0])*(.17+.83*smooth(19,28,x0))
        if bob:length*=1.178+.24*smooth(38,48,x0)
        if actor:
            length*=1.33 if actor.female else 1.17
            swing+=.361*(w[3]-.5)
        c=p+np.column_stack((length*sign*swing*.23,(-.627+.283*w[1])*length,-.81*length))
        end=p+np.column_stack((length*sign*swing*.74,(-.51+.417*w[1])*length,-length))
        if bob:end[:,1]+=.279*length
        if actor:
            end[:,1]+=(.471 if actor.female else .245)*length
            c[:,1]+=.294*length
        radii=(.08+.063*w[2])[:,None]*np.array([[1,.77,0]])
        tint=np.array([57,39,30])[None,:]*(.76+.64*w[3])[:,None]
        if actor:
            radii*=.831
            lower_lashes(m,a,rng,sign)
        strands(m,np.tile([0,1,.1],(num,1)),np.stack((p,c,end),axis=1),[.71,.89,1],tint,radii,roots[:,16:34])
def hair_margin(p):
    x,y,z=p.T
    theta=np.arctan2(np.abs(x),-z)*180/PI
    line=np.interp(theta,[0,8,17,25,31,37,42,49,56,62,69,72,76,80,85,91,97,102,108,116,128,141,166,180],
                 [149,151,154,155,153,149,144,135,128,112,80,61,55,61,84,93,94,88,58,40,28,21,17,15])
    asymmetric=1.65*np.sin(x*.087)+.747*np.sin(x*.255)+1.1*np.cos(z*.135)
    if actor:
        # Keep the whole sideburn clear of the ear lobe on shorter styles.
        if cut=='fade':line+=16.5*bell((theta-76)/16)-5.71*bell(theta/51)
        if cut=='part':line+=4.13*bell((theta-75)/12)-1.2*bell(theta/23)
        if cut=='tail':line+=7.64*bell((theta-78)/13)-4.96*bell(theta/66)
        if cut=='layered':line-=13.7*bell(theta/55)
        if cut=='ash':line-=6.36*bell(theta/53)
    return y-line-asymmetric+(young*(8.4*bell(theta/56)-3.4*bell((theta-112)/27)))
def scalp_field(p,n):
    x,y,z=p.T
    theta=np.arctan2(np.abs(x),-z)*180/PI
    top=smooth(98,178,y)
    front=smooth(22,-62,z)
    temple=smooth(102,61,theta)*smooth(30,58,theta)*smooth(68,127,y)*smooth(173,142,y)
    # A long 1980s side part. The crown swirls to the actor's right.
    path=x+(36. if young else 32.)+.078*z-.0041*(y-188)**2
    part=smooth(-4.2,5.5,path)
    separation=bell(path/4.29)*top*front
    margin=hair_margin(p)
    root=smooth(-1.3,12,margin)
    peak=bell((x-6)/46)*bell((z+65)/43)*smooth(119,168,y)
    thickness=(3.53+2.42*top+8.64*top*front+9.8*peak-6.49*separation)
    if young:thickness+=top*front*(3.25+3.99*peak)
    if bob:thickness=thickness*.646+3.71+6.32*top*smooth(-55,19,z)
    if cut in ('short','grey'):thickness=(2.91+1.52*top)
    if cut=='fade':thickness=1.53+15.2*smooth(121,185,y)+1.86*front*top
    if cut=='tail':thickness=3.76+5.73*top+2.7*smooth(13,71,z)
    thickness*=1+.0441*np.cos(.24*x+.18*y-.149*z)+.045*np.sin(.402*x+.12*z+.183*y)
    depth=thickness*root-.662*(1-root)+np.minimum(0,margin*.59)
    back=smooth(-44,60,z)
    v0=np.column_stack(((part-.53)*2.34*top*front+.229+.087*np.cos(y*.147),
                      -1.02+1.63*front*top-.61*back,
                      .68+1.337*top-.298*back))
    if cut=='tail':
        v0=np.array([0.,165.,99.])-p
        v0[:,0]+=2.36*np.sin(y*.35+.46*z)
    if cut=='layered':v0[:,0]*=-1.
    tangent=normalized(v0-n*np.sum(v0*n,axis=1)[:,None])
    v=87+42*top+17*temple+8.24*np.sin(y*.35+x*.1)+7.03*np.cos(z*.16-.244*x)
    v-=32*separation
    color=np.column_stack((v*1.04,v*.98,v*.937))
    if bob:color=color*np.array((.938,.608,.408))
    elif young:color=color*np.array((.259,.203,.212))
    if actor:
        color=np.array(rgb8(actor.hair))*(np.maximum(54,v)[:,None]/142.)
        if cut=='grey':color+=temple[:,None]*[29.,38.,41.]
    return depth,tangent,top,front,separation,color,root,temple
def split_surface(v,tri):
    # Local linear subdivisions provide enough samples for a rounded edge.
    edges=np.stack((tri,np.roll(tri,-1,axis=1)),axis=2).reshape(-1,2)
    unique,inverse=np.unique(np.sort(edges,axis=1),axis=0,return_inverse=True)
    mid=v[unique].mean(1)
    mid[:,3:6]=normalized(mid[:,3:6])
    count=len(v)
    vertices=np.concatenate((v,mid))
    e=inverse.reshape(-1,3)+count
    kids=np.concatenate((np.stack((tri,e,np.roll(e,1,axis=1)),2).reshape(-1,3),e))
    return vertices,kids
def scalp(m,a,tri,rng,quantity=1):
    p=a[:,:3]
    margin=hair_margin(p)
    # Suppress the ear pinnae and folds inside the skin.
    ok=(p[:,1]>7)&(margin>-31)&((np.abs(p[:,0])<82.8)|(p[:,1]>103))
    mask=np.all(ok[tri],axis=1)
    ids,inv=np.unique(tri[mask],return_inverse=True)
    v=a[ids].copy()
    f=inv.reshape(-1,3)
    v,f=split_surface(v,f)
    p,n=v[:,:3],normalized(v[:,3:6])
    margin=hair_margin(p)
    depth,tangent,top,front,part,color,root,temple=scalp_field(p,n)
    vv=p+depth[:,None]*n
    f=f[margin[f].max(1)>-2]
    override=make_normals(vv,f)
    vn=normalized(.55*override+.45*n)
    attr=np.column_stack((.44+.44*root-.127*part,tangent))
    m.add(vv,vn,f,HAIR,color,extra=attr)
    # The cap carries the contact colour. Curved locks break the silhouette,
    # including fine flyaways at the temples and the nape.
    density=smooth(-2.6,.41,margin)*(.81+front*.74+.413*top+1.12*(1-root))
    for layer,count in enumerate((3030,1880)):
        roots=rand_surface(v,f,rng,density,int(count*quantity))
        p,n=roots[:,:3],roots[:,3:6]
        d,T,top,front,part,color,root,temple=scalp_field(p,n)
        B=normalized(np.cross(T,n))
        num=len(p)
        w=rng.random((8,num))
        offset=(w[2]-.5)*(.31 if layer==0 else .44)
        T=normalized(T+B*offset[:,None])
        B=normalized(np.cross(T,n))
        L=(10.43+14.76*w[1]+11.57*front*top+6.34*top)
        if layer==1:L*=.86
        lift=(1.118+2.6*w[3]+2.53*top*front)*(1+.396*(1-root))
        if layer==1:lift*=1.14
        if cut=='fade':
            L*=.191+.63*top
            lift*=.177+.566*top
        if cut in ('short','grey'):
            L*=.68
            lift*=.58
        if cut in ('part','short','grey'):
            side=smooth(58,72,np.abs(p[:,0]))*smooth(107,67,p[:,1])*smooth(6,-26,p[:,2])
            L*=1.-.682*side
            lift*=1.-.481*side
        z1=d-.713-.88*w[5]
        if layer==1:z1=d-.13+.81*w[7]
        z1=np.maximum(-1.24,z1)
        bend=(w[0]-.5)*2.45
        paths=[]
        for t in (0.,.31,.681,1.):
            raise_=lift*np.sin(t*PI*.944)*(1.12-.33*t)
            height=z1+raise_-(L*t)**2/(172+21*front)
            height+=(1.-root)*smooth(0,.61,t)*np.minimum(8.1,L*.26)
            height+=w[2]*1.17*t
            paths.append(p+T*(L*t)[:,None]+n*height[:,None]+B*(bend*np.sin(t*PI))[:,None])
        position=np.stack(paths,1)
        bright=78+37*w[0]+28*w[1]+21*top+13*front+19*temple+27*(w[2]>.737)
        if layer==1:bright+=14
        bright*=1-.163*part
        colors=np.column_stack((bright*1.056,bright,bright*.954))
        if bob:colors*=np.array([1.087,.711,.449])
        elif young:colors*=np.array([.267,.202,.215])
        if actor:
            colors=np.array(rgb8(actor.hair))*(bright[:,None]/133.)
            if actor.age>=41:
                gloss=smooth(43,66,actor.age)
                grey=w[3]>1-gloss*(.228+.47*temple)
                if cut=='grey':grey|=w[0]<(.197+.335*(1-top))
                silver=np.array([204.,195.,181.])*(.58+.45*w[5,grey,None])
                colors[grey]=colors[grey]*.276+silver*.724
        radius=(.331+.665*w[6]) if layer==0 else (.082+.264*w[6])
        extents=radius[:,None]*np.array([[.46,1,.65,0]])
        strands(m,n,position,[.681,.938,1.073,.932],colors,extents,occ=[.562,.933,.992,.923],roll=(w[7]-.5)*1.13)
def tube(m,path,radius,tint,axis=(0,0,1),sides=7,kind=METAL):
    path=np.array(path)
    tangent=normalized(np.gradient(path,axis=0))
    u=normalized(np.cross(tangent,axis))
    v=normalized(np.cross(tangent,u))
    t=np.arange(sides)*2*PI/sides
    directions=u[:,None,:]*np.cos(t)[None,:,None]+v[:,None,:]*np.sin(t)[None,:,None]
    r=np.asarray(radius)
    if r.ndim==0:r=np.ones(len(path))*float(r)
    p=path[:,None,:]+r[:,None,None]*directions
    return m.add(p.reshape(-1,3),directions.reshape(-1,3),triangle_grid(len(path),sides),kind,tint)
def frames(m):
    # Thin antique bronze frames and tortoiseshell earpieces, fitted to the
    # bridge of the nose. Lenses are submitted separately, in a final pass.
    bronze=(30,56,73) if young else (172,127,81)
    upper=(195,146,91) if young else (106,66,44)
    silver=(199,172,129)
    ebon=(20,42,52) if young else (53,32,28)
    lenses=[]
    for s in (-1,1):
        angle=np.linspace(0,2*PI,53)
        def contour(radius):
            x=s*((36.8 if young else 34.63)+(25.97 if young else 23.17)*radius*sn(np.cos(angle),.684 if young else .805))
            y=(81.83 if young else 79.9)+(17.92 if young else 16.29)*radius*sn(np.sin(angle),.69 if young else .766)+.052*(np.abs(x)-34)
            z=(-114.3 if young else -112.1)+.00378*x*x+.092*(y-80)+1.62*radius*radius
            return np.column_stack((x,y,z))
        full=contour(1)
        tube(m,full,(1.162 if young else .675)+.337*smooth(-.62,.61,np.sin(angle)),bronze,sides=8)
        tube(m,full[:25]+np.array([0,.33,-.925 if young else -.286]),.523 if young else .727,upper,sides=6)
        tip=full[1]
        m.bulb(tip+[2.1*s,1.3,.1],[3.3,1.6,1.08],METAL,bronze,sides=12,bands=6,exponent=.64)
        m.bulb(tip+[3*s,1.9,-1.05],[.91,.73,.37],METAL,silver,sides=8,bands=5)
        arm=np.array([tip+[4*s,1.42,.3],[s*(70.1 if young else 65),90.45 if young else 84,-89],[s*(75.1 if young else 74),92.16 if young else 88,-70],[s*79,94 if young else 92,-46],[s*81,96,-22],[s*82,98,-2],[s*84,97,9],[s*86,94,15],[s*87,84,21],[s*86,71,29]])
        tube(m,arm,[1.22,1.14,1.05,.956,.97,1.15,1.37,1.7,1.81,1.66],ebon,axis=(0,1,0))
        tube(m,arm[:4],[1.317,1.163,1.126,1.022],bronze,axis=(0,1,0))
        tube(m,[[s*12.36,81.1,-110.1],[s*13.8,79.7,-105],[s*13.5,75.81,-101.7]],.638,bronze,axis=(1,0,0))
        m.bulb([s*13.6,75.28,-101.05],[1.33,3.8,2.1],METAL,(185,137,94),sides=11,bands=6)
        q=np.concatenate([contour(r)[:-1] for r in (.005,.31,.62,.91,1)])
        normal=normalized(np.column_stack((.00756*q[:,0],np.full(len(q),.092),np.full(len(q),-1))))
        lenses.append((q,normal,triangle_grid(5,len(angle)-1)))
    x=np.linspace(-12,12,17)
    y=82.7+3.33*(1-(x/12)**2)
    tube(m,np.column_stack((x,y+(3.1 if young else 0.),(-112.8 if young else -110.7)+.004*x*x)),1.066,upper if young else bronze,sides=9)
    if young:
        h=np.linspace(-23,23,21)
        tube(m,np.column_stack((h,98.43-.0027*h*h,-112.2+.004*h*h)),1.15,bronze,sides=9)
    for p,n,tri in lenses:m.add(p,n,tri,GLASS,(210,225,249))
def fringe(m,rng):
    # A few broken locks over the dark quiff. Cubic paths start under the
    # shell so the forelock is attached in profile, even in a low-angle shot.
    paths=[
      ([-49,166,-76],[-44,183,-99],[-8,167,-118],[-19,136,-103],.86),
      ([-45,162,-78],[-39,173,-113],[2,144,-113],[-14,121,-106],.47),
      ([-39,166,-79],[-31,175,-106],[3,147,-112],[-5,130,-104],.51),
      ([-34,167,-82],[-12,168,-118],[24,157,-107],[18,140,-98],1.26),
      ([-44,162,-71],[-56,157,-91],[-59,142,-87],[-61,136,-76],.388),
      ([-18,168,-86],[15,176,-119],[46,149,-104],[47,138,-89],.668)]
    for p0,p1,p2,p3,width in paths:
        num=41
        t=np.linspace(0,1,7)[:,None]
        shape=np.array(p0)*(1-t)**3+np.array(p1)*3*(1-t)**2*t+np.array(p2)*3*(1-t)*t*t+np.array(p3)*t**3
        n=normalized(np.broadcast_to([0,.27,-1],(num,3)).copy())
        q=rng.normal(0,1,(num,5))
        s=rng.random(num)
        side=normalized(np.cross(np.gradient(shape,axis=0),[0,0,-1]))
        normal=normalized(np.cross(side,np.gradient(shape,axis=0)))
        positions=shape[None,:,:]+(4.14*q[:,None,0:1]*width*side[None,:,:]+2.1*q[:,None,1:2]*normal[None,:,:])*(1.-t[None,:,:]*.72)
        positions+=q[:,None,2:5]*t[None,:,:]**2*2.15
        radii=(.201+.286*s)[:,None]*np.array([[.522,.995,1,.77,.431,.204,0]])
        tint=np.array([45,33,33])[None,:]*(.73+.73*rng.random((num,1)))
        strands(m,n,positions,[.71,.864,.912,.893,.91,.9,.81],tint,radii,occ=[.51,.729,.77,.828,.836,.83,.803],roll=q[:,1]*.476)
def temple(m,a,tri,rng):
    # Short, lower-contrast filaments cross the edge of the scalp at the root.
    p=a[:,:3]
    x,y,z=p.T
    density=bell((hair_margin(p)-1.51)/5.91)*smooth(-11,-81,z)*smooth(108,144,y)
    roots=rand_surface(a,tri,rng,density,1693 if actor else 1151)
    p=roots[:,:3]
    margin=hair_margin(p)
    keep=(margin>-4.18)&(margin<5.13)
    p,n=p[keep],roots[keep,3:6]
    depth,T,top,front,part,color,root,side=scalp_field(p,n)
    # Root direction has to point upward into the hair, even to the side
    # of the part where long locks are combed diagonally down the temple.
    up=np.array([0.,1.,0.])
    up=normalized(up-n*np.sum(up*n,1)[:,None])
    v=normalized(up*.894+T*.82)
    num=len(p)
    w=rng.random((7,num))
    across=np.cross(v,n)
    v=normalized(v+across*(w[1]-.5)[:,None]*.83)
    h=(.385+w[3]*.71)[:,None]
    length=(2.91+6.85*w[0])[:,None]
    origin=p-.17*n
    mid=p+v*length*.446+h*n
    tip=p+v*length+n*(1.13*h+.491)
    paths=np.stack((origin,mid,tip),axis=1)
    shade=(.65+.54*w[4])[:,None]*np.array([[.91,.934,.957]])
    tint=color*shade
    radii=(.076+.124*w[5])[:,None]*np.array([[.288,1.,0.]])
    if actor:
        radii*=.717
        tint=.86*tint+.14*np.array(rgb8(actor.skin))
    strands(m,n,paths,[.883,.976,1.05],tint,radii,occ=[.62,.885,.975],roll=w[6]-.5)
