"""TITAN • Radio Horizonte beach stage, summer 1989.

Rebuild from the repository root with Blender 5.3.1:
blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/blender/stage.py

Local +Z faces the live broadcast by the promenade. Local -Z faces the beach
audience. The stage stands on the old 15.77 by 7.77 m site and has the same
0.76 m deck height. The skirt reaches into the sloping sand on either side.
Moving and repeated parts are assembled in src/render/stage.js.
"""
from pathlib import Path
import sys
from math import cos, sin, pi, tau, sqrt
sys.path.insert(0,str(Path(__file__).parent))
from atelier import Part, reset, export, vec, bmesh, Vector, finish

SIDES=(-1,1)
UP,RIGHT=(0,1,0),(1,0,0)
INK='0d1022'
SOOT='151c2d'
IRON='35445b'
MID='455c75'
STEEL='a9bed1'
PEARL='e6e8df'
STEAM='f5e1b5'
HONEY='e8a343'
BRASS='ba7331'
OXIDE='802c39'
RED='ed253e'
CORAL='f75537'
BERRY='e12864'
ORANGE='ff8438'
YELLOW='ffcd55'
ICE='6cf8ed'
AQUA='15bfc0'
TEAL='087982'
OCEAN='135270'
NAVY='12365a'
VIOLET='2c234c'
BLUE='296297'
LEATHER='412237'
DECK=.76
# Titan shader families. The stage uses steady light sources only.
METAL,GLOW,LAMP,RUBBER,CLOTH,GLOSS=2,4,5,10,11,13


def face(m,points,color,shader=0):
    mat=finish(color,shader)
    if mat not in m.mats:
        m.mats.append(mat)
    geom=m.mesh
    poly=geom.faces.new([geom.verts.new(vec(p)) for p in points])
    poly.material_index=m.mats.index(mat)


def prism(m,path,z,depth,color,shader=0):
    """Cut an extruded sign or wooden body from its face outline."""
    b=bmesh.new()
    rings=[[b.verts.new(vec((x,y,q))) for x,y in path] for q in (z-depth,z)]
    b.faces.new(rings[0])
    b.faces.new(rings[1])
    for i in range(len(path)):
        b.faces.new([ring[i-1] for ring in rings]+[ring[i] for ring in reversed(rings)])
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
    m.include(b,(0,0,0),color,shader)


def round_rect(width,height,r,n=5):
    out=[]
    for j in range(4):
        x=(width*.5-r)*(1 if j in (0,3) else -1)
        y=(height*.5-r)*(1 if j in (0,1) else -1)
        for k in range(n+1):
            a=pi*.5*(j+k/n)
            out.append((x+r*cos(a),y+r*sin(a)))
    return out


def fillet(path,radius,n=3):
    out=[]
    for i,p in enumerate(path):
        c=Vector(p)
        a,b=Vector(path[i-1])-c,Vector(path[(i+1)%len(path)])-c
        r=min(radius,a.length*.45,b.length*.45)
        a.normalize()
        b.normalize()
        for k in range(n+1):
            t=k/n
            out.append(c+r*(a*(1-t)**2+b*t*t))
    return out


def cubic(a,b,c,d,steps=8):
    out=[]
    for k in range(steps+1):
        t=k/steps
        out.append(tuple(x*(1-t)**3+3*y*(1-t)**2*t+3*z*(1-t)*t*t+w*t**3
                         for x,y,z,w in zip(a,b,c,d)))
    return out


def run(m,points,r,color,shader=METAL,n=7):
    m.pipe(points,r,color,shader,n)


def hoop(m,p,ring,thickness,color,shader=METAL,axis=(0,0,1),n=20):
    h=.5*thickness
    m.lathe(p,[(-h,ring),(.2*h,ring),(.88*h,ring-.4*h),
               (h,ring-1.6*h),(-h,ring-2*h)],color,shader,n,axis,False)


def platform(m):
    # A rolled edge, four aluminium frame rails and an accordion-fold skirt.
    # The sand slopes down 41 cm under the platform towards the sea.
    m.box((0,.198,0),(15.58,1.05,7.53),SOOT,CLOTH,.102,2)
    for k,y,col in [(0,.313,IRON),(1,.487,TEAL),(2,.652,STEEL),(3,.724,IRON)]:
        path=round_rect(15.615+.022*k,7.625+.019*k,.303,5)
        run(m,[(x,y,z) for x,z in path+[(path[0][0],path[0][1]-.007)]],.025 if k<2 else .038,col)
    for s in SIDES:
        bottom=-.311 if s<0 else .104
        for i in range(44):
            a=(i-22)*.338
            for k,c in enumerate((NAVY,OCEAN,IRON,NAVY)):
                u=a+.0845*k
                p=s*(3.772+.039*(1-cos(k*pi/2)))
                q=s*(3.772+.039*(1-cos((k+1)*pi/2)))
                pts=[(u,bottom,p),(u+.0845,bottom,q),(u+.0845,.589,q),(u,.589,p)]
                face(m,pts if s>0 else list(reversed(pts)),c,CLOTH)
        m.box((0,.547,s*3.851),(15.05,.129,.054),SOOT,RUBBER)
        for i in range(8):
            x=(i-3.5)*1.87
            m.box((x,.551,s*3.877),(1.802,.028,.012),
                  AQUA if abs(x)>2 else CORAL,GLOW)
        for i in range(7):
            x=(i-3)*2.281
            m.box((x,.657,s*3.852),(.104,.168,.038),MID,METAL)
            m.pin((x,.682,s*3.876),.027,.023,PEARL,METAL,6)
    # Continuous stained plywood panels, non-overlapping plank tops.
    m.box((0,.681,0),(15.713,.094,7.684),LEATHER,RUBBER,.043,2)
    boards=['985945','925242','9c6047','965942','9c5d43','895447']
    for i in range(31):
        z=(i-15)*.246
        face(m,[(-7.811,.76,z-.123),(-7.811,.76,z+.123),
                (7.811,.76,z+.123),(7.811,.76,z-.123)],boards[(i*5)%len(boards)])
    for s in SIDES:
        for i in range(3):
            m.box((0,.75,s*(3.67-.058*i)),(15.39,.026,.034),
                  (STEEL,IRON,HONEY)[i],METAL)
        m.box((s*7.785,.752,0),(.163,.029,7.37),MID,METAL)
        for x in (-5.6,-2.14,2.14,5.6):
            m.box((x,.763,s*2.995),(.195,.004,.034),STEAM)
            m.box((x,.765,s*2.959),(.034,.004,.112),STEAM)


