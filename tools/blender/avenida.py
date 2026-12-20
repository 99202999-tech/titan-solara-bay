"""Solara Bay street hardware. Run with Blender 5.3.1 in background mode.

Dimensions are in metres in the game's Y-up convention. The signal faces
local +Z. The street lamp arm sweeps towards -Z. Detail levels share the
footings, lamp centres and throw of the light so a swap never moves them.
"""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from atelier import Part, reset, export, finish, vec, pi, tau, sin, cos

UP=(0,1,0)
PETROL=(0x2d5152,13)
ENAMEL=(0x426563,13)
DARK=(0x243b3d,13)
IRON=(0x323838,0)
BLACK=(0x141b20,10)
RUBBER=(0x1e272d,10)
METAL=(0x9ea19b,2)
PEWTER=(0x6f7877,2)
BRASS=(0xb8884f,2)
COPPER=(0xc58348,13)
PORCELAIN=(0xd2c6a9,13)
AMBER=(0xe0a145,13)
FROST=(0xf7dc9f,5)
BULB=(0xffe6ae,5)


def skin(p,rings,paints,caps=False,closed=True):
    """Loft sections with a separate finish on each band, sharing the edge."""
    def material(spec):
        mat=finish(*spec)
        if mat not in p.mats:p.mats.append(mat)
        return p.mats.index(mat)
    def face(points,idx):
        poly=p.mesh.faces.new(points)
        poly.material_index=idx
    sections=[[p.mesh.verts.new(vec(q)) for q in ring] for ring in rings]
    n=len(sections[0])
    assert len(paints)==len(sections)-1 and all(len(s)==n for s in sections)
    for a,b,paint in zip(sections,sections[1:],paints):
        idx=material(paint)
        for i in range(n if closed else n-1):
            j=(i+1)%n
            face((a[i],a[j],b[j],b[i]),idx)
    if caps:
        face(list(reversed(sections[0])),material(paints[0]))
        face(sections[-1],material(paints[-1]))
    if not closed:
        face([ring[0] for ring in sections],material(paints[-1]))
        face([ring[-1] for ring in reversed(sections)],material(paints[-1]))


def cast(p,profile,paints,n=12,x=0,z=0,caps=False):
    rings=[[(x+r*cos(tau*i/n),y,z-r*sin(tau*i/n)) for i in range(n)] for y,r in profile]
    skin(p,rings,paints,caps)


def optic(p,y,profile,paints,n=16,x=0,caps=True):
    rings=[[(x+r*cos(tau*i/n),y+r*sin(tau*i/n),z) for i in range(n)] for z,r in profile]
    skin(p,rings,paints,caps)


def oval(p,profile,paints,n=16):
    rings=[[(w*cos(tau*i/n),y,z-d*sin(tau*i/n)) for i in range(n)] for y,w,d,z in profile]
    skin(p,rings,paints,True)


def plate(p,x,y,profile,paints,steps=2):
    # Each contour is depth, half width, half height, corner radius.
    def ring(z,w,h,r):
        verts=[]
        for k,(a,b) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for i in range(steps+1):
                theta=pi*.5*(k+i/steps)
                verts.append((x+(w-r)*a+r*cos(theta),y+(h-r)*b+r*sin(theta),z))
        return verts
    skin(p,[ring(*values) for values in profile],paints,True)


def bay_stamp(p,h,z,r):
    # The city foundry mark. Raised sun and wave on a two-tone brass rivet.
    optic(p,h,[(z-r*.20,r),(z+r*.04,r),(z+r*.10,r*.91),
               (z+r*.13,r*.84),(z+r*.09,r*.8)],
          [BLACK,PEWTER,BRASS,DARK],14)
    sun=[(-.47,.05),(-.47,.15),(-.4,.33),(-.21,.51),
         (0,.55),(.21,.51),(.4,.33),(.47,.15),(.47,.05)]
    rings=[[(x*r,h+y*r,z+d*r) for x,y in reversed(sun)] for d in (.085,.139)]
    skin(p,rings,[PORCELAIN],True)
    p.box((0,h-.107*r,z+.115*r),(1.2*r,.10*r,.071*r),*BRASS)
    p.box((0,h-.334*r,z+.115*r),(.72*r,.10*r,.071*r),*PORCELAIN)


