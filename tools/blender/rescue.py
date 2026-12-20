"""Solara rescue service, 1969–1986. Metre-scale originals for TITAN.
Run blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/blender/rescue.py
"""
from pathlib import Path
import math
import bmesh
import random
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from atelier import Part, reset, export, finish, vec, Vector, pi, tau, sin, cos

reset()

# Axes follow the renderer. Front faces point towards +Z. Bases rest on y=0.
UP=(0,1,0)
ACROSS=(1,0,0)
FRONT=(0,0,1)
BEHIND=(0,0,-1)
METAL=2
GLASS=3
GLOW=4
RUBBER=10
CANVAS=11
GLOSS=13
ivory='f5e7cc'
bone='d1bd95'
brass='db9a4f'
copper='ae5d33'
bronze='845331'
gunmetal='353945'
steel='a5b1ac'
midnight='152333'
rubber='252935'
tar='181c21'
cedar='a85a37'
red='bd3727'
vermilion='e45a39'
wheat='d7ad72'
hemp='af8454'
sea='246270'
objects=[]


def material(part,color,shader):
    mat=finish(color,shader)
    if mat not in part.mats:
        part.mats.append(mat)
    return part.mats.index(mat)


def face(part,vertices,index):
    part.mesh.faces.new(vertices).material_index=index


def skin(part,rows,color,shader=0,periodic=False,flip=False,cap=False):
    """Sweep a closed profile, optionally varying the finish across courses."""
    rings=[[part.mesh.verts.new(vec(p)) for p in row] for row in rows]
    n=len(rings[0])
    default=material(part,color,shader) if not callable(color) else None
    for j,(a,b) in enumerate(zip(rings,rings[1:]+([rings[0]] if periodic else []))):
        for i in range(n):
            k=(i+1)%n
            loop=[a[i],a[k],b[k],b[i]]
            if flip:
                loop.reverse()
            idx=default if default is not None else material(part,color(j,i),shader)
            face(part,loop,idx)
    if cap and not periodic:
        for i in [0,-1]:
            loop=list(rings[i])
            if (i==0)!=flip:
                loop.reverse()
            face(part,loop,default)
    return rings


def roll(part,origin,r,tube,color,shader=METAL,n=32,m=6,axis=FRONT):
    x,y,z=origin
    def vertex(a,b):
        u=(r+tube*cos(b))*cos(a)
        v=(r+tube*cos(b))*sin(a)
        k=tube*sin(b)
        if axis==UP:
            return (x+u,y+k,z-v)
        if axis==ACROSS:
            return (x+k,y+u,z+v)
        return (x+u,y+v,z+k)
    skin(part,[[vertex(tau*i/n,tau*j/m) for j in range(m)] for i in range(n)],
         color,shader,periodic=True,flip=True)


def fair(points,k=4,loop=False):
    """Interpolate the bends of a hose, knot or rubber skirt."""
    cp=[Vector(p) for p in points]
    out=[]
    for j in range(len(cp) if loop else len(cp)-1):
        a,b,c,d=[cp[i%len(cp) if loop else min(len(cp)-1,max(0,i))] for i in range(j-1,j+3)]
        for f in range(k):
            t=f/k
            out.append((2*b+t*(c-a)+t*t*(2*a-5*b+4*c-d)+t**3*(3*b-a-3*c+d))*.5)
    if not loop:
        out.append(cp[-1])
    return out


def cord(part,points,r,lay,ref=UP,loop=False,turns=None):
    """Laid rope with three lobes twisting around the actual centre line."""
    cp=[Vector(p) for p in points]
    flags=[wheat,hemp,'edc788']
    prev=Vector(ref)
    rows=[]
    length=0
    count=len(cp)
    for i,p in enumerate(cp):
        a=cp[i-1] if i or loop else cp[0]
        b=cp[(i+1)%count] if i<count-1 or loop else cp[-1]
        tangent=(b-a).normalized()
        if loop:
            prev=Vector(ref)
        u=(prev-tangent*prev.dot(tangent)).normalized()
        v=tangent.cross(u)
        prev=u
        if i:
            length+=(p-a).length
        phase=tau*(turns*i/count if turns else length/lay)
        row=[]
        for j in range(9):
            angle=phase+tau*j/9
            radius=r*(.86 if j%3==0 else 1.075)
            row.append(p+radius*(u*cos(angle)+v*sin(angle)))
        rows.append(row)
    skin(part,rows,lambda i,j:flags[(0,2,1)[j%3]],CANVAS,periodic=loop)


