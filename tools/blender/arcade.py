"""TITAN • TURBO 89, the Cabo Faro cabinet.

Rebuild with Blender 5.3.1 from the repository root.
blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/blender/arcade.py

All design coordinates are game metres. The player faces the front (+Z).
arcade starts on the floor, arcadeStick is local to STICK. The CRT's
attract scene is curved geometry, with no textures or external fonts.
"""
from pathlib import Path
import math
import sys
sys.path.insert(0, str(Path(__file__).parent))
from atelier import Part, reset, finish, export, vec, bmesh, Vector, Matrix
from math import cos, sin, tau, pi, sqrt

STICK = (-.187, 1.018, .321)
CRT = (0, 1.421, .241)
SCREEN = (.566, .427)
INCLINE = .185
PITCH = .112
UP, RIGHT = (0,1,0), (1,0,0)
INK, TIRE, FASCIA = '101221', '171b26', '232738'
NAVY, BLUE, INDIGO = '162955', '204781', '282247'
SEA, MINT, CYAN = '089598', '60efce', '27cddb'
AMBER, YELLOW, ORANGE = 'fdab44', 'ffe280', 'fa6b35'
RED, PINK, RUBY = 'eb3726', 'ed345e', '9c2145'
BRASS, STEEL, IRON, IVORY = 'd9a14d', 'adb8bc', '575d70', 'f9eacf'


def polygon(part, points, color, shader=0):
    """Flat die cut, wound from the design side of the panel."""
    mat = finish(color, shader)
    if mat not in part.mats:
        part.mats.append(mat)
    mesh = part.mesh
    face = mesh.faces.new([mesh.verts.new(vec(p)) for p in points])
    face.material_index = part.mats.index(mat)


def face(part, point):
    """Map two-dimensional lettering or cut vinyl to an oriented plane."""
    def put(poly, depth, color, shader=0):
        polygon(part, [point(x, y, depth) for x,y in poly], color, shader)
    return put


def quad(put, x0, y0, x1, y1, depth, color, shader=0):
    put([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],depth,color,shader)


def round_corners(path, radius):
    out=[]
    for i, p in enumerate(path):
        c = Vector(p)
        a = Vector(path[i-1])-c
        b = Vector(path[(i+1)%len(path)])-c
        r = min(radius, a.length*.46, b.length*.46)
        a.normalize()
        b.normalize()
        for t in (0, .32, .68, 1):
            out.append(c+r*(a*(1-t)**2+b*t*t))
    return out


def timber(m, path, left, right, color, shader=0):
    """Extruded side profile with routed edges, in cabinet Z,Y coordinates."""
    geom = bmesh.new()
    rings = [[geom.verts.new(vec((x,y,z))) for z,y in path] for x in (left,right)]
    for ring in rings:
        geom.faces.new(ring)
    for i in range(len(path)):
        geom.faces.new([rings[0][i-1],rings[0][i],rings[1][i],rings[1][i-1]])
    bmesh.ops.recalc_face_normals(geom, faces=list(geom.faces))
    m.include(geom,(0,0,0),color,shader)


def screw(m,x,y,z,phi=0):
    m.pin((x,y,z),.0053,.0032,STEEL,2,12,chamfer=.0008)
    for i in (0,1):
        m.box((x,y,z+.0017+.00012*i),(.0071,.0013,.00038),INK,
              turn=phi+pi*.5*i)


