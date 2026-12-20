"""TITAN • the Solara FM production floor in 1989.

Rebuild in Blender 5.3.1 with the atelier and stage modules in this folder:
blender -b --factory-startup --threads 2 --python-exit-code 1 -P tools/blender/studio.py

The booth faces +Z. The record library faces the opposite wall. Each group
uses its own floor mark in src/render/studio.js. There is deliberately no
counter, chair, reel recorder or acting desk in this file. Those are shared
with the building or the story scenes and stay put while this set loads.
"""
from pathlib import Path
import sys
import bmesh
from math import cos, sin, pi, tau
sys.path.insert(0,str(Path(__file__).parent))
from atelier import Part, reset, export, vec
from stage import face, prism, round_rect, cubic, hoop, run

# Shared studio finishes and materials. Horizontal details use local +Y.
UP,RIGHT=(0,1,0),(1,0,0)
SIDES=(-1,1)
PAINT,METAL,GLOW,LAMP,RUBBER,CLOTH,GLOSS=1,2,4,5,10,11,13
INK='101322'
SOOT='1b1b2b'
VINYL='24243b'
STEEL='acb5bd'
BRUSH='5f7180'
IRON='475061'
BRASS='b57a39'
GOLD='e1ad5f'
YELLOW='ffcf57'
BONE='ead7a4'
PEARL='fff0cf'
WHITE='f8f2e7'
LATTE='d79a5e'
CEDAR='a85b36'
WALNUT='834334'
OXIDE='9c3336'
HONEY='eb8943'
RUBY='f41d35'
CORAL='ff6044'
ROSE='f44682'
ICE='76fff3'
LAGOON='2cc4c1'
JADE='258c89'
MOSS='157373'
OCEAN='1a4d5e'
NAVY='23344b'
INDIGO='413259'
WINE='652d43'
PLUM='342237'
CHILLI='531f2a'
CARPET='3b2b39'


def panel(m,x,y,z,w,h,d,r,c,mat=0,n=4):
    prism(m,[(x+u,y+v) for u,v in round_rect(w,h,r,n)],z,d,c,mat)


def rim(m,x,y,z,w,h,r,t,c,mat=METAL,n=7):
    points=round_rect(w,h,r,n)
    run(m,[(x+u,y+v,z) for u,v in points+[(points[0][0],points[0][1]-.006)]],
        t,c,mat,7)


def glass_edge(m,x,y,z,w,h,r,t,c,mat):
    # A true opening, rather than a blue panel. The window has a reveal
    # on every side. The renderer adds a transparent layer over the aperture.
    outer=round_rect(w,h,r,6)
    inner=round_rect(w-2*t,h-2*t,r-t,6)
    for k in range(len(outer)):
        a,b=outer[k-1],outer[k]
        d,e=inner[k-1],inner[k]
        face(m,[(x+u,y+v,z) for u,v in (a,b,e,d)],c,mat)
        face(m,[(x+u,y+v,z-p) for (u,v),p in [(d,0),(e,0),(e,.227),(d,.227)]],IRON,METAL)


def booth(m):
    # 10.30 x 3.05 m. The existing background absorbers stay behind a dark
    # interior lining. All main faces fall inside the solid floor plan.
    m.box((0,.121,0),(10.264,.142,3.019),INK,RUBBER,.039,1)
    m.box((0,.217,0),(10.172,.067,2.994),CARPET,CLOTH)
    m.box((0,5.052,0),(10.273,.268,3.011),WINE,CLOTH,.057,2)
    m.box((0,2.691,-1.301),(10.27,4.963,.128),PLUM,CLOTH)
    for s in SIDES:
        m.box((s*4.947,2.562,0),(.256,4.959,3.005),WALNUT,GLOSS,.062,2)
        for k in range(13):
            m.box((s*4.867,2.667,-1.18+k*.195),(.129,4.32,.132),
                  CHILLI if k%2 else WINE,CLOTH,.029,1)
    # A warm and a cool bank of diffusers around the vocal mic.
    for j in range(33):
        x=(j-14)*.264-1.09
        h=2.531+.66*sin(.771*j)+.36*cos(1.11*j)
        d=.097+.145*(.5+.5*sin(j*.95))
        m.box((x,2.442,-1.203+d*.5),(.228,4.069,d),
              [WINE,WALNUT,PLUM,OXIDE][(j*3)%4],CLOTH,.024,1)
        if j%3!=1:
            m.box((x,2.16,-1.189+d),(.029,h,.028),HONEY if j%4 else ROSE,LAMP)
    for y,c in [(.401,IRON),(.523,BRASS),(4.369,IRON),(4.488,GOLD)]:
        m.box((-.98,y,-.934),(7.98,.077,.102),c,METAL)
    # Front wall around the window. The trim rolls round all four corners.
    m.box((-.997,.591,1.228),(8.234,.958,.278),WALNUT,GLOSS)
    m.box((-.996,4.338,1.223),(8.236,1.293,.282),WALNUT,GLOSS)
    for x,w in [(-4.907,.427),(2.914,.435)]:
        m.box((x,2.48,1.217),(w,2.948,.272),WALNUT,GLOSS)
    for i in range(36):
        x=-4.982+i*.226
        m.box((x,.582,1.377),(.166,.736,.058),CEDAR if i%3 else OXIDE)
    m.box((-.994,.288,1.418),(8.211,.073,.043),BRASS,METAL)
    m.box((-.994,.416,1.419),(8.211,.029,.041),HONEY,LAMP)
    m.box((-.994,4.779,1.398),(8.211,.191,.102),OXIDE,GLOSS)
    for j,c in enumerate((HONEY,CORAL,ROSE)):
        m.box((-.994,4.711+.094*j,1.466),(8.149,.047,.029),c,GLOW)
    # Veneered sill, cold steel lip, triple gasket.
    glass_edge(m,-1,2.364,1.406,7.88,3.143,.496,.364,NAVY,GLOSS)
    rim(m,-1,2.364,1.424,7.894,3.159,.495,.046,GOLD)
    rim(m,-1,2.364,1.427,7.673,2.941,.398,.039,CEDAR)
    rim(m,-1,2.364,1.432,7.236,2.505,.196,.035,STEEL)
    m.box((-1,1.036,1.323),(7.936,.124,.381),CEDAR,GLOSS,.043,2)
    m.box((-1,1.052,1.51),(7.811,.031,.018),GOLD,METAL)
    for x in (-3.287,1.287):
        m.box((x,2.367,1.362),(.062,2.439,.147),NAVY,GLOSS,.019,1)
        m.box((x,2.365,1.441),(.031,2.378,.021),STEEL,METAL)
    # Broadcast indicator and edge-lit annunciator.
    panel(m,-1,4.215,1.44,2.108,.508,.182,.113,INK)
    panel(m,-1,4.215,1.48,2.011,.437,.066,.094,RUBY,GLOW)
    m.text('ON AIR',(-1,4.232,1.502),.259,PEARL,GLOW,.006,1.28)
    for s in SIDES:
        for i in range(3):
            x=-1+s*(1.585+i*.213)
            m.box((x,4.214,1.401),(.132,.161+.093*i,.061),[YELLOW,HONEY,CORAL][i],GLOW)
    # A service door in the same footprint and a deep round porthole.
    m.box((4.01,2.528,1.025),(2.155,4.849,.467),WALNUT,GLOSS,.036,2)
    panel(m,4.015,1.671,1.331,1.784,3.051,.109,.092,NAVY,GLOSS)
    panel(m,4.015,1.674,1.392,1.581,2.934,.104,.074,JADE,GLOSS)
    rim(m,4.015,1.674,1.409,1.588,2.942,.088,.022,BRASS)
    m.pin((3.987,2.169,1.424),.456,.061,INK,RUBBER,28)
    m.pin((3.987,2.169,1.453),.41,.039,OCEAN,GLOSS,28)
    hoop(m,(3.987,2.169,1.477),.448,.056,STEEL,n=28)
    for i in range(7):
        a=pi*.37+i*tau/7
        m.pin((3.987+cos(a)*.423,2.169+sin(a)*.423,1.509),.015,.009,BRUSH,METAL,6)
    for i in range(6):
        m.box((3.99,.492+i*.078,1.414),(.741,.031,.039),NAVY,GLOSS)
    m.box((4.588,1.329,1.415),(.135,.446,.048),IRON,METAL,.014,1)
    run(m,[(4.584,1.188,1.415),(4.583,1.217,1.492),(4.583,1.472,1.492),
           (4.584,1.498,1.413)],.027,STEEL,METAL)
    m.text('STUDIO B',(3.976,2.931,1.416),.159,PEARL,GLOW,.004,1.149)
    m.box((.0,.152,1.434),(10.188,.091,.11),IRON,METAL)
    for x in (-4.948,3.051,4.984):
        m.box((x,2.588,1.407),(.127,4.821,.178),OCEAN,GLOSS,.026,1)
        m.box((x,2.588,1.501),(.036,4.779,.027),GOLD,METAL)


