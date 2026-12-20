"""Bathing furniture of Playa Sol. Original geometry in metres.

The beach faces game +Z. Rolled towels, hinges, buckles and the furled
parasols were designed for walking and photo mode at close range. The
outside canopy, chairs and fringe use different viewing distances.
"""
from pier_forms import *

WHITE='ffffff'
LINEN='ffefd4'
PIPE='dce1ce'
SEAM='ddcaa9'
DEEP='123047'
SHELL='eac088'
LACQUER='b6533c'
CORD='c8a572'
RUBBER='283032'


def canvas(i):
    return (WHITE,ACCENT) if i%2 else (LINEN,FABRIC)


def sunshade():
    """Ten darted gores pulled over bowed ribs. One raised vent cap,
    a scalloped skirt and a tiny stitched contrast edge."""
    m=Piece('solShade')
    # Vertical mast. The threaded wing nut stays clear of the socket.
    m.lathe((0,0,0),[(-.186,.032),(.233,.035),(1.159,.032),(1.214,.028),(2.103,.031),
               (2.395,.024),(2.751,.029)],OAK,GLOSS,12,UP)
    m.lathe((0,0,0),[(.023,.074),(.047,.081),(.059,.055),(.146,.051),(.159,.033)],
             SILVER,METAL,10,UP)
    m.lathe((0,0,0),[(1.122,.046),(1.142,.055),(1.207,.051),(1.229,.045)],PIPE,METAL,10,UP)
    m.pin((0,1.176,.059),.026,.061,BRASS,METAL,8)
    m.box((0,1.176,.097),(.087,.025,.023),DEEP,0,.01,1)
    m.lathe((0,0,0),[(2.036,.031),(2.064,.056),(2.167,.062),(2.178,.051)],
            DEEP,PAINT,12,UP)
    # Each gore has a crown seam. End points are shared by position, but
    # not smoothed across seams. Raised feed points produce a soft cloth sag.
    for j in range(10):
        row=[]
        for r,y,d,fall,flap in [(.041,2.77,0,0,0),(.267,2.734,.002,.001,0),
            (.557,2.648,.009,.014,0),(.861,2.552,.026,.027,0),
            (1.121,2.395,.041,.039,0),(1.403,2.246,.053,.055,0),
            (1.558,2.203,.053,.065,.012),(1.569,2.149,.049,.081,.013),
            (1.563,2.086,.034,.096,.019),(1.564,2.068,.034,.096,.016)]:
            edge=[]
            for i in range(7):
                t=i/6
                a=tau*(j+t)/10
                pull=sin(t*pi)
                radius=r+pull*(d+flap*sin(4*pi*t+j))
                flutter=.008*sin(3*a)*r*r
                edge.append((radius*cos(a),y-fall*pull+flutter,radius*sin(a)))
            row.append(edge)
        def stripe(k,i):
            if k==8:return (LINEN,FABRIC) if j%2 else (WHITE,ACCENT)
            return canvas(j)
        sheet(m,row,LINEN,FABRIC,palette=stripe)
    # The loose second cap leaves a ventilation gap at the crown.
    cap=[]
    for r,y in [(.019,2.835),(.174,2.798),(.329,2.742),(.398,2.701)]:
        cap.append([(r*cos(a),y-.013*abs(sin(a*5)),r*sin(a)) for a in (i*tau/30 for i in range(30))])
    sheet(m,cap,WHITE,ACCENT,True,palette=lambda j,i:canvas((i//3)+1))
    m.lathe((0,0,0),[(2.731,.036),(2.798,.046),(2.816,.073),(2.856,.078),
               (2.884,.054),(2.901,.023)],BRASS,METAL,15,UP)
    return m.commit()


def frame():
    m=Piece('solStays')
    # Drawn only when a visitor can see the underside. Bent wood, a small
    # articulated spar, ferrule and canvas skirt tie for each rib.
    for i in range(10):
        a=tau*i/10
        def p(r,y):return r*cos(a),y,r*sin(a)
        def h(r,y):return y+.008*sin(3*a)*r*r
        pts=[p(r,h(r,y)-.014) for r,y in [(.018,2.732),(.267,2.734),(.557,2.648),
                (.861,2.552),(1.121,2.395),(1.403,2.246),(1.551,2.203)]]
        m.pipe(pts,.014,OAK,0,6)
        m.line(p(.044,2.134),p(.824,h(.824,2.546)),.0125,PIPE,METAL,6)
        m.line(p(.773,h(.773,2.563)),p(.879,h(.879,2.529)),.022,BRASS,METAL,7)
        m.line(p(1.48,h(1.48,2.203)),p(1.554,h(1.554,2.184)),.0218,SEAM,FABRIC,7)
        m.line(p(1.551,h(1.551,2.21)),p(1.554,h(1.554,2.067)),.0078,IVORY,FABRIC,5)
        m.line(p(.162,2.792),p(.246,2.727),.0085,BRASS,METAL,5)
    ring(m,(0,2.131,0),.059,.014,BRASS,METAL,16,5,UP)
    m.pipe([(.038,2.094,0),(.163,2.166,.021),(.193,2.09,.043),(.163,2.047,.063)],
            .0076,CORD,FABRIC,5)
    m.line((.163,2.047,.063),(.161,2.047,.151),.021,CREAM,GLOSS,7)
    return m.commit()


def folded():
    m=Piece('solFolded')
    vertical(m,0,0,-.196,2.795,.032,OAK,0,10)
    vertical(m,0,0,.003,.136,.051,STEEL,METAL,10)
    # Gathered gore fabric turns in on itself as it passes under the tie.
    rows=[]
    for y,r,fold in [(1.116,.196,.033),(1.209,.181,.036),(1.437,.121,.022),
            (1.652,.11,.015),(1.729,.082,.01),(1.812,.09,.007),(2.079,.106,.019),
            (2.413,.083,.012),(2.678,.061,.009),(2.801,.036,.003)]:
        ring_pts=[]
        for i in range(40):
            angle=tau*i/40+.442*(y-1.727)
            rad=r+fold*sin(i*tau/4+.291*y)
            drop=.054*abs(sin(i*pi/4))*(y<1.135)
            ring_pts.append((cos(angle)*rad,y-drop,sin(angle)*rad))
        rows.append(ring_pts[::-1])
    sheet(m,rows,IVORY,FABRIC,True,True,palette=lambda j,i:canvas((i+1)//4+(j==0)))
    m.lathe((0,1.755,0),[(-.047,.098),(-.029,.11),(.046,.108),(.054,.093)],SAND,0,12,UP)
    m.pin((0,1.751,.103),.029,.037,BRASS,METAL,8)
    m.box((-.071,1.691,.084),(.128,.064,.021),SHELL,0,.007,1,.65)
    m.lathe((0,0,0),[(2.751,.036),(2.821,.068),(2.854,.067),(2.896,.026)],BRASS,METAL,12,UP)
    return m.commit()


def lounge():
    """Adjustable bentwood chaise. Eight separate pieces of marine canvas,
    anatomical dip, support pawl, recessed brass hardware and a neck roll."""
    m=Piece('solChaise')
    for s in SIDES:
        x=.327*s
        m.plank((x,.249,.003),(.057,.071,1.791),CEDAR,SOUTH,UP,.011)
        m.plank((x,.15,.661),(.058,.339,.071),OAK,UP,SOUTH,.009,1,-.169,EAST)
        m.plank((x,.134,-.65),(.057,.313,.068),OAK,UP,SOUTH,.009,1,.136,EAST)
        m.plank((x,.568,-.544),(.054,.89,.059),OAK,(0,.671,-.741),EAST,.008,1,-.829,EAST)
        m.plank((s*.301,.41,-.667),(.031,.436,.041),SAND,UP,SOUTH,.007,1,.577,EAST)
        for k in range(4):
            m.box((s*.302,.297,-.603-.066*k),(.035,.035,.021),BRASS,METAL,turn=-.3,axis=EAST)
        for z,y in ((-.223,.268),(-.583,.582),(.657,.244)):
            m.pin((x,y,z),.029,.068,BRASS,METAL,9,EAST)
            m.pin((x+.036*s,y,z),.014,.018,STEEL,METAL,6,EAST)
        for z in (-.667,.67):
            m.box((x,.022,z),(.062,.066,.081),RUBBER,10,.012,1)
    for z,y in ((.882,.249),(-.227,.25),(-.864,.856),(-.734,.246)):
        m.plank((0,y,z),(.664,.064,.047),SAND,EAST,UP,.008)
    rows=[]
    for y,z,sag in [(.236,.891,.003),(.278,.888,.008),(.296,.818,.011),
            (.282,.419,.018),(.274,.093,.027),(.281,-.16,.031),
            (.298,-.254,.021),(.433,-.409,.018),(.684,-.677,.027),(.859,-.855,.014),
            (.904,-.873,.011),(.883,-.907,.011)]:
        row=[]
        for j in range(25):
            t=(j-12)/12
            dip=(1-t*t)*sag
            row.append((.307*t,y-dip-.004*cos(6*pi*t),z-.365*dip))
        rows.append(row)
    def stripes(j,k):
        if k in (0,23):return IVORY,FABRIC
        if j in (1,9):return GOLD,FABRIC
        return canvas((k//3)+1)
    sheet(m,rows,IVORY,FABRIC,palette=stripes)
    for s in SIDES:m.pipe([r[0 if s<0 else -1] for r in rows],.006,LINEN,FABRIC,5)
    # Headrest is tied around two wooden crosspieces, not glued to the air.
    for s in SIDES:
        x=.137*s
        m.pipe([(x,.742,-.671),(x,.837,-.805),(x,.903,-.852),(x,.906,-.886),(x,.818,-.901)],
              .013,BRASS,METAL,5)
    m.lathe((0,.738,-.661),[(-.263,.043),(-.254,.068),(-.218,.078),(.218,.078),
              (.254,.068),(.263,.043)],LINEN,FABRIC,12,EAST)
    for s in SIDES:
        m.pin((s*.202,.738,-.661),.081,.032,WHITE,ACCENT,12,EAST)
        m.pin((s*.264,.738,-.661),.027,.007,BRASS,METAL,8,EAST)
    return m.commit()


def deck_sling():
    m=Piece('solSling')
    for s in SIDES:
        # The crossed frame hinges just underneath the sag of the seat.
        x=.311*s
        tube=[(x,-.029,.398),(x,.291,.122),(x,.571,-.152),
              (x,.959,-.436),(x,.991,-.439)]
        m.pipe(tube,.021,PIPE,METAL,8)
        m.pipe([(x,-.028,-.412),(x,.311,.019),(x,.407,.371),(x,.421,.423)],.021,PIPE,METAL,8)
        m.line((x,.067,-.31),(x,.704,-.241),.017,STEEL,METAL,7)
        m.line((x,.289,.077),(x,.569,.137),.018,STEEL,METAL,7)
        m.plank((x,.58,-.011),(.064,.036,.506),OAK,SOUTH,EAST,.012,2)
        for y,z in [(.282,.036),(.568,.133),(.576,-.217)]:
            m.pin((x,y,z),.032,.053,BRASS,METAL,8,EAST)
        for z in (-.389,.378):
            m.box((x,.032,z),(.057,.071,.091),RUBBER,10,.014,1)
    for y,z in [(.989,-.439),(.416,.414),(.067,-.33)]:
        m.line((-.312,y,z),(.312,y,z),.023,PIPE,METAL,8)
    rows=[]
    for y,z in [(.373,.41),(.42,.443),(.44,.401),(.357,.201),(.289,-.024),
               (.331,-.11),(.442,-.162),(.632,-.235),(.812,-.321),(.974,-.414),
               (1.016,-.443),(.972,-.464)]:
        row=[]
        for j in range(23):
            t=(j-11)/11
            sag=(1-t*t)*(.012 if y>.8 or z>.371 else .033)
            row.append((t*.282,y-sag-.003*cos(t*11*pi),z-sag*.88))
        rows.append(row)
    def weave(j,k):
        if j in (1,9):return WHITE,ACCENT
        if k in (0,21,5,16):return OAK,FABRIC
        return canvas(k//2)
    sheet(m,rows,IVORY,FABRIC,palette=weave)
    for pick in (0,-1):
        m.pipe([r[pick] for r in rows],.007,LINEN,FABRIC,5)
    return m.commit()
