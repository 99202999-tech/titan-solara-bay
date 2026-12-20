"""Generate TITAN’s original, seeded plant textures.

The upper row contains two radial fans, two pinnate leaves and a conifer shoot. The lower
row holds repeating palm bark, dried sheaths, a fruit cluster, flowers,
hardwood bark and two woody shoots. The origin is at the top left.
No input photographs, libraries of assets or network access are required.
"""
from pathlib import Path
import math
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageDraw

ROOT=Path(__file__).parent
seed=np.random.default_rng(515351)
TAU=np.float32(np.pi*2)
clamp=lambda x:np.clip(x,0,1)
saturate=lambda v:np.clip(v+.5,0,255).astype('uint8')
def ss(a,b,v):
    t=clamp((v-a)/(b-a))
    return t*t*(3-2*t)
def lerp(a,b,f): return a+(b-a)*f
def coat(color,tint,f):
    return lerp(color,np.array(tint,dtype=np.float32),f[...,None])
def hue(base,luma):
    return np.array(base,dtype=np.float32)*luma[...,None]
def lattice(w,h,border=0):
    return np.meshgrid((np.arange(w,dtype=np.float32)+.5-border)/(w-2*border),
                       (np.arange(h,dtype=np.float32)+.5-border)/(h-2*border))
def field(shape,w,h,order=3):
    grid=seed.standard_normal((h,w),dtype=np.float32)
    return ndi.zoom(grid,(shape[0]/h,shape[1]/w),order=order,grid_mode=True,mode='grid-wrap')
def choose(i,a=0,b=1):
    pool=seed.uniform(a,b,521).astype('f')
    return pool[np.mod(i,521)]
def normal(nu,nv):
    c=127.5/np.sqrt(1+nu**2+nv**2)
    return 127.5+nu*c,127.5+nv*c
def finish(color,mask,nu,nv,ao,rough):
    u,v=normal(nu,nv)
    aux=saturate(np.dstack((u,v,clamp(ao)*255,clamp(rough)*255)))
    # Pad the color through empty space. A dark matte would create black
    # fringes in trilinear mips, especially near the finest leaf divisions.
    if np.min(mask)<.5:
        transparent=mask<.34
        indices=ndi.distance_transform_edt(transparent,return_distances=False,return_indices=True)
        color[transparent]=color[indices[0][transparent],indices[1][transparent]]
        aux[transparent]=aux[indices[0][transparent],indices[1][transparent]]
    # Eight-bit canvas decoding premultiplies RGB. Keep 1/16 opacity in
    # the fringes so a browser can retain the original diffuse pigment.
    albedo=saturate(np.dstack((color,16+239*clamp(mask))))
    return albedo,aux

def fan(young):
    x,y=lattice(1024,512,16)
    n=51 if young else 59
    broad=field(x.shape,6,3)
    pigment=field(x.shape,31,9)
    fiber=field(x.shape,476,21)
    grain=field(x.shape,792,188,1)
    # This map is radial in 3D. V runs outwards from the hastula and
    # each interval of U follows a crease along a palmate leaflet.
    sway=np.sin(x*TAU*5.1+.63)*.39+np.sin(x*TAU*13.4)*.12
    u=x*n+sway+(.37*broad+.13*pigment)*y**2+.15*np.sin(x*TAU*17.4+y*4.2)*y
    i=np.floor(u).astype('i')
    f=(u-i-.5).astype('f')
    slit=choose(i,.22,.71)+(.064 if young else -.069)
    broken=choose(i)>.848
    tuft=np.sin(i.astype('f')*.55+2.2)*.042+np.sin(i.astype('f')*1.83)*.023
    end=choose(i,.86,.992)+tuft-.68*(x-.5)**2-broken*choose(i,.086,.319)
    end=np.minimum(.997,end)
    split=ss(slit,slit+.18,y)
    taper=1-ss(end-.235,end+.005,y)**1.5
    gap=choose(i,.281,1.08)
    width=lerp(.54,lerp(.485,.231,gap),split)*np.sqrt(taper)
    wear=ss(.62,.95,y)*(.008*grain+.018*fiber)
    alpha=ss(-.027,.027,width-abs(f)+wear)*ss(.0,.004,x)*ss(1,.996,x)*ss(-.015,.001,y)
    alpha*=1-ss(end-.012,end+.004,y)
    # Small bifurcated tears appear after the primary split.
    notch=ss(end-choose(i,.07,.29),end-.027,y)*ss(.055,.016,abs(f-.04*np.sin(29*y)))
    alpha*=1-notch*(choose(i)>.7)
    ridge=np.exp(-(f/.056)**2)
    ribs=.48*np.sin(u*TAU*4)+.52*np.sin(u*TAU*7.13)
    fold=np.tanh(f*19)
    lighting=(.89+.13*y+.03*broad+.042*pigment+.036*fiber+.029*grain+.028*ribs
              +.172*ridge+.112*fold-.115*abs(f)+choose(i,-.071,.103))
    dry=ss(end-choose(i,.008,.17),end-.012,y+.039*grain+.045*fiber)
    dry*=.4 if young else .81
    color=hue([104,153,79] if young else [102,141,81],lighting)
    color=coat(color,[184,157,83],dry*.67)
    color=coat(color,[193,175,97],ridge*(.28+.27*y))
    color=coat(color,[140,153,75],ss(.32,.08,y)*.39)
    nu=-.54*fold+.09*fiber+.079*grain+.032*ribs
    nv=.055*grain+.05*pigment
    ao=.95-.16*abs(f)-.13*ss(.19,0,y)+.055*ridge
    rough=.54+.038*grain+.03*pigment+dry*.15
    return finish(color,alpha,nu,nv,ao,rough)