def ridge(x):
    return 7.892-2.081*(x/7.64)**2


def canopy(m):
    # Shallow scallops between arched bows keep the vinyl under tension.
    ribs=[-3.65,-2.47,-1.23,0,1.23,2.47,3.65]
    def height(x,z,lift=0):
        return ridge(x)-.084*(abs(z)/3.65)**2+lift
    for side in SIDES:
        m.line((side*7.619,5.622,-3.559),(side*7.619,5.622,3.559),.064,MID,METAL)
    for i,z in enumerate(ribs):
        curve=[(x,height(x,z,-.064),z) for x in (j*7.646/20 for j in range(-20,21))]
        run(m,curve,.061,STEEL)
        if not i:
            continue
        z0=ribs[i-1]
        # Rounded creases in the coated fabric. Shared nodes create continuous
        # normals on the convex arch, unlike a row of individual boxes.
        cloth=bmesh.new()
        rails=[]
        for k in range(6):
            q=z0+(z-z0)*k/5
            l=.014-.073*sin(pi*k/5)
            rails.append([cloth.verts.new(vec((x,height(x,q,l),q))) for x,_,_ in curve])
        for a,b in zip(rails,rails[1:]):
            for j in range(1,len(a)):
                cloth.faces.new([a[j-1],b[j-1],b[j],a[j]])
        m.include(cloth,(0,0,0),[OCEAN,TEAL,BLUE,OCEAN,TEAL,BLUE][i-1],CLOTH)
    for j in range(-4,5):
        x=j*1.786
        y=ridge(x)-.201
        m.line((x,y,-3.574),(x,y,3.574),.042,IRON,METAL)
    for s in SIDES:
        # The short ends have a fluted red windscreen with a hand cut hem.
        for k in range(16):
            z=-3.357+k*.42
            a=.21-.051*cos(k*.78)
            face(m,[(s*7.595,5.7,z),(s*7.595,5.7,z+.422),
                    (s*7.595,5.46,z+.422),(s*7.63,5.25-a,z+.206),
                    (s*7.595,5.46,z)],CORAL if k%2 else RED,CLOTH)
        # Cross ties and end braces.
        for y in (5.236,5.683):
            m.line((s*7.36,y,-3.443),(s*7.36,y,3.443),.052,STEEL,METAL)
        for k in range(10):
            a=5.236+.447*(k%2)
            m.line((s*7.36,a,-3.388+.677*k),(s*7.36,10.919-a,-2.711+.677*k),
                   .026,MID,METAL,6)


def tower():
    m=Part('stageTower')
    # Four splayed, braced legs. A machined shoe keeps each one above the
    # floorboards. The feeder drops are secured to the inside of the truss.
    base=.76
    for y,dim,h,c in [(.804,.693,.088,IRON),(.891,.619,.099,STEEL),
                      (1.01,.551,.184,MID),(1.15,.608,.111,IRON),
                      (5.238,.622,.134,IRON),(5.593,.648,.162,MID)]:
        m.box((0,y,0),(dim,h,dim),c,METAL,.017,1)
    for x in (-.215,.215):
        for z in (-.215,.215):
            m.line((x,base+.107,z),(x,5.68,z),.053,STEEL,METAL)
            for y in (1.34,3.31,5.059):
                m.pin((x,y,z),.065,.104,IRON,METAL,8,UP)
    corners=[(-.215,-.215),(.215,-.215),(.215,.215),(-.215,.215)]
    for j,(x,z) in enumerate(corners):
        a,b=corners[j-1]
        for k in range(9):
            y=1.156+k*.453
            dy=.449 if (k+j)%2==0 else -.449
            m.line((a,y+.226-.5*dy,b),(x,y+.226+.5*dy,z),.022,STEEL,METAL,5)
    run(m,[(-.18,5.546,-.013),(-.173,4.87,.157),(-.151,2.265,.209),
           (-.121,1.4,.202),(-.015,.915,.118)],.024,INK,RUBBER)
    m.line((0,1.376,.267),(0,5.072,.267),.039,ICE,GLOW)
    for y in (1.352,3.387,5.041):
        m.box((0,y,.251),(.53,.049,.036),SOOT,RUBBER)
    return m.commit()



def ribbon(m,x,y,z,width,height,depth,color,shader=0):
    prism(m,[(x+u,y+v) for u,v in round_rect(width,height,.48*height,3)],z,depth,color,shader)


def skyline(m,distant=0):
    # Nine customised, oblique capitals, hand cut from the same 12 x 12
    # modular grid. The stepped face casts a permanent pink drop shadow.
    o=[(2,0),(10,0),(12,2),(12,10),(10,12),(2,12),(0,10),(0,2)]
    oh=[(4,3),(8,3),(8.8,3.8),(8.8,8.2),(8,9),(4,9),(3.2,8.2),(3.2,3.8)]
    chars={
        'H':([(0,0),(3.2,0),(3.2,4.6),(8.8,4.6),(8.8,0),(12,0),(12,12),(8.8,12),(8.8,7.5),(3.2,7.5),(3.2,12),(0,12)],[]),
        'O':(o,oh),
        'R':([(0,0),(3.2,0),(3.2,3.8),(5.5,3.8),(8.5,0),(12.3,0),(9,4),(10.2,4),(12,5.8),(12,10),(10,12),(0,12)],[(3.2,6.45),(8.05,6.45),(8.8,7.2),(8.8,8.45),(8.05,9.2),(3.2,9.2)]),
        'I':([(0,0),(4,0),(4,12),(0,12)],[]),
        'Z':([(0,0),(12,0),(12,3),(4.8,3),(12,9.3),(12,12),(0,12),(0,9),(7.2,9),(0,2.7)],[]),
        'N':([(0,0),(3.1,0),(3.1,7.2),(9,0),(12,0),(12,12),(8.9,12),(8.9,4.8),(3,12),(0,12)],[]),
        'T':([(4.3,0),(7.7,0),(7.7,9),(12,9),(12,12),(0,12),(0,9),(4.3,9)],[]),
        'E':([(0,0),(12,0),(12,3),(3.2,3),(3.2,4.8),(10.4,4.8),(10.4,7.45),(3.2,7.45),(3.2,9),(12,9),(12,12),(0,12)],[])
    }
    words='HORIZONTE'
    width=lambda c:4 if c=='I' else 12
    left=-.5*(sum(width(c) for c in words)+2*len(words)-2)
    for c in words:
        profile,hole=chars[c]
        def set_text(p):
            return [((left+x+.195*(y-6))*.064,4.89+y*.065) for x,y in p]
        front=set_text(profile)
        if distant:
            face(m,[(distant*x,y,distant*3.707) for x,y in front],STEAM,GLOW)
            if hole:
                face(m,[(distant*x,y,distant*3.797) for x,y in set_text(hole)],NAVY)
        else:
            prism(m,[(x-.044,y-.073) for x,y in front],3.684,.106,BERRY,GLOW)
            prism(m,front,3.746,.078,STEAM,GLOW)
            if hole:
                face(m,[(x,y,3.753) for x,y in set_text(hole)],NAVY)
        left+=width(c)+2