def pedestal(p,signal):
    # Turned enamel plinth with an octagonal mounting flange, a rolled
    # edge, an inspection hatch and four galvanised anchor nuts.
    y=.153 if signal else .035
    cast(p,[(-.56 if signal else -.074,.176),(y,.215),(y+.029,.218),(y+.047,.206),
            (y+.052,.157),(y+.105,.141),(.667,.126),(.708,.129),(.719,.147),
            (.746,.147),(.772,.126),(.795,.112),(.862,.106)],
            [IRON,PEWTER,METAL,PEWTER,IRON,PETROL,ENAMEL,BRASS,BRASS,
             DARK,PETROL,IRON],12)
    for i in range(4):
        t=tau*(i+.5)/4
        p.pin((.178*cos(t),y+.068,.178*sin(t)),.021,.038,*METAL,n=6,axis=UP)
    plate(p,0,.446,[(.101,.075,.144,.017),(.142,.075,.144,.017),(.15,.062,.131,.017)],
          [DARK,PEWTER],1)
    p.pin((0,.535,.152),.011,.012,*BRASS,n=6)
    p.pin((0,.35,.152),.011,.012,*BRASS,n=6)
    bay_stamp(p,.446,.151,.044)


def visor(p,y,fine):
    # The hood is a swept sheet. The rolled edge projects furthest above
    # the lens, while the sides are cut away for oblique sight lines.
    n=14 if fine else 6
    def arc(radius,base,extent):
        ring=[]
        for i in range(n+1):
            a=pi*(1.24*i/n-.12)
            ring.append((cos(a)*radius,y+sin(a)*radius,base+extent*(.48+.52*sin(a))))
        return ring
    if fine:
        skin(p,[arc(.261,.126,0),arc(.277,.218,.214),
                arc(.276,.229,.214),arc(.26,.228,.214),arc(.253,.119,0)],
                [DARK,(0x78827f,13),IRON,BLACK],closed=False)
    else:
        skin(p,[arc(.261,.119,0),arc(.275,.229,.214),arc(.251,.119,0)],
             [DARK,BLACK],closed=False)


def lens(name,color,edge,core,far=False):
    # The local origin of every lit element is 246 mm in front of the
    # pole. Passive lenses in the housing always remain behind the glass.
    p=Part(name)
    if far:
        optic(p,0,[(-.095,.197),(-.019,.219),(.027,.201)],[IRON,(color,4)],8)
    else:
        # Concentric refracting steps pressed in thick coloured glass.
        # Each ridge catches a thin crescent of clear incandescent light.
        optic(p,0,[(-.048,.218),(-.019,.211),(-.005,.202),(.001,.196),(.001,.19),
                   (.014,.163),(.009,.157),(.021,.148),(.026,.13),(.021,.125),
                   (.033,.112),(.036,.095),(.031,.091),(.042,.083),(.045,.065),
                   (.042,.061),(.049,.05),(.051,.025)],
              [(edge,13),(edge,4),(color,4),(edge,4),
               (color,4),(edge,4),(color,4),(color,4),(edge,4),
               (color,4),(core,4),(color,4),(core,4),(color,4),
               (edge,4),(color,4),(core,4)],20)
    return p.commit()