def frond(young):
    x,y=lattice(1024,512,16)
    broad=field(x.shape,8,2)
    streak=field(x.shape,31,13)
    fibers=field(x.shape,516,19)
    grain=field(x.shape,795,275,1)
    blade=y-.5-.004*np.sin(x*6.28)-.003*np.sin(x*21.23)
    span=abs(blade)*2
    wing=np.sign(blade)
    strands=43 if young else 51
    stroke=span*(.42*np.sin(31*x+wing)+.57*np.sin(11*x+1.68*wing)+.15*streak)
    u=x*strands+np.sin(x*TAU*7.7+wing)*.39+wing*.16-stroke-.66*np.sin(span*2.7)
    i=np.floor(u).astype('i')+100*(blade<0)
    f=(u-np.floor(u)-.5)
    cut=choose(i)>(.839 if young else .791)
    reach=choose(i,.82,1.01)-cut*choose(i,.21,.576)
    reach*=.93+.055*np.sin(x*12.7+wing*1.3)+.046*np.sin(32.8*x)
    reach*=.54+.46*ss(.025,.205,x)
    reach=np.minimum(1,reach)
    open_=ss(.016,.39,span)
    # Broken or twisted leaflets leave narrow sky slots between groups.
    width=choose(i,.277,.42)*(.861+.139*np.sin(2.91*span))
    width*=1-cut*.489*ss(.02,.292,span)
    width*=1-ss(reach-.3,reach+.013,span)**1.18
    width+=.096*(1-open_)+.017*fibers+.013*grain
    alpha=ss(-.034,.034,width-abs(f))*ss(reach+.01,reach-.01,span)
    alpha*=ss(.02,.034,x)*ss(.995,.99,x)
    mid=.012+.025*(1-clamp(x))**1.5
    support=ss(mid+.003,mid-.005,span)
    alpha=np.maximum(alpha,support*ss(-.015,.002,x)*ss(1,.996,x))
    fold=np.tanh(f*27)
    ridge=np.exp(-(f/.057)**2)
    ribs=np.sin(5.36*TAU*u)
    wax=ss(.74,1.1,span)
    lighting=(.88+.12*span+.094*x+.037*broad+.047*streak+.042*fibers+.022*grain
              +.02*ribs+.17*ridge+.085*fold+choose(i,-.13,.14))
    color=hue([105,151,72] if young else [91,132,72],lighting)
    dry=ss(reach-.12,reach,span+.036*grain+.032*fibers)
    color=coat(color,[182,152,70],(.12 if young else .44)*dry+.18*wax)
    center=span/mid
    shade=1.03-.32*np.minimum(1,center)+.04*fibers
    color=lerp(color,hue([184,162,79],shade),support[...,None])
    color=coat(color,[190,185,101],(1-support)*ridge*.22)
    nu=lerp(.41*fold+.085*grain+.075*fibers,.09*grain,support)
    nv=lerp(.11*wing+.09*streak+.08*grain,wing*center*.64,support)
    ao=.88+.094*open_+.026*fibers+.026*streak
    rough=.51+.067*streak+.063*fibers+.13*dry
    return finish(color,alpha,nu,nv,ao,rough)

