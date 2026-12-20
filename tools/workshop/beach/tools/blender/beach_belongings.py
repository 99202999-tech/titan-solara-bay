"""Bags, woven towels and personal effects for a Solara afternoon."""
from pier_forms import *

WHITE='ffffff'
LINEN='ffefd4'
SHELL='eac088'
CORD='c8a572'
RUBBER='283032'
DARK='102f3c'


def cooler():
    """Compression latches and a folding bail over a rounded insulated box."""
    m=Piece('solCooler')
    tier(m,(0,0,0),.534,.371,.061,[(-.028,.034),(.027,.018),(.25,.004),
         (.267,0),(.295,0),(.317,.009)],WHITE,ACCENT,4)
    tier(m,(0,.032,0),.512,.35,.052,[(-.029,.006),(-.003,0),(.003,.004)],DARK,10,3)
    tier(m,(0,.307,0),.531,.381,.054,[(-.018,0),(.001,0),(.008,.003)],SHELL,0,3)
    tier(m,(0,.314,0),.555,.392,.062,[(-.008,0),(.028,0),(.053,.01),
          (.062,.028)],CHALK,GLOSS,4)
    tier(m,(0,.376,0),.453,.292,.039,[(-.005,0),(.006,.009)],LINEN,0,4)
    for s in SIDES:
        x=.267*s
        m.pin((x,.197,.007),.04,.024,BRASS,METAL,10,EAST)
        m.pin((x+.017*s,.197,.007),.018,.027,STEEL,METAL,6,EAST)
        for t in SIDES:
            m.box((.176*t,.301,.188*s),(.047,.094,.016),CHALK,0,.006,2)
            m.pin((.176*t,.309,.205*s),.009,.053,SILVER,METAL,8,EAST)
            m.box((.176*t,.263,.2*s),(.042,.037,.021),SILVER,METAL,.006,1)
    # Carry handle parked over the top of the lid.
    m.pipe([(-.286,.202,0),(-.287,.378,0),(-.257,.414,0),(-.21,.427,0),
            (.21,.427,0),(.257,.414,0),(.287,.378,0),(.286,.202,0)],.012,SILVER,METAL,7)
    m.lathe((0,.427,0),[(-.122,.017),(-.11,.023),(.11,.023),(.122,.017)],
             DARK,10,10,EAST)
    for k in range(7):
        m.pin(((k-3)*.024,.427,0),.0246,.007,IRON,10,9,EAST)
    m.pin((.167,.073,.177),.018,.037,IVORY,0,8)
    panel(m,(0,.184,.181),.194,.094,.019,[(-.011,0),(.008,.004)],SILVER,METAL,2)
    panel(m,(0,.184,.191),.173,.078,.016,[(-.007,0),(.004,.003)],DARK,0,2)
    nameplate(m,'K 12',(0,.184,.199),.044,.139,CREAM,0,.0013,1.119)
    return m.commit()