def clock(m):
    # Clock hands are separate, so they tell the in-world time even when
    # weather or the sandbox changes the hour in the middle of a scene.
    x,y=4.01,4.067
    m.pin((x,y,1.329),.661,.182,INK,METAL,40,chamfer=.037)
    m.pin((x,y,1.421),.609,.042,PEARL,GLOW,40)
    hoop(m,(x,y,1.424),.646,.057,STEEL,n=40)
    for i in range(60):
        a=tau*i/60
        wide=i%5==0
        h=.511 if wide else .539
        m.box((x+h*sin(a),y+h*cos(a),1.447),(.044 if wide else .019,
               .131 if wide else .059,.009),INK,turn=-a)
    m.pin((x,y,1.497),.054,.031,RUBY,GLOW,12)


def hand(name,length,w,z,color):
    m=Part(name)
    prism(m,[(w*.5,-.103),(w*.44,length-.031),(0,length),(-w*.44,length-.031),
             (-w*.5,-.103)],z,.008,color)
    return m.commit()


def voice(m):
    # Floor spool, split boom and resilient condenser mount. The head hangs
    # upside down, with the filter slightly to one side to preserve the grille.
    x,z=-1.24,.302
    m.pin((x,.28,z),.34,.059,IRON,METAL,25,UP,.02)
    m.pin((x,.309,z),.272,.031,SOOT,RUBBER,20,UP)
    m.line((x,.321,z),(x,2.629,z),.028,STEEL,METAL,9)
    for y in (.478,1.764,2.518):
        m.pin((x,y,z),.052,.171,INK,RUBBER,10,UP)
    m.line((x-.617,2.469,z),(x+.896,2.871,z),.024,IRON,METAL)
    m.line((x-.574,2.52,z),(x+.891,2.909,z),.012,STEEL,METAL,6)
    m.line((x-.609,2.473,z),(x-.422,2.514,z),.074,SOOT,RUBBER,10)
    m.pin((x,2.628,z),.097,.118,IRON,METAL,12)
    m.pin((x,2.628,z+.077),.067,.048,BRUSH,METAL,6)
    x+=.883
    m.pin((x,2.772,z),.051,.282,STEEL,METAL,10,UP)
    m.pin((x,2.46,z),.124,.403,GOLD,METAL,18,UP,.019)
    m.lathe((x,2.212,z),[(-.186,.066),(-.176,.108),(-.132,.134),
                         (.011,.135),(.048,.107)],BRUSH,METAL,18,UP)
    for k in range(10):
        y=2.058+k*.021
        m.pin((x,y,z),.122 if k==0 else .138,.008,STEEL,METAL,17,UP)
    for y in (2.317,2.527):
        hoop(m,(x,y,z),.218,.023,IRON,axis=UP,n=16)
    for k in range(12):
        a,b=k*tau/12,(k+1)*tau/12
        h=2.317 if k%2 else 2.527
        m.line((x+.205*cos(a),h,z+.205*sin(a)),(x+.205*cos(b),4.844-h,z+.205*sin(b)),
               .007,SOOT,RUBBER,5)
    m.box((x,2.423,z+.123),(.046,.113,.017),SOOT)
    m.pin((x,2.44,z+.141),.017,.017,CORAL,GLOW,8)
    xf,zf=x+.244,z+.288
    m.pin((xf,2.123,zf),.202,.024,SOOT,CLOTH,22)
    hoop(m,(xf,2.123,zf),.216,.024,STEEL,n=24)
    run(m,cubic((xf,1.919,zf),(-.74,1.362,.701),(-1.28,1.795,.544),(-1.24,2.014,z)),.018,IRON)
    run(m,cubic((x,2.693,z),(.315,3.257,.16),(-1.28,2.507,.028),(-1.263,2.389,z))+
        [(-1.286,1.142,z+.05),(-1.33,.293,z+.057),(-1.462,.274,z+.13),
         (-1.71,.271,z+.041),(-1.82,.271,z-.12)],.012,INK,RUBBER,6)
    # A height-adjustable stool behind the mic.
    for i in range(3):
        a=tau*i/3
        m.line((.313+cos(a)*.303,.251,-.078+sin(a)*.303),(.313,.907,-.078),.031,STEEL,METAL,7)
    hoop(m,(.313,.446,-.078),.253,.034,STEEL,axis=UP)
    m.pin((.313,.906,-.078),.289,.111,OXIDE,GLOSS,18,UP,.031)
    # Music stand. The two cream sheets are real tilted boards with staff
    # lines and pencil marks, held fast by brass clips in the upper corners.
    x,z=-2.299,.348
    m.pin((x,.28,z),.245,.054,SOOT,RUBBER,14,UP)
    m.pin((x,.857,z),.029,1.091,STEEL,METAL,9,UP)
    a=-.339
    def board(u,v,p,w,h,d,c,mat=0):
        m.box((x+u,1.541+v*cos(a)-p*sin(a),z+v*sin(a)+p*cos(a)),(w,h,d),c,mat,
              turn=a,axis=RIGHT)
    board(0,0,0,.883,.594,.036,INK)
    board(0,-.253,.047,.885,.061,.084,IRON,METAL)
    for s in SIDES:
        board(.197*s,.021,.022,.376,.477,.011,BONE)
        board(.32*s,.228,.039,.037,.089,.024,BRASS,METAL)
        for k in range(5):
            board(.186*s,.121-k*.059,.031,.24+.024*(k%2),.012,.003,VINYL)
    # A compact amp against the side diffuser, and a pair of tall baffles.
    for i in range(2):
        x=1.936
        m.box((x,.739+i*.807,-.657),(.818,.791,.682),SOOT,CLOTH,.041,1)
        m.pin((x,.728+i*.807,-.306),.321,.061,BRUSH,METAL,17)
        m.pin((x,.728+i*.807,-.274),.264,.038,INK,RUBBER,17)
        m.pin((x,.728+i*.807,-.251),.105,.026,IRON,GLOSS,14)
    for x in (-3.82,1.358):
        m.box((x,2.091,-.811),(.255,2.934,.331),CHILLI,CLOTH,.061,2)
        m.box((x,2.091,-.632),(.056,2.734,.029),CORAL,LAMP)