def switchgear(p):
    # The yellow maintenance pod wraps around the mast. A removable rear
    # plate, captive screws and a ribbed black gland face the footway.
    cast(p,[(1.106,.102),(1.153,.14),(1.186,.158),(1.48,.158),
            (1.51,.162),(1.533,.139),(1.559,.102)],
         [IRON,BLACK,AMBER,IRON,PEWTER,IRON],12)
    plate(p,0,1.336,[(.116,.104,.125,.035),(.179,.104,.125,.033),(.192,.091,.111,.031)],
          [AMBER,COPPER],2)
    optic(p,1.345,[(.191,.066),(.201,.07),(.212,.063),(.219,.048)],
          [RUBBER,IRON,PEWTER],12)
    bay_stamp(p,1.345,.222,.044)
    for y in (1.267,1.416):
        for x in (-.066,.066):p.pin((x,y,.193),.0085,.009,*METAL,n=6)
    plate(p,0,1.346,[(-.178,.08,.096,.014),(-.131,.08,.096,.014)],[DARK],1)
    for i in range(3):
        p.box((0,1.29+i*.043,-.181),(.099,.013,.012),*BRASS)
    p.pipe([(-.095,1.482,-.038),(-.142,1.596,-.108),(-.124,1.744,-.079),
            (-.08,1.839,-.033)],.011,*RUBBER,n=6)


def signal(name,lod):
    p=Part(name)
    if lod==2:
        cast(p,[(-.48,.16),(1.146,.137),(1.5,.137),(3.511,.105)],
             [DARK,AMBER,DARK],4)
        plate(p,0,4.412,[(-.12,.362,.987,.088),(.164,.406,1.031,.126)],[IRON],1)
        return p.commit()
    fine=lod==0
    if fine:
        pedestal(p,True)
        # Match the twelve-sided plinth ring exactly, then carry the mast
        # through a threaded collar into the bottom of the signal shell.
        cast(p,[(.862,.106),(.881,.103),(1.066,.101),(1.609,.096),(2.784,.086),
                (2.795,.096),(2.847,.096),(2.858,.086),(3.18,.084),(3.233,.126),
                (3.314,.126),(3.353,.103),(3.361,.111),(3.37,.11),
                (3.386,.098),(3.455,.095)],
             [DARK,PETROL,PETROL,PETROL,BRASS,AMBER,BRASS,PETROL,DARK,
              PEWTER,IRON,DARK,BRASS,IRON,DARK],12)
        switchgear(p)
        # Recessed rear saddle and the conduit bend behind the upper box.
        p.pipe([(0,3.271,0),(0,3.327,-.084),(0,3.41,-.208),(0,3.516,-.254),
                (0,5.095,-.254),(0,5.164,-.214),(0,5.19,-.09)],.051,*DARK,n=8)
        for y in (3.768,4.481,5.048):
            p.line((0,y,-.248),(0,y,-.115),.067,*IRON,n=8)
            p.pin((0,y,-.298),.032,.021,*BRASS,n=6)
        p.pipe([(.046,3.198,-.056),(.138,3.245,-.192),(.161,3.392,-.256),
                (.145,3.554,-.231),(.137,3.574,-.089)],.014,*RUBBER,n=6)
        plate(p,0,4.412,[(-.172,.309,.939,.117),(-.114,.355,.986,.139),
                         (-.09,.366,.992,.136),(.063,.366,.992,.136)],
              [PETROL,DARK,IRON],3)
        plate(p,0,4.412,[(.058,.41,1.034,.15),(.084,.414,1.038,.155),
                         (.091,.407,1.031,.148),(.104,.368,.992,.109),(.109,.362,.986,.103)],
              [BLACK,PEWTER,PORCELAIN,BLACK],3)
        for y in (3.52,4.132,4.7,5.288):
            for s in (-1,1):p.pin((s*.301,y,.114),.017,.02,*PEWTER,n=6)
        for y in (3.78,4.42,5.06):
            p.pin((-.36,y,-.021),.036,.203,*PEWTER,n=7,axis=UP)
            p.pin((-.36,y,-.021),.039,.042,*IRON,n=7,axis=UP)
            p.box((.364,y,-.026),(.035,.099,.156),*BRASS)
    else:
        cast(p,[(-.49,.192),(.74,.142),(.828,.099),(3.49,.084)],[DARK,BRASS,PETROL],6)
        cast(p,[(1.14,.152),(1.53,.152)],[AMBER],6,caps=True)
        plate(p,0,4.412,[(-.164,.331,.962,.085),(.077,.41,1.038,.164),
                         (.112,.364,.99,.117),(.116,.36,.986,.114)],
              [DARK,PORCELAIN,BLACK],1)
    for h,tint in [(3.85,0x1f4742),(4.42,0x513627),(4.98,0x522728)]:
        if fine:
            optic(p,h,[(.104,.261),(.15,.268),(.174,.249),(.184,.223),
                       (.201,.219),(.215,.169),(.23,.067)],
                  [IRON,PEWTER,RUBBER,BLACK,(tint,13),(tint,13)],18)
        else:
            optic(p,h,[(.115,.257),(.168,.237),(.188,.214)],[IRON,BLACK],8)
        visor(p,h,fine)
    return p.commit()