def lettering(msg,height,color,depth,spacing,axis,step):
    # Cut the glyph stems before bending the decal. Long straight chords can
    # otherwise bury centre strokes inside the buoy or the fuel tank.
    label=Part('ink')
    label.text(msg,(0,0,0),height,color,depth=depth,spacing=spacing)
    b=label.mesh
    start=min(v.co[axis] for v in b.verts)
    end=max(v.co[axis] for v in b.verts)
    n=math.ceil((end-start)/step)
    normal=Vector((0,0,0))
    normal[axis]=1
    for i in range(1,n):
        bmesh.ops.bisect_plane(b,geom=list(b.verts)+list(b.edges)+list(b.faces),
            plane_co=normal*(start+(end-start)*i/n),plane_no=normal,dist=.000002)
    return b


def curved_label(part,msg,pivot,r,height,z,width,color,lower=False):
    ink=lettering(msg,height,color,.00044,1.13,2,.014)
    vertices=list(ink.verts)
    x0=min(v.co.x for v in vertices)
    x1=max(v.co.x for v in vertices)
    y0=min(v.co.z for v in vertices)
    y1=max(v.co.z for v in vertices)
    dx,dy,dz=pivot
    for v in vertices:
        delta=v.co.z-(y0+y1)*.5
        a=((v.co.x-x0)/(x1-x0)-.5)*width/r
        rho=r+delta*(-1 if lower else 1)
        w=z*math.sqrt(max(.0,1-(delta/.096)**2))-v.co.y
        v.co=vec((dx+rho*sin(a),dy+rho*cos(a)*(-1 if lower else 1),dz+w))
    part.include(ink,(0,0,0),color)


def screw(part,x,y,z,theta,r=.003):
    part.pin((x,y,z),r,.43*r,steel,METAL,10,FRONT,.1*r)
    part.box((x,y,z+.224*r),(r*1.48,r*.21,.076*r),tar,turn=theta)


def ring_radio(part,x,y,z):
    # The amber pilot and the aerial identify the buoy from Isa's rescue run.
    bx=x+.007
    part.box((x,y,z),(.088,.177,.054),midnight,RUBBER,.014,4)
    part.box((x,y,z+.021),(.089,.173,.027),bronze,METAL,.011,4)
    part.box((x,y,z+.029),(.084,.166,.019),sea,GLOSS,.008)
    for s in (-1,1):
        part.box((x,y+.077*s,z+.021),(.093,.016,.045),rubber,RUBBER,.005)
        for t in (-1,1):
            screw(part,x+.034*s,y+.059*t,z+.039,.32*s*t,.0038)
    part.box((x,y+.033,z+.04),(.064,.021,.005),midnight,0,.002)
    part.text('RX  09',(x,y+.033,z+.0427),.010,ivory)
    for j in range(4):
        part.box((x-.009,y-.003-j*.008,z+.039),(.047,.0034,.0025),tar,0,.001,1)
    part.pin((x+.023,y-.016,z+.041),.009,.008,brass,METAL,14,FRONT,.0012)
    part.pin((x+.023,y-.016,z+.046),.006,.0044,'ff9c40',GLOW,14,FRONT,.0014)
    part.pin((x-.009,y-.052,z+.041),.012,.013,tar,RUBBER,14,FRONT,.0018)
    part.box((x-.009,y-.052,z+.048),(.016,.002,.0017),ivory,turn=.93)
    part.pin((bx,y+.093,z+.017),.011,.023,copper,METAL,14,UP,.002)
    part.pin((bx,y+.11,z+.017),.0065,.02,tar,RUBBER,12,UP,.001)
    part.line((bx,y+.116,z+.017),(bx-.018,y+.237,z+.013),.0025,brass,METAL,8)
    part.pin((bx-.018,y+.237,z+.013),.004,.012,midnight,0,10,UP,.0012)
    part.pipe([(x-.026,y+.078,z+.012),(x-.026,y+.124,z+.012),
               (x-.012,y+.141,z+.01),(x+.032,y+.143,z-.011),
               (x+.055,y+.132,z-.022),(x+.077,y+.116,z-.068)],.0046,tar,RUBBER,7)