def pendant():
    m=Part('studioPendant')
    m.pin((0,0,0),.179,.093,IRON,METAL,14,UP)
    m.pin((0,-.52,0),.015,1.051,SOOT,RUBBER,6,UP)
    m.pin((0,-1.088,0),.081,.181,BRASS,METAL,12,UP)
    m.lathe((0,-1.201,0),[(-.181,.402),(-.151,.41),(-.067,.303),
                           (.065,.19),(.113,.071)],'ffffff',PAINT,21,UP)
    m.pin((0,-1.398,0),.403,.044,GOLD,METAL,21,UP,.012)
    m.pin((0,-1.422,0),.363,.017,PEARL,GLOW,21,UP)
    m.lathe((0,-1.437,0),[(-.106,.037),(-.076,.103),(-.019,.129),(.042,.122)],
            YELLOW,GLOW,15,UP)
    return m.commit()


def library():
    m=Part('studioLibrary')
    # The low listening library occupies the lower wall below the windows.
    # A full-height opening stays clear at the station's centre.
    m.box((0,.121,0),(8.731,.142,.709),INK,RUBBER,.036,2)
    m.box((0,.761,-.319),(8.825,1.317,.067),WINE,CLOTH)
    for y,c in [(.191,WALNUT),(.818,CEDAR),(1.473,WALNUT)]:
        m.box((0,y,0),(8.848,.083,.739),c,GLOSS,.018,1)
        m.box((0,y,.371),(8.779,.019,.008),GOLD,METAL)
    for i in range(8):
        x=(i-3.5)*1.25
        m.box((x,.824,0),(.079,1.275,.654),WALNUT,GLOSS,.014,1)
        m.box((x,.824,.331),(.023,1.269,.013),LATTE)
    for i in range(7):
        x=(i-3)*1.25
        m.box((x,.352,.29),(1.131,.134,.093),WALNUT,GLOSS,.015,1)
        m.box((x,1.391,.304),(1.127,.027,.039),HONEY,LAMP)
        m.box((x,1.063,-.214),(1.097,.393,.082),[INDIGO,WINE,NAVY][i%3])
        m.box((x,.912,.31),(1.103,.076,.084),CEDAR,GLOSS)
        m.box((x,.352,.348),(.36,.082,.022),BRASS,METAL)
        m.box((x,.352,.365),(.269,.053,.013),BONE)
        m.box((x,.353,.373),(.134+.018*(i%3),.015,.003),INK)
    return m.commit()


def bin_set():
    m=Part('studioBin')
    # A stack of LPs shared between all seven cubbies. Small changes of
    # height, stripe positions and foil colours break up the spine lines.
    for i in range(29):
        x=(i-14)*.038
        height=.417+.017*(i%5)
        z=.259+.005*(i*7%5)
        c=[INDIGO,BONE,HONEY,OXIDE,OCEAN,WHITE,INK,MOSS,CEDAR][i%9]
        mat=0
        if i%4==2:
            c,mat='ffffff',PAINT
        m.box((x,.238+.5*height,z-.163),(.036,height,.326),c,mat)
        y=.218+height
        ink=INK if i%9 in (1,2,5) else PEARL
        face(m,[(x-.01,y-.098,z+.002),(x+.01,y-.098,z+.002),
                (x+.01,y,z+.002),(x-.01,y,z+.002)],ink)
        face(m,[(x-.014,.442,z+.003),(x+.014,.442,z+.003),
                (x+.014,.461,z+.003),(x-.014,.461,z+.003)],ink)
    return m.commit()


def covers():
    m=Part('studioCovers')
    # A set of original geometric record sleeves. No photographs, decals or
    # web textures. The illustrations are built from cut paper and foil.
    names=['TIDE','ECHO','DRIFT','NOVA','GLOW','HUSH','WAVE']
    palette=[(LAGOON,OCEAN,YELLOW),(CORAL,WINE,PEARL),(YELLOW,OXIDE,ICE),
             (JADE,INDIGO,HONEY),(ROSE,PLUM,LAGOON),(BONE,NAVY,CORAL),(ICE,MOSS,PEARL)]
    for i in range(7):
        x=(i-3)*1.25
        a,b,c=palette[i]
        # The record slides halfway out of its sleeve.
        u=x+.051
        m.pin((u,1.127,.101),.226,.016,INK,GLOSS,24)
        for k,r in enumerate((.192,.174,.159)):
            hoop(m,(u,1.127,.115),r,.003,IRON,n=24)
        m.pin((u,1.127,.118),.076,.007,a,GLOSS,14)
        m.pin((u,1.127,.125),.021,.009,c,METAL,9)
        u=x-.275
        m.box((u,1.116,.156),(.49,.496,.044),b,CLOTH)
        m.pin((u,1.101,.188),.165,.013,c,GLOSS,20)
        for k in range(5):
            y=1.179-.051*k
            w=.21+.028*k
            m.box((u,y,.198),(w,.031,.009),a if k%2 else b)
        m.text(names[i],(u,1.302,.184),.073,c,GLOW,.001,1.042)
        # Second cover. A row of alternating mountain or surf silhouettes.
        u=x+.338
        m.box((u,1.115,.159),(.418,.471,.041),a,CLOTH)
        m.pin((u+.073,1.22,.19),.084,.014,c,GLOSS,16)
        for j in range(3):
            y=.934+j*.037
            k=.059*(-1 if j%2 else 1)
            face(m,[(u-.185,y,.22-j*.005),(u+.185,y,.22-j*.005),
                    (u+k,y+.166+.019*(i%3),.22-j*.005)],b if j!=1 else c)
        m.box((u,1.302,.209),(.215,.018,.012),b)
    return m.commit()