def lantern(p,fine):
    if fine:
        # Distinct pressed shell, rain lip, gasket and prismatic opal bowl.
        oval(p,[(8.313,.238,.51,-2.698),(8.343,.28,.581,-2.698),
                (8.379,.28,.581,-2.698),(8.404,.26,.555,-2.698),
                (8.491,.244,.513,-2.667),(8.543,.19,.391,-2.629),
                (8.559,.109,.266,-2.61)],[IRON,PEWTER,BRASS,PETROL,ENAMEL,DARK],18)
        oval(p,[(8.168,.052,.129,-2.761),(8.188,.111,.294,-2.747),
                (8.219,.159,.383,-2.731),(8.235,.169,.407,-2.731),
                (8.251,.182,.427,-2.725),(8.296,.204,.454,-2.716),
                (8.328,.222,.478,-2.707)],[BULB,FROST,BULB,FROST,FROST,IRON],18)
        cast(p,[(8.552,.064),(8.581,.07),(8.611,.069),(8.63,.045)],
             [IRON,PEWTER,PORCELAIN],8,z=-2.77,caps=True)
        for s in (-1,1):
            p.box((s*.272,8.376,-2.704),(.026,.091,.163),*DARK,r=.011,segments=1)
            p.pin((s*.287,8.39,-2.704),.021,.012,*BRASS,n=6,axis=(1,0,0))
        # Two guard wires follow the bowl and turn into the rim.
        for z in (-2.926,-2.51):
            p.pipe([(-.221,8.322,z),(-.17,8.241,z),(-.121,8.193,z),
                    (-.046,8.174,z),(.046,8.174,z),(.121,8.193,z),
                    (.17,8.241,z),(.221,8.322,z)],.009,*PEWTER,n=5)
        for i in range(4):
            p.box((0,8.554,-2.513-i*.072),(.307,.044,.023),*DARK)
    else:
        oval(p,[(8.179,.152,.358,-2.736),(8.318,.223,.504,-2.705),
                (8.39,.273,.569,-2.698),(8.537,.182,.406,-2.65)],
             [FROST,PEWTER,PETROL],8)