def lifering():
    m=Part('lifering')
    R=.322
    yc=.486
    def shell(a,b,pad=0):
        radial=R+(.096+pad)*cos(b)
        return (radial*cos(a),yc+radial*sin(a),(.072+pad)*sin(b))
    def section(a,pad=0):
        return [shell(a,j*tau/20,pad) for j in range(20)]
    # Sun-faded rubber with a mould seam and the darker return at the back.
    def tint(i,j):
        if j==0 or j==9 or j==19:
            return 'c94530'
        if j>=10:
            return 'cc422c'
        return 'e74c33'
    skin(m,[section(tau*i/96) for i in range(96)],tint,RUBBER,True,True)
    # The cream canvas passes beneath the grab line. Brass eyes and stitched
    # cotton binding hold the four separate handholds clear of the float.
    for i in range(4):
        a=pi*.25+i*pi*.5
        skin(m,[section(a+q,p) for q,p in [(-.189,.0006),(-.178,.0046),(-.159,.006),
            (-.148,.005),(0,.005),(.148,.005),(.159,.006),(.178,.0046),(.189,.0006)]],
            lambda i,j:bone if i in (0,2,5,7) else ivory,CANVAS,False,True)
        for s in (-1,1):
            edge=a+s*.157
            for j in range(8):
                t=.39+j*.296
                m.line(shell(edge,t,.0067),shell(edge,t+.138,.0067),.00127,hemp,CANVAS,4)
        for s in (-1,1):
            q=a+.045*s
            m.pipe([shell(q,b,.009) for b in (-.77,-.44,-.25,-.11)]+[
                (.438*cos(q),yc+.438*sin(q),-.012),(.441*cos(q),yc+.441*sin(q),.008),
                shell(q,.27,.01),shell(q,.53,.01),shell(q,.79,.01)],.0053,brass,METAL,7)
            for b in (.8,pi-.8):
                p=shell(q,b,.0067)
                m.pin(p,.006,.0037,bronze,METAL,9)
        m.line(shell(a-.039,.78,.009),shell(a+.039,.78,.009),.0048,copper,METAL)
    line=[]
    for i in range(216):
        a=tau*i/216
        r=.450+.024*cos(4*a)
        line.append((r*cos(a),yc+r*sin(a),.008*sin(2*a+.35)))
    cord(m,line,.0112,.21,FRONT,True,14)
    curved_label(m,'SOLARA',(0,yc,.0016),R,.072,.072,.333,ivory)
    curved_label(m,'N° 9',(0,yc,.0016),R,.071,.072,.206,ivory,True)
    # Small enamel service mark on the port shoulder.
    m.pin((-R,yc,.072),.049,.011,bronze,METAL,32,FRONT,.003)
    m.pin((-R,yc,.078),.044,.004,midnight,GLOSS,28,FRONT,.0016)
    roll(m,(-R,yc,.08),.039,.0016,brass,METAL,28,5)
    roll(m,(-R,yc+.019,.083),.006,.0025,ivory,0,12,5)
    m.line((-R,yc+.014,.083),(-R,yc-.027,.083),.003,ivory,0)
    m.line((-R-.016,yc+.01,.083),(-R+.016,yc+.01,.083),.0027,ivory)
    m.pipe([(-R+.026*sin(a),yc-.027*cos(a),.083)
            for a in ((i-6)*.18 for i in range(13))],.0032,ivory,0,6)
    for s in (-1,1):
        m.line((-R+s*.024,yc-.012,.083),(-R+s*.016,yc-.013,.083),.003,ivory)
    # Rubber retaining bands wrap around the beacon and the whole buoy.
    for a in (-.154,.154):
        skin(m,[section(a+v,.004) for v in (-.023,.023)],midnight,RUBBER,False,True)
    ring_radio(m,R,yc,.075)
    # Abrasion is small, irregular and confined to the dyed portions.
    rng=random.Random(1969)
    for k in range(46):
        a=rng.randrange(4)*pi*.5+rng.uniform(-.524,.524)
        angle=rng.choice([rng.uniform(.24,.84),rng.uniform(2.28,2.88)])
        size=rng.uniform(.005,.033)
        poly=[(a-size,angle),(a-.27*size,angle-.026),(a+size,angle+.009),
              (a+.24*size,angle+.021),(a-.57*size,angle+.03)]
        p=[m.mesh.verts.new(vec(shell(t,b,.0009))) for t,b in poly]
        face(m,p,material(m,rng.choice(['ab3b27','f49365','d04630']),RUBBER))
    # Contact point of the lowest handhold defines the pivot.
    lift=min(p.co.z for p in m.mesh.verts)
    for v in m.mesh.verts:
        v.co.z-=lift
    objects.append(m.commit(False))