def shade():
    # Warm blinds and tied accordion curtains. They hang on the inside of
    # the existing window openings. Their lower edge clears the record shelf.
    m=Part('studioShade')
    m.box((0,4.783,0),(18.984,.21,.169),WALNUT,GLOSS,.057,2)
    m.box((0,4.822,.095),(18.937,.031,.027),GOLD,METAL)
    for j in range(6):
        y=4.609-j*.174
        m.box((0,y,0),(18.428,.046,.177),LATTE if j%2 else CEDAR,0,turn=.722,axis=RIGHT)
    for i in range(-4,5):
        x=i*2.114
        m.line((x,4.742,.074),(x,3.669,.074),.012,BRASS,METAL,5)
    for s in SIDES:
        # Contiguous curved fabric folds, gathered beneath the upper pleats.
        for j in range(7):
            h=(1.68,1.958,2.284,2.577,3.18,3.661,4.482,4.694)
            w=(1.868,1.519,1.033,.942,1.41,1.74,2.272,2.51)
            for k in range(27):
                def node(q,i):
                    z=.067+.064*sin(q*pi/2.68)+.019*cos(i*.437)
                    return (s*(9.53-q*w[i]/27),h[i],z)
                points=[node(k,j),node(k+1,j),node(k+1,j+1),node(k,j+1)]
                face(m,list(reversed(points)) if s>0 else points,[WINE,OXIDE,CEDAR,OXIDE,WINE][k%5],CLOTH)
        run(m,cubic((s*9.491,2.461,.181),(s*9.139,2.369,.223),
                    (s*8.742,2.426,.212),(s*8.562,2.511,.044)),.033,GOLD)
        m.pin((s*8.814,2.313,.209),.058,.201,BRASS,METAL,8,UP)
    return m.commit()


def mixer():
    m=Part('studioMixer')
    # Field broadcast console with two mechanical VU meters. Origin is the
    # centreline of the front LIVE sign on the existing walnut counter.
    m.box((0,.026,0),(1.226,.052,.851),INK,RUBBER,.021,1)
    m.box((0,.083,0),(1.213,.111,.868),IRON,METAL,.026,2)
    m.box((0,.14,0),(1.127,.017,.823),NAVY,GLOSS)
    for s in SIDES:
        m.box((s*.583,.092,0),(.068,.177,.879),WALNUT,GLOSS,.018,2)
        m.box((s*.537,.147,0),(.012,.017,.824),GOLD,METAL)
    m.box((0,.229,-.343),(1.127,.211,.157),SOOT,GLOSS,.023,2)
    m.box((0,.239,-.264),(1.018,.154,.038),BRUSH,METAL,.011,1)
    for s in SIDES:
        x=s*.133
        panel(m,x,.244,-.238,.243,.134,.023,.013,INK)
        panel(m,x,.245,-.233,.209,.101,.008,.008,BONE,GLOW)
        for k in range(-5,6):
            a=k*.137
            m.box((x+sin(a)*.108,.178+cos(a)*.108,-.229),(.004,.012,.002),
                  RUBY if k>2 else VINYL,turn=-a)
        m.pin((x,.204,-.226),.011,.013,STEEL,METAL,8)
        m.pin((x*3.25,.236,-.23),.046,.048,SOOT,RUBBER,10)
        m.pin((x*3.25,.236,-.198),.037,.028,STEEL,METAL,10)
        m.box((x*3.25+.006,.254,-.181),(.006,.026,.008),INK,turn=-.407)
        for k in range(4):
            m.pin((s*.332,.204+.023*k,-.234),.008,.026,
                  [LAGOON,ICE,YELLOW,RUBY][k],GLOW,7)
    for k in range(8):
        x=(k-3.5)*.117
        z=.033+.041*((k*3)%5)
        m.box((x,.172,z),(.076,.03,.052),PEARL,GLOSS,.007,1)
        m.box((x,.188,z),(.072,.003,.009),RUBY if k==6 else INK)
        m.box((x,.102,.434),(.065,.023,.012),[CORAL,JADE,ICE,YELLOW][k%4],GLOW)
    for s in SIDES:
        for i in range(2):
            m.pin((s*.504,.168,.13+i*.099),.031,.038,SOOT,RUBBER,9,UP)
            m.pin((s*.504,.194,.13+i*.099),.026,.018,HONEY,METAL,9,UP)
    m.box((0,.089,.437),(1.051,.019,.016),INK)
    return m.commit()


def channel():
    m=Part('studioChannel')
    m.box((0,.149,.046),(.105,.006,.596),IRON,METAL)
    m.box((0,.154,.093),(.011,.005,.256),INK)
    for i in range(7):
        m.box((.021,.154,.209-.039*i),(.017,.004,.004),PEARL)
    for i in range(2):
        z=-.174+.078*i
        m.pin((0,.162,z),.029,.026,INK,RUBBER,9,UP)
        m.pin((0,.188,z),.025,.036,STEEL,METAL,9,UP)
        m.box((.005,.207,z-.009),(.007,.005,.022),RUBY if i else INK)
    for i,c in enumerate((LAGOON,'ffffff')):
        m.box((0,.167,.258+i*.066),(.077,.024,.044),SOOT,RUBBER)
        m.box((0,.187,.258+i*.066),(.067,.017,.034),c,GLOW if i==0 else PAINT)
    return m.commit()


def needle():
    m=Part('studioNeedle')
    m.box((0,.038,0),(.004,.082,.002),OXIDE)
    return m.commit()


def player():
    m=Part('studioPlayer')
    # Direct-drive platter and independent S-shaped tonearm.
    for s in SIDES:
        for t in SIDES:
            m.pin((s*.318,.024,t*.26),.058,.048,SOOT,RUBBER,9,UP)
    m.box((0,.083,0),(.794,.098,.691),INK,GLOSS,.025,2)
    m.box((0,.132,0),(.789,.033,.682),BRUSH,METAL,.014,2)
    m.box((0,.143,.003),(.754,.018,.636),NAVY,GLOSS,.008,1)
    m.box((0,.093,.347),(.59,.02,.004),GOLD,METAL)
    m.lathe((-.046,.171,0),[(-.019,.282),(-.009,.302),(.009,.302),
                           (.013,.292),(.026,.29)],STEEL,METAL,32,UP)
    for y,c in [(.171,IRON),(.18,SOOT),(.191,INK)]:
        m.pin((-.046,y,0),.304 if y<.19 else .297,.004,c,METAL,28,UP)
    m.pin((-.046,.226,0),.009,.066,STEEL,METAL,10,UP)
    x,z=.296,-.207
    m.pin((x,.176,z),.072,.048,INK,RUBBER,13,UP)
    m.pin((x,.213,z),.057,.04,STEEL,METAL,13,UP)
    m.pin((x,.245,z),.029,.049,IRON,METAL,10,UP)
    m.line((.32,.259,-.281),(.283,.258,-.166),.024,BRASS,METAL,9)
    run(m,[(.314,.262,-.268),(.295,.261,-.204),(.256,.257,-.053),
           (.236,.25,.016),(.208,.244,.054),(.169,.234,.067)],.009,STEEL)
    m.box((.166,.231,.068),(.055,.027,.039),INK,turn=.217,axis=UP)
    m.box((.146,.217,.078),(.032,.014,.025),RUBY,GLOW,turn=.217,axis=UP)
    m.box((.319,.158,.103),(.014,.007,.255),INK)
    m.box((.319,.17,.159),(.061,.026,.036),STEEL,METAL)
    m.pin((-.321,.178,.249),.045,.04,STEEL,METAL,10,UP,.006)
    m.pin((-.321,.203,.249),.031,.011,'ffffff',PAINT,10,UP)
    m.pin((-.321,.166,-.25),.023,.024,CORAL,GLOW,8,UP)
    return m.commit()