def lamp(name,lod):
    p=Part(name)
    if lod==2:
        cast(p,[(-.12,.146),(7.301,.087)],[PETROL],4)
        p.pipe([(0,7.17,0),(0,7.884,-.256),(0,8.293,-.863),
                (0,8.407,-2.544)],.101,*PETROL,n=4)
        oval(p,[(8.168,.122,.348,-2.75),(8.335,.263,.61,-2.7),
                (8.538,.203,.466,-2.66)],[FROST,PETROL],6)
        return p.commit()
    fine=lod==0
    if fine:
        pedestal(p,False)
        cast(p,[(.862,.106),(.898,.129),(.926,.129),(.957,.108),
                (6.974,.073),(6.988,.091),(7.072,.091),(7.099,.088),(7.184,.08)],
             [BRASS,COPPER,DARK,PETROL,IRON,BRASS,DARK,IRON],12)
        p.pipe([(0,7.173,0),(0,7.417,-.026),(0,7.623,-.099),(0,7.845,-.244),
                (0,8.037,-.441),(0,8.182,-.685),(0,8.284,-.982),
                (0,8.347,-1.318),(0,8.39,-1.762),(0,8.418,-2.307)],.078,*PETROL,n=10)
        p.pipe([(0,7.057,-.054),(0,7.368,-.206),(0,7.646,-.417),
                (0,7.909,-.715),(0,8.104,-1.027),(0,8.211,-1.309),
                (0,8.333,-1.868)],.035,*ENAMEL,n=7)
        p.pipe([(.04,7.129,0),(.07,7.29,-.091),(.08,7.501,-.268),
                (.069,7.658,-.388),(.042,7.797,-.581),(.025,7.957,-.715)],.014,*RUBBER,n=6)
        p.lathe((0,8.407,-2.11),[(-.186,.107),(-.105,.121),(-.068,.097),
                     (.092,.097),(.111,.111),(.136,.111),(.162,.091)],*PEWTER,n=10)
        p.pin((0,8.409,-2.039),.099,.042,*BRASS,n=10)
        p.pin((0,8.356,-1.329),.092,.074,*BRASS,n=10)
    else:
        cast(p,[(-.103,.17),(.773,.134),(.856,.106),(7.266,.071)],[DARK,BRASS,PETROL],6)
        p.pipe([(0,7.157,0),(0,7.756,-.17),(0,8.116,-.587),
                (0,8.318,-1.107),(0,8.414,-2.393)],.083,*PETROL,n=5)
        p.line((0,7.083,0),(0,8.382,-1.735),.041,*PETROL,n=4)
    lantern(p,fine)
    return p.commit()


def cavity(part):
    """Trace short cosine-distributed rays about each shared normal.

    The light estimate is kept in vertex alpha for the game's ambient
    lighting. White RGB preserves the unmodified linear glTF pigments.
    """
    from mathutils.bvhtree import BVHTree
    data=part.data
    coords=[v.co.copy() for v in data.vertices]
    faces=[tuple(f.vertices) for f in data.polygons]
    tree=BVHTree.FromPolygons(coords,faces)
    attribute=data.color_attributes.new(name='Cavity',type='BYTE_COLOR',domain='POINT')
    rays=[]
    for j in range(24):
        r=math.sqrt((j+.5)/24)
        angle=j*2.39996323
        rays.append((r*cos(angle),r*sin(angle),math.sqrt(1-r*r)))
    for v,val in zip(data.vertices,attribute.data,strict=True):
        n=v.normal.normalized()
        u=n.orthogonal().normalized()
        w=n.cross(u)
        origin=v.co+n*.0011
        darkness=0
        for a,b,c in rays:
            _,_,_,reach=tree.ray_cast(origin,u*a+w*b+n*c,.33)
            if reach is not None:
                darkness+=(1-reach/.33)**.83
        val.color=(1,1,1,max(.375,1-.87*darkness/len(rays)))


if __name__=='__main__':
    reset()
    parts=[]
    for level,suffix in enumerate(('', 'Mid','Far')):
        parts.append(signal('signal'+suffix,level))
        parts.append(lamp('lamp'+suffix,level))
    for far in (False,True):
        suffix='Far' if far else ''
        parts.append(lens('signalRed'+suffix,0xf31b0d,0xaa1708,0xff4a31,far))
        parts.append(lens('signalGreen'+suffix,0x1edf74,0x0fa252,0x4affad,far))
    for part in parts:
        if part.name in ('signal','lamp','signalMid','lampMid'):cavity(part)
        part.data.calc_loop_triangles()
        print(part.name,len(part.data.loop_triangles),'triangles')
    export('avenida.glb',parts,blend=True)