def tote():
    m=Piece('solBag')
    # A rush day bag. Fine staggered plaits, a bound rim and leather handles.
    body=[]
    for j in range(14):
        y=j*.0214
        w=.143+j*.0059
        d=.085+j*.0032
        rim=[]
        for i in range(32):
            a=i*tau/32
            tuck=.0033*sin(i*pi/2+j*pi)
            rim.append(((w+tuck)*cos(a),y-.015+.009*sin(2*a)*(j/13)**2,
                         -(d+tuck)*sin(a)))
        body.append(rim)
    twill=[SAND,'cf9157','dca776','c7864d']
    def weave(j,i):
        if j in (3,4,10):return WHITE,ACCENT
        if j in (2,5,11):return IVORY,FABRIC
        return twill[(i+j*3)%4],FABRIC
    sheet(m,body,SHELL,FABRIC,True,palette=weave)
    m.pipe(body[-1]+[body[-1][0]],.012,WALNUT,0,7)
    m.lathe((0,.01,0),[(0,.067),(.041,.107)],UMBRA,0,12,UP)
    for s in SIDES:
        a=(-.118,.253,.107*s);b=(.115,.253,.107*s)
        m.pipe(curve(a,(-.23,.548,.074*s),(.183,.586,.102*s),b,13),.011,CEDAR,0,7)
        for t in SIDES:
            m.box((t*.118,.221,.111*s),(.036,.088,.013),CEDAR,0,.005,1)
            m.pin((t*.118,.218,.122*s),.009,.014,BRASS,METAL,7)
    # Rolled bath sheet. The coiled selvage stays visible at the top.
    m.lathe((-.073,.235,.006),[(-.17,.071),(.118,.074),(.147,.063)],IVORY,FABRIC,14,UP)
    for y in (.291,.326,.348):m.pin((-.073,y,.006),.076,.012,WHITE,ACCENT,14,UP)
    ring(m,(-.073,.383,.006),.036,.006,WHITE,ACCENT,15,4,UP)
    m.pin((-.073,.382,.006),.016,.005,SHADOW,0,10,UP)
    # Wooden paddle and terry ball just above the rim.
    m.box((.129,.25,-.028),(.033,.264,.021),OAK,0,.009,1,-.28)
    m.lathe((.153,.372,-.028),[(-.011,.088),(-.007,.093),(.011,.09)],
            OAK,0,14)
    m.pin((.153,.372,-.014),.078,.009,WHITE,ACCENT,16)
    m.pin((.153,.372,-.006),.053,.008,IVORY,FABRIC,12)
    star(m,(.153,.372,0),.042,.019,7,SALMON)
    sphere(m,(.031,.277,.055),(.048,.048,.048),SUN,GLOSS,10,6)
    return m.commit()


def cloth(u,v):
    # A crescent wrinkle and a second compression mark left by a shoulder.
    # The 18 mm loft bridges local sand ripples under the towel.
    fold=.011*sin(v*10+u*2)*(.72+.28*cos(u*4))*(.5+.5*abs(v))
    edge=.009*sin(v*8-u*1.6)*u*u
    step=.026*max(0,cos(14*(v+.39)+u*5))**5*(.56+.44*u)
    return (.467*u+.011*sin(v*4+u),.023+edge*.43+fold*.61+step,
            -.92*v+.014*cos(u*3.86+v*.78))


def towel():
    m=Piece('solTowel')
    rows=[]
    for j in range(39):
        v=(j-19)/19
        rows.append([cloth((k-9)/9,v) for k in range(19)])
    def colour(j,k):
        line=min(j,37-j)
        if k in (0,17):return IVORY,FABRIC
        if line in (0,6):return GOLD,FABRIC
        if line in (2,3,7):return LINEN,FABRIC
        if k in (2,15) and line>7:return IVORY,FABRIC
        return WHITE,ACCENT
    sheet(m,rows,WHITE,ACCENT,palette=colour)
    return m.commit(False)


def braid():
    m=Piece('solBraid')
    # Loosely knotted individual fringe yarns. Visible only at arm's length.
    for s in SIDES:
        for i in range(41):
            u=(i-20)/21
            x,y,z=cloth(u,-s)
            a=.009*cos(i*2.345)
            m.pipe([(x,y,z-.017*s),(x+a*.35,y+.003,z+.009*s),
                     (x+a,y-.009,z+s*(.054+.013*sin(i*1.318)))],
                    .0041,LINEN,FABRIC,4)
        m.pipe([cloth(s,(j-19)/19) for j in range(39)],.0041,SHELL,FABRIC,4)
    return m.commit(False)


def sunglasses(m,x,y,z):
    # Frames, real lens geometry, bridge and two folded temples.
    for s in SIDES:
        center=x+.035*s
        m.pin((center,y,z),.03,.007,'21485b',GLASS,14,UP)
        ring(m,(center,y+.003,z),.032,.0037,AUBERGINE,13,16,5,UP)
        m.line((x+s*.067,y-.004,z),(x-s*.061,y-.006,z+s*.021),.0035,BRASS,METAL,5)
        m.box((x+s*.067,y,z),(.009,.014,.017),WALNUT)
    m.line((x-.013,y+.004,z-.017),(x+.013,y+.004,z-.017),.003,BRASS,METAL,6)