def signature(m):
    # A single-line neon signature. Separate wire and tubing depths keep
    # the blue stroke legible over the striped sunset.
    pieces=[
      [(-1.34,.005),(-1.24,.311),(-1.135,.65),(-1.06,.782)],
      [(-1.536,.392),(-1.644,.75),(-.91,1.04),(-.682,.806),
       (-.535,.571),(-1.022,.407),(-1.192,.371),
       (-.859,.459),(-1.128,-.094),(-.699,.034)],
      [(-.261,.364),(-.53,.61),(-.863,-.08),(-.561,.048),
       (-.404,.091),(-.336,.291),(-.256,.437)],
      [(-.256,.437),(-.384,.094),(-.395,-.119),(-.06,.237)],
      [(.36,.373),(.12,.589),(-.293,-.095),(.064,.046),
       (.306,.165),(.524,.678),(.6,.861),(.414,.613),(.04,-.311),(.697,.228)],
      [(.77,.437),(.631,.143),(.554,-.123),(.996,.221)],
      [(1.26,.44),(1.032,.472),(.776,-.064),(1.041,.039),
       (1.32,.151),(1.418,.601),(1.23,.425),(1.136,.259),(1.422,.241),(1.558,.348)]
    ]
    for piece in pieces:
        curve=[piece[0]]
        for k in range(0,len(piece)-1,3):
            curve.extend(cubic(*piece[k:k+4],steps=8)[1:])
        for z,r,c,mat in [(3.632,.074,VIOLET,0),(3.719,.037,ICE,GLOW)]:
            line=[(1.225*x,5.845+.98*y+.09*x,z) for x,y in curve]
            # Split the tubing at tight cusps instead of twisting the
            # inside of a bend into overlapping or inverted triangles.
            begin=0
            for j in range(1,len(line)-1):
                u=Vector(line[j])-Vector(line[j-1])
                v=Vector(line[j+1])-Vector(line[j])
                if min(u.length,v.length)<r*1.81*u.angle(v):
                    run(m,line[begin:j+1],r,c,mat)
                    begin=j
            run(m,line[begin:],r,c,mat)
    m.pin((1.052,6.565,3.629),.087,.072,VIOLET,0,12)
    m.pin((1.052,6.565,3.718),.059,.063,ICE,GLOW,12)


def badge():
    m=Part('stageBadge')
    # Arched lighting gantry with triangular webbing. The piping follows
    # the same parabolic edge as the individual cloth panels.
    for dz,dy,r,c,mat in [(3.648,-.075,.07,BRASS,METAL),
                          (3.703,-.138,.039,ICE,GLOW),
                          (3.285,-.224,.067,STEEL,METAL),
                          (3.285,-.705,.055,STEEL,METAL)]:
        run(m,[(i*.382,ridge(i*.382)+dy,dz) for i in range(-20,21)],r,c,mat)
    for k in range(-12,12):
        x=k*.609
        m.line((x,ridge(x)-.705+.481*(k%2),3.29),
               (x+.609,ridge(x+.609)-.224-.481*(k%2),3.29),.032,STEEL,METAL,6)
    for i in range(-6,7):
        x=i*1.218
        h=ridge(x)
        m.line((x,h-.705,3.283),(x,h-.199,3.283),.046,MID,METAL,7)
        if abs(i) in (1,3):
            m.line((x,h-.68,3.28),(x,5.279,3.378),.065,IRON,METAL,7)
    for s in SIDES:
        curve=cubic((s*4.,6.46,3.268),(s*4.867,5.528,3.253),(s*6.278,5.312,3.118),
                    (s*7.304,5.515,3.345))
        run(m,curve,.017,SOOT,RUBBER)
        for k in range(7):
            x=s*(4.513+.382*k)
            h=ridge(x)-.512
            m.pin((x,h,3.46),.111,.131,IRON,METAL,10)
            m.pin((x,h,3.553),.088,.066,[CORAL,ORANGE,YELLOW,ICE][k%4],GLOW,10)
    # Winged, lacquered enamel, with separate sun and racing stripes.
    path=[(-4.547,5.912),(-1.796,6.466),(-.997,6.417),(.71,6.593),
          (2.062,6.672),(4.512,5.895),(3.988,4.587),(-4.146,4.587)]
    prism(m,fillet(path,.217,4),3.537,.224,IRON,METAL)
    prism(m,fillet([(.977*x,5.533+(y-5.533)*.944) for x,y in path],.177,4),
          3.584,.056,NAVY,GLOSS)
    for s in SIDES:
        for i,col in enumerate((ORANGE,CORAL,BERRY)):
            x=s*(3.904-.033*i)
            ribbon(m,x,5.712-.309*i,3.367,3.182-.245*i,.171,.132,col,GLOW)
        for i in range(3):
            r=.248+.172*i
            run(m,[(s*(2.188+r*cos(t/8)),6.129+r*sin(t/8),3.656) for t in range(-4,7)],
                .028,ICE,GLOW,6)
    for i,col in enumerate((BERRY,RED,CORAL,ORANGE,YELLOW,STEAM)):
        r=1.039
        y=5.841+.207*i
        w=2*sqrt(max(.014,r*r-(y-5.836)**2))
        ribbon(m,0,y,3.608,w+.074,.16,.12,col,GLOW)
    for i,col in enumerate((CORAL,HONEY)):
        ribbon(m,0,4.753-.079*i,3.64,7.863-.261*i,.04,.109,col,GLOW)
    # The inside fascia is visible over the band from the opposite side.
    # Lettering faces into the stage, at a different height to the logo.
    ribbon(m,0,5.346,3.376,4.522,.947,.211,NAVY,GLOSS)
    ribbon(m,0,4.801,3.344,4.027,.058,.168,ICE,GLOW)
    first=len(m.mesh.verts)
    m.text('SOLARA LIVE',(0,5.385,3.145),.369,STEAM,GLOW,.012,1.103)
    m.mesh.verts.ensure_lookup_table()
    for vert in list(m.mesh.verts)[first:]:
        vert.co.x*=-1
        vert.co.y=-2*3.145-vert.co.y
    skyline(m)
    signature(m)
    return m.commit()