def spinning_record():
    m=Part('studioRecord')
    m.pin((0,0,0),.277,.013,INK,GLOSS,34,UP)
    for k,r in enumerate((.119,.174,.198,.227,.268)):
        hoop(m,(0,.008,0),r,.0019,IRON if k%2 else INDIGO,axis=UP,n=28)
    m.pin((0,.011,0),.084,.005,'ffffff',PAINT,24,UP)
    m.pin((0,.016,0),.012,.006,PEARL,METAL,12,UP)
    m.box((0,.015,-.046),(.072,.002,.013),PEARL)
    m.box((0,.015,.045),(.067,.002,.009),INK)
    m.box((0,.015,.034),(.047,.002,.005),INK)
    m.box((0,.009,.256),(.014,.002,.025),BONE)
    return m.commit()


def boom():
    m=Part('studioBoom')
    # The arm folds towards the presenter on the north side. The original
    # arm used to intercept the camera in the wide shots of both meetings.
    x,z=-1.639,-.371
    m.pin((x,.023,z),.132,.046,IRON,METAL,15,UP,.013)
    m.pin((x,.126,z),.043,.192,STEEL,METAL,12,UP)
    knots=[(x,.197,z),(-1.126,.922,-.432),(-.406,.771,-.507)]
    for j in range(2):
        a,b=knots[j],knots[j+1]
        for s in SIDES:
            m.line((a[0],a[1]+.027*s,a[2]),(b[0],b[1]+.027*s,b[2]),.014,INK,METAL,8)
        m.line((a[0]+.042,a[1]+.034,a[2]+.023),
               (b[0]-.048,b[1]-.02,b[2]+.023),.007,STEEL,METAL,6)
    for a,b,c in knots:
        m.pin((a,b,c),.059,.089,SOOT,RUBBER,10)
        m.pin((a,b,c+.052),.037,.028,STEEL,METAL,9)
        m.pin((a,b,c+.073),.017,.021,IRON,METAL,6)
    x,y,z=knots[-1]
    m.pin((x,y-.079,z),.023,.113,STEEL,METAL,9,UP)
    # Broadcast dynamic, foam windscreen and a yellow station flag.
    axis=(.037,-.281,-.959)
    m.lathe((x,y-.149,z),[(-.104,.036),(-.089,.046),(-.021,.052),
                           (.061,.048),(.088,.053)],SOOT,GLOSS,14,axis)
    m.lathe((x,y-.149,z),[(.066,.062),(.087,.071),(.174,.071),(.208,.055),(.218,.017)],
            INK,CLOTH,14,axis)
    m.pin((x,y-.161,z-.044),.064,.019,BRASS,METAL,15,axis)
    m.box((x,y-.152,z+.021),(.159,.113,.079),CORAL,GLOSS,.014,2)
    m.text('FM',(x,y-.148,z+.065),.057,PEARL,GLOW,.001,1.14)
    run(m,cubic((x,y-.119,z+.089),(-.263,.84,-.277),(-.831,.87,-.261),(-1.123,.97,-.38))+
        cubic((-1.123,.97,-.38),(-1.817,.778,-.221),(-1.491,.077,-.345),(-1.695,.022,-.387))[1:],
        .008,INK,RUBBER,6)
    return m.commit()


def sock(m,x,z):
    # Mira's childhood memory: a striped sock softens the red tally lamp.
    # A bent, tapering tube gives the toe and folded heel real thickness.
    m.pin((x,.033,z),.106,.066,IRON,METAL,16,UP,.016)
    m.pin((x,.074,z),.092,.027,STEEL,METAL,17,UP)
    m.lathe((x,.082,z),[(0,.079),(.104,.079),(.148,.07),(.177,.018)],RUBY,GLOW,18,UP)
    for y,c in [(.149,OXIDE),(.168,PEARL),(.187,LAGOON),(.207,PEARL)]:
        m.pin((x,y,z),.089,.022,c,CLOTH,18,UP,.005)
    cloth=[(x-.093+.093*cos(j*pi/10),.196+.093*sin(j*pi/10),
            z+.023*(1-cos(j*pi/10))) for j in range(11)]
    run(m,cloth+[(x-.186,.146,z+.063)],.067,BONE,CLOTH,12)
    m.lathe((x-.186,.144,z+.066),[(-.03,.059),(-.008,.065),(.013,.06),(.031,.047),(.044,.018)],
            WINE,CLOTH,12,(.073,-.809,.582))
    m.box((x,.035,z+.105),(.131,.029,.026),INK)
    m.box((x,.04,z+.12),(.074,.01,.008),RUBY,GLOW)


def monitor():
    m=Part('studioMonitor')
    m.box((0,.018,0),(.386,.036,.319),INK,RUBBER,.014,1)
    m.box((0,.322,0),(.402,.596,.334),WALNUT,GLOSS,.032,2)
    m.box((0,.322,.164),(.373,.56,.052),SOOT,CLOTH,.016,2)
    for y,r in [(.245,.159),(.486,.065)]:
        m.lathe((0,y,.192),[(0,r),(.028,r*.93),(.023,r*.78),
                            (.008,r*.53),(.029,r*.37),(.042,r*.094)],IRON,METAL,18)
        hoop(m,(0,y,.212),r*.878,r*.151,INK,RUBBER,n=18)
    m.box((0,.064,.193),(.161,.021,.013),BRASS,METAL)
    m.pin((.153,.063,.193),.009,.008,ICE,GLOW,7)
    for s in SIDES:
        for i in range(4):
            m.box((s*.139,.456+i*.028,.199),(.048,.011,.021),BRUSH,METAL)
    m.box((0,.21,-.169),(.23,.222,.036),SOOT)
    m.pin((0,.225,-.204),.032,.053,STEEL,METAL,8)
    run(m,cubic((0,.226,-.229),(.029,.033,-.44),(-.134,.006,-.291),(-.268,.012,-.218)),.008,INK,RUBBER,6)
    return m.commit()