def novel():
    m=Piece('solHoliday')
    # A folded paperback with an original geometric sun-on-the-water cover.
    x,z=-.187,-.427
    m.box((x,.053,z),(.213,.043,.294),IVORY,0,.007,1)
    m.box((x,.077,z),(.218,.006,.298),SEA)
    m.box((x-.098,.059,z),(.016,.043,.301),MARINE)
    m.pin((x,.084,z-.024),.073,.005,GOLD,0,16,UP)
    for i,c in enumerate((SALMON,MARINE,ICE)):
        m.box((x,.088,z+.021+i*.023),(.188,.003,.018),c)
    for j in range(3):
        m.box((x-.033,.083,z-.114+.009*j),(.116,.004,.004),CHALK)
    sunglasses(m,x+.017,.101,z+.111)
    # A compact tube and a bright screw cap.
    m.lathe((.178,.067,-.494),[(-.079,.02),(-.064,.036),(.077,.026),(.082,.011)],
            IVORY,0,10)
    m.pin((.178,.067,-.574),.027,.023,WHITE,ACCENT,9)
    m.pin((.178,.067,-.48),.035,.051,ORANGE,0,10)
    for s in SIDES:
        # Tossed sandals at the opposite end of the mat.
        x,z=.13*s,.579+.073*s
        tier(m,(x,.042,z),.123,.266,.055,[(-.016,.003),(.009,0),(.014,.004)],DARK,10,4)
        tier(m,(x,.056,z),.118,.259,.054,[(-.001,0),(.007,.003)],SHELL,0,3)
        m.pipe([(x-.054,.061,z-.047),(x-.031,.106,z+.042),(x,.095,z+.081),
                (x+.034,.107,z+.042),(x+.057,.063,z-.045)],.009,WHITE,ACCENT,6)
        m.line((x,.061,z+.081),(x,.102,z+.081),.007,OAK,0,6)
    return m.commit()


def stereo():
    """A portable FM / cassette receiver, built from original fascia parts."""
    m=Piece('solRadio')
    panel(m,(0,.128,0),.458,.259,.031,[(-.075,.006),(-.063,0),(.057,0),(.069,.008)],DARK,0,3)
    panel(m,(0,.126,.069),.435,.231,.021,[(-.003,0),(.008,.004)],STEEL,METAL,2)
    for s in SIDES:
        x=s*.133
        m.pin((x,.126,.085),.075,.025,RUBBER,10,16)
        m.pin((x,.126,.099),.039,.009,SHADOW,0,12)
        ring(m,(x,.126,.099),.071,.004,SILVER,METAL,16,4)
        for k in range(7):
            y=(k-3)*.016
            m.box((x,.126+y,.107),(2*sqrt(.0038-y*y),.004,.003),IRON,10)
        vertical(m,x,-.011,.259,.294,.022,BRASS,METAL,10)
    m.box((0,.109,.087),(.108,.092,.032),NAVY,0,.006,1)
    m.box((0,.119,.105),(.081,.036,.009),BLUE,GLASS)
    for s in SIDES:m.pin((s*.024,.121,.113),.012,.011,IVORY,0,9)
    m.box((0,.217,.087),(.371,.024,.016),BLACK)
    for k in range(19):
        m.box(((k-9)*.018,.216,.097),(.003,.011 if k%4 else .017,.004),CHALK)
    m.box((.034,.215,.101),(.005,.021,.005),SCARLET)
    for j in range(5):m.box(((j-2)*.021,.266,.042),(.019,.018,.032),SALMON if j==0 else IVORY)
    m.pipe([(-.219,.205,-.021),(-.218,.321,-.017),(-.203,.332,-.017),
             (.204,.332,-.017),(.216,.318,-.017),(.216,.205,-.021)],.011,IRON,METAL,6)
    m.line((-.121,.332,-.017),(.121,.332,-.017),.016,RUBBER,10)
    m.line((-.153,.224,-.048),(.049,.491,-.061),.0048,SILVER,METAL,6)
    return m.commit()


def belonging_models():
    return [cooler(),tote(),towel(),braid(),novel(),stereo()]