def speaker():
    m=Part('stageSpeaker')
    # A two-woofer touring system with a compression horn, protective corner
    # irons, recessed handles and basket bolts. Feet sit on the plywood.
    for s in SIDES:
        for t in SIDES:
            m.pin((s*.442,.812,t*.351),.082,.104,INK,RUBBER,10,UP)
    for k in range(2):
        y=1.437+k*1.173
        m.box((0,y,0),(1.236,1.161,1.013),SOOT,CLOTH,.057,2)
        m.box((0,y,.493),(1.156,1.066,.069),INK,CLOTH,.033,2)
        m.lathe((0,y,.546),[(-.013,.456),(.012,.491),(.044,.481),
                            (.045,.424),(.014,.381)],MID,METAL,24,caps=False)
        m.lathe((0,y,.558),[(-.019,.063),(.007,.225),(.042,.349),
                            (.056,.373),(.046,.396),(.011,.424)],IRON,RUBBER,24)
        m.lathe((0,y,.562),[(-.013,.171),(.018,.169),(.097,.107),(.113,.039)],
                SOOT,GLOSS,18)
        for i in range(10):
            a=tau*i/10
            m.pin((cos(a)*.453,y+sin(a)*.453,.593),.018,.016,STEEL,METAL,6)
        for s in SIDES:
            for t in SIDES:
                m.box((s*.559,y+t*.531,.476),(.124,.107,.099),STEEL,METAL,.017,1)
            m.box((s*.617,y,-.035),(.021,.321,.438),MID,METAL)
            m.box((s*.637,y,-.035),(.032,.267,.389),INK,RUBBER)
            m.line((s*.669,y,-.219),(s*.669,y,.151),.032,STEEL,METAL)
        m.box((0,y-.532,.54),(.24,.048,.034),CORAL if k else ICE,GLOW)
        # Rear patch panel, line input, link cable, heat sink and bump stops.
        m.box((0,y,-.515),(.448,.562,.034),IRON,METAL)
        m.box((0,y,-.537),(.391,.503,.023),INK,RUBBER)
        for t in SIDES:
            m.box((t*.505,y,-.513),(.031,.941,.024),MID,METAL)
            m.pin((t*.086,y-.047,-.561),.048,.042,STEEL,METAL,8)
            m.pin((t*.086,y-.047,-.583),.034,.029,SOOT,RUBBER,7)
        for i in range(4):
            m.box((0,y+.056+i*.041,-.552),(.28,.019,.016),MID,METAL)
        m.box((0,y-.178,-.552),(.204,.032,.016),CORAL if k else AQUA,GLOSS)
    run(m,cubic((.082,1.39,-.601),(.614,1.053,-.769),(.389,2.185,-.743),(-.082,2.563,-.601)),.016,SOOT,RUBBER,6)
    y=3.478
    m.box((0,y,0),(1.207,.543,.944),SOOT,CLOTH,.037,2)
    m.box((0,y,.456),(1.072,.426,.046),IRON,0,.019,1)
    m.box((0,y,.49),(.969,.336,.037),INK)
    for s in SIDES:
        m.box((0,y+s*.113,.516),(.884,.018,.023),MID,METAL)
    for i in range(-2,3):
        m.box((.163*i,y,.52),(.021,.226,.03),SOOT,RUBBER)
    return m.commit()


def spot():
    # The pivot is the centre of the U-bolt. Optical axis +Z. All colours
    # are steady, and the renderer can independently turn off the motion.
    m=Part('stageSpot')
    m.lathe((0,0,0),[(-.319,.113),(-.303,.165),(-.207,.216),
                     (.101,.211),(.215,.273),(.303,.273)],IRON,METAL,16)
    for u,r,c in [(-.174,.229,SOOT),(-.111,.228,SOOT),(.099,.231,STEEL),
                  (.211,.281,SOOT),(.271,.291,MID)]:
        m.pin((0,0,u),r,.035,c,METAL,16)
    m.pin((0,0,.309),.242,.047,'ffffff',1,20)
    m.lathe((0,0,.341),[(-.022,.19),(.018,.211),(.044,.152),(.057,.071)],
            'fff3cc',GLOW,20)
    for s in SIDES:
        m.pin((s*.238,0,0),.072,.112,IRON,METAL,8,RIGHT)
        m.pin((s*.285,0,0),.05,.072,PEARL,METAL,6,RIGHT)
    return m.commit()


def yoke():
    m=Part('stageYoke')
    run(m,[(-.281,-.029,0),(-.281,.349,0),(-.217,.416,0),
           (.217,.416,0),(.281,.349,0),(.281,-.029,0)],.034,STEEL)
    m.pin((0,.477,0),.085,.127,SOOT,METAL,10,UP)
    m.pin((0,.543,0),.099,.054,STEEL,METAL,8,UP)
    m.line((0,.527,0),(0,.566,.049),.038,MID,METAL)
    run(m,[(.19,.425,0),(.373,.396,.041),(.378,.183,.022),
           (.201,.066,-.129)],.014,INK,RUBBER,5)
    return m.commit()


