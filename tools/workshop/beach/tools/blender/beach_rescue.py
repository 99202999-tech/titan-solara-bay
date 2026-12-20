"""Solara Bay coastal rescue stations, 1989.

All seven sites use the same local datum. The sea is +Z, the body is
anchored to a 4.8 by 4.1 m soft collider and the staircase is on its left.
The ground rises by up to 29 cm between the foot and top of the stairway.
"""
from pier_forms import *

SALT='f3e8ce'
OYSTER='d7cab5'
ICE_BLUE='a4cfdb'
BAY='0a7676'
GLAZE='236379'
SIGNAL='c94129'
PALE='b6aea2'
SHELF='a76b43'
DEEP='153d4e'
RED='df4536'
CREOSOTE='564540'
SANDAL='a8774d'
WHITE='ffffff'


def piles():
    """Driven piles, bolted gussets, shaded beams and a boat locker."""
    m=Piece('guardPiles')
    for s in SIDES:
        for q in SIDES:
            x,z=s*1.989,q*1.689
            m.lathe((x,0,z),[(-.453,.205),(.092,.205),(.271,.163),(.413,.163)],
               PALE,0,10,UP)
            m.lathe((x,0,z),[(.197,.141),(.224,.164),(.378,.164),(.416,.131),
                (1.886,.127),(1.975,.156),(2.191,.156)],SALT,0,10,UP)
            for y in (.481,1.836):
                m.pin((x,y,z),.139,.058,IRON,METAL,10,UP)
            m.line((x,.947,z),(x-s*.901,2.139,z),.08,SANDAL,0,7)
            m.line((x,.982,z),(x,2.128,z-q*.808),.088,SANDAL,0,7)
            m.pin((x,1.114,z+.104*q),.059,.064,IRON,METAL,8)
            m.pin((x,1.114,z+.151*q),.031,.057,SILVER,METAL,6)
        m.plank((s*1.982,2.071,0),(.241,.204,3.98),WALNUT,SOUTH,UP,.018)
        m.plank((0,2.113,s*1.704),(4.676,.181,.227),SANDAL,EAST,UP,.01)
    # The closed tool locker makes the collision area readable from the
    # sand. It stops short of the platform edges, leaving piles visible.
    m.box((.063,1.111,-.039),(3.548,2.141,2.997),DEEP,0,.066,2)
    m.box((.063,.164,-.039),(3.52,.856,2.976),BAY)
    m.box((.063,.371,-.04),(3.577,.211,3.054),SALT)
    m.box((.063,.479,-.036),(3.574,.035,3.062),SIGNAL,PAINT)
    m.box((.136,1.191,1.495),(2.783,1.314,.126),SALT,0,.023,1)
    for k in range(13):
        m.box((.136,.659+.088*k,1.565),(2.687,.082,.054),
               OYSTER if k%4 else SALT,0,turn=-.13,axis=EAST)
    m.box((.136,.628,1.601),(2.714,.053,.041),STEEL,METAL)
    m.box((.136,1.832,1.582),(2.825,.099,.085),BAY,PAINT,.019,1)
    # Vertical laths on the sides and a ventilated rear wall.
    for s in SIDES:
        for k in range(14):
            z=-1.396+.207*k
            m.plank((.063+s*1.775,1.278,z),(.041,1.531,.199),
                ('8a674e','996d50','997259')[k%3],UP,SOUTH)
        m.box((.063+s*1.807,1.741,-.052),(.044,.109,2.901),BAY,PAINT)
    for k in range(8):
        m.box((.063,.913+k*.111,-1.549),(2.292,.101,.084),BAY,0,turn=.263,axis=EAST)
    for x in (-1.111,1.226):
        m.box((x,1.261,-1.58),(.116,1.006,.082),SALT)
    return m.commit()


