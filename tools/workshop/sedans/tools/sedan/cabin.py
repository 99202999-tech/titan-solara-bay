"""F88 upholstery, sill cards, instrument shelf and taxi equipment."""
from math import cos,sin,tau
from form import door,steps,mat
from trim import sign

def seat(c,s):
    x,h,z=c.info[door(s)]['seat']
    accent=c.piping
    c.loft('Seat squab',[(x,h-.164,z-.123,.229,.267,.059),
       (x,h-.098,z-.117,.245,.279,.066),
       (x,h-.064,z-.123,.211,.253,.063)],c.cloth)
    # The driver and passenger rigs sit just above the centre tufting.
    # A raised bolster surrounds the legs and runs into the seat back.
    for sign in (-1,1):
        a=x+sign*.199
        c.loft('Thigh bolster',[(a,h-.127,z-.124,.052,.247,.043),
            (a,h-.048,z-.112,.058,.241,.052),(a,h-.018,z-.104,.039,.216,.038)],c.panel)
    for i in (-1,1):
        c.line('Rear piping',[(x+i*.167,h+k,z+.069+k*.208) for k in (.018,.328,.408)],.005,accent)
    c.loft('Front backrest',[(x,h-.031,z+.137,.232,.089,.059),
       (x,h+.142,z+.175,.246,.096,.066),
       (x,h+.385,z+.22,.224,.069,.061),
       (x,h+.433,z+.234,.191,.063,.056)],c.cloth)
    for i in (-1,1):
        c.loft('Shoulder support',[(x+i*.198,h+.01,z+.094,.045,.086,.04),
          (x+i*.201,h+.213,z+.128,.051,.081,.045),
          (x+i*.168,h+.417,z+.206,.042,.044,.035)],c.panel)
        c.line('Headrest adjustment',[(x+i*.084,h+.401,z+.232),
           (x+i*.084,h+.518,z+.253)],.011,c.chromium)
    c.loft('Headrest',[(x,h+.478,z+.245,.122,.061,.05),
       (x,h+.511,z+.25,.149,.084,.073),
       (x,h+.592,z+.268,.144,.082,.068),
       (x,h+.626,z+.27,.114,.059,.053)],c.cloth)
    for j in range(5):
        h0=h+.049+j*.063
        d=z+[.054,.064,.083,.101,.12][j]
        c.line('Seat pleat',[(x+dx,h0,d)for dx in (-.148,.148)],.004,c.panel)
    c.box('Belt buckle',(x-s*.246,h+.016,z+.041),(.046,.089,.044),c.seal,.006)
    c.box('Release tab',(x-s*.246,h+.061,z+.041),(.036,.015,.033),mat(0xb62b22,10))

def rear(c):
    h=c.hip+.006
    # Usable rear bench and folding centre armrest below the parcel shelf.
    c.loft('Rear bench',[(0,h-.134,.699,.739,.238,.068),
      (0,h-.018,.707,.76,.256,.078),(0,h+.016,.711,.728,.231,.059)],c.cloth)
    c.loft('Bench back',[(0,h-.024,.913,.753,.127,.072),
      (0,h+.323,1.014,.732,.094,.069),(0,h+.411,1.047,.687,.059,.047)],c.cloth)
    c.box('Centre armrest',(0,h+.181,.873),(.249,.371,.095),c.panel,.032,tilt=.295)
    for s in (-1,1):
        c.loft('Rear headrest',[(s*.398,h+.367,1.049,.135,.064,.046),
           (s*.398,h+.46,1.061,.144,.084,.061),
           (s*.398,h+.52,1.079,.121,.054,.047)],c.cloth)
        for u in (-2,-1,1,2):
            x=s*(.405+.105*u)
            c.line('Bench tuft',[(x,h+.002,.78),(x,h+.317,.915),(x,h+.374,.953)],
              .005,c.panel)
    y=c.belt(c.deck)-.091
    c.box('Parcel shelf',(0,y,1.279),(1.593,.054,.609),c.panel,.016)
    for s in (-1,1):
        c.loft('Speaker grille',[(s*.537,y+.022,1.317,.125,.088,.085),
            (s*.537,y+.034,1.317,.12,.083,.079)],c.seal,n=3)
    c.box('High stop housing',(0,y+.081,1.402),(.402,.135,.156),c.seal,.016)
    c.lens('High stop lamp',5,[[(x,y+h,1.482)for x in (-.172,.172)]
      for h in (.086,.127)],0xca1c13,(0,0,1))