def stand(m,x,z,floor,height,col=STEEL):
    # Tripod, telescopic ferrule, tightened clamp and rubber end shoes.
    for i in range(3):
        a=tau*i/3
        px,pz=x+.244*cos(a),z+.244*sin(a)
        m.line((x,floor+.242,z),(px,floor+.034,pz),.014,col,METAL,6)
        m.pin((px,floor+.024,pz),.029,.048,INK,RUBBER,7,UP)
    m.line((x,floor+.089,z),(x,height,z),.0145,col,METAL,7)
    for y in (floor+.196,(height+floor)*.5):
        m.pin((x,y,z),.026,.061,IRON,METAL,8,UP)


def cymbal(m,x,y,z,r,axis=UP):
    # Spun brass with a stepped bell rim and a felt isolation bushing.
    m.lathe((x,y,z),[(-.013,r*.18),(-.012,r*.78),(-.02,r),(-.008,r),
                     (.011,r*.55),(.028,r*.338),(.067,r*.198),(.072,.018)],
            HONEY,METAL,20,axis)
    m.pin((x,y+.071,z),.03,.026,INK,RUBBER,8,axis)
    m.pin((x,y+.091,z),.022,.03,STEEL,METAL,6,axis)


def tom(m,x,y,z,r,h):
    m.pin((x,y,z),r,h,OXIDE,GLOSS,18,UP,.018)
    for s in SIDES:
        t=y+s*h/2
        m.pin((x,t,z),r+.005,.029,STEEL,METAL,18,UP)
        m.pin((x,t+s*.016,z),r-.014,.009,PEARL,CLOTH,18,UP)
        m.pin((x,t-s*.041,z),r+.004,.021,RED,GLOSS,18,UP)
    for k in range(6):
        a=k*tau/6
        m.pin((x+r*cos(a),y,z+r*sin(a)),.013,h+.04,STEEL,METAL,6,UP)


def drums(m):
    # Drum riser, shell kit, brass, hardware and a hand painted bass skin.
    f=.974
    riser=round_rect(3.069,2.978,.344,5)
    m.box((0,.857,-.014),(3.085,.194,2.981),SOOT,CLOTH,.083,2)
    for y,c in [(.834,MID),(.923,STEEL)]:
        run(m,[(x,y,z) for x,z in riser+[(riser[0][0],riser[0][1]-.031)]],.018,c)
    m.box((0,.955,-.014),(3.013,.038,2.902),LEATHER,CLOTH,.016,1)
    for s in SIDES:
        m.box((0,.872,s*1.49),(2.441,.022,.029),CORAL,GLOW)
        for t in SIDES:
            m.box((s*1.122,.861,t*1.497),(.091,.173,.044),STEEL,METAL)
    y=f+.402
    m.pin((0,y,.077),.382,.686,RED,GLOSS,26,chamfer=.018)
    for s in SIDES:
        z=.077+.337*s
        m.pin((0,y,z),.397,.062,IRON,METAL,26)
        m.pin((0,y,z+s*.038),.368,.022,STEAM if s>0 else INK,CLOTH,26)
        hoop(m,(0,y,z+s*.041),.398,.028,STEEL,n=26)
        m.pin((0,y,z-s*.108),.384,.026,OXIDE,GLOSS,24)
        m.pin((0,y,z-s*.171),.384,.023,HONEY,METAL,24)
        m.line((s*.322,y-.087,.298),(s*.47,f+.025,.437),.021,STEEL,METAL,7)
        m.pin((s*.47,f+.026,.437),.038,.052,SOOT,RUBBER,7,UP)
    for k in range(10):
        a=tau*(k+.5)/10
        x,t=.39*cos(a),y+.39*sin(a)
        m.pin((x,t,.072),.012,.735,STEEL,METAL,6)
        m.pin((x,t,.429),.021,.067,STEEL,METAL,6)
        m.pin((x,t,-.277),.021,.054,STEEL,METAL,6)
    # The band shares the station's striped solar emblem.
    m.pin((0,y+.004,.472),.264,.014,NAVY,GLOSS,24)
    for i,c in enumerate((BERRY,RED,CORAL,ORANGE,YELLOW,STEAM)):
        h=(i-2.5)*.064
        w=2*sqrt(.217**2-h*h)
        ribbon(m,0,y+.004+h,.491,w,.0515,.019,c,GLOW)
    m.pin((-.181,y-.208,.49),.058,.026,IRON,METAL,14)
    m.pin((-.181,y-.208,.506),.048,.013,INK,RUBBER,14)
    m.line((0,1.688,.078),(0,1.956,.078),.031,STEEL,METAL,8)
    m.line((-.236,1.976,.078),(.236,1.976,.078),.024,STEEL,METAL,8)
    tom(m,-.231,1.915,.078,.199,.296)
    tom(m,.234,1.948,.078,.181,.254)
    tom(m,-.673,1.495,-.35,.258,.388)
    for i in range(3):
        x,z=-.673+.232*cos(i*tau/3),-.35+.232*sin(i*tau/3)
        m.line((x,1.453,z),(x,f,z),.018,STEEL,METAL,6)
    tom(m,.431,1.647,-.502,.213,.151)
    stand(m,.431,-.502,f,1.627)
    for a,b in [((.309,1.756,-.346),(.558,1.746,-.654)),
                ((.473,1.768,-.348),(.402,1.759,-.706))]:
        m.line(a,b,.011,STEAM,0,6)
    for x,z,y,r,a in [(-.97,.342,2.364,.354,(-.133,1,.17)),
                      (.733,.293,2.422,.297,(.064,1,.074)),
                      (-1.069,-.537,2.088,.324,(.153,1,-.068)),
                      (.966,-.558,1.932,.23,UP)]:
        stand(m,x,z,f,y+.131)
        cymbal(m,x,y,z,r,a)
    cymbal(m,.966,1.894,-.558,.221)
    stand(m,0,-1.022,f,1.473)
    m.pin((0,1.469,-1.022),.218,.111,INK,RUBBER,19,UP,.039)
    m.pin((0,1.446,-1.022),.222,.018,OXIDE,GLOSS,19,UP)
    m.box((0,f+.019,-.474),(.111,.029,.308),IRON,METAL,.012,1)
    m.line((0,f+.038,-.413),(0,1.358,-.362),.013,STEEL,METAL,7)
    m.pin((0,1.357,-.357),.042,.059,PEARL,CLOTH,8)