def body(m):
    # Sloped monitor well. The tray and the lightbox overhang the cheeks.
    core = [(-.418,.06),(.231,.06),(.252,.126),(.252,.775),(.422,.891),
            (.427,.949),(.13,1.003),(.06,1.684),(.318,1.77),(.325,2.01),
            (.286,2.032),(-.346,2.032),(-.418,1.905)]
    timber(m,round_corners(core,.014),-.381,.381,FASCIA,10)
    cheek = round_corners([(-.432,.064),(.266,.064),(.292,.128),(.292,.724),
                         (.342,.808),(.444,.892),(.451,.998),(.355,1.043),
                         (.312,1.111),(.216,1.642),(.231,1.709),(.354,1.784),
                         (.359,1.997),(.321,2.047),(-.316,2.047),
                         (-.397,1.954),(-.432,1.825)],.027)
    for side in (-1,1):
        timber(m,cheek,side*.378,side*.414,NAVY,13)
        # Press-fit T-moulding follows the entire perimeter on each side.
        m.pipe([(side*.399,y,z) for z,y in cheek+[cheek[0]]],.0104,ORANGE,13,8)
        m.pipe([(side*.384,y,z) for z,y in cheek+[cheek[0]]],.0042,MINT,13,6)
        for z in (-.349,.187):
            m.lathe((side*.318,0,z),[(0,.042),(.009,.049),(.029,.049),(.034,.031)],
                    TIRE,10,16,UP)
            m.pin((side*.318,.041,z),.016,.031,STEEL,2,12,UP)
    m.box((0,.086,-.073),(.747,.078,.658),TIRE,10,.013)
    m.box((0,.146,.271),(.738,.108,.042),IRON,2,.009,2)
    for i in range(5):
        m.box((0,.112+i*.017,.293),(.710,.008,.006),TIRE,10,.002,2)
    # A ribbed cross member and bolted speaker plate tucked under the hood.
    m.box((0,1.731,.203),(.752,.029,.241),INK,10,.009,2,turn=-.202,axis=RIGHT)
    for side in (-1,1):
        for i in range(-7,8):
            m.box((side*.217+i*.016,1.72,.247),(.006,.007,.123),IRON,2,
                  turn=-.202,axis=RIGHT)
    m.box((0,1.715,.197),(.751,.021,.03),BLUE,13,.007,2)
    m.box((0,1.713,.214),(.722,.006,.004),MINT,4)

# Jacket lettering designed on a 9 by 10 grid. Counters are punched out
# with the colour beneath. The advancing slant continues into the numbers.
LETTERS = {
    'T': ([(0,10),(10,10),(10,7.23),(6.55,7.23),(6.55,0),(3.45,0),
           (3.45,7.23),(0,7.23)], []),
    'U': ([(0,10),(3,10),(3,3.2),(3.53,2.7),(5.47,2.7),(6,3.2),(6,10),
           (9,10),(9,2),(7,0),(2,0),(0,2)], []),
    'R': ([(0,0),(0,10),(7.5,10),(9,8.5),(9,5),(7.17,3.4),(9.29,0),
           (5.91,0),(4.05,3.25),(3,3.25),(3,0)],
          [[(3,5.5),(5.61,5.5),(6,5.98),(6,7.06),(5.62,7.5),(3,7.5)]]),
    'B': ([(0,0),(0,10),(7.31,10),(8.8,8.5),(8.8,6),(7.73,5.14),
           (9,4.2),(9,1.67),(7.35,0)],
          [[(3,y),(5.67,y),(6,y+.37),(6,y+1.23),(5.62,y+1.62),(3,y+1.62)]
           for y in (2.43,6)]),
    'O': ([(0,2),(0,8),(2,10),(7,10),(9,8),(9,2),(7,0),(2,0)],
          [[(3,2.9),(3,7),(3.6,7.58),(5.4,7.58),(6,7),(6,3),(5.4,2.42),(3.6,2.42)]]),
    '8': ([(0,1.5),(0,4),(1.2,5),(0,6),(0,8.5),(1.6,10),(7.4,10),(9,8.5),
           (9,6),(7.8,5),(9,4),(9,1.5),(7.4,0),(1.6,0)],
          [[(3,y),(6,y),(6,y+1.68),(3,y+1.68)] for y in (2.38,6)]),
    '9': ([(0,0),(.32,2.45),(5.47,2.45),(6,3),(6,4),(1.52,4),(0,5.28),
           (0,8.47),(1.67,10),(7.53,10),(9,8.4),(9,1.7),(7.38,0)],
          [[(3,6.12),(6,6.12),(6,7.63),(3,7.63)]])
}