def dried(width,height,m):
    x,y=lattice(width,height,16)
    broad=field(x.shape,7,6)
    streak=field(x.shape,39,6)
    fibers=field(x.shape,227,35)
    grit=field(x.shape,340,245,1)
    r=clamp(y)
    scale=.14+.74*ss(-.1,.42,r)+.071*np.sin(7.7*r)
    plane=(x-.5+.019*broad+.01*streak)/scale+.5
    u=plane*m+.12*streak+.061*fibers
    i=np.floor(u).astype('i')
    f=(u-i-.5).astype('f')
    end=choose(i,.58,.998)-.63*(plane-.5)**2+.028*streak+.01*grit
    split=choose(i,.07,.36)
    width=lerp(.55,choose(i,.16,.439),ss(split,split+.18,y))
    width*=1-ss(end-.21,end+.053,y)
    width+=.015*fibers+.018*grit
    alpha=ss(-.023,.023,width-abs(f))*ss(end+.009,end-.014,y)
    alpha*=ss(-.004,.003,y)*ss(.0,.017,plane)*ss(1,.983,plane)
    cracks=ss(.36,.88,y)*ss(.06,.018,abs(f+.022*grit))*choose(i)
    alpha*=1-cracks
    fringe=ss(.42,.93,y)*ss(.49,.19,abs(f)+.018*fibers)
    fold=np.tanh(f*14)
    luma=(.77+.22*r+.14*fold+.06*broad+.089*streak+.129*fibers+.07*grit+
          choose(i,-.22,.19)+.075*np.sin(u*TAU*5)-.28*cracks)
    color=hue([170,125,75],luma)
    color=coat(color,[200,177,128],fringe*.34)
    color=coat(color,[73,50,33],ss(.47,.02,r)*.42)
    nu=.38*fold+.21*fibers+.065*grit
    nv=.1*broad+.093*grit
    ao=.75+.21*r-.19*abs(f)
    rough=.79+.045*fibers+.045*grit
    return finish(color,alpha,nu,nv,ao,rough)

def bark():
    x,y=lattice(960,960)
    # Periodic bands of old leaf scars. A broad bruise below each scar
    # wrinkles where the waxy epidermis cracked as the stem expanded.
    cloud=field(x.shape,6,6)
    patch=field(x.shape,23,17)
    large=field(x.shape,9,10)
    crack=field(x.shape,60,8)
    fibers=field(x.shape,195,31)
    rough=field(x.shape,380,177)
    silt=field(x.shape,910,911,1)
    scar=field(x.shape,58,139)
    scab=field(x.shape,165,245)
    y0=y*12+.19*np.sin(x*TAU+2.6*np.sin(y*TAU))+.11*large+.042*patch+.016*scar+.013*rough
    y0+=.056*np.cos(x*TAU*3+y*TAU*2)+.18*np.sin(y*TAU*5)
    bands=y0-np.floor(y0)
    gaps=np.abs(bands-.47)
    depth=ss(.095,.006,gaps)*(.79+.175*np.sin(np.floor(y0)*TAU*5/12)+.173*cloud)
    lip=np.exp(-((bands-.54)/.038)**2)
    light=np.exp(-((bands-.582)/.067)**2)
    ridge=np.exp(-((bands-.33)/.081)**2)
    # Fine parallel stress cracks break the staggered leaf cushions.
    w=x*10+.5*np.floor(y0)+.125*cloud+.094*patch+.041*crack+.017*rough
    cushion=np.abs(w-np.floor(w)-.5)
    v=bands+(.245+.065*large)*np.sqrt(cushion)
    fork=ss(.058,.006,np.abs(v-.54))
    mark=ss(.18,.42,cushion)*ss(.24,.42,bands)*ss(.71,.55,bands)
    split=np.exp(-((cushion-.488)/.041)**2)*ss(-.71,.89,patch)*ss(.15,.43,bands)
    chips=ss(.65,1.35,abs(fibers)+.21*rough)*ss(.44,.8,large+.36*patch)
    tear=ss(.44,.69,bands)*ss(.96,.75,bands)
    pores=ss(1.38,2.1,abs(silt)+.47*rough)
    split*=.73+.51*ss(-.28,1.12,large+.35*patch)
    whisker=ss(.81,1.45,field(x.shape,435,14)+.46*crack+.22*scar)
    strand=.62*fibers+.23*crack+.19*rough+.49*whisker
    fold=.49*depth+.31*fork+.29*mark-.23*lip-.19*light-.082*ridge
    relief=(2.84*large+.67*patch+.81*strand+.28*scar+.32*scab+.26*rough+.11*silt-
            6.7*fold-2.27*split-2.74*chips-1.6*pores+.33*crack)
    up=(np.roll(relief,1,axis=0)-np.roll(relief,-1,axis=0))*.51
    east=(np.roll(relief,1,axis=1)-np.roll(relief,-1,axis=1))*.43
    shade=np.clip((.975+.062*cloud+.092*patch+.079*large+.104*strand+.059*silt+.085*scab+
           .059*scar-1.02*fold-.253*split-.268*chips-.19*pores-.061*tear),.2,1.48)
    aged=ss(.15,1.2,cloud+.72*patch+.3*rough+.2*silt)
    bark=hue([160,139,112],shade)
    bark=lerp(bark,hue([177,168,155],shade),aged[...,None]*.84)
    barnacles=ss(1.5,2.22,large+.56*patch+.58*scab)
    bark=coat(bark,[171,167,134],barnacles*.53)
    black=ss(.69,1.69,patch+.26*silt-.45*scar)*ss(.26,1.31,crack)
    bark=coat(bark,[64,54,45],black*.44)
    ao=clamp(1.01-.18*pores-.32*depth-.3*chips-.22*split-.19*mark-.061*fork)
    roughness=.785+.061*rough+.034*patch+.036*pores
    maps=finish(bark,np.ones_like(x),east,up,ao,roughness)
    return tuple(np.pad(m,((32,32),(32,32),(0,0)),mode='wrap') for m in maps)