def microphone():
    m=Part('stageMic')
    stand(m,0,0,DECK,2.214)
    # A wired microphone in a sprung clip on an angled boom.
    a,b=(.331,2.067,-.073),(-.176,2.292,.101)
    m.line(a,b,.014,STEEL,METAL)
    m.pin((.334,2.066,-.074),.036,.136,INK,RUBBER,10,(.51,-.225,-.174))
    m.pin((0,2.212,.005),.052,.085,IRON,METAL,9)
    m.pin((0,2.212,.062),.033,.048,SOOT,RUBBER,7)
    m.line(b,(-.177,2.35,.116),.028,INK,RUBBER)
    head=(-.155,2.351,.145)
    axis=(.476,.131,.886)
    m.lathe(head,[(-.178,.026),(-.142,.029),(.037,.036),(.051,.031)],SOOT,GLOSS,12,axis)
    m.lathe(head,[(.033,.035),(.059,.05),(.109,.049),(.142,.029),(.147,.012)],STEEL,METAL,12,axis)
    m.lathe(head,[(.064,.052),(.078,.052)],IRON,METAL,12,axis)
    m.lathe(head,[(-.14,.033),(-.127,.033)],CORAL,GLOW,12,axis)
    cable=cubic((-.232,2.328,-.012),(-.379,2.166,-.19),(-.097,2.123,-.028),(-.034,1.951,-.011))
    cable.extend([(.021,1.611,.011),(-.031,1.076,.013),(.023,.8,.046)])
    cable.extend(cubic((.023,.8,.046),(-.113,.75,.202),(-.77,.779,.117),(-.55,.771,-.25))[1:])
    cable.extend(cubic((-.55,.771,-.25),(-.431,.771,-.506),(.677,.771,-.328),(1.371,.778,-.84))[1:])
    run(m,cable,.009,SOOT,RUBBER,6)
    return m.commit()


