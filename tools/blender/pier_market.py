"""The six shops of South Pier. +Z points towards the serving window.

The lower walls, floor, sill and merchandise respect the old 3.8 x 2.7 m
kiosk footprint. The two shade roofs touch the arch at height 3.21 m.
"""
from pier_forms import *

STALLS=('CITRUS','FISH FRY','PHOTOS','SCOOPS','SURF','TICKETS')
WHITE='ffffff'


def shell():
    m=Piece('stallCabin')
    # A ribbed painted base with a contrasting band. The deck continues
    # right up to the shop plinth. The counter is a laminated teak slab.
    tier(m,(0,0,0),3.774,2.669,.256,[(.018,.032),(.088,0),(.163,0)],MARINE,PAINT)
    m.plank((0,.109,.016),(3.274,.067,2.338),OAK)
    m.plank((0,.613,1.136),(3.41,.907,.168),WALNUT,EAST,UP)
    for k in range(19):
        x=(k-9)*.177
        col=(OAK,SAND,CEDAR,OAK,SAND)[k%5]
        m.plank((x,.573,1.228),(.169,.829,.063),col,UP,EAST)
    tier(m,(0,0,0),3.705,2.606,.223,[(.134,0),(.213,0),(.239,.042)],WHITE,ACCENT,caps=False)
    for h in (.277,.882):
        m.box((0,h,1.271),(3.49,.059,.069),WHITE,ACCENT)
        m.box((0,h+.033,1.282),(3.46,.014,.049),BRASS,METAL)
    first=len(m.mesh.faces)
    tier(m,(0,1.067,1.032),3.688,.608,.104,[(-.095,.026),(-.081,0),(-.014,0),(.003,.019)],SAND,TEAK,3)
    m.timber(first,EAST,SOUTH)
    m.box((0,1.025,1.328),(3.481,.018,.026),WALNUT)
    # Deep window, paneled back and hand-latched side hatches.
    m.box((0,1.439,-1.212),(3.456,2.471,.168),MARINE,PAINT)
    m.plank((0,1.45,-1.113),(3.31,2.366,.058),OAK,UP,EAST)
    for s in SIDES:
        m.plank((s*1.734,.606,.004),(.171,.914,2.269),SAND,SOUTH,UP)
        m.box((s*1.747,1.637,-.517),(.123,1.229,1.278),IVORY)
        m.box((s*1.777,1.596,-.593),(.089,1.029,.884),MARINE,PAINT)
        m.box((s*1.762,1.09,.057),(.186,.081,2.142),OAK)
        m.box((s*1.829,.465,.038),(.04,.319,2.203),WHITE,ACCENT)
        m.box((s*1.79,1.667,.062),(.081,1.148,.134),WHITE,ACCENT)
        m.plank((s*1.723,1.679,.041),(.108,1.228,.115),WALNUT,UP,EAST)
        for q in SIDES:
            x,z=s*1.703,q*1.132
            m.lathe((x,0,z),[(.164,.147),(.276,.153),(.327,.109),
                     (2.136,.109),(2.181,.146),(2.282,.146)],WHITE,ACCENT,8,UP)
            m.lathe((x,0,z),[(1.026,.129),(1.159,.127),(1.187,.114)],BRASS,METAL,8,UP)
            m.line((x,1.964,z),(s*1.394,2.306,z),.052,IVORY,0,6)
    # Service transom and paired opal lamps. Small arches repeat the
    # fan motif on the entrance to Playa Sol.
    tier(m,(0,0,0),3.962,2.972,.32,[(2.217,.035),(2.259,0),(2.409,0)],MARINE,PAINT)
    tier(m,(0,0,0),4.057,3.027,.325,[(2.378,.021),(2.413,0),(2.485,0)],GOLD,METAL)
    tier(m,(0,0,0),4.197,3.197,.356,[(2.454,0),(2.848,.012),(3.166,.212)],WHITE,ACCENT)
    tier(m,(0,0,0),3.907,2.921,.293,[(3.092,0),(3.183,.013),(3.238,.066)],IVORY)
    m.box((0,2.19,.54),(1.729,.065,.132),STEEL,METAL)
    m.box((0,2.151,.54),(1.623,.038,.102),CREAM,LAMP)
    # A sculpted sunshade with pulled ridges and a scalloped edge.
    for i in range(13):
        x=(i-6)*.309
        c,mat=(WHITE,ACCENT) if i%2 else (CHALK,FABRIC)
        row=[]
        for y,z in [(2.979,1.467),(2.908,1.633),(2.777,1.759),(2.472,1.918),
                    (2.391,1.943),(2.29,1.935)]:
            row.append([(x+.309*(j/4-.5),y-(.12 if y<2.32 else .008)*sin(j*pi/4),
                         z+.017*sin(j*pi/4)) for j in range(5)])
        sheet(m,row,c,mat)
    for s in SIDES:
        m.line((s*1.69,2.238,1.112),(s*1.97,2.403,1.912),.035,BRASS,METAL,7)
    m.line((-2.01,2.411,1.898),(2.01,2.411,1.898),.032,SHADOW,METAL)
    # Rounded external name box mounted above eye level.
    panel(m,(0,2.826,1.99),3.613,.667,.18,[(-.313,.061),(-.111,0),(.017,0)],MARINE,PAINT)
    panel(m,(0,2.826,1.99),3.551,.617,.158,[(.002,0),(.036,.024)],GOLD,METAL)
    panel(m,(0,2.826,1.99),3.452,.542,.111,[(.033,0),(.05,.01)],NAVY,PAINT)
    for s in SIDES:
        for i in range(3):m.pin((s*1.582,2.699+i*.127,2.047),.03,.024,ICE,LAMP,7)
    return m.commit()