def station():
    """A tapered glazed bay under a projecting, rolled sail roof."""
    m=Piece('guardCabin')
    # The top of the 44 mm floor planks is the attendant's support surface.
    tier(m,(0,0,0),5.511,4.117,.232,[(2.097,.136),(2.223,.012),(2.322,0)],
       OYSTER,0,4)
    tier(m,(0,0,0),5.524,4.122,.241,[(2.274,0),(2.326,.024)],BAY,PAINT,4)
    for i in range(19):
        z=.212*(i-9)
        m.plank((0,2.348,z),(5.449-.064*(abs(i-9)==9),.044,.207),
                (SAND,'cf965d',OAK,'bd8a61')[i%4])
    tier(m,(0,0,-.449),3.941,2.346,.29,[(2.35,.04),(2.471,0),
         (3.239,0),(3.47,.051)],SALT,0,5)
    tier(m,(0,0,-.449),3.96,2.364,.277,[(2.412,0),(2.494,.001)],DEEP,0,4)
    tier(m,(0,0,-.449),3.984,2.383,.278,[(3.241,0),(3.305,.003)],SIGNAL,PAINT,4)
    tier(m,(0,0,-.449),4.038,2.479,.278,[(3.398,.03),(3.438,0),(3.486,.016)],
         BAY,PAINT,4)
    tier(m,(0,0,-.449),4.086,2.578,.353,[(3.455,.151),(4.481,.018),(4.603,.018)],
         GLAZE,GLASS,6)
    # Slender white mullions flare gradually towards the soffit.
    for s in SIDES:
        for x in (-1.575,-.774,.079,.864,1.598):
            m.line((x,3.448,s*1.142-.449),(x,4.628,s*1.284-.449),.043,SALT,0,7)
        for z in (-1.318,-.447,.421):
            m.line((s*1.89,3.442,z),(s*2.034,4.626,z),.044,SALT,0,7)
        for q in SIDES:
            m.line((s*1.841,3.463,-.449+q*1.089),(s*1.957,4.61,-.449+q*1.209),
                   .046,SALT,0,7)
    tier(m,(0,0,-.449),4.099,2.586,.356,[(4.391,.027),(4.433,.013)],DEEP,PAINT,4)
    tier(m,(0,0,-.449),4.174,2.688,.346,[(4.535,0),(4.636,.006)],SALT,0,4)
    # A red rolled lip and broad white roof over an insulated core.
    tier(m,(0,0,-.382),4.819,3.314,.369,[(4.604,.207),(4.759,.017),
       (4.883,0),(5.116,.007),(5.193,.043)],SIGNAL,PAINT,5)
    tier(m,(0,0,-.382),4.923,3.396,.419,[(4.713,.012),(4.741,0),(4.801,.009)],
         SALT,0,5)
    tier(m,(0,0,-.382),4.821,3.315,.393,[(5.102,.018),(5.157,0),(5.249,.097),
         (5.298,.229)],SALT,0,5)
    # Full depth door at the top of the steps with recessed upper pane.
    panel(m,(-1.156,3.447,.731),.836,2.148,.063,[(-.181,0),(.049,0),
          (.068,.018)],MARINE,PAINT,3)
    panel(m,(-1.156,3.447,.817),.741,2.057,.059,[(-.034,0),(.005,.007)],BAY,PAINT,3)
    panel(m,(-1.156,3.941,.831),.617,.865,.059,[(-.019,0),(.004,.006)],SALT,0,2)
    panel(m,(-1.156,3.941,.84),.559,.786,.043,[(-.01,0),(.005,.004)],GLAZE,GLASS,2)
    m.pin((-.888,3.327,.831),.047,.031,BRASS,METAL,10)
    m.line((-.903,3.328,.877),(-1.038,3.328,.877),.014,SILVER,METAL,7)
    for y in (2.544,3.456,4.357):vertical(m,-1.519,.846,y,y+.078,.021,BRASS,METAL,8)
    panel(m,(.114,4.954,1.272),3.061,.372,.088,[(-.071,0),(.041,.007)],DEEP,PAINT,3)
    return m.commit()


def stairs():
    """Thirteen exterior treads with alternating anti-slip inlays."""
    m=Piece('guardStairs')
    x=-1.55
    for s in SIDES:
        u=x+s*.598
        m.plank((u,1.024,3.301),(.081,3.709,.157),SANDAL,(0,.711,-.704),EAST,.009,1,-.784,EAST)
        m.line((u,-.381,4.552),(u,.826,4.552),.038,SALT,0,7)
        m.line((u,1.124,3.25),(u,2.153,3.25),.037,SALT,0,7)
        m.line((u,2.207,2.055),(u,3.329,2.055),.043,SALT,0,7)
        m.pipe([(u,.761,4.574),(u,.857,4.532),(u,3.271,2.138),(u,3.333,2.013)],
             .048,SIGNAL,PAINT,8)
        m.line((u,.324,4.548),(u,2.862,2.048),.018,SALT,0,6)
        m.pin((u,-.167,4.552),.077,.423,IRON,METAL,9,UP)
    for i in range(13):
        z=4.509-.1943*i
        y=-.046+.1958*i
        m.plank((x,y,z),(1.295,.069,.235),SAND if i%2 else OAK,EAST,SOUTH,.007)
        m.box((x,y+.038,z+.063),(1.229,.011,.029),CREAM if i%4 else SIGNAL,0)
        for s in SIDES:
            m.pin((x+.513*s,y+.041,z-.024),.014,.012,IRON,METAL,7,UP)
    return m.commit()


def balcony():
    m=Piece('guardRail')
    for s in SIDES:
        for z in (-1.946,-.686,.649,1.929):
            x=s*2.646
            vertical(m,x,z,2.326,3.349,.034,SALT,0,8)
            m.pin((x,2.406,z),.083,.062,STEEL,METAL,9,UP)
        for y in (2.827,3.333):
            pts=[(s*2.461,y,-1.961),(s*2.588,y,-1.954),(s*2.652,y,-1.883),
                 (s*2.652,y,1.863),(s*2.588,y,1.972),(s*2.519,y,1.992),
                 ((-.955 if s>0 else -2.146),y,1.992)]
            m.pipe(pts,.043 if y>3 else .018,SIGNAL if y>3 else SALT,PAINT,8)
        vertical(m,-1.55+.598*s,2.017,2.364,3.331,.041,SALT,0,8)
    for x in (-.542,.337,1.382,2.251):
        vertical(m,x,1.992,2.349,3.324,.036,SALT,0,8)
        m.pin((x,2.392,1.992),.073,.052,SILVER,METAL,9,UP)
    for x in (-1.323,0,1.341):
        vertical(m,x,-1.961,2.375,3.348,.031,SALT,0,7)
    for y in (2.846,3.333):
        m.line((-2.462,y,-1.96),(2.463,y,-1.96),.043 if y>3 else .017,
               SIGNAL if y>3 else SALT,PAINT,7)
    return m.commit()