def logo(put, center, width, height, glowing=False):
    for i, (letter,off) in enumerate(zip('TURBO89',(0,11,21,31,41,53,63))):
        outline,holes=LETTERS[letter]
        def transform(poly,dx=0,dy=0):
            return [(center[0]+width*((off+x+y*.204+dx)/74-.5),
                     center[1]+height*((y+dy)*.1-.5)) for x,y in reversed(poly)]
        put(transform(outline,.34,-.76),.0014,PINK if i<5 else RUBY,13)
        put(transform(outline),.0025,IVORY if i<5 else AMBER,4 if glowing else 13)
        for hole in holes:
            put(transform(hole),.0035,INDIGO,13)


def marquee(m):
    m.box((0,1.907,.337),(.761,.261,.079),INK,10,.017,4)
    m.box((0,1.907,.374),(.746,.235,.026),STEEL,2,.0116,3)
    m.box((0,1.907,.385),(.724,.214,.018),INDIGO,13,.0081,3)
    put = face(m,lambda x,y,q: (x,1.907+y,.394+q))
    for sign in (-1,1):
        m.box((0,1.907+sign*.109,.391),(.699,.004,.004),CYAN,4)
        for j in range(3):
            y=(.072+j*.008)*sign
            quad(put,-.347,y-.002,.347,y+.002,.0008,
                 (RED,ORANGE,YELLOW)[j] if sign>0 else (BLUE,SEA,MINT)[j],4)
        for dx in (-.367,.367):
            screw(m,dx,1.907+sign*.078,.387,.58)
    logo(put,(0,.004),.674,.117,True)


def sunset(put,x,y,r):
    colors = [YELLOW,AMBER,ORANGE,'f45537',PINK,'d73372','983377']
    for i,c in enumerate(colors):
        bottom=1-(i+1)*2/7+.025
        top=1-i*2/7-.014
        dy=(top-bottom)/4
        poly=[]
        for side in (-1,1):
            order=range(5) if side==1 else range(4,-1,-1)
            for k in order:
                v=bottom+k*dy
                poly.append((x+side*r*sqrt(1-v*v),y+v*r))
        put(poly,.001,c,13)


def sides(m):
    for s in (-1,1):
        put=face(m,lambda u,y,t: (s*(.414+t),y,-.091-s*u))
        # Screen-printed sunset and the white light at Cabo Faro.
        sunset(put,-.047,1.693,.257)
        for j in range(10):
            y=1.415-j*.022
            quad(put,-.287,y,.267,y+.01,.0012,SEA if j%2==0 else BLUE,13)
        put([(-.285,1.405),(-.182,1.504),(-.1,1.464),(.036,1.516),(.117,1.495),
             (.17,1.546),(.274,1.489),(.278,1.402)],.0024,INDIGO)
        put([(.103,1.481),(.117,1.758),(.196,1.758),(.223,1.481)],.0037,IVORY)
        for y in (1.542,1.648):
            left=.103+.014*(y-1.481)/.277
            right=.223-.027*(y-1.481)/.277
            put([(left,y),(right,y),(right-.004,y+.044),(left+.002,y+.044)],.0046,RED)
        for y in (1.752,1.81):
            quad(put,.089,y,.227,y+.017,.0048,INDIGO)
        quad(put,.111,1.768,.202,1.812,.0038,'ffd160')
        put([(.094,1.827),(.224,1.827),(.158,1.872)],.0052,RUBY)
        quad(put,.151,1.767,.16,1.811,.0054,INK)
        # Livery bends around the wheel arch and sweeps into the headland.
        for j,c in enumerate([RED,ORANGE,YELLOW,CYAN]):
            dz=j*.046
            xs=[-.24+dz+.066*t+.152*t*t for t in (0,.18,.4,.6,.8,1)]
            ys=[.224,.366,.577,.796,.952,1.058]
            poly=list(zip(xs,ys))+[(x+.031,y-.014) for x,y in reversed(list(zip(xs,ys)))]
            put(poly,.0012,c,13)
        put([(-.293,1.077),(.285,1.014),(.285,1.214),(-.293,1.289)],.0023,INDIGO,13)
        mark=face(m,lambda u,y,t: (s*(.418+t),y-.098*u,-.091-s*u))
        logo(mark,(0,1.159),.534,.102)
        # Player's number, a round inspection decal and a chequered flag.
        x=.141
        for n,r,c in [(0,.106,INDIGO),(1,.093,AMBER),(2,.085,RUBY)]:
            put([(x+cos(tau*i/28)*r,.542+sin(tau*i/28)*r) for i in range(28)],
                .002+n*.001,c,13)
        for k,letter in enumerate('89'):
            outline,holes=LETTERS[letter]
            for i,poly in enumerate([outline]+holes):
                put([(x+(a+.185*b+k*10-10.4)*.0063,.497+b*.009) for a,b in reversed(poly)],
                    .005+i*.001,RUBY if i else IVORY,13)
        for j in range(3):
            for i in range(5):
                if (i+j)%2==0:
                    u=.066+i*.031
                    quad(put,u,.297+j*.031,u+.031,.328+j*.031,.0019,IVORY)