def millwork():
    m=Piece('stallJoinery')
    # Sliding shutters with louvres and brass hinges. The service hatch
    # looks down the quay even if approached from the sea.
    for s in SIDES:
        for i in range(7):
            m.plank((s*1.835,1.194+.137*i,-.589),(.046,.124,.781),SAND if i%2 else OAK,SOUTH,UP,
                    turn=s*.273,axis=SOUTH)
        for z in (-.997,-.189):
            m.box((s*1.859,1.602,z),(.042,1.037,.057),WHITE,ACCENT)
            for y in (1.216,1.999):
                m.box((s*1.879,y,z),(.022,.061,.101),BRASS,METAL)
        for z in (-.897,.847):
            m.pin((s*1.838,.461,z),.114,.042,BRASS,METAL,10,EAST)
            m.pin((s*1.866,.461,z),.065,.024,ICE,STRIP,10,EAST)
        for i in range(6):
            m.box((s*(.567+.173*i),1.221,-1.31),(.159,1.861,.037),
                  SAND if i%3==0 else CEDAR,0)
        m.plank((s*.479,1.169,-1.318),(.073,2.016,.031),WALNUT,UP,EAST)
        m.box((s*1.067,1.31,-1.329),(1.156,.128,.03),WHITE,ACCENT)
        for j in range(3):
            m.pin((s*1.698,1.231+j*.364,1.126),.123,.042,CREAM,PAINT,9,UP)
        # A cast bell and engraved support ring.
        m.pin((s*1.427,2.197,1.149),.091,.057,BRASS,METAL,9,UP)
        m.lathe((s*1.427,2.102,1.149),[(-.074,.031),(-.031,.076),(.034,.074),(.072,.048)],
               HONEY,LAMP,10,UP)
    m.box((0,1.173,-1.307),(.894,1.992,.043),WHITE,ACCENT)
    m.box((0,1.671,-1.334),(.713,.647,.019),NAVY,PAINT)
    m.box((0,1.672,-1.343),(.609,.544,.012),'79a3ac',GLASS)
    m.pin((.334,1.047,-1.333),.059,.024,BRASS,METAL,8)
    m.box((.286,1.047,-1.341),(.149,.029,.015),SILVER,METAL)
    m.box((0,.386,-1.337),(.778,.271,.019),IVORY)
    for j in range(7):
        x=(j-3)*.463
        m.plank((x,1.219,-1.078),(.024,1.94,.054),WALNUT,UP,EAST)
    for y in (.924,1.561):
        m.plank((0,y,-.934),(3.213,.072,.336),SAND,EAST,SOUTH)
        m.box((0,y-.027,-.767),(3.195,.017,.024),BRASS,METAL)
    for i in range(9):
        x=(i-4)*.437
        m.box((x,2.846,-1.556),(.176,.367,.082),IVORY,0)
    return m.commit()