def truss():
    # Fruitlets strung on branching spadices. The small bumps remain in
    # the material, instead of instancing thousands of detached spheres.
    size=512
    img=Image.new('RGBA',(size,size))
    relief=Image.new('L',(size,size))
    color=ImageDraw.Draw(img);height=ImageDraw.Draw(relief)
    rnd=seed.uniform
    def segment(p,q,r,base):
        k=tuple(int(c*rnd(.91,1.08)) for c in base)
        width=max(1,int(r*1.89))
        color.line([p,q],k+(255,),width=width)
        height.line([p,q],110,width=width)
    def bead(x,y,r):
        b=rnd(.46,1.14)
        k=tuple(int(c*b) for c in (183,129,54))
        color.ellipse((x-r,y-r,x+r,y+r),k+(255,))
        height.ellipse((x-r,y-r,x+r,y+r),155)
        color.ellipse((x-.65*r,y-.75*r,x+.28*r,y+.13*r),(int(194*b),int(163*b),int(92*b),255))
        height.ellipse((x-.52*r,y-.5*r,x+.5*r,y+.54*r),242)
    for k in range(12):
        old=(257,19)
        reach=rnd(205,426)
        width=(k-5.5)*29
        for step in range(1,17):
            t=step/16
            tip=(257+width*math.sin(1.97*t)+7*math.sin(5.2*t+2.7*k),
                 20+reach*t-abs(width)*.09*math.sin(t*math.pi))
            segment(old,tip,4.7*(1-t)+.3,(125,92,42))
            old=tip
            if step<5:continue
            for sign in (-1,1):
                leaf=old
                scale=rnd(.27,.96)
                for i in range(1,7):
                    q=(leaf[0]+sign*rnd(3,12)*scale,leaf[1]+rnd(4,13)*scale)
                    segment(leaf,q,1.75-i*.17,(167,115,53))
                    if rnd(0,1)<.86:bead(q[0]+rnd(-1.7,1.7),q[1]+1,rnd(1.8,4.9))
                    leaf=q
    diffuse=np.asarray(img).astype('f')
    bump=ndi.gaussian_filter(np.asarray(relief).astype('f'),.82)
    ny,nx=np.gradient(bump)
    return finish(diffuse[:,:,:3],diffuse[:,:,3]/255.,-nx*.012,-ny*.012,
                  .69+.31*bump/230,.82-.23*bump/235)