def logbook(m):
    # The paper grid, green block and red pencil cross stay in the same
    # position as the clue in the original counter mesh.
    x,z=-3.031,0
    m.box((x,.004,z),(1.389,.008,.978),PLUM)
    m.box((x-.023,.011,z-.008),(1.278,.005,.933),BONE,turn=.037,axis=UP)
    m.box((x,.016,z),(.992,.004,.743),PEARL)
    m.box((x-.411,.019,z),(.139,.002,.724),JADE)
    for i in range(-2,3):
        m.box((x+.017,.021,z+i*.123),(.932,.002,.016),LATTE)
        m.box((x+.036+i*.153,.022,z),(.017,.002,.717),LATTE)
    m.box((x+.126,.025,z+.087),(.214,.002,.174),LAGOON)
    for s in SIDES:
        m.box((x+.126,.027+s*.001,z+.087),(.274,.002,.027),OXIDE,turn=s*.719,axis=UP)
    m.pin((x-.526,.051,z),.014,.463,'ffc137',GLOSS,6,(.111,0,.998))
    m.pin((x-.503,.051,z+.21),.017,.047,BRUSH,METAL,6,(.111,0,.998))
    m.pin((x-.499,.051,z+.246),.015,.031,CORAL,CLOTH,6,(.111,0,.998))
    m.lathe((x-.559,.051,z-.254),[(-.036,.003),(.031,.014)],BONE,0,6,(.111,0,.998))
    # A paper coffee cup on a worn cork mat.
    x,z=-3.573,-.271
    m.pin((x,.022,z),.102,.021,CEDAR,0,16,UP)
    m.lathe((x,.033,z),[(0,.056),(.023,.061),(.156,.077)],PEARL,0,18,UP)
    hoop(m,(x,.188,z),.082,.009,WHITE,0,UP,20)
    m.pin((x,.192,z),.071,.003,PLUM,GLOSS,18,UP)
    m.pin((x,.114,z),.069,.043,OXIDE,GLOSS,18,UP)
    # The small cassette and cue card are separate physical objects.
    x,z=3.295,-.001
    m.box((x,.006,z),(.647,.012,.575),BONE,turn=.131,axis=UP)
    m.box((x,.027,z),(.384,.028,.239),INK,GLOSS,.014,2)
    m.box((x,.048,z-.022),(.326,.015,.136),PEARL)
    m.box((x,.057,z-.064),(.317,.004,.024),CORAL)
    m.box((x,.059,z+.005),(.128,.009,.038),STEEL,METAL)
    for s in SIDES:
        m.pin((x+s*.091,.058,z+.008),.039,.009,INK,RUBBER,12,UP)
        m.pin((x+s*.091,.065,z+.008),.024,.008,PEARL,0,11,UP)
        m.pin((x+s*.091,.07,z+.008),.013,.006,SOOT,RUBBER,6,UP)
    for i in range(3):
        m.pin((x+.049*(i-1),.048,z+.092),.011,.016,BONE,0,7,UP)


def rack(m):
    # Wooden station cart with a broadcast compressor, band EQ, tape drawer
    # and two side handles. The knob layout follows the eight mixer buses.
    x,z=4.721,.039
    for s in SIDES:
        m.box((x+s*.482,.017,z),(.071,.034,.42),INK,RUBBER)
    m.box((x,.412,z),(1.298,.768,.622),SOOT,GLOSS,.039,2)
    for s in SIDES:
        u=x+s*.634
        m.box((u,.411,z),(.073,.747,.661),CEDAR,GLOSS,.018,2)
        run(m,[(u,.175,z+.33),(u,.179,z+.399),(u,.201,z+.417),
               (u,.627,z+.417),(u,.649,z+.399),(u,.651,z+.33)],.014,STEEL)
    # Dark aluminium faceplates, amber metering bars, cue buttons.
    for i,c in enumerate((INK,BRUSH,IRON,STEEL)):
        y=.149+i*.177
        panel(m,x,y,z+.354,1.161,.161,.064,.012,c,METAL if i else 0,1)
        for s in SIDES:
            m.pin((x+s*.554,y,z+.364),.014,.016,IRON,METAL,6)
    for j in range(11):
        u=x+(j-5)*.084
        m.box((u,.33,z+.361),(.01,.106,.014),INK)
        m.box((u,.33+.028*sin(j*.92),z+.376),(.057,.023,.032),BONE,GLOSS)
        m.pin((u,.491,z+.379),.028,.051,INK,RUBBER,10)
        m.pin((u,.491,z+.409),.022,.026,STEEL,METAL,10)
        m.box((u+.007*cos(j),.491+.007*sin(j),z+.426),(.005,.017,.007),OXIDE,turn=.28*j)
    for s in SIDES:
        u=x+s*.198
        m.box((u,.678,z+.358),(.349,.106,.019),INK)
        for j in range(10):
            v=u+(j-4.5)*.029
            m.box((v,.678,z+.371),(.019,.046+.016*sin(j*.714),.012),
                  ICE if j<6 else YELLOW if j<8 else RUBY,GLOW)
        m.pin((x+s*.441,.677,z+.38),.044,.053,SOOT,RUBBER,12)
        m.pin((x+s*.441,.677,z+.411),.029,.026,STEEL,METAL,11)
    m.box((x-.174,.149,z+.369),(.566,.123,.039),STEEL,METAL,.017,1)
    m.box((x-.174,.149,z+.393),(.415,.046,.017),SOOT)
    m.box((x-.174,.149,z+.405),(.154,.021,.011),BRASS,METAL)
    for i in range(4):
        m.box((x+.177+i*.093,.143,z+.38),(.066,.059,.041),CORAL if i==3 else BONE,GLOSS)
    for s in SIDES:
        m.box((x+s*.272,.393,z-.321),(.411,.621,.038),IRON,METAL)
        for j in range(8):
            m.box((x+s*.27,.446+j*.026,z-.352),(.273,.014,.026),INK)
        for j in range(3):
            m.pin((x+s*.271+(j-1)*.111,.199,z-.355),.039,.058,INK,RUBBER,8)
    for j in range(4):
        a,b=x-.434+.261*j,z+.031
        m.box((a,.829,b),(.224,.069,.364),[NAVY,WINE,JADE,CHILLI][j],CLOTH,.008,1)
        m.box((a,.829,b+.183),(.194,.041,.013),PEARL)
        m.box((a,.829,b+.191),(.131,.011,.003),IRON)