def guitar():
    m=Part('stageGuitar')
    # A short-scale electric with a wave-shaped pickguard. Its profile and
    # headstock are custom hand-drawn polygons, with a matching case stand.
    stand(m,0,-.146,DECK,1.706,IRON)
    run(m,[(-.074,1.716,-.011),(-.074,1.701,-.137),(-.048,1.701,-.17),
           (.048,1.701,-.17),(.074,1.701,-.137),(.074,1.716,-.011)],.019,SOOT,RUBBER)
    for s in SIDES:
        run(m,[(0,.967,-.149),(s*.124,.92,-.107),(s*.124,.92,.07),
               (s*.124,.973,.115)],.02,SOOT,RUBBER)
    raw=[(0,.91),(-.153,.931),(-.209,.998),(-.197,1.084),(-.125,1.185),
         (-.126,1.258),(-.181,1.354),(-.166,1.492),(-.119,1.548),
         (-.081,1.429),(-.025,1.382),(.041,1.396),(.092,1.342),
         (.136,1.367),(.166,1.451),(.203,1.404),(.183,1.309),
         (.124,1.207),(.21,1.081),(.217,.992),(.162,.94)]
    path=fillet(raw,.074,5)
    prism(m,path,.055,.11,OXIDE,GLOSS)
    for i,c in enumerate((RED,CORAL,ORANGE)):
        prism(m,[(x*(.96-.087*i),1.186+(y-1.186)*(.96-.087*i)) for x,y in path],
              .066+i*.005,.008,c,GLOSS)
    guard=fillet([(-.085,1.18),(-.119,1.477),(-.013,1.336),(.141,1.38),(.106,1.238),
                  (.177,1.114),(.141,1.002),(.097,.977),(.066,1.099),(-.044,1.104)],.059,4)
    prism(m,guard,.082,.011,STEAM,GLOSS)
    m.box((0,1.648,.001),(.087,.777,.076),HONEY,0,.017,2)
    m.box((0,1.648,.057),(.079,.761,.041),LEATHER)
    peg=fillet([(-.047,2.012),(-.063,2.18),(-.028,2.241),(.068,2.208),
                (.064,2.164),(.023,2.117),(.044,2.013)],.019,3)
    prism(m,peg,.066,.065,HONEY,GLOSS)
    for i in range(6):
        x=-.048+(i%2)*.094
        y=2.051+(i//2)*.061
        m.pin((x,y,.026),.019,.051,STEEL,METAL,7,RIGHT)
        m.pin((x*.55,y,.074),.009,.022,STEEL,METAL,6)
        m.line((-.025+i*.01,1.059,.104),(-.024+i*.0096,2.004,.088),.0014,PEARL,METAL,4)
    for i in range(16):
        y=1.309+.019*i+.0017*i*i
        m.box((0,y,.078),(.076,.004,.006),PEARL,METAL)
        if i in (0,5,8,11,14):m.pin((0,y+.016,.083),.006,.006,STEAM,0,6)
    for y in (1.055,1.147,1.242):
        m.box((0,y,.091),(.115,.029,.017),IRON,METAL,.006,1)
    for x,y in [(.093,1.157),(.128,1.109),(.107,1.056)]:
        m.pin((x,y,.101),.018,.034,PEARL,METAL,8)
    m.pin((-.136,1.057,.083),.029,.026,STEEL,METAL,10)
    run(m,cubic((-.136,1.057,.101),(-.168,.768,.166),(-.551,.766,.143),(-.706,.77,-.064)),.009,INK,RUBBER,6)
    return m.commit()


def synth():
    m=Part('stageKeys')
    # Satin-finish 61-key polyphonic synthesizer on a folding X-frame.
    for s in SIDES:
        z=.097*s
        m.line((s*.449,.804,z),(-s*.433,1.746,z),.031,IRON,METAL)
        for y in (.801,1.732):
            m.line((s*.447,y,-.273),(s*.447,y,.227),.033,MID,METAL)
            for a in (-.257,.21):
                m.pin((s*.447,y,a),.042,.078,INK,RUBBER,9)
    m.pin((0,1.268,0),.071,.277,IRON,METAL,12)
    m.pin((0,1.268,.144),.036,.025,STEEL,METAL,8)
    m.box((0,1.793,0),(1.428,.096,.477),INK,GLOSS,.027,2)
    m.box((0,1.851,.107),(1.407,.112,.245),SOOT,GLOSS,.028,2)
    for s in SIDES:
        m.box((.685*s,1.843,0),(.09,.174,.484),OXIDE,GLOSS,.025,2)
        m.box((.674*s,1.843,.222),(.066,.061,.041),CORAL,GLOW)
    m.box((0,1.83,.239),(1.236,.05,.024),IRON,METAL)
    m.box((0,1.876,.238),(1.186,.018,.024),ICE,GLOW)
    m.box((.334,1.833,.254),(.466,.099,.034),INK)
    m.text('ARCO 61',(.334,1.84,.274),.054,PEARL,GLOW,.002,1.2)
    for i in range(36):
        x=(i-17.5)*.032
        m.box((x,1.84,-.131),(.031,.067,.196),PEARL,GLOSS)
        if i%7 not in (2,6) and i<35:
            m.box((x+.015,1.89,-.095),(.015,.041,.129),INK,GLOSS)
    for i in range(23):
        x=(i-11)*.047
        m.box((x,1.918,.044),(.023,.026,.024),[RED,AQUA,ORANGE,STEAM][i%4],GLOW)
    for i in range(12):
        x=(i-5.5)*.089
        m.pin((x,1.924,.156),.018,.046,STEEL,METAL,7,UP)
    m.box((-.078,.782,-.39),(.111,.044,.263),SOOT,RUBBER,.019,2)
    run(m,cubic((-.571,1.821,.24),(-.713,1.427,.358),(-.41,.777,.238),(-.561,.774,.144))+
        cubic((-.561,.774,.144),(-.571,.774,-.039),(-.127,.773,-.039),(-.078,.775,-.278))[1:],.011,INK,RUBBER,6)
    return m.commit()


def case():
    # A two-bay touring amp in a road case and steady broadcast beacon.
    m=Part('stageRack')
    for s in SIDES:
        for t in SIDES:
            m.pin((.499*s,.832,.269*t),.072,.066,SOOT,RUBBER,10,RIGHT)
            m.box((.499*s,.89,.269*t),(.087,.071,.089),MID,METAL)
    m.box((0,1.296,0),(1.27,.759,.758),LEATHER,CLOTH,.026,1)
    for s in SIDES:
        m.box((0,1.291,s*.384),(1.198,.652,.027),SOOT)
        for t in SIDES:
            m.box((.606*s,1.293,t*.393),(.059,.699,.038),STEEL,METAL)
            for y in (.946,1.632):
                m.box((.605*s,y,t*.397),(.111,.084,.066),IRON,METAL,.016,1)
        m.box((.64*s,1.303,0),(.042,.23,.31),IRON,METAL)
        m.line((.672*s,1.303,.128),(.672*s,1.303,-.128),.022,STEEL,METAL,7)
        for x in (-.41,.41):
            m.box((x,1.303,s*.407),(.071,.151,.041),MID,METAL)
            m.box((x,1.323,s*.424),(.058,.093,.027),STEEL,METAL)
    for y in (.956,1.207,1.607,1.679):
        m.box((0,y,0),(1.292,.028,.803),STEEL,METAL)
    for i in range(18):
        x=(i-8.5)*.055
        m.box((x,1.095,.4),(.017,.177,.019),IRON,METAL)
    m.box((0,1.407,.402),(.708,.21,.068),LEATHER,GLOSS,.029,2)
    m.box((0,1.407,.435),(.662,.176,.025),RED,GLOW,.012,1)
    m.text('ON AIR',(0,1.422,.456),.109,STEAM,GLOW,.003,1.14)
    # Red glass dome with a wire guard, bottom flange and steel rivets.
    x,y,z=.315,1.696,.043
    m.pin((x,y+.036,z),.164,.077,IRON,METAL,16,UP,.013)
    m.pin((x,y+.082,z),.151,.027,STEEL,METAL,16,UP)
    m.lathe((x,y,z),[(.09,.139),(.28,.136),(.312,.121),(.337,.102),
                     (.357,.073),(.369,.031)],RED,GLOW,18,UP)
    m.pin((x,y+.266,z),.14,.017,CORAL,GLOW,17,UP)
    for k in range(4):
        a=tau*k/4+.785
        def node(r,h):
            return (x+cos(a)*r,y+h,z+sin(a)*r)
        run(m,[node(.148,.09),node(.148,.311),node(.096,.371),node(.031,.387)],.008,MID,METAL,5)
    m.pin((x,y+.381,z),.052,.023,STEEL,METAL,10,UP)
    run(m,cubic((x-.149,y+.059,z),(-.136,1.701,.217),(-.251,1.706,-.414),(-.46,1.703,-.429))+
        [(-.468,1.296,-.443),(-.44,.773,-.452),(-.13,.772,-.51)],.01,INK,RUBBER,6)
    return m.commit()


def monitor():
    # A low wedge, broad perforated grille, and spare line coiled at its foot.
    m=Part('stageMonitor')
    outline=[(-.316,.782),(-.316,.946),(.121,1.224),(.291,1.224),(.291,.782)]
    b=bmesh.new()
    rims=[[b.verts.new(vec((x,y,z))) for z,y in outline] for x in (-.442,.442)]
    b.faces.new(rims[0])
    b.faces.new(rims[1])
    for i in range(len(outline)):
        b.faces.new([rims[0][i-1],rims[0][i],rims[1][i],rims[1][i-1]])
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
    m.include(b,(0,0,0),INK,CLOTH)
    for s in SIDES:
        m.box((s*.449,.931,.093),(.024,.121,.254),IRON,METAL)
        m.box((s*.467,.928,.093),(.019,.091,.203),INK,RUBBER)
        m.box((s*.452,.793,-.086),(.076,.064,.412),SOOT,RUBBER)
        m.box((s*.355,.984,.295),(.036,.361,.039),MID,METAL)
    for k in range(9):
        m.box((0,.982+k*.026,-.283+k*.041),(.789,.023,.021),MID,METAL)
    m.box((0,.977,.294),(.181,.059,.022),STEEL,METAL)
    m.box((0,.979,.312),(.152,.028,.019),AQUA,LAMP)
    cord=[(-.476,.949,.052),(-.551,.796,-.076),(-.609,.774,-.06)]
    for j in range(39):
        r=.195-j*.0016
        cord.append((-.86+r*cos(tau*j/15),.773+.00079*j,.001+r*sin(tau*j/15)))
    run(m,cord,.012,INK,RUBBER,5)
    return m.commit()


def far_stage():
    # A single batch with the same silhouette and footprints. Remove the
    # lugs, wires, moving fixtures and layered lettering at long distances.
    m=Part('stageDistant')
    m.box((0,.206,0),(15.685,1.025,7.648),NAVY,CLOTH)
    m.box((0,.735,0),(15.731,.05,7.744),'925242')
    m.box((0,.865,0),(3.069,.214,2.978),SOOT,CLOTH)
    m.pin((0,1.376,.077),.391,.708,RED,GLOSS,12)
    m.pin((0,1.376,.444),.37,.036,STEAM,CLOTH,12)
    m.pin((0,1.376,.479),.232,.026,CORAL,GLOW,9)
    m.box((-.673,1.495,-.35),(.515,.38,.515),OXIDE,GLOSS)
    m.box((-3.25,1.851,.08),(1.4,.174,.432),SOOT)
    m.box((3.016,1.16,1.206),(.366,.496,.141),CORAL,GLOSS)
    m.box((3.016,1.777,1.206),(.093,.948,.076),HONEY)
    for k in range(-9,9):
        a,b=k*.849,(k+1)*.849
        for i,col in enumerate((TEAL,NAVY,BLUE,OCEAN,TEAL,BLUE)):
            z=-3.66+i*1.22
            h=lambda x,u:ridge(x)-.084*(abs(u)/3.65)**2
            face(m,[(a,h(a,z),z),(a,h(a,z+1.22),z+1.22),
                    (b,h(b,z+1.22),z+1.22),(b,h(b,z),z)],col,CLOTH)
    for s in SIDES:
        m.box((0,.552,s*3.839),(14.987,.046,.039),AQUA,GLOW)
        m.line((s*7.544,5.614,-3.583),(s*7.544,5.614,3.583),.102,MID,METAL,5)
        m.box((s*7.564,5.422,0),(.081,.344,6.884),CORAL,CLOTH)
        m.pin((s*.237,1.947,.07),.207,.286,OXIDE,GLOSS,8,UP)
        m.line((s*.865,.984,.292),(s*.865,2.4,.292),.027,STEEL,METAL,4)
        m.pin((s*.865,2.397,.292),.324,.036,HONEY,METAL,9,UP)
        m.line((-3.25+s*.437,.76,.08),(-3.25-s*.437,1.816,.08),.043,IRON,METAL,5)
        m.line((-s*1.62,.76,s*2.407),(-s*1.62,2.287,s*2.407),.026,STEEL,METAL,4)
        m.box((s*4.278,1.302,s*1.652),(1.274,.772,.769),IRON,METAL)
        m.pin((s*4.593,1.885,s*1.692),.142,.333,RED,GLOW,8,UP)
        m.box((-s*4.061,.96,s*2.919),(.878,.41,.607),SOOT,CLOTH)
        # Single-sided enamel blades and the stepped sunset crown.
        points=[(-4.547,5.912),(-1.796,6.466),(2.062,6.672),
                (4.512,5.895),(3.988,4.587),(-4.146,4.587)]
        prism(m,points,3.514*s+.112,.224,NAVY,GLOSS)
        for k,col in enumerate((BERRY,RED,ORANGE,YELLOW)):
            m.box((0,5.923+k*.238,3.612*s),(2.04-.117*k*k,.183,.042),col,GLOW)
        m.box((0,4.741,s*3.674),(7.657,.077,.08),CORAL,GLOW)
        skyline(m,s)
        for t in SIDES:
            x=t*7.36
            for u in (-.18,.18):
                m.box((x+u,3.195,s*3.343),(.09,4.856,.408),STEEL,METAL)
            m.box((x,3.179,s*3.58),(.067,4.101,.061),ICE,GLOW)
            m.box((t*6.02,2.293,s*2.51),(1.242,2.866,1.026),SOOT)
            for y in (1.437,2.61):
                m.pin((t*6.02,y,s*3.071),.466,.1,IRON,METAL,9)
                m.pin((t*6.02,y,s*3.134),.359,.041,INK,RUBBER,9)
            for i,col in enumerate((ORANGE,CORAL,BERRY)):
                m.box((t*3.913,5.712-.309*i,3.284*s),(3.136-.311*i,.174,.163),col,GLOW)
            for u in (1.218,3.654):
                top=ridge(u)-.645
                m.box((t*u,(top+5.23)/2,s*3.386),(.092,top-5.23,.121),IRON,METAL)
            for u,h in ((5.98,5.366),(3.41,4.05)):
                m.box((u*t,h+.161,s*3.323),(.426,.651,.533),IRON,METAL)
                m.box((u*t,h+.533,s*3.359),(.136,.212,.176),IRON,METAL)
                m.pin((u*t,h-.159,s*3.411),.203,.049,ICE if t*s>0 else CORAL,GLOW,8,UP)
        run(m,[(k*.849,ridge(k*.849)-.097,s*3.704) for k in range(-9,10)],.053,ICE,GLOW,5)
        run(m,[(k*.849,ridge(k*.849)-.654,s*3.282) for k in range(-9,10)],.072,STEEL,METAL,5)
    return m.commit()


def model():
    reset()
    static=Part('stage')
    platform(static)
    canopy(static)
    drums(static)
    return [static.commit(),tower(),badge(),speaker(),spot(),yoke(),microphone(),
            guitar(),synth(),case(),monitor(),far_stage()]


if __name__=='__main__':
    export('stage.glb',model())