def counter():
    m=Piece('stallCashier')
    # A late 80s push-button register, receipt emerging from the slot.
    m.box((1.173,1.14,.984),(.466,.138,.372),NAVY,0,.026,2)
    m.box((1.171,1.222,.983),(.426,.061,.356),IVORY,0,.019,2)
    panel(m,(1.173,1.335,1.033),.416,.291,.051,[(-.213,.017),(-.029,0),(0,.009)],CREAM,0,3)
    panel(m,(1.173,1.382,1.036),.358,.107,.027,[(-.011,0),(.013,0)],BLACK,GLASS,2)
    m.box((1.163,1.374,1.051),(.198,.012,.007),ICE,STRIP)
    for k in range(3):
        for j in range(5):
            m.box((1.022+.074*j,1.268+.014*k,1.163-.048*k),(.05,.037,.036),
                  [IRON,IRON,SHADOW,IRON,SALMON][j])
    m.box((1.167,1.126,1.166),(.388,.078,.014),STEEL,METAL)
    m.pin((1.167,1.128,1.176),.025,.014,BRASS,METAL,7)
    m.box((1.23,1.467,.952),(.198,.032,.036),BLACK)
    sheet(m,[[(1.154,1.479,.953),(1.302,1.479,.953)],
             [(1.154,1.566,.977),(1.302,1.566,.977)],
             [(1.154,1.601,1.011),(1.302,1.601,1.011)]],IVORY)
    # The physical stamp and paired six-mark punch card are a clue
    # to the vendors' story. All lettering and inks are mesh surfaces.
    panel(m,(.566,1.123,.964),.258,.094,.018,[(-.081,0),(.081,0)],NAVY,0,2)
    m.box((.564,1.174,.962),(.234,.021,.144),SCARLET)
    m.box((.564,1.199,.962),(.178,.033,.112),WALNUT,0,.016,2)
    m.lathe((.564,1.257,.961),[(-.052,.059),(-.026,.061),(-.017,.043),
            (.026,.025),(.061,.039),(.092,.054),(.127,.049),(.138,.024)],SCARLET,GLOSS,12,UP)
    m.pin((.564,1.243,.961),.051,.014,BRASS,METAL,12,UP)
    m.box((.153,1.089,1.027),(.398,.036,.255),CHALK)
    m.box((.153,1.11,1.121),(.342,.006,.02),SEA)
    for i in range(6):
        x=.044+(i%3)*.108
        z=.947+.084*(i//3)
        m.pin((x,1.112,z),.033,.008,BRASS,METAL,8,UP)
        m.pin((x,1.119,z),.025,.006,CREAM if i>0 else SCARLET,0,8,UP)
    # Brass ringer with a slightly eccentric plunger.
    m.pin((-.319,1.087,1.073),.118,.032,SHADOW,0,12,UP)
    m.lathe((-.319,1.126,1.073),[(-.027,.093),(-.013,.09),(.032,.077),(.056,.05),(.062,.025)],
            BRASS,METAL,12,UP)
    m.pin((-.319,1.194,1.073),.013,.037,STEEL,METAL,7,UP)
    m.pin((-.319,1.218,1.073),.029,.013,SILVER,METAL,8,UP)
    # Cast shell medallion and brass rays on the lower hatch.
    panel(m,(0,.605,1.261),1.924,.375,.148,[(-.044,0),(.036,.012)],WHITE,ACCENT)
    for s in SIDES:
        for i in range(3):
            m.box((s*(.591-.037*i),.525+.076*i,1.3),(.531-.081*i,.028,.022),CREAM,PAINT)
        for k in range(1,5):
            a=s*k*.317
            m.line((.049*sin(a),.505+.061*cos(a),1.304),(.211*sin(a),.505+.212*cos(a),1.318),.024,
                   BRASS,METAL,6)
    m.pin((0,.531,1.31),.071,.048,HONEY,GLOSS,10)
    m.line((0,.514,1.306),(0,.724,1.311),.024,BRASS,METAL,6)
    return m.commit()


def slices(m):
    # CITRUS. Candy-orange boule turned to reveal the wet cut side.
    p=(0,4.049,.229)
    m.lathe(p,[(-.633,.107),(-.568,.343),(-.418,.561),(-.203,.676),
               (-.037,.703),(.016,.67)],SUN,GLOSS,24)
    m.pin((0,4.049,.253),.649,.03,CREAM,0,24)
    for k in range(10):
        a=k*tau/10
        row=[]
        for r,z in [(.072,.273),(.521,.302),(.586,.293)]:
            row.append([(r*cos(a+b),4.049+r*sin(a+b),z) for b in (-.277,0,.277)])
        sheet(m,row,(ORANGE if k%3==0 else SUN),GLOSS)
        r=.429+.021*(k%4)
        m.box((r*cos(a),4.049+r*sin(a),.304),(.082,.023,.013),HONEY,0,turn=a)
    m.pin((0,4.049,.28),.061,.026,HONEY,0,10)
    for s in SIDES:
        x=.442*s
        pts=[]
        for j in range(6):
            t=j/5
            w=.002+.206*sin(t*pi)
            pts.append([(x+s*(.683*t+.18*w*d),4.51+.309*t+.208*sin(t*pi)-d*w,.083+w*(1-abs(d))) for d in (-1,0,1)])
        sheet(m,pts,PINE if s<0 else OLIVE,GLOSS)
        m.pipe([row[1] for row in pts],.018,LIME,0,5)
    m.pipe([(-.286,4.57,-.143),(-.385,4.914,-.143),(-.511,5.007,-.142),(-.904,5.021,-.141)],.055,SCARLET,PAINT,8)
    for j in range(3):m.pin((-.593-.113*j,5.009+.004*j,-.141),.059,.063,IVORY,0,8,EAST)


def fin(m,x,y,z,kind,points,col):
    # Raised cheek and fin plates over the curved fish body.
    row=[[(x+a,y+b,z+t) for a,b in points] for t in (0,kind)]
    sheet(m,row,col,PAINT,True,True)


def fish(m):
    # FISH FRY. Carved double-chrome flying mullet with a forked tail.
    rows=[]
    for x,r,z in [(-.779,.055,.068),(-.59,.257,.191),(-.432,.338,.271),
                  (-.139,.409,.284),(.242,.343,.215),(.721,.093,.083)]:
        q=[(x-.293,4.242-x*.224+r*cos(a),.153-z*sin(a)) for a in (i*tau/16 for i in range(16))]
        rows.append(q)
    def scales(j,i):
        return [(SEA,PAINT),(AQUA,PAINT),(ICE,PAINT),(SILVER,METAL),
                (IVORY,PAINT),(CREAM,0),(HONEY,0),(IVORY,0)][min(i,15-i)]
    sheet(m,rows,AQUA,PAINT,True,True,scales)
    fin(m,.389,4.076,.094,.116,[(0,.042),(.511,.601),(.456,.013),(.724,-.41),(.024,-.062)],TEAL)
    fin(m,-.476,4.501,.092,.139,[(0,-.016),(.113,.452),(.267,.317),(.636,-.101)],SEA)
    fin(m,-.387,4.282,.366,.085,[(0,-.219),(.454,-.456),(.193,-.032)],GOLD)
    m.pin((-.783,4.419,.387),.106,.084,IVORY,0,12)
    m.pin((-.806,4.421,.441),.071,.044,BLACK,GLASS,12)
    m.pin((-.827,4.45,.468),.026,.019,CHALK,LAMP,7)
    m.pipe([(-.636,4.031,.277),(-.541,4.184,.432),(-.528,4.384,.42),(-.624,4.581,.31)],.031,BRASS,METAL,6)
    m.line((-1.055,4.414,.236),(-.831,4.334,.366),.019,NAVY,PAINT)
    # Twin wave trim under the fish.
    for i,c in enumerate((SEA,ICE)):
        m.pipe([(x,3.546+.164*i+.083*cos(6*x),.196) for x in (j*.112-1.176 for j in range(22))],.051,c,STRIP,6)


def camera(m):
    # PHOTOS. A rangefinder and an instant print, no borrowed logos.
    panel(m,(-.169,4.026,.258),1.594,1.028,.137,[(-.496,.038),(-.411,0),(.011,0),(.046,.036)],NAVY,PAINT)
    panel(m,(-.169,4.206,.314),1.563,.627,.104,[(-.127,0),(.031,0)],STEEL,METAL,3)
    m.box((-.239,4.516,-.033),(.633,.285,.358),IRON,METAL,.054,2)
    m.box((-.239,4.54,.12),(.447,.144,.069),CHALK,LAMP,.019,1)
    for i in range(5):
        m.box((-.439+.1*i,4.549,.159),(.015,.123,.018),HONEY,GLOSS)
    m.pin((-.75,4.599,-.082),.102,.128,SCARLET,PAINT,10,UP)
    m.lathe((-.223,3.996,.364),[(-.028,.416),(.087,.424),(.122,.353),(.284,.355),(.326,.309)],BLACK,PAINT,18)
    m.pin((-.223,3.996,.632),.363,.059,SILVER,METAL,20)
    m.pin((-.223,3.996,.693),.259,.021,ICE,GLASS,20)
    m.pin((-.223,3.996,.711),.212,.019,MARINE,GLASS,18)
    m.pin((-.341,4.081,.731),.058,.026,CHALK,LAMP,10)
    for i,c in enumerate((SALMON,GOLD,ICE)):
        m.box((-.737,3.944+.061*i,.365),(.231,.05,.033),c,STRIP)
    m.box((.791,3.93,-.117),(.702,.963,.103),IVORY,0,.016,1,-.289)
    m.box((.81,4.021,-.056),(.583,.629,.039),SEA,0,turn=-.289)
    m.pin((.874,4.122,-.031),.14,.031,SUN,STRIP,16)
    m.box((.806,3.918,-.027),(.587,.067,.028),HONEY,0,turn=-.289)

def scoop(m):
    # SCOOPS. Double scoop, crosshatched wafer and the cherry on top.
    m.lathe((0,3.319,.123),[(0,.091),(.711,.387),(.746,.412)],OCHRE,0,16,UP)
    ring(m,(0,4.031,.123),.396,.042,HONEY,0,16,6,UP)
    for k in range(8):
        for s in SIDES:
            pts=[]
            for j in range(6):
                a=tau*k/8+s*.339*j
                r=.084+.0594*j
                pts.append((r*cos(a),3.372+.132*j,.123+r*sin(a)))
            m.pipe(pts,.017,CREAM if s==1 else BRASS,0,5)
    sphere(m,(0,4.172,.136),(.461,.372,.433),SALMON,GLOSS,14,7)
    for k in range(8):
        a=tau*k/8
        sphere(m,(.366*cos(a),4.072,.136+.366*sin(a)),(.119,.099,.108),FLAMINGO,GLOSS,7,4)
    sphere(m,(-.043,4.535,.113),(.403,.339,.39),ICE,GLOSS,14,7)
    for i,c in enumerate((ORANGE,HONEY,AUBERGINE,SEA,ROSE)):
        a=pi*.17+i*.52
        m.box((-.043+.39*cos(a),4.603+.033*sin(i*3),.113+.377*sin(a)),
              (.033,.109,.063),c,0,turn=a-.53)
    sphere(m,(-.116,4.891,.105),(.131,.12,.12),SCARLET,GLOSS,12,6)
    m.pipe([(-.116,4.961,.11),(-.063,5.027,.104),(.058,5.062,.129)],.026,OLIVE,0,5)
    m.box((.36,4.469,-.027),(.279,.859,.094),HONEY,0,.026,1,-.507)
    for i in range(3):
        m.box((.442+.057*i,4.616+.102*i,.023),(.219,.048,.036),OCHRE,0,turn=-.507)


def surfboard(m,x,y,z,theta,col):
    c=cos(theta);s=sin(theta)
    def p(u,v,d):
        return x+c*u-s*v,y+s*u+c*v,z+d+.048*v*v
    shapes=[(-.765,.093),(-.642,.176),(-.297,.257),(.169,.27),(.487,.204),(.693,.102),(.791,.019)]
    edges=[]
    for h,w in shapes:
        row=[p(u*w,h,d) for u,d in ((-1,0),(-.819,.047),(-.204,.063),(.204,.063),
             (.819,.047),(1,0),(.813,-.053),(-.813,-.053))]
        edges.append(row)
    def stripe(j,i):
        return (HONEY if i==2 else col),STRIP if i==2 else PAINT
    sheet(m,edges,col,PAINT,True,True,stripe)


def surf(m):
    # SURF. Three lacquered swallowtails and a curling point break.
    surfboard(m,-.278,4.097,-.199,.507,SALMON)
    surfboard(m,.395,4.12,-.06,-.57,SUN)
    surfboard(m,.048,4.104,.026,-.058,ICE)
    levels=[]
    for j in range(5):
        h=.064*j
        levels.append(curve((-1.096,3.777-h,.17+h),(-.413,4.266-h,.193+h),(-.141,3.396-h*.3,.265+h),(.556,3.773-h,.302+h),10)+
              curve((.556,3.773-h,.302+h),(.981,4.049-h,.328+h),(1.331,4.149-h,.338+h),(1.441,3.864-h,.353+h),6)[1:])
    sheet(m,levels,BLUE,PAINT,palette=lambda j,i:([ICE,SEA,TEAL,MARINE][j],PAINT))
    m.pipe(levels[0],.059,CHALK,STRIP,6)
    for i in range(3):
        sphere(m,(.894+.193*i,4.127+.093*sin(i*2),.284),(.066,.081,.071),ICE,GLOSS,7,4)


def ticket(m):
    # TICKETS. An operating miniature Lucero. The wheel is a rigid child
    # pivoted at (0, 4.197, .25) in both the editor and the game.
    for s in SIDES:
        m.line((s*.611,3.288,.081),(0,4.198,.081),.091,SEA,PAINT)
        m.line((s*.772,3.27,-.183),(0,4.198,.081),.057,BRASS,METAL)
    m.pin((0,4.197,.076),.198,.201,BRASS,METAL,14)
    m.line((-.691,3.372,.081),(.691,3.372,.081),.056,ICE,STRIP,6)


def token():
    m=Piece('stallToken')
    for radius,t,c in [( .711,.044,GOLD),(.584,.027,SALMON),(.289,.019,BRASS)]:
        ring(m,(0,0,0),radius,t,c,STRIP if t>.02 else METAL,24,6)
    for i in range(12):
        q=tau*i/12;c=cos(q);s=sin(q)
        m.line((.101*c,.101*s,0),(.71*c,.71*s,0),.022,ICE,PAINT,6)
        m.pin((.712*c,.712*s,.029),.114,.128,(SCARLET,GOLD,AQUA,ROSE)[i%4],PAINT,8)
        m.pin((.712*c,.712*s,.109),.077,.046,CREAM,LAMP,8)
    m.pin((0,0,.029),.203,.163,NAVY,PAINT,16)
    star(m,(0,0,.121),.181,.085,7,HONEY,STRIP)
    return m.commit()


def sign(i):
    m=Piece('stallSign'+str(i))
    nameplate(m,STALLS[i],(0,2.822,2.068),.382,2.767,CREAM,STRIP,.017,1.144)
    sculpture=len(m.mesh.verts)
    # Twin fastening points keep the crest attached to the roof.
    for s in SIDES:
        vertical(m,s*.245,-.044,3.191,3.799,.049,IRON,METAL,6)
    tier(m,(0,3.269,0),1.736,.582,.266,[(-.048,0),(.082,0),(.122,.046)],MARINE,PAINT,3)
    tier(m,(0,3.271,0),1.733,.583,.262,[(.051,0),(.077,.002)],BRASS,METAL,3)
    (slices,fish,camera,scoop,surf,ticket)[i](m)
    # Bring the crest forward so a pedestrian at the counter can see it.
    # The first pair clear the corner brackets of the welcome arch.
    m.mesh.verts.ensure_lookup_table()
    for j in range(sculpture,len(m.mesh.verts)):
        v=m.mesh.verts[j]
        v.co.y-=.749
        v.co.x+=-.208 if i==0 else .19 if i==3 else 0
    return m.commit()

def bottle(m,x,z,y,c):
    m.lathe((x,y,z),[(0,.063),(.029,.073),(.237,.073),(.288,.036),(.371,.034)],c,GLOSS,9,UP)
    m.pin((x,y+.159,z),.075,.114,IVORY,0,9,UP)
    m.pin((x,y+.371,z),.041,.049,BRASS,METAL,9,UP)
    m.pin((x,y+.153,z+.074),.036,.013,c,0,8)


def print_card(m,x,y,z,c):
    m.box((x,y,z),(.202,.204,.016),CHALK)
    m.box((x,y+.016,z+.014),(.159,.133,.018),c)
    m.pin((x+.036,y+.031,z+.027),.042,.009,GOLD,STRIP,8)
    m.box((x,y-.019,z+.029),(.165,.033,.014),SEA)


def cone(m,x,y,z,c):
    m.lathe((x,y,z),[(0,.025),(.192,.078),(.208,.083)],BRASS,0,9,UP)
    sphere(m,(x,y+.255,z),(.089,.087,.089),c,GLOSS,9,5)


def wares(i):
    m=Piece('stallStock'+str(i))
    names=('JO','GUS','LIV','NELL','BEN','SAL')
    panel(m,(.917,1.151,1.234),.388,.156,.033,[(-.037,.012),(.021,0),(.032,.009)],BRASS,METAL,2)
    panel(m,(.917,1.151,1.272),.357,.122,.021,[(-.012,0),(.005,.004)],NAVY,PAINT,2)
    nameplate(m,names[i],(.917,1.152,1.281),.076,.259,CREAM,STRIP,.0021,1.186)
    m.box((.917,1.083,1.234),(.412,.026,.148),WALNUT,0,.01,1)
    # Real objects on the counter and matching stock on both shelves.
    # This layer is loaded only at walking distance.
    for j in range(2):
        y=.963+j*.637
        for k in range(6):
            x=(k-2.5)*.51
            z=-.936
            if i in (0,1):
                bottle(m,x,z,y,[SUN,ORANGE,LIME,SEA,SCARLET,OLIVE][(k+j)%6] if i==0 else [SCARLET,HONEY][(k+j)%2])
            elif i==2:
                print_card(m,x,y+.183,z,(BLUE,FLAMINGO,PINE)[(j+k)%3])
                m.box((x,y+.073,z),(.279,.132,.115),BRASS,METAL)
            elif i==3:
                m.pin((x,y+.194,z),.156,.375+sin(k*5)*.032,[FLAMINGO,ICE,HONEY][(k+j)%3],0,10,UP)
                m.pin((x,y+.391,z),.163,.041,SILVER,METAL,10,UP)
                m.box((x,y+.22,z+.156),(.164,.079,.031),CHALK)
            elif i==4:
                for q in range(4):
                    m.box((x,y+.043+.083*q,z),(.351,.074,.194),[SCARLET,COPPER,SEA,SILVER][(j+q+k)%4],FABRIC,.031,1)
            else:
                m.pin((x,y+.145,z),.144,.177,[SALMON,ICE,GOLD][(k+j)%3],0,12)
                m.pin((x,y+.145,z+.095),.072,.022,NAVY,0,10)
    if i==0:
        m.plank((-1.119,1.129,.969),(.755,.124,.291),OAK)
        for j,c in enumerate((ORANGE,SUN,LIME)):
            bottle(m,-1.338+.224*j,.971,1.196,c)
        for j,c in enumerate((SUN,ORANGE,SUN)):
            sphere(m,(-1.296+.169*j,1.15,1.203),(.081,.082,.081),c,GLOSS,8,5)
    elif i==1:
        for j in range(2):
            x=-1.291+.341*j
            tier(m,(x,1.07,1.013),.258,.224,.059,[(0,.032),(.167,0),(.239,.011)],SCARLET,0,2)
            m.box((x,1.201,1.124),(.237,.076,.018),HONEY)
            for k in range(9):
                m.box((x+.058*(k%3-1),1.299+.019*cos(k),.964+.048*(k//3)),(.039,.198,.039),
                      HONEY if k%2 else SUN,0,turn=.173*sin(k*6.79))
    elif i==2:
        for s in SIDES:
            vertical(m,-1.064+.347*s,1.016,1.065,1.698,.018,BRASS,METAL,6)
        for j in range(2):
            h=1.169+.291*j
            for k in range(3):print_card(m,-1.285+.221*k,h+.056,1.033,[BLUE,ICE,SALMON][(j+k)%3])
            m.box((-1.065,h-.053,1.039),(.729,.082,.166),SEA,PAINT)
        m.box((-1.065,1.638,1.033),(.729,.093,.074),SUN)
    elif i==3:
        m.box((-1.134,1.152,1.017),(.676,.165,.214),STEEL,METAL,.014,1)
        for j,c in enumerate((FLAMINGO,ICE,CREAM)):
            x=-1.364+.226*j
            cone(m,x,1.133,1.026,c)
            m.pin((x,1.233,1.025),.081,.031,BRASS,METAL,9,UP)
    elif i==4:
        # Stack of wax tins with a striped miniature beach board.
        for j in range(3):
            m.pin((-1.312,1.112+j*.081,1.029),.139,.079,[SCARLET,SEA,GOLD][j],0,12,UP)
            m.pin((-1.312,1.143+j*.081,1.029),.145,.021,IVORY,0,12,UP)
        m.box((-.903,1.313,1.029),(.307,.496,.118),NAVY,0,.027,1)
        m.box((-.903,1.338,1.094),(.263,.302,.027),ICE)
        star(m,(-.903,1.337,1.118),.113,.041,12,SCARLET)
    else:
        for j,c in enumerate((SUN,SALMON,ICE)):
            x=-1.431+.303*j
            m.pin((x,1.224,.966),.15,.202,c,0,14)
            m.pin((x,1.224,1.08),.072,.037,NAVY,0,12)
            m.pin((x,1.224,1.111),.023,.041,GOLD,METAL,7)
            m.box((x,1.083,1.118),(.212,.022,.336),c)
            m.box((x,1.097,1.184),(.177,.018,.062),CHALK)
    return m.commit()




def eaves(i):
    m=Piece('stallEave'+str(i))
    # Readable from either end of the pier, not just at the counter.
    panel(m,(0,2.749,0),2.614,.469,.139,[(-.109,.033),(.009,0),(.031,.01)],BRASS,METAL,3)
    panel(m,(0,2.749,.049),2.546,.409,.117,[(-.029,0),(.008,.015)],MARINE,PAINT,3)
    nameplate(m,STALLS[i],(0,2.749,.075),.254,1.92,CREAM,STRIP,.011,1.124)
    for s in SIDES:
        star(m,(s*1.103,2.749,.076),.092,.039,6,GOLD,STRIP)
    return m.commit(False)


def apron_uniform():
    # Coordinates are local to the moving torso. The cloth follows the
    # caster's breathing, conversation and gaze instead of floating in space.
    m=Piece('stallApron')
    panels=[]
    for y,w,front,c in [(-.287,.193,.196,.018),(-.249,.191,.192,.017),(-.218,.191,.188,.014),
        (-.149,.194,.181,.009),(-.047,.186,.157,.004),(.032,.178,.146,.004),
        (.094,.153,.127,.002),(.149,.142,.129,.001),(.228,.117,.127,.002),
        (.32,.122,.142,.0),(.369,.116,.153,.0),(.417,.109,.163,.0),(.449,.106,.157,.0)]:
        row=[]
        for k in range(15):
            t=(k-7)/7
            row.append((t*w,y+c*sin(3*t)*.334,front-.047*t*t+c*(.198+.38*sin(t*9.518+.2*y))))
        panels.append(row)
    def palette(j,i):
        if j==1 or j==6:return IVORY,FABRIC
        if j==0 or j>=11:return WHITE,ACCENT
        return ('1b3842' if i in (0,13) else '173047'),FABRIC
    sheet(m,panels,NAVY,FABRIC,palette=palette)
    for s in SIDES:
        cap=[[(s*(x+.021*d),y,z) for d in (-1,1)] for x,y,z in
             [(.076,.432,.152),(.093,.489,.133),(.12,.537,.109),(.124,.564,.061),
              (.123,.578,.014),(.116,.559,-.087),(.112,.492,-.116)]]
        sheet(m,cap,IVORY,FABRIC)
        m.pin((s*.083,.417,.141),.012,.013,BRASS,METAL,8)
    panel(m,(0,.244,.133),.164,.093,.017,[(-.018,0),(.004,.003)],'214359',FABRIC,2)
    m.box((0,.277,.138),(.163,.012,.007),WHITE,ACCENT)
    m.pin((0,.363,.161),.033,.013,CREAM,FABRIC,10)
    star(m,(0,.362,.171),.027,.011,7,SALMON)
    # Rotate to the actor's negative Z facing.
    for v in m.mesh.verts:v.co.x*=-1;v.co.y*=-1
    return m.commit(False)


def market_models():
    parts=[shell(),millwork(),counter(),token(),apron_uniform()]
    for i in range(6):parts.extend((sign(i),wares(i),eaves(i)))
    return parts