def hotline(m):
    # Bone-coloured twelve-key hotline with a coiled lead and moulded receiver.
    x,z=6.112,.016
    m.box((x,.041,z),(.628,.081,.626),VINYL,RUBBER,.036,2)
    m.box((x,.135,z),(.638,.161,.638),LATTE,GLOSS,.066,3)
    m.box((x,.189,z),(.609,.093,.611),BONE,GLOSS,.039,2)
    m.box((x,.238,z+.097),(.294,.032,.347),IRON,METAL,.015,2)
    for i in range(3):
        for j in range(4):
            u,v=x+(i-1)*.084,z+.096+(j-1.5)*.077
            m.box((u,.262,v),(.074,.042,.063),CORAL if i==2 and j==3 else PEARL,GLOSS,.011,1)
            m.box((u,.284,v),(.013+i*.003,.003,.009+j*.002),SOOT)
    for i in range(4):
        m.box((x-.214,.239,z+.027+i*.057),(.079,.027,.024),OXIDE if i==0 else GOLD,GLOSS)
    m.pin((x+.232,.244,z+.185),.028,.039,RUBY,GLOW,9,UP)
    m.box((x,.152,z+.319),(.349,.053,.019),PEARL)
    m.text('REQUESTS',(x,.157,z+.334),.033,OXIDE,0,.001,1.091)
    # Curved grip and shaped ear seals.
    for s in SIDES:
        u=x+s*.251
        m.box((u,.263,z-.176),(.098,.119,.172),BONE,GLOSS,.026,2)
        m.pin((u,.307,z-.173),.116,.053,CHILLI,RUBBER,17,UP,.019)
        m.lathe((u,.326,z-.173),[(-.024,.091),(.009,.117),(.081,.109),
                                  (.116,.087),(.129,.058)],OXIDE,GLOSS,18,UP)
    run(m,cubic((x-.253,.398,z-.164),(x-.172,.446,z-.199),
                (x+.174,.446,z-.199),(x+.253,.398,z-.164),12),.054,OXIDE,GLOSS,9)
    cord=[(x-.32,.398,z-.176),(x-.407,.389,z-.165),(x-.447,.318,z-.128)]
    for k in range(76):
        a=tau*k/7
        cord.append((x-.462+.018*cos(a),.281-.002736*k+.014*sin(a),
                     z-.099+.00312*k+.012*sin(a)))
    cord.extend([(x-.411,.046,z+.199),(x-.351,.067,z+.179),(x-.312,.086,z+.104)])
    run(m,cord,.006,INK,RUBBER,5)


def phones(m):
    # A pair of swivel studio headphones, hanging on a brushed metal stand.
    x,z=7.349,-.132
    m.pin((x,.028,z),.172,.056,INK,RUBBER,15,UP,.019)
    m.pin((x,.307,z),.019,.539,STEEL,METAL,9,UP)
    m.line((x,.561,z-.043),(x,.561,z+.224),.026,BRUSH,METAL,9)
    z+=.132
    for s in SIDES:
        for i in range(3):
            u=x+s*(.163+.043*i)
            m.pin((u,.298,z),.138-.007*i,.059,[SOOT,VINYL,INK][i],
                  RUBBER,16,RIGHT,.016)
        m.pin((x+s*.277,.298,z),.086,.034,BRUSH,METAL,16,RIGHT,.012)
        m.pin((x+s*.296,.298,z),.049,.011,GOLD,METAL,12,RIGHT)
        run(m,[(x+s*.26,.298,z-.124),(x+s*.261,.41,z-.102),
               (x+s*.258,.466,z),(x+s*.261,.41,z+.102),
               (x+s*.26,.298,z+.124)],.013,STEEL,METAL,6)
    for j in range(3):
        run(m,[(x+.254*cos(k*pi/16),.433+.196*sin(k*pi/16),z+(j-1)*.039)
            for k in range(17)],.023,SOOT if j!=1 else CEDAR,RUBBER,8)
    run(m,cubic((x-.24,.176,z), (x-.324,.009,z+.035),(x-.424,.026,z+.212),
                (x-.349,.017,z+.271))+[(x-.281,.011,z+.298),(x-.219,.012,z+.284)],.008,INK,RUBBER,6)


def tools():
    m=Part('studioTools')
    logbook(m)
    sock(m,-1.785,.243)
    # Existing FARO recorder at 431.76, 6.36, 308.12 sits on this mat.
    m.box((1.96,.0044,-.42),(.679,.0088,.459),INK,RUBBER)
    m.box((1.96,.009,-.139),(.571,.018,.093),BRASS,METAL,.008,1)
    m.box((1.96,.039,-.163),(.514,.066,.016),WINE)
    m.text('FARO HR-9',(1.96,.042,-.152),.042,BONE,GLOW,.002,1.229)
    rack(m)
    hotline(m)
    phones(m)
    return m.commit()


def booth_sides(m):
    # A shallow foil mural on each return. The trims never extend past the
    # edge of the solid cabinet, even at the sides of the control room.
    for s in SIDES:
        for i in range(-7,8):
            m.box((s*5.083,2.616,i*.192),(.033,4.646,.146),OXIDE if i%2 else WINE,CLOTH)
        m.box((s*5.111,2.574,0),(.026,2.748,1.904),BRASS,METAL)
        m.box((s*5.127,2.574,0),(.014,2.64,1.815),NAVY,GLOSS)
        # Screen-printed night drive: record, label and a striped horizon.
        for i in range(-6,7):
            m.box((s*5.138,2.831+.092*i,0),(.003,.051,1.58-.076*abs(i)),MOSS)
        m.pin((s*5.142,2.831,0),.594,.003,INK,GLOSS,26,RIGHT)
        m.pin((s*5.145,2.831,0),.484,.002,INDIGO,GLOSS,26,RIGHT)
        for k,c in enumerate([OXIDE,CORAL,HONEY,YELLOW,BONE]):
            m.box((s*5.148,2.831+(k-2)*.098,0),(.002,.076,.634-.068*(k-2)**2),c)
        for k in range(-9,10):
            h=.193+.089*sin(k*.92)
            m.box((s*5.138,1.828+.5*h,k*.079),(.004,h,.053),JADE if k%4 else HONEY)
        for y in (1.376,3.719):
            m.box((s*5.138,y,0),(.003,.028,1.648),GOLD,METAL)
        for i in range(5):
            m.box((s*5.114,.558+.078*i,0),(.047,.046,1.497),NAVY)
        m.box((s*5.096,4.599,0),(.076,.097,2.734),BRASS,METAL)
        m.box((s*5.136,4.599,0),(.013,.044,2.702),HONEY,LAMP)
    # A pair of etched arcs on the frosted port.
    for i in range(4):
        h=.091+i*.038
        run(m,[(3.987+h*cos(k*.24),2.169+h*sin(k*.24),1.481)
               for k in range(-5,6)],.009,PEARL,0,5)
    m.pin((3.987,2.169,1.482),.052,.017,ICE,GLOW,9)


def inlay(m,x,y,z,w,d,r,c):
    face(m,[(x+a,y,z-b) for a,b in round_rect(w,d,r,7)],c,CLOTH)