def glass(x, y, z):
    # Local +Z points towards the player. The upper glass recedes by 78 mm.
    return (x, CRT[1]+y*cos(INCLINE)+z*sin(INCLINE),
            CRT[2]-y*sin(INCLINE)+z*cos(INCLINE))


def rim(m, profiles, color, shader):
    mesh=bmesh.new()
    rings=[]
    for w,h,r,t in profiles:
        ring=[]
        for j in range(4):
            x=(w*.5-r)*(1 if j in (0,3) else -1)
            y=(h*.5-r)*(1 if j in (0,1) else -1)
            for i in range(7):
                a=(j+i/6)*pi*.5
                ring.append(mesh.verts.new(vec(glass(x+r*cos(a),y+r*sin(a),t))))
        rings.append(ring)
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a)):
            mesh.faces.new([a[i-1],b[i-1],b[i],a[i]])
    m.include(mesh,(0,0,0),color,shader)


def race():
    """96 x 72 phosphor cells, composed in perspective from back to front."""
    sky=['21225c','2e3189','5032a2','73349b','a03185','c0396c','e34c53','ec7049']
    pitch, deep, black='323150','192043','101631'
    mint,hot,ice='4bdfdc','f33447','a1daed'
    pixels=[[sky[min(7,y//4)] for _ in range(96)] for y in range(72)]
    def dot(x,y,c):
        if 0<=x<96 and 0<=y<72:
            pixels[y][x]=c
    def line(x,y,end,color):
        for i in range(x,end+1):
            dot(i,y,color)
    def rect(x,y,w,h,color):
        for i in range(h):
            line(x,y+i,x+w-1,color)
    def stamp(x,y,drawing,colors):
        for j,row in enumerate(drawing):
            for i,index in enumerate(row):
                if index!='.':
                    dot(x+i,y+j,colors[int(index)])
    # Sun, island chain and the last headland of the real third stage.
    for y in range(11,33):
        half=round(sqrt(121-(y-22)**2))
        if y not in [22,25,28]:
            line(43-half,y,43+half,[YELLOW,AMBER,ORANGE][min(2,(y-11)//7)])
    rect(0,32,96,23,'12728a')
    for x in range(96):
        h=round(8*(abs(x-43)/55)*(.48+sin(x*.22)*.28+cos(x*.57)*.24))
        if h>0:
            rect(x,32-h,1,h,'443270')
    for y in range(33,50,2):
        for x in range(0,96,12):
            dx=(x*17+y*7)%7
            line(x+dx,y,x+dx+4,y%3 and '24a5b2' or '8854a1')
    for x in range(60,94):
        h=int(5*(1-abs(x-78)/20))
        if h>0:
            rect(x,34-h,1,h,deep)
    stamp(73,13,[
        '....1....','...111...','..00300..','.0000000.','..02220..',
        '..02220..','.0000000.','...222...','...111...','...111...',
        '..22222..','..22022..','..22222..','..11111..','..11111..',
        '..22222..','.2220222.','.2220222.'],[black,hot,IVORY,AMBER])
    line(60,17,74,YELLOW)
    line(80,17,87,ORANGE)
    # A sweeping curve, dashed lanes and alternating rumble strips.
    for y in range(32,72):
        t=(y-32)/39
        p=round(43+7*sin(t*2.08))
        w=round(1+54*t)
        b=max(1,round(w*.123))
        line(p-w-b-1,y,p+w+b+1,'17152d')
        line(p-w-b,y,p+w+b,hot if int(80/(t*10+2))%2 else IVORY)
        line(p-w,y,p+w,y%3 and pitch or '2e2e4a')
        if y>36 and int(82/(t*12+1))%3!=1:
            for a in (-1,0,1):
                u=round(p+.50*w*a)
                line(u,y,u+int(t+.42),y<52 and 'aea8b6' or ice)
    # Coastal palms with stepped silhouettes.
    palm=['.....000...0....','.......00.00....','..0000..000.000.',
          '.0..00000000...0','......0000000...','...000..00..00..',
          '..00....00....0.','.00....00.....0.','.......00.......',
          '.......00.......','.......00.......','.......00.......',
          '......000.......','......000.......','......000.......',
          '......000.......','......000.......','......000.......']
    stamp(10,18,palm,[deep])
    stamp(80,22,palm,[black])
    stamp(1,28,palm,[black])
    # Passing traffic, sparkling turbo pickup, chrome and the player's coupe.
    for x,y,c in [(33,37,AMBER),(53,40,CYAN),(24,48,'9283d8')]:
        stamp(x,y,['..1111..','.100001.','11111111','21000012','00000000','00....00'],
              [black,c,hot])
    stamp(42,43,['..22.','.22..','22222','..22.','.22..','.2...'],[black,hot,YELLOW])
    stamp(38,51,[
        '.....111111111111111.....','....14444444444444441....',
        '...1433333333333333341...','..143303333333333303341..',
        '..131111111111111111131..','.11000000000000000000011.',
        '.11111111111111111111111.','4444444444444444444444444',
        '1222222222222222222222221','0222222222222222222222220',
        '0111111110000000111111110','0444444440555550444444440',
        '0222222220000000222222220','0000000000000000000000000',
        '0055000000000000000005500','00000...............00000',
    ],[black,hot,'971641','485a89','ff8356',IVORY])
    # Pixel HUD and the player's three remaining lives.
    font={'0':'75557','1':'26227','2':'71747','3':'71717','8':'75757','9':'75717','P':'75744'}
    for idx,ch in enumerate('1P0089'):
        for row,digits in enumerate(font[ch]):
            for bit in range(3):
                if int(digits)&(4>>bit):
                    dot(7+4*idx+bit,4+row,IVORY if idx<2 else YELLOW)
    for x in (74,80,86):
        stamp(x,4,['.0.0.','00000','00000','.000.','..0..'],[hot])
    return pixels


def crt(m):
    # Recessed cabinet opening and high-pressure moulded bezel. The shoulder
    # rolls up towards the player and then wraps around the convex CRT.
    m.box(glass(0,-.013,-.118),(.762,.688,.153),INK,10,.012,3,
          turn=-INCLINE,axis=RIGHT)
    rim(m,[(.566,.427,.042,-.035),(.566,.427,.042,-.005),
           (.571,.433,.044,.001),(.585,.447,.048,.005),
           (.593,.456,.052,.007)],TIRE,10)
    rim(m,[(.593,.456,.052,.007),(.599,.462,.054,.0085),
           (.608,.471,.055,.009)],BRASS,2)
    rim(m,[(.608,.471,.055,.009),(.638,.502,.061,.014),(.665,.533,.066,.007),
           (.693,.561,.068,-.017),(.703,.571,.071,-.046)],FASCIA,13)
    # Joined curved cells share their vertices across colour boundaries.
    # This leaves no stacked decals to flicker or separate in profile.
    pixels=race()
    rows,cols=len(pixels),len(pixels[0])
    # Split wide runs at colour changes and share the boundary with both
    # neighbouring rows. Six columns of curvature cost at most .051 mm.
    boundaries=[set(i for i in range(1,cols) if row[i]!=row[i-1]) for row in pixels]
    indices={}
    last={}
    for j in range(rows+1):
        this={}
        xs=set(range(0,cols+1,6))
        if j: xs.update(boundaries[j-1])
        if j<rows: xs.update(boundaries[j])
        for i in sorted(xs):
            u,v=i/cols-.5,.5-j/rows
            q=-.052*u*u-.044*v*v
            p=vec(glass((SCREEN[0]+.004)*u,(SCREEN[1]+.004)*v,q))
            this[i]=m.mesh.verts.new(p)
        if j:
            # Merge the two sorted edge lists. Use a triangle when one edge
            # has an extra split, otherwise span the entire run with a quad.
            top,base=iter(last),iter(this)
            a,b=next(top),next(base)
            na,nb=next(top),next(base)
            while a<cols or b<cols:
                c=pixels[j-1][min(a,b)]
                if c not in indices:
                    mat=finish(c,3 if c in ('101631','192043','17152d') else 4)
                    if mat not in m.mats: m.mats.append(mat)
                    indices[c]=m.mats.index(mat)
                poly=[last[a],this[b]]
                edge=min(na,nb)
                if nb==edge:
                    poly.append(this[nb])
                    b,nb=nb,next(base,cols+1)
                if na==edge:
                    poly.append(last[na])
                    a,na=na,next(top,cols+1)
                m.mesh.faces.new(poly).material_index=indices[c]
        last=this
    for s in (-1,1):
        for sign in (-1,1):
            m.pin(glass(.358*s,.259*sign,-.041),.006,.003,IRON,2,12,
                  (0,sin(INCLINE),cos(INCLINE)))
        m.box(glass(0,s*.294,-.038),(.693,.0048,.004),SEA,13,
              turn=-INCLINE,axis=RIGHT)

def coin_door(m):
    # The lock, coin returns and latch screws are separate physical parts.
    m.box((0,.499,.260),(.562,.486,.034),INK,10,.015,3)
    m.box((0,.499,.276),(.533,.458,.026),IRON,2,.011,3)
    m.box((0,.499,.288),(.518,.444,.014),TIRE,10,.006,2)
    for sign in (-1,1):
        for y in (.310,.692):
            screw(m,sign*.228,y,.295,y*4)
        x=sign*.125
        m.box((x,.589,.298),(.137,.194,.027),STEEL,2,.011,3)
        m.box((x,.591,.313),(.112,.172,.016),INK,10,.006,2)
        m.box((x,.615,.321),(.083,.098,.017),RUBY,13,.008,3)
        m.box((x,.617,.331),(.072,.086,.009),ORANGE,4,.004)
        m.box((x,.638,.336),(.053,.009,.004),INK,10,.002,2)
        m.text('25',(x,.603,.336),.024,IVORY,4,depth=.00075)
        m.box((x,.534,.323),(.084,.036,.027),RED,13,.007,3)
        m.box((x,.541,.337),(.056,.0037,.003),ORANGE)
        m.box((x,.383,.304),(.141,.107,.041),IRON,2,.012,3)
        m.box((x,.382,.324),(.116,.084,.013),INK,10,.006,2)
        m.box((x,.397,.328),(.096,.049,.008),FASCIA,2,.003,2,turn=.18,axis=RIGHT)
        m.box((x,.345,.328),(.127,.01,.021),STEEL,2,.004,2)
        for u in (-.05,.05):
            screw(m,x+u,.668,.311,u*8)
        m.box((sign*.316,.455,.259),(.053,.428,.02),NAVY,13,.008,3)
        for i,col in enumerate((ORANGE,YELLOW,MINT)):
            m.box((sign*.316,.594-i*.039,.271),(.042,.015,.003),col,13,turn=sign*.32)
    m.lathe((0,.464,.294),[(0,.023),(.012,.023),(.015,.02)],STEEL,2,20)
    m.pin((0,.464,.309),.015,.002,BRASS,2,18)
    m.box((0,.464,.311),(.005,.021,.002),INK,turn=.143)
    m.box((0,.629,.299),(.074,.05,.01),INDIGO,13,.004)
    m.text('1P',(0,.628,.306),.023,YELLOW)
    # Owner inventory sticker and serial barcode.
    m.box((0,.242,.253),(.161,.042,.005),IVORY,0,.002,2)
    for i in range(-19,20):
        m.box((i*.0035,.242,.256),(.001+i*i%5*.00045,.022,.001),INK)
    m.box((0,.762,.257),(.409,.045,.009),BRASS,2,.003)
    m.text('S O L A R A    /    8 9',(0,.762,.262),.021,INK,depth=.0007)


    # Silk-screen the three real stage names on the inclined instruction strip.
    for x,name,tint in [(-.202,'PLAYA',MINT),(0,'DISTRITO NEÓN',PINK),(.21,'CABO FARO',AMBER)]:
        first=len(m.mesh.verts)
        m.text(name,(x,-.326,-.035),.0154,IVORY,depth=0,spacing=1.16)
        m.mesh.verts.ensure_lookup_table()
        for i in range(first,len(m.mesh.verts)):
            point=m.mesh.verts[i]
            v=point.co
            point.co=vec(glass(v.x,v.z,-v.y))
        m.box(glass(x,-.345,-.035),(.154,.002,.003),tint,4,turn=-INCLINE,axis=RIGHT)


def pad(x,z,t=0):
    # Local +Z points towards the front edge of the sloping deck.
    return (x,1.005-(z-.321)*sin(PITCH)+t*cos(PITCH),
            .321+(z-.321)*cos(PITCH)+t*sin(PITCH))


def controls(m):
    normal=(0,cos(PITCH),sin(PITCH))
    def box(x,z,h,size,c,shader=0,r=.0):
        m.box(pad(x,z,h),size,c,shader,r,2,turn=PITCH,axis=RIGHT)
    def ring(x,z,h,profile,c,shader=0,n=24):
        m.lathe(pad(x,z,h),profile,c,shader,n,normal,caps=False)
    deck=face(m,lambda x,y,q: pad(x,.321-y,q))
    box(0,.307,-.037,(.758,.065,.301),TIRE,10,.015)
    box(0,.311,-.006,(.748,.011,.282),STEEL,2,.005)
    box(0,.313,-.0005,(.733,.005,.268),NAVY,13,.002)
    box(0,.449,-.032,(.73,.019,.019),PINK,13,.008)
    for j,c in enumerate((SEA,CYAN,YELLOW,ORANGE)):
        box(0,.428-j*.006,.0028,(.674,.0012,.003),c,13)
    for sign in (-1,1):
        for p in (.214,.421):
            m.pin(pad(sign*.348,p,.003),.005,.003,STEEL,2,10,normal)
        for k in range(3):
            x=sign*.30+k*.009
            deck([(x-.026,-.074),(x-.022,-.074),(x+.028,.08),(x+.024,.08)],
                 .0033,(MINT,AMBER,ORANGE)[k],13)
    # Four direction arrows surround the recessed pivot.
    x=STICK[0]
    for i in range(4):
        a=pi*.5*i
        points=[(x+cos(a)*r-sin(a)*q,sin(a)*r+cos(a)*q)
                for r,q in ((.092,0),(.068,.015),(.068,-.015))]
        deck(points,.0035,IVORY,13)
    ring(x,.321,.003,[(0,.066),(.002,.063),(.002,.057)],MINT)
    m.pin(pad(x,.321,.006),.055,.007,TIRE,10,28,normal,.002)
    m.lathe(pad(x,.321,.008),[(0,.036),(.003,.035),(.004,.024),
             (.007,.021),(.008,.015)],IRON,2,20,normal)
    # Separate mechanical collars, bezels, glossy buttons and their contact gap.
    buttons=[(.094,.342,.032,MINT),(.165,.318,.032,RED),
             (.236,.295,.032,YELLOW),(-.038,.232,.021,IVORY),(.019,.232,.021,ORANGE)]
    for x,z,r,c in buttons:
        m.pin(pad(x,z,.005),r,.009,INK,10,18,normal,.002)
        ring(x,z,.006,[(0,r),(.006,r*.98),(.009,r*.92),
                       (.009,r*.8),(.008,r*.74)],c,13,20)
        m.lathe(pad(x,z,.005),[(0,r*.689),(.011,r*.689),(.014,r*.61),
                        (.015,r*.46)],c,13,20,normal)
    for j in range(3):
        for k in range(6):
            x=.093+.071*j+(k-2.5)*.0074
            box(x,.386-j*.023,.003,(.004,.001,.012),
                [SEA,ORANGE,AMBER][j] if k<=j+2 else BLUE,13)
    # Etched lightning bolt beside the turbo controls.
    deck([(-.063,.041),(-.016,.041),(-.042,.002),(-.01,.002),
          (-.062,-.064),(-.051,-.017),(-.076,-.017)],.004,AMBER,4)


def stick():
    m=Part('arcadeStick')
    m.lathe((0,0,0),[(-.009,.012),(0,.012),(.007,.009),(.112,.009)],
            STEEL,2,16,UP)
    m.lathe((0,.077,0),[(0,.012),(.011,.013),(.016,.017)],INK,10,16,UP)
    m.lathe((0,.109,0),[(.037*cos(a),.037*sin(a)) for a in
            (pi-i*pi/14 for i in range(1,14))],RED,13,24,UP)
    return m.commit(weighted=False)


def back(m):
    # Rear safety grille, service hatch, strain relief and a coiled two-pin lead.
    for y in (.291,1.613):
        m.box((0,y,-.422),(.626,.187,.016),TIRE,10,.007,2)
        for j in range(-4,5):
            m.box((0,y+.018*j,-.433),(.585,.009,.01),IRON,2,turn=.45,axis=RIGHT)
    m.box((0,.924,-.419),(.612,.821,.016),INK,10,.007,2)
    m.box((0,.924,-.429),(.578,.792,.01),FASCIA,10,.004,2)
    m.box((.16,.65,-.436),(.142,.097,.012),IVORY,0,.004,2)
    for j in range(5):
        m.box((.16,.649+j*.014,-.443),(.115,.006,.003),IRON)
    m.box((0,.126,-.426),(.288,.078,.024),INK,10,.008,2)
    m.box((-.056,.126,-.438),(.062,.041,.018),RED,13,.003,2)
    m.pin((.043,.125,-.435),.022,.028,TIRE,10,12)
    lead=[(.043,.124,-.442),(.043,.111,-.454),(.059,.09,-.46),
          (.11,.084,-.46),(.237,.093,-.46),(.319,.167,-.459),(.322,.29,-.459),
          (.294,.461,-.459),(.224,.557,-.459),(.04,.588,-.459)]
    for k in range(52):
        a=-pi/2-k*tau/24
        lead.append((-.044+.156*cos(a),.812+.206*sin(a),-.449-k*.00034))
    lead.extend([(-.19,.727,-.466),(-.237,.669,-.462),(-.248,.565,-.46)])
    m.pipe(lead,.0061,TIRE,10,7)
    for s in (-1,1):
        m.box((-.044,.812+s*.206,-.446),(.031,.055,.062),INK,10,.011,3)
    m.box((-.248,.526,-.456),(.057,.071,.036),TIRE,10,.009,3)
    for s in (-1,1):
        m.pin((-.248+s*.014,.477,-.456),.004,.03,BRASS,2,10,UP)
    m.box((-.248,.555,-.446),(.086,.024,.038),INK,10,.005)


def model():
    reset()
    m=Part('arcade')
    body(m)
    sides(m)
    marquee(m)
    crt(m)
    coin_door(m)
    controls(m)
    back(m)
    return [m.commit(),stick()]


if __name__=='__main__':
    export('arcade.glb',model())