def wear(part,y,r,count,seed,colors,scale=.003):
    """Small rubbed-through patches on turned metal, distributed by arc length."""
    rng=random.Random(seed)
    for i in range(count):
        theta=rng.uniform(-pi,pi)
        w=rng.uniform(.31,1.4)*scale/r
        h=rng.uniform(.15,.43)*scale
        row=[]
        for j in range(7):
            a=theta+w*cos(tau*j/7)
            k=y+h*(sin(tau*j/7)+rng.uniform(-.34,.34))
            row.append(part.mesh.verts.new(vec((r*sin(a),k,r*cos(a)))))
        face(part,row,material(part,rng.choice(colors),METAL))


def lantern():
    m=Part('lantern')
    enamel='b72c25'
    scarlet='d54629'
    claret='793029'
    patina='588875'
    def spin(profile,color,shader=METAL,n=32,cap=True):
        m.lathe((0,0,0),profile,color,shader,n,UP,cap)
    # Fuel tank with rolled foot, soldered bottom seam and embossed badge.
    spin([(0,.076),(.002,.082),(.007,.082),(.01,.079)],gunmetal)
    spin([(.007,.079),(.009,.083),(.017,.083),(.022,.079),(.063,.079),
          (.072,.076),(.081,.068),(.084,.06)],enamel,GLOSS)
    spin([(.014,.083),(.016,.084),(.018,.083)],copper,METAL,32,False)
    for h in (.027,.061):
        roll(m,(0,h,0),.0785,.0021,claret,GLOSS,28,5,UP)
    wear(m,.021,.081,14,92,[bronze,steel,copper],.0032)
    wear(m,.044,.0798,16,501,[bronze,copper,steel],.0023)
    # Framed brass maker's plate bends around the body.
    def nameplate(x,y,r):
        angle=x/r
        return (r*sin(angle),y,r*cos(angle))
    for height,r,width,metal,shader in [(.029,.0801,.085,brass,METAL),(.023,.081,.078,midnight,GLOSS)]:
        row=[]
        for j in range(12):
            x=(j/11-.5)*width
            row.append([m.mesh.verts.new(vec(nameplate(x,.044+h*height,r))) for h in (-.5,.5)])
        for a,b in zip(row,row[1:]):
            face(m,[a[0],b[0],b[1],a[1]],material(m,metal,shader))
    for s in (-1,1):
        m.pin((s*.034,.044,.0738),.0025,.0037,brass,METAL,9)
    ink=lettering('FARO  69',.0093,ivory,.00013,1.02,0,.009)
    for v in ink.verts:
        v.co=vec(nameplate(v.co.x,.044+v.co.z,.0816-v.co.y))
    m.include(ink,(0,0,0),ivory)
    # Knurled refill cap, oxidation and thumb-adjustable wick wheel.
    cap=(.052,.078,.036)
    m.pin(cap,.014,.017,gunmetal,METAL,18,UP,.002)
    m.pin((.052,.089,.036),.0157,.0117,brass,METAL,18,UP,.0015)
    for i in range(12):
        a=tau*i/12
        m.pin((.052+.0156*sin(a),.089,.036+.0156*cos(a)),.00093,.0078,bronze,METAL,5,UP)
    m.pin((.052,.095,.036),.008,.0016,patina,METAL,12,UP)
    m.line((-.047,.07,.044),(-.066,.07,.063),.0042,copper,METAL,8)
    m.pin((-.069,.07,.067),.013,.009,bronze,METAL,16,(-1,0,1),.0014)
    m.pin((-.073,.07,.071),.009,.004,cedar,0,14,(-1,0,1),.001)
    # Folded shoulders protect the base of the fresnel lens.
    spin([(.082,.056),(.084,.063),(.088,.064),(.09,.063),(.094,.059)],bronze)
    spin([(.09,.062),(.092,.074),(.096,.076),(.1,.076),(.105,.066)],scarlet,GLOSS)
    spin([(.1,.06),(.103,.067),(.11,.067),(.113,.059)],brass)
    # A ribbed amber optic uses a luminous core. Glossy lips are physically
    # separate courses so their highlights move with the viewer.
    spin([(.108,.047),(.118,.055),(.15,.058),(.196,.058),
          (.222,.052),(.229,.047)],'ffac43',GLOW)
    for j in range(8):
        h=.112+j*.014
        outer=.061+.005*sin(pi*j/7)
        spin([(h,.048),(h+.002,outer-.004),(h+.005,outer),(h+.007,outer-.001),
              (h+.009,.05)],'d4772a' if j in (0,7) else 'f4ac52',GLASS,28,False)
    spin([(.221,.054),(.227,.063),(.232,.063),(.236,.052)],copper)
    # Guard hoops and two curved side struts. Clear the central insignia.
    for h in (.132,.199):
        roll(m,(0,h,0),.071,.00225,bronze,METAL,34,6,UP)
    for j in range(6):
        a=tau*(j+.5)/6
        m.pipe([(r*sin(a),y,r*cos(a)) for r,y in [(.066,.099),(.072,.11),(.073,.123),
            (.073,.208),(.068,.224),(.057,.234)]],.00246,gunmetal,METAL,7)
    for s in (-1,1):
        supports=[(.058,.056),(.08,.071),(.089,.09),(.092,.126),(.092,.21),
                  (.087,.236),(.074,.247),(.053,.252)]
        m.pipe(fair([(s*x,y,0) for x,y in supports],2),.0096,enamel,GLOSS,11)
        m.pin((s*.092,.202,0),.011,.013,copper,METAL,14,UP,.0016)
        m.pin((s*.092,.124,0),.011,.013,brass,METAL,14,UP,.0016)
        m.pin((s*.088,.231,0),.014,.028,bronze,METAL,14,ACROSS,.0021)
        m.pin((s*.104,.231,0),.0086,.01,brass,METAL,14,ACROSS,.0013)
    # Vented cap with chimney and a tiny turned finial.
    spin([(.23,.059),(.234,.079),(.238,.08),(.24,.079),
          (.252,.057),(.256,.052)],scarlet,GLOSS)
    spin([(.23,.066),(.23,.079),(.233,.081),(.235,.08)],copper,METAL,32,False)
    spin([(.251,.051),(.26,.052),(.281,.049),(.285,.043)],claret,GLOSS)
    for j in range(18):
        a=tau*j/18
        m.box((.0506*sin(a),.268,.0506*cos(a)),(.008,.015,.0021),tar,
              RUBBER,.00094,1,a,UP)
    spin([(.28,.044),(.282,.058),(.286,.059),(.29,.056),
          (.298,.042),(.304,.022),(.305,.009)],enamel,GLOSS)
    roll(m,(0,.285,0),.0578,.0018,brass,METAL,32,6,UP)
    wear(m,.237,.0807,14,25,[copper,steel,bronze],.0034)
    wear(m,.289,.0576,12,32,[patina,copper,bronze],.0038)
    spin([(.304,.008),(.31,.006),(.313,.011),(.319,.011),(.322,.007)],brass,METAL,16)
    # Bent brass hanger with a turned cedar grip and bronze ferrules.
    for s in (-1,1):
        m.pipe(fair([(s*x,y,z) for x,y,z in [(.102,.23,0),(.107,.24,-.003),
            (.107,.283,-.006),(.099,.331,-.012),(.073,.384,-.017),
            (.055,.4,-.018),(.037,.404,-.018)]],4),.00375,brass,METAL,8)
        m.pin((s*.102,.231,0),.011,.0046,gunmetal,METAL,14,ACROSS)
        m.pin((s*.044,.404,-.018),.011,.008,brass,METAL,16,ACROSS,.0011)
    m.lathe((0,.404,-.018),[(-.041,.009),(-.035,.012),(0,.014),(.035,.012),(.041,.009)],
            cedar,0,18,ACROSS)
    for k in (-3,-2,2,3):
        roll(m,(.01*k,.404,-.018),.014-.0005*abs(k),.00084,'663623',0,14,5,ACROSS)
    objects.append(m.commit(False))