def cushion(m,x,s,w,h,body,stitch):
    # A shallow button dents both sides. Pull the four corners outwards
    # and lean the pillow against the bench without crossing its backrest.
    def point(u,v,side):
        puff=((1-u*u)*(1-v*v))**.61
        fill=.027+.129*puff-.034*max(0,1-7*(u*u+v*v))**2
        a=x+w*.5*u*(1-.094*(1-v*v))+.043*v*s
        b=.575+h*.5*(1+v*(1-.071*(1-u*u)))
        return a,b,s*(2.099+.083*v)+fill*side
    n=8
    b=bmesh.new()
    skins=[]
    for side in SIDES:
        grid=[[b.verts.new(vec(point(2*j/n-1,2*k/n-1,side))) for j in range(n+1)]
              for k in range(n+1)]
        for row,nxt in zip(grid,grid[1:]):
            for j in range(n):
                q=[row[j],row[j+1],nxt[j+1],nxt[j]]
                b.faces.new(q if side>0 else list(reversed(q)))
        rim=[grid[0][j] for j in range(n)]+[grid[j][n] for j in range(n)]+[
            grid[n][n-j] for j in range(n)]+[grid[n-j][0] for j in range(n)]
        skins.append(rim)
    back,front=skins
    for i in range(4*n):
        b.faces.new([back[i-1],back[i],front[i],front[i-1]])
    m.include(b,(0,0,0),body,CLOTH)
    pos=point(0,0,-s)
    m.pin(pos,.024,.021,stitch,CLOTH,10)
    path=[point(-1+2*j/n,-1,0) for j in range(n)]+[
          point(1,-1+2*j/n,0) for j in range(n)]+[
          point(1-2*j/n,1,0) for j in range(n)]+[
          point(-1,1-2*j/n,0) for j in range(n+1)]
    run(m,path,.009,stitch,CLOTH,6)
    for k in range(4):
        a=k*tau/4+.785
        pts=[point(cos(a)*j*.093,sin(a)*j*.093,-s) for j in range(4,11)]
        run(m,pts,.0075,stitch,CLOTH,5)


def lounge():
    m=Part('studioLounge')
    cushion(m,1.56,1,.697,.546,LAGOON,BONE)
    cushion(m,-1.276,1,.603,.574,HONEY,WINE)
    cushion(m,-1.547,-1,.756,.519,JADE,PEARL)
    cushion(m,1.486,-1,.679,.604,OXIDE,GOLD)
    # A sound-absorbing rug and tape log under the original bench arrangement.
    # Local zero is the centre of its table. The walnut top is at 0.833 m.
    for k,c in enumerate((INK,WALNUT,HONEY,WINE,CHILLI,CEDAR,PLUM)):
        w=8.531-.117*k
        d=6.338-.117*k
        inlay(m,0,.053+.001*k,0,w,d,1.163-.052*k,c)
    for s in SIDES:
        for k in range(8):
            x=s*(2.408+k*.158)
            w=.037+.014*(k%2)
            m.box((x,.06,0),(w,.001,4.52-k*.373),WINE if k%2 else WALNUT,CLOTH)
        for k in range(-9,10):
            a=k*pi/23
            x=s*(2.976+.68*cos(a))
            z=1.928*sin(a)
            m.box((x,.062,z),(.081,.001,.081),GOLD,turn=.785,axis=UP)
    # Hand-cut station notes and two instant photographs on the low table.
    x,z=-.425,.106
    m.box((x,.842,z),(.654,.018,.718),JADE,CLOTH,.008,1)
    m.box((x,.857,z),(.566,.011,.671),PEARL,turn=-.079,axis=UP)
    m.box((x-.12,.866,z-.251),(.223,.006,.052),CORAL)
    for i in range(12):
        m.box((x-.018,.869,z-.192+.033*i),(.376+.061*sin(i),.006,.008),IRON)
    m.box((x,.883,z-.336),(.31,.038,.061),STEEL,METAL,.017,1)
    m.pin((x+.094,.902,z+.123),.016,.487,BONE,0,7,(.721,0,-.702))
    for k in range(2):
        u,v=1.142+.457*k,.091-.421*k
        m.box((u,.837,v),(.423,.008,.481),WHITE)
        m.box((u,.844,v-.037),(.384,.005,.356),OCEAN if k else WINE)
        m.pin((u,.85,v-.099),.074,.006,HONEY if k else YELLOW,0,17,UP)
        for i in range(5):
            m.box((u,.855,v+i*.026),(.373,.004,.021),LAGOON if k else CORAL)
    u,v=1.668,.202
    m.pin((u,.841,v),.172,.016,WALNUT,0,15,UP)
    m.lathe((u,.849,v),[(0,.078),(.021,.098),(.282,.098),(.309,.079)],
            MOSS,GLOSS,16,UP)
    m.pin((u,1.161,v),.082,.012,STEEL,METAL,15,UP)
    m.pin((u,1.172,v+.036),.029,.011,INK,0,9,UP)
    for k,c in enumerate((CORAL,HONEY,BONE)):
        m.pin((u,.966+.033*k,v),.099,.028,c,GLOSS,16,UP)
    return m.commit()


def schedule():
    m=Part('studioBulletin')
    # A pair of cork boards beneath the west blinds: pledge cards, concert
    # posters and the week's programmes, attached with round drawing pins.
    for s in SIDES:
        x=s*2.941
        m.box((x,1.019,-.041),(5.812,1.274,.097),WALNUT,GLOSS,.043,2)
        m.box((x,1.019,.016),(5.729,1.196,.024),CEDAR,CLOTH)
        for k in range(8):
            u=x+(k-3.5)*.696
            v=1.036+.052*sin(k+1.25*s)
            a=.104*sin(k*1.52+s)
            if k%4==0:
                panel(m,u,v,.061,.551,.859,.032,.011,NAVY if s>0 else WINE)
                m.pin((u,v+.103,.073),.207,.016,HONEY,GLOSS,16)
                for j in range(6):
                    m.box((u,v-.22+.046*j,.089),(.46-.021*j,.029,.012),
                          LAGOON if s>0 else CORAL)
                m.box((u,v+.327,.087),(.336,.029,.012),PEARL)
            else:
                h=.841-.029*(k%3)
                m.box((u,v,.05),(.535,h,.021),BONE if k%3 else WHITE,turn=a)
                m.box((u,v+.286,.07),(.313,.069,.018),[CORAL,JADE,INDIGO][k%3],turn=a)
                for j in range(7):
                    y=.151-j*.064
                    m.box((u-.021-y*a,v+y,.07),(.34+.054*sin(j+u),.014,.016),IRON,turn=a)
            m.pin((u-.019,v+.366,.084),.024,.029,RUBY if k%2 else GOLD,GLOSS,7)
    return m.commit()


def model():
    reset()
    m=Part('studio')
    booth(m)
    booth_sides(m)
    clock(m)
    voice(m)
    return [m.commit(),hand('studioHour',.344,.056,.46,INK),
            hand('studioMinute',.493,.043,.472,SOOT),pendant(),library(),
            bin_set(),covers(),shade(),mixer(),channel(),needle(),player(),
            spinning_record(),boom(),monitor(),tools(),lounge(),schedule()]


if __name__=='__main__':
    export('studio.glb',model())