def hardwood():
    # A seamless relief. Tilted fissures bifurcate between the elongated
    # islands of old bark. Scaly patches, lichens and fibres sit above them.
    x,y=lattice(480,480)
    cloud=field(x.shape,6,6)
    dapple=field(x.shape,18,14)
    warp=field(x.shape,15,4)
    patch=field(x.shape,24,7)
    ridge=field(x.shape,63,14)
    fibre=field(x.shape,151,35)
    scale=field(x.shape,117,131)
    grit=field(x.shape,432,393,1)
    sand=field(x.shape,316,177)
    c=x*16+.28*warp+.144*patch+.043*ridge+.022*fibre+.014*sand
    groove=np.abs(c-np.floor(c)-.5)
    flake=(.92+.19*ridge+.14*grit)*ss(-.42,.51,cloud+.33*patch+.18*fibre)
    incision=ss(.192,.013,groove)*(.46+.534*flake)
    furrow=ss(.066,.011,groove)*(.85+.15*grit)
    tail=ss(.24,.09,np.abs(groove-.084-.08*ridge))*ss(.12,1.,np.abs(ridge))
    fork=y*7+.18*cloud+.23*patch+.071*ridge+.035*fibre+.018*grit
    cross=ss(.069,.008,abs(fork-np.floor(fork)-.51))*ss(-.21,.83,patch+.37*fibre)
    moss=ss(.29,1.52,cloud+.669*dapple+.26*grit+.29*scale)
    lichen=ss(1.11,1.36,-dapple+.52*scale+.32*grit)
    knot=ss(.66,1.8,abs(dapple+.74*ridge))*ss(.82,1.78,-fibre+.36*grit)
    pore=ss(.93,1.8,sand+.53*grit)
    split=.51*incision+.31*furrow+.29*tail+.28*cross+.18*pore+.35*knot
    relief=(3.02*warp+1.23*ridge+.68*fibre+.37*scale+.27*sand+.18*grit
            -7.3*split+1.24*lichen+.95*moss)
    nv=(np.roll(relief,1,axis=0)-np.roll(relief,-1,axis=0))*.31
    nu=(np.roll(relief,1,axis=1)-np.roll(relief,-1,axis=1))*.29
    brightness=np.clip(1.0-.84*split+.061*ridge+.062*sand+.069*grit+.085*fibre+
                       .09*scale+.068*cloud-.059*dapple,.19,1.52)
    col=hue([154,122,98],brightness)
    col=lerp(col,hue([110,98,61],brightness),moss[...,None]*.647)
    col=lerp(col,hue([193,192,168],brightness),lichen[...,None]*.468)
    ao=clamp(1.024-.49*split-.13*knot-.087*pore)
    rough=.83+.072*scale+.063*fibre-.044*moss
    return tuple(np.pad(m,((16,16),(16,16),(0,0)),mode='wrap')
                 for m in finish(col,np.ones_like(x),nu,nv,ao,rough))