def bollard():
    m=Part('bollard')
    oxide='3b625e'
    teal='1f515b'
    iron='313c43'
    # Cast-in flange, six massive nuts and square washers set into the plinth.
    def spin(profile,color,shader=METAL,n=32,cap=True):
        m.lathe((0,0,0),profile,color,shader,n,UP,cap)
    spin([(0,.197),(.006,.207),(.017,.207),(.024,.202)],iron,METAL,12)
    spin([(.019,.203),(.024,.205),(.047,.205),(.054,.192)],oxide,GLOSS,12)
    spin([(.047,.19),(.052,.185),(.058,.161)],teal,GLOSS,24)
    for i in range(6):
        a=tau*i/6
        x=.164*sin(a)
        z=.164*cos(a)
        m.box((x,.056,z),(.047,.009,.047),bronze,METAL,.003,1,a,UP)
        m.pin((x,.069,z),.02,.024,iron,METAL,6,UP,.0031)
        m.pin((x,.081,z),.011,.011,steel,METAL,12,UP,.002)
        m.pin((x,.087,z),.007,.0016,copper,METAL,10,UP)
    # A coved post, a polished neck and a wide flared crown.
    spin([(.046,.137),(.06,.14),(.068,.135),(.079,.12),
          (.094,.106),(.114,.1),(.291,.1),(.32,.102),(.345,.11),
          (.37,.127),(.391,.155),(.403,.174),(.431,.177),
          (.446,.172),(.459,.158),(.464,.131)],teal,GLOSS)
    spin([(.117,.1),(.123,.102),(.302,.102),(.315,.103),(.317,.101)],bronze,METAL,32,False)
    spin([(.365,.122),(.378,.142),(.398,.169),(.406,.176)],iron,METAL,32,False)
    for h,r in [(.104,.104),(.329,.106),(.357,.117)]:
        roll(m,(0,h,0),r,.0038,copper,METAL,28,6,UP)
    spin([(.402,.175),(.405,.179),(.422,.179),(.426,.177)],
         'e9a845',GLOSS,36,False)
    spin([(.434,.175),(.439,.176),(.447,.171)],oxide,GLOSS,32,False)
    spin([(.457,.14),(.466,.132),(.467,.118)],iron,METAL)
    spin([(.465,.11),(.47,.104),(.471,.098)],bronze,METAL)
    spin([(.47,.098),(.473,.092),(.474,.09)],teal,GLOSS)
    roll(m,(0,.475,0),.085,.0027,brass,METAL,28,5,UP)
    first=len(m.mesh.verts)
    m.text('09',(0,0,0),.058,ivory,depth=.0011,spacing=1.09)
    m.mesh.verts.ensure_lookup_table()
    for i in range(first,len(m.mesh.verts)):
        v=m.mesh.verts[i]
        v.co=vec((v.co.x,.475-v.co.y,-v.co.z))
    for j in range(8):
        a=tau*j/8
        m.pin((.119*sin(a),.466,.119*cos(a)),.0058,.007,copper,METAL,9,UP,.0015)
    wear(m,.432,.1773,15,5,[bronze,steel,oxide],.0078)
    wear(m,.407,.1794,15,58,[iron,bronze,copper],.0058)
    wear(m,.421,.1794,11,45,[iron,bronze,copper],.0042)
    wear(m,.35,.1145,14,47,[copper,oxide],.0053)
    # One uninterrupted hawser. The last wrap spills down to the deck and
    # crosses first over, then under itself in a true overhand stopper knot.
    radius=.019
    curve=[]
    for i in range(217):
        f=i/216
        a=.451+tau*3.23*(1-f)
        r=.1215+.001*sin(a*8)
        curve.append((r*sin(a),.28-.138*f,r*cos(a)))
    def stopper(t):
        return (.305-.0365*(sin(t)+2*sin(2*t)),.053-.03*sin(3*t),
                .133+.0365*(cos(t)-2*cos(2*t)))
    start=pi+.72
    end=3*pi-.72
    join=fair([curve[-3],curve[-1],(.008,.137,.129),(-.009,.122,.152),
               (.009,.098,.189),(.067,.082,.182),(.148,.093,.132),(.201,.09,.078),
               (.235,.09,.056),(.254,.083,.069),stopper(start),stopper(start+.09)],4)
    curve+=join[5:-4]
    curve+=[stopper(start+(end-start)*i/84) for i in range(1,85)]
    tail=fair([stopper(end-.09),stopper(end),(.358,.024,.052),
               (.406,.0226,.022),(.475,.0226,.026),(.513,.0226,.005)],5)
    curve+=tail[6:]
    cord(m,curve,radius,.238)
    # Waxed whipping on the bitter end with three visible yarn tips.
    u=Vector(curve[-1])
    direction=(u-Vector(curve[-5])).normalized()
    m.pin(u-direction*.026,.0208,.039,'904836',CANVAS,12,direction,.003)
    for i in range(5):
        m.pin(u-direction*(.009+.008*i),.0213,.0036,hemp,CANVAS,12,direction)
    for i in range(3):
        q=tau*i/3
        d=direction*1.12+Vector((.22*cos(q),.13*sin(q),.27*cos(q)))
        p=u+Vector((.003*cos(q),.007*sin(q),.007*cos(q)))
        m.line(p-direction*.009,p+d*.019,.009,[wheat,hemp,bone][i],CANVAS,7)
    a=Vector(curve[0])
    d=(a-Vector(curve[3])).normalized()
    m.pin(a,.0209,.038,bronze,METAL,12,d,.002)
    m.pin(a+.019*d,.014,.0038,wheat,CANVAS,10,d)
    for v in m.mesh.verts:
        if v.co.z<0:
            v.co.z=0
    objects.append(m.commit(False))