def cards(c,s):
    n=door(s)
    a=c.f+.027;b=c.b-.017;y=c.belt(a)
    rear=c.b+.007
    for z,span,part in (((a+b)/2,b-a,n),((rear+1.114)/2,1.114-rear,'body')):
        c.box('Padded door panel',(s*.825,(c.sill+y)*.5,z),(.078,y-c.sill-.018,span),c.panel,.024,part)
        c.box('Upper trim',(s*.773,y-.143,z),(.038,.081,span-.065),c.wood,.012,part)
        c.box('Upper fillet',(s*.756,y-.192,z),(.016,.01,span-.089),c.silver,0,part)
        c.box('Elbow rest',(s*.737,c.hip+.117,z+.053),(.098,.073,.507),c.cloth,.023,part)
        c.box('Pocket',(s*.774,c.sill+.134,z-.024),(.061,.144,.633),c.seal,.017,part)
        c.box('Inner release',(s*.741,y-.139,z-.213),(.027,.027,.119),c.chromium,.007,part)
        c.line('Grab loop',[(s*.73,c.hip+.14,z-.087),(s*.738,c.hip+.232,z-.136),
          (s*.778,c.hip+.259,z-.138)],.023,c.panel,part)
    c.box('Rear card cap',(s*.822,y-.027,(rear+1.189)/2),(.138,.095,1.189-rear),c.panel,.019)

def dashboard(c):
    x,h,z=c.info['steering'];y=c.waist
    c.loft('Instrument shelf',[(0,y-.257,-.982,.743,.167,.051),
      (0,y-.045,-.981,.787,.178,.073),(0,y+.012,-.993,.773,.16,.069)],c.seal)
    c.box('Walnut rail',(.329,y-.103,-.8),(.793,.107,.041),c.wood,.015)
    c.box('Dash fillet',(.329,y-.166,-.787),(.794,.013,.024),c.chromium)
    for dx in (.163,.527):
        c.box('Demister surround',(dx,y-.096,-.78),(.193,.076,.013),c.seal,.005)
        for j in (-1,0,1):
            c.box('Vent vane',(dx,y-.096+j*.018,-.771),(.181,.005,.009),c.cast)
    c.box('Column nacelle',(x,h-.038,-.846),(.48,.204,.174),c.seal,.032)
    for side in (-1,1):
        q=x+.104*side
        for radius,d,col in ((.079,-.757,c.silver),(.072,-.754,c.void)):
            pts=[(q+radius*cos(a),h-.022+radius*sin(a),d)for a in steps(0,tau,18)[:-1]]
            c.mesh('Analogue instrument','body',pts,[list(range(len(pts)))],col,False)
        c.line('Needle',[(q,h-.022,-.752),(q-.041,h-.046,-.752)],.003,c.amber)
    z+=.209
    c.line('Steering shaft',[(x,h-.082,-.808),(x,h,z)],.032,c.seal)
    ring=lambda a:(x+.179*cos(a),h+.173*sin(a),z-.036*sin(a))
    c.line('Two-spoke wheel',[ring(a) for a in steps(0,tau,24)[:-1]],.017,c.seal,loop=True)
    c.box('Horn pad',(x,h-.019,z),(.342,.064,.042),c.panel,.014)
    c.box('Wheel crest',(x,h-.022,z+.023),(.071,.041,.013),c.silver,.005)
    c.box('Centre console',(0,c.hip-.121,-.422),(.258,.304,.736),c.seal,.019)
    c.box('Transmission gate',(0,c.hip+.037,-.432),(.151,.022,.231),c.wood,.007)
    c.line('Gear selector',[(0,c.hip+.046,-.442),(0,c.hip+.192,-.406)],.013,c.chromium)
    c.box('Selector knob',(0,c.hip+.196,-.405),(.089,.052,.051),c.seal,.018)
    c.line('Mirror stalk',[(0,c.high-.036,c.aTop),(0,c.high-.128,c.aTop+.011)],.012,c.seal)
    c.box('Mirror housing',(0,c.high-.141,c.aTop+.022),(.284,.083,.034),c.seal,.013)
    c.box('Inside mirror',(0,c.high-.141,c.aTop+.041),(.264,.07,.009),c.mirror,.003)
    if c.cab or c.police:
        c.box('Taximeter' if c.cab else 'Dispatch set',(.061,y+.077,-.902),
          (.235,.126,.158),c.seal,.018)
        c.box('Display cover',(.061,y+.089,-.819),(.207,.069,.011),c.void)
        sign(c,'Fare' if c.cab else 'Callsign','0·00' if c.cab else '07',
          lambda u,v:(.082+u,y+.092+v,-.811),.116,.032,mat(0xf3502f,4))
        for i,col in enumerate((0xa92913,0x985e21,0x327056)):
            c.box('Meter key',(-.009+.047*i,y+.036,-.819),(.032,.016,.018),mat(col,13))

def cabin(c):
    for s in (-1,1):
        seat(c,s)
        cards(c,s)
    rear(c)
    dashboard(c)