def spray(shrub):
    # Draw a botanical shoot directly into pigment and normal fields.
    # Coordinates start at the basal node. A midrib curves with each
    # individual blade and divides the smaller pairs of branching veins.
    size=512
    art=np.zeros((size,size,7),dtype='f')
    alpha=np.zeros((size,size),dtype='f')
    rng=np.random.default_rng(11634 if shrub else 9013)
    rnd=rng.uniform
    grain=field(alpha.shape,411,383,1)
    cloud=field(alpha.shape,23,19)
    def stamp(box,opacity,dye,nu,nv,ao,rough):
        target=art[box]
        p=np.dstack((dye,nu,nv,ao,rough))
        # Source-over on unpremultiplied pigments, one overlay per blade.
        strength=opacity+alpha[box]*(1-opacity)
        layer=opacity/np.maximum(strength,.0001)
        target[:]=lerp(target,p,layer[...,None])
        alpha[box]=strength
    def grid(p,q,w):
        x0,y0=np.maximum(3,np.floor(np.minimum(p,q)-w-2)).astype('i')
        x1,y1=np.minimum(size-3,np.ceil(np.maximum(p,q)+w+2)).astype('i')
        if x1<=x0 or y1<=y0:return None,None,None
        xx=np.arange(x0,x1,dtype='f')+.5-p[0]
        yy=np.arange(y0,y1,dtype='f')+.5-p[1]
        return np.s_[y0:y1,x0:x1],xx[None,:],yy[:,None]
    def segment(p,q,radius):
        box,x,y=grid(p,q,radius)
        if box is None:return
        d=q-p
        s=clamp((x*d[0]+y*d[1])/np.dot(d,d))
        err=np.sqrt((x-s*d[0])**2+(y-s*d[1])**2)
        mask=ss(radius+.74,radius-.74,err)
        lateral=(x*d[1]-y*d[0])/max(.001,np.linalg.norm(d)*radius)
        color=hue([144,117,76],1-.28*abs(lateral)+.048*grain[box]+.022*cloud[box])
        stamp(box,mask,color,lateral*.46,.16*lateral,.81+grain[box]*.014,.73+.054*grain[box])
    shoots=[]
    def blade(depth,p,a,length,width):
        dx,dy=math.sin(a),math.cos(a)
        q=p+length*np.array([dx,dy])
        box,x,y=grid(p,q,width*1.7)
        if box is None:return
        t=(x*dx+y*dy)/length
        g=grain[box]
        h=cloud[box]
        phase=rnd(0,6.28)
        flex,fold=rnd(-.41,.43),rnd(-.62,.65)
        arc=np.sin(clamp(t)*math.pi)
        ridge=x*dy-y*dx-flex*width*arc
        side=np.abs(ridge)
        shape=arc**(.624 if shrub else .542)*(.957+.132*t)
        if not shrub:shape*=.924+.115*np.sin(t*23.4+phase)
        edge=width*shape-side+.29*g+.31*h+.36*np.sin(56*t+phase)
        mask=ss(-.7,.64,edge)*ss(-.013,.028,t)*ss(1.013,.976,t)
        # Main vein and the pairs of secondary veins.
        norm=side/(shape*width+1)
        line=np.exp(-(ridge/(.55+.522*(1-clamp(t))))**2)
        ribs=t*(7.5 if shrub else 5.1)-1.44*norm-.081*np.sin(17*t)+.023*g
        vein=ss(.116,.015,np.abs(ribs-np.floor(ribs)-.5))*ss(1.0,.38,norm)
        web=ss(1.18,.19,norm)*ss(.53,.86,norm)
        split=np.tanh(ridge*1.44)
        stain=rnd(.768,1.052)
        light=(stain+.096*clamp(t)+.083*split+.071*line+.091*vein+.042*g+.035*h+
               .043*web-.072*norm-.055*(1-clamp(depth)))
        pigment=hue([216,222,193] if shrub else [208,220,192],light)
        pigment=coat(pigment,[241,224,153],clamp(.371*line+.134*vein))
        damage=ss(.9,1.14,norm)*ss(1.35,2.1,h+.49*g)
        pigment=coat(pigment,[186,138,88],damage*.63)
        n1=fold+.349*split-.117*norm*split+.067*g+.039*vein
        n2=.359*(t-.37)+.217*flex+.068*h+.045*g
        nu=dy*n1+dx*n2
        nv=-dx*n1+dy*n2
        ao=clamp(.865+.106*t+.067*h-.072*line+.028*g)
        rough=clamp(.516+.092*damage+.035*vein+.038*g+.04*h)
        stamp(box,mask,pigment,nu,nv,ao,rough)
    def shoot(p,q,width,sweep,count,depth):
        # Mild lateral growth. Alternate lateral buds then a terminal leaf.
        axis=q-p
        mag=np.linalg.norm(axis)
        n=np.array([axis[1],-axis[0]])/mag
        old=p
        path=lambda t:p+t*axis+n*sweep*math.sin(math.pi*t)
        for t in np.linspace(.125,1.,8):
            pos=path(t)
            segment(old,pos,width*(1-.73*t))
            old=pos
        a=math.atan2(axis[0],axis[1])
        for k in range(count):
            sign=1 if k%2 else -1
            t=(k+rnd(.61,1.11)) / (count+1)
            t=.05+.94*t
            pos=path(t)
            flip=a+rnd(-.266,.253)
            angle=flip+sign*rnd(.47,1.26)
            blade_len=rnd(63,102) if shrub else rnd(42,62)
            blade_len*=1.08-.188*t
            blade_width=blade_len*rnd(.168,.321)
            shoots.append((depth+.18*t+rnd(-.105,.121),pos,angle,blade_len,blade_width))
            if not shrub and k%3==1:
                along=.22*blade_len
                off=pos+np.array([math.sin(angle),math.cos(angle)])*along
                segment(pos,off,.991)
                shoots.append((depth+.16*t+rnd(-.1,.1),off,angle+sign*.632,
                               blade_len*.861,blade_width*.872))
        shoots.append((depth+.36,q,a+rnd(-.29,.29),
                       rnd(62,78) if shrub else rnd(42,63),rnd(13,21) if shrub else rnd(9,15)))
    def spine(t):
        return np.array([256+21*math.sin(4.2*t)+7*math.sin(12*t),7+389*t])
    old=spine(0)
    for t in np.linspace(.08,1.0,13):
        pos=spine(t)
        segment(old,pos,(7.7 if shrub else 8.5)*(1-.91*t))
        old=pos
    for side in (-1,1):
        for i in range(5):
            t=.138+i*.151+rnd(-.048,.042)
            p=spine(t)
            reach=[106,158,179,128,88][i]+rnd(-23,21)
            reach*=.91 if shrub else 1.012
            q=np.array([251+side*reach,p[1]+rnd(78,141)])
            q[1]=min(q[1],402+rnd(-21,12))
            z=rnd(.3,.78)
            sweep=side*rnd(2,26)
            shoot(p,q,3.8-.27*i,sweep,9 if shrub else 11,z)
            if not shrub:
                t=rnd(.31,.59)
                start=lerp(p,q,t)
                d=q-p
                start+=np.array([d[1],-d[0]])*math.sin(t*math.pi)*sweep/np.linalg.norm(d)
                tip=start+np.array([side*rnd(-21,48),rnd(61,95)])
                shoot(start,tip,1.84,-sweep*.64,6,z+.116)
    shoot(spine(.602),spine(1),2.722,8.73,8 if shrub else 11,.84)
    for args in sorted(shoots,key=lambda a:a[0]):
        blade(*args)
    # Light falloff in the denser interior, retained in the low end map.
    closed=ndi.gaussian_filter(alpha,8.8)
    art[:,:,:3]*=(1.03-closed*.124)[:,:,None]
    x,y=lattice(size,size)
    alpha*=ss(.992,.959,y)*ss(.013,.029,x)*ss(.987,.969,x)
    return finish(art[:,:,:3],alpha,*[art[:,:,i] for i in range(3,7)])