def divemask():
    m=Part('divemask')
    border='de5837'
    lining='3d4952'
    aqua='235e6c'
    optical='214a5e'
    # Swept twin panes leave finger space next to the flexible nose pocket.
    path=fair([(.012,.076,0),(.03,.083,0),(.065,.081,0),(.079,.075,0),
               (.084,.06,0),(.081,.037,0),(.068,.026,0),(.04,.018,0),
               (.026,.022,0),(.016,.039,0),(.011,.058,0)],3,True)
    cx=.047
    cy=.053
    for s in (-1,1):
        def ring(k,depth,curve=.005):
            row=[]
            for p in path:
                x=cx+(p.x-cx)*k
                row.append((s*x,cy+(p.y-cy)*k,depth-curve*(x/.084)**2))
            return row
        def frame(profile,col,shader):
            skin(m,[ring(r,z) for r,z in profile],col,shader,False,s>0)
        # Outer seal with twin lips, rolled enamel frame and nickel lens rim.
        frame([(1.14,-.011),(1.205,-.015),(1.24,-.012),(1.19,-.006),
               (1.102,.018),(1.12,.029),(1.08,.039),(.87,.037),
               (.89,.02),(.98,-.002),(1.14,-.011)],rubber,RUBBER)
        frame([(1.197,-.014),(1.242,-.013),(1.242,-.01)],lining,RUBBER)
        frame([(1.11,.019),(1.139,.021),(1.143,.025),(1.12,.027)],lining,RUBBER)
        frame([(1.089,.026),(1.156,.03),(1.158,.039),(1.111,.044),
               (.96,.046),(.913,.042),(.903,.034),(1.089,.026)],border,GLOSS)
        frame([(.94,.044),(.944,.046),(.897,.0468),(.86,.045),(.86,.037)],steel,METAL)
        frame([(.865,.045),(.858,.0458),(.799,.0458),(.797,.042)],tar,RUBBER)
        # Keep a continuous curvature and shared normals through each lens.
        rings=skin(m,[ring(k,.04672-.0052*k*k) for k in (.83,.738,.5,.28,.13)],
                   lambda i,j:aqua if i==0 else optical,GLASS,False,s>0)
        centre=m.mesh.verts.new(vec((cx*s,cy,.04672-.005*(cx/.084)**2)))
        q=rings[-1]
        for a,b in zip(q,q[1:]+q[:1]):
            face(m,[a,centre,b] if s>0 else [b,centre,a],material(m,optical,GLASS))
        frame([(.86,.031),(.83,.03),(.803,.039)],midnight,GLASS)
        # Small cast-on catches rather than painted hinges.
        for x,y,z in [(.071,.082,.041),(.035,.015,.045),(.084,.035,.038)]:
            screw(m,s*x,y,z,x*36*s,.00192)
        m.box((s*.092,.055,.021),(.013,.031,.028),tar,RUBBER,.004,2)
        m.pin((s*.094,.054,.03),.0057,.038,steel,METAL,10,UP,.001)
        m.box((s*.097,.054,.016),(.008,.028,.03),border,GLOSS,.003,2)
        m.pin((s*.101,.057,.015),.0077,.003,brass,METAL,12,ACROSS,.0008)
        m.pin((s*.103,.057,.015),.004,.003,midnight,RUBBER,10,ACROSS)
        for k in range(3):
            m.box((s*.101,.047+k*.0034,.022),(.002,.0016,.009),rubber)
        m.box((s*.095,.052,-.015),(.008,.022,.035),rubber,RUBBER,.003,2)
        for k in range(5):
            m.box((s*.099,.054,-.008-k*.0045),(.002,.013,.0021),lining,RUBBER,.0008,1)
    # Moulded bridge and accordion-fold nose cup. The purge valve is offset
    # towards the chin to keep both panes clear when looking down.
    m.box((0,.071,.032),(.027,.024,.021),rubber,RUBBER,.008,3)
    m.box((0,.078,.043),(.022,.015,.009),border,GLOSS,.004,3)
    m.box((0,.079,.047),(.017,.009,.003),midnight,0,.0013,2)
    m.text('86',(0,.079,.0486),.005,ivory)
    profile=[(.0,.015,.026,.018),(.002,.021,.029,.023),(.006,.023,.032,.024),
             (.015,.021,.034,.027),(.023,.017,.031,.026),(.044,.014,.026,.024),
             (.068,.012,.02,.021),(.073,.008,.02,.02)]
    skin(m,[[(w*sin(tau*i/18),h,z+r*cos(tau*i/18)) for i in range(18)]
            for h,w,z,r in profile],rubber,RUBBER,False,False,True)
    for h in (.014,.019,.024):
        m.pipe([((.02-.24*(h-.014))*sin(k*.215),h,.034+.026*cos(k*.215))
                for k in range(-6,7)],.0014,lining,RUBBER,6)
    m.pin((0,.016,.06),.011,.008,gunmetal,METAL,18,FRONT,.0018)
    m.pin((0,.016,.064),.0085,.0029,brass,METAL,16,FRONT,.0009)
    m.pin((0,.016,.066),.0068,.0021,tar,RUBBER,16,FRONT)
    for i in range(-1,2):
        m.box((0,.016+.003*i,.067),(.009,.0015,.0011),lining)
    # Split silicone strap and keeper. Each band follows the head rather than
    # ending in a cut plane behind the metal clasps.
    for sign in (-1,1):
        def belt(a):
            k=.006+.008*sin(a)**2
            y=.053+sign*k
            r=.095
            z=.019-.125*sin(a)
            return [((r+u)*cos(a),y+v,z-u*sin(a)) for u,v in
                    [(-.002,-.0048),(-.001,-.0056),(.001,-.0056),(.002,-.0048),
                     (.002,.0048),(.001,.0056),(-.001,.0056),(-.002,.0048)]]
        skin(m,[belt(j*pi/38) for j in range(39)],rubber,RUBBER,False,True)
    m.box((0,.053,-.106),(.049,.041,.009),rubber,RUBBER,.004,3)
    m.box((0,.053,-.11),(.04,.019,.004),border,GLOSS,.0018,2)
    for j in range(-3,4):
        m.box((j*.005,.053,-.112),(.0018,.013,.0011),tar)
    objects.append(m.commit(False))


if __name__=='__main__':
    lifering()
    lantern()
    bollard()
    divemask()
    export('rescue.glb',objects)