def blossom():
    # A flowering stem with a round, five-petal calyx and folded petals.
    # A neutral petal tint accepts the seasonal colour of each plant.
    size=256
    field_rgb=np.zeros((size,size,3),dtype='f')
    cover=np.zeros((size,size),dtype='f')
    elevation=np.zeros((size,size),dtype='f')
    rnd=np.random.default_rng(515267).uniform
    twigs=Image.new('RGBA',(size,size))
    paint=ImageDraw.Draw(twigs)
    centers=[]
    def stalk(x,y,u,v,r):
        paint.line((x,y,u,v),(116,87,52,255),width=r)
        paint.line((x-1,y,u-1,v),(156,126,69,255),width=max(1,r//2))
    def node(p,q,n=5):
        d=q-p
        perp=np.array([d[1],-d[0]])/np.linalg.norm(d)
        bend=rnd(-8,8)
        prior=p
        for k in range(1,n+1):
            t=k/n
            tip=p+t*d+bend*perp*math.sin(math.pi*t)
            stalk(*prior,*tip,4 if k<3 else 3)
            prior=tip
            if k<2:continue
            for sign in (-1,1):
                reach=rnd(7,22)*(1-.49*t)
                at=tip+sign*perp*reach+np.array([rnd(-4,4),rnd(-5,9)])
                stalk(*tip,*at,2)
                centers.append((rnd(-.2,.72)+.35*t,at,rnd(9.4,17.4)))
        centers.append((1.12,q,rnd(12.9,17.61)))
    xs=[-66,58,-84,83,-55,53,0]
    ys=[112,108,159,165,201,207,212]
    old=np.array([128.,6])
    for i,(dx,sy) in enumerate(zip(xs,ys)):
        base=np.array([128+5*math.sin(i*1.35),35+19*i])
        stalk(*old,*base,6 if i<4 else 4)
        node(base,np.array([128+dx,sy],dtype='f'))
        old=base
    twig=np.asarray(twigs)
    cover[:]=twig[:,:,3]/255
    elevation[:]=cover*.38
    field_rgb[:]=twig[:,:,:3]
    for depth,p,r in sorted(centers,key=lambda x:x[0]):
        x0,y0=np.maximum(0,np.floor(p-r-2)).astype('i')
        x1,y1=np.minimum(size,np.ceil(p+r+2)).astype('i')
        x=np.arange(x0,x1,dtype='f')[None,:]+.5-p[0]
        y=np.arange(y0,y1,dtype='f')[:,None]+.5-p[1]
        rotation=rnd(0,6.28)
        a=np.arctan2(y,x)+rotation
        radius=np.sqrt(x*x+y*y)/r
        petal=np.cos(5*a)
        edge=.817+.137*petal-.051*np.cos(10*a)+.019*np.sin(18*a)
        mask=ss(edge+.043,edge-.025,radius)
        core=ss(.293,.143,radius)
        rib=.052*np.sin(25*a+radius*5.9)+.023*np.cos(12*a)
        light=(.841+.117*petal+.074*np.cos(a+.46)+.096*radius+rib-
               .26*ss(.37,.2,radius)+.043*depth)
        pigment=hue([241,231,236],light*rnd(.81,1.08))
        pigment=coat(pigment,[251,179,73],core)
        h=.9+.206*depth+.181*petal+.45*radius-.36*core+.024*rib
        box=np.s_[y0:y1,x0:x1]
        cover[box]+=mask*(1-cover[box])
        elevation[box]=lerp(elevation[box],h,mask)
        field_rgb[box]=lerp(field_rgb[box],pigment,mask[...,None])
    x,y=lattice(size,size)
    cover*=ss(.048,.074,x)*ss(.952,.926,x)*ss(.954,.923,y)
    nv,nu=np.gradient(ndi.gaussian_filter(elevation,.72))
    shadow=ndi.gaussian_filter(cover,2.4)
    ao=clamp(.719+.149*elevation+.067*(1-shadow))
    rough=clamp(.654-.111*elevation+.06*shadow)
    return finish(field_rgb,cover,-nu*1.78,-nv*1.78,ao,rough)



def smalltruss():
    out=[]
    for plate in truss():
        channels=[Image.fromarray(plate[:,:,i]).resize((256,256),Image.Resampling.LANCZOS)
                  for i in range(4)]
        out.append(np.asarray(Image.merge('RGBA',channels)))
    return tuple(out)

def slender(pair):
    # Preserve the 16-pixel atlas borders and the full horizontal position
    # of each pinna when reducing the vertical space for the younger frond.
    out=[]
    for plate in pair:
        channels=[Image.fromarray(plate[16:496,:,i]).resize((1024,224),Image.Resampling.LANCZOS)
                  for i in range(4)]
        packed=np.asarray(Image.merge('RGBA',channels))
        out.append(np.pad(packed,((16,16),(0,0),(0,0)),mode='edge'))
    out[0][:16,:,3]=16
    out[0][-16:,:,3]=16
    return tuple(out)


def conifer():
    # An entire tree remains a 3D hierarchy of boughs and overlapping
    # fronds. This patch is a single evergreen shoot with lateral twigs.
    from needles import shoot
    tile=shoot().crop((14,0,1008,512)).resize((992,224),Image.Resampling.LANCZOS)
    tex=np.zeros((256,1024,4),'f')
    tex[16:240,16:1008]=np.asarray(tile)
    mask=tex[:,:,3]/255.
    rgb=tex[:,:,:3].copy()
    light=(rgb[:,:,0]+2.*rgb[:,:,1]+rgb[:,:,2])/1020.
    relief=ndi.gaussian_filter(mask*(.42+.73*light),.691)
    ny,nx=np.gradient(relief)
    ambient=.743+.241*light+.056*relief
    rough=.733-.173*light
    return finish(rgb,mask,-2.36*nx,-1.69*ny,ambient,rough)


def generate(surfaces=ROOT/'public'/'surfaces',previews=None):
    global seed
    seed=np.random.default_rng(515351)
    surfaces.mkdir(parents=True,exist_ok=True)
    if previews:
        previews.mkdir(parents=True,exist_ok=True)
    atlas=np.zeros((2048,2048,4),'uint8')
    detail=np.zeros_like(atlas)
    def part(x,y,pair):
        col,det=pair
        h,w=col.shape[:2]
        print('part',x,y,w,h,'coverage',round(float((col[:,:,3]>=99).mean()),3),flush=True)
        atlas[y:y+h,x:x+w]=col
        detail[y:y+h,x:x+w]=det
    part(0,0,fan(False))
    part(0,512,fan(True))
    part(1024,0,frond(False))
    part(1024,512,slender(frond(True)))
    part(1024,768,conifer())
    part(0,1024,bark())
    part(1024,1024,dried(256,512,19))
    part(1280,1024,smalltruss())
    part(1280,1280,blossom())
    part(1536,1024,hardwood())
    part(1024,1536,spray(True))
    part(1536,1536,spray(False))
    for k,raw in [('palm',atlas),('palm-detail',detail)]:
        image=Image.fromarray(raw)
        for size in ([2048,1024,512] if k=='palm' else [2048,1024]):
            im=image if size==2048 else image.resize((size,size),Image.Resampling.LANCZOS)
            path=surfaces/(k+'-'+str(size)+'.webp')
            if k=='palm-detail':
                # The normal map keeps its full dimensions. Store a coarser
                # roughness field in the lossless alpha channel.
                im=im.copy()
                a=im.getchannel('A').resize((size//4,size//4), Image.Resampling.BOX)
                a=a.point([round(i/8)*8 for i in range(256)])
                im.putalpha(a.resize((size,size),Image.Resampling.NEAREST))
            im.save(path,quality=86 if k=='palm' else 80,method=4,exact=True)
            print(path.name,path.stat().st_size,flush=True)
            if size==1024 and previews:
                bg=Image.new('RGBA',im.size,(33,45,57,255))
                bg.alpha_composite(im)
                bg.convert('RGB').save(previews/(k+'-review.png'))
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=ROOT.parents[1]/'public'/'surfaces',
                        help='destination for the five runtime WebP textures')
    parser.add_argument('--previews',type=Path,help='optional directory for two atlas previews')
    args=parser.parse_args()
    generate(args.out,args.previews)
