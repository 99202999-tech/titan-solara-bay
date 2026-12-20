"""The bistro at Playa Sol, summer 1989.

All the geometry is built at human scale. Chair fronts face game -Z to
match the seat pose. The hip pivot sits 486 mm above the chair's feet.
"""
from pier_forms import *

WHITE='ffffff'
TUBE='ecedda'
MINT='a5daca'
ENAMEL='0c4555'


def dining_chair():
    m=Piece('solChair')
    # Bent enamel tube with crimped shoes, plywood arm rests and
    # turned brass bushes. The sling sits 86 mm under the hip pivot.
    for s in SIDES:
        x=.271*s
        pts=[(x,.019,-.281),(x,.307,-.268)]
        pts+=curve((x,.307,-.268),(x,.354,-.268),(x,.364,-.247),(x,.36,-.208),4)[1:]
        pts+=[(x,.359,.116)]
        pts+=curve((x,.359,.116),(x,.359,.197),(x,.354,.217),(x,.282,.218),4)[1:]
        pts.append((x,.019,.237))
        m.pipe(pts,.0174,TUBE,PAINT,8)
        m.pipe([(x,.339,.146),(x,.482,.149),(x,.777,.197),(x,.943,.216)],.0177,TUBE,PAINT,8)
        for z in (-.281,.237):
            m.lathe((x,0,z),[(0,.023),(.004,.028),(.034,.024),(.039,.017)],IRON,10,8,UP)
            m.pin((x,.051,z),.02,.024,BRASS,METAL,8,UP)
        m.line((x,.097,-.273),(x,.341,.174),.0095,STEEL,METAL,6)
        p=[(x,.283,-.269),(s*.302,.562,-.249)]
        p+=curve(p[-1],(s*.306,.618,-.242),(s*.302,.626,-.239),(s*.302,.624,-.18),4)[1:]
        p+=[(s*.295,.623,.134),(x,.623,.177)]
        m.pipe(p,.0157,TUBE,PAINT,8)
        m.plank((s*.294,.637,-.037),(.065,.037,.406),OAK,SOUTH,EAST,.014,2)
        for z in (-.193,.114):
            m.pin((s*.296,.657,z),.007,.005,BRASS,METAL,7,UP)
        for y,z in [(.366,.136),(.359,-.253),(.623,.163)]:
            m.pin((s*.287,y,z),.019,.021,BRASS,METAL,7,EAST)
        m.pipe([(s*.246,.394,-.305),(s*.246,.382,-.266),
                (s*.246,.38,.104),(s*.246,.449,.145),
                (s*.246,.821,.203),(s*.246,.948,.213)],.0163,WHITE,ACCENT,8)
    for y,z,col,k,r in [(.359,-.251,TUBE,PAINT,.018),(.395,-.309,WHITE,ACCENT,.016),
                          (.387,.134,WHITE,ACCENT,.014),(.931,.218,TUBE,PAINT,.019),
                          (.196,.224,TUBE,PAINT,.012)]:
        m.line((-.268,y,z),(.268,y,z),r,col,k)
    def sling(i,count):
        # Slightly counter-woven vinyl strips. The front edge and back are
        # separate curves so the chair does not intersect the visitor.
        x0=.482*(i/count-.5)
        rows=[]
        for y,z,sag in [(.36,-.302,0),(.388,-.324,0),(.414,-.298,.002),
             (.415,-.183,.011),(.418,.023,.021),(.431,.107,.015),(.492,.143,.017),
             (.566,.16,.013),(.749,.192,.007),(.902,.216,.005),(.959,.221,0),
             (.938,.245,0)]:
            row=[]
            for j in (0,1,2):
                x=x0+(j-1)*.471/(2*count)+.482/(2*count)
                h=sag*(1-(x/.272)**2)
                row.append((x,y-h*(y<.49)+.0017*(j==1),z+h*(y>.48)))
            rows.append(row[::-1])
        def pattern(j,k):
            if j in (7,9):return BRASS,METAL
            return (WHITE,ACCENT) if i%4 in (0,3) else (IVORY,FABRIC)
        sheet(m,rows,IVORY,FABRIC,palette=pattern)
    for i in range(12):sling(i,12)
    return m.commit()


def table():
    # Vitreous enamel disc with a teak bullnose and a compass inlay.
    m=Piece('solTable')
    for s in SIDES:
        for q in SIDES:
            x,z=.207*s,.207*q
            m.pipe(curve((0,.204,0),(.085*s,.067,.085*q),(x,.141,z),(x,.024,z),6),
                   .0234,ENAMEL,PAINT,7)
            m.pin((x,.015,z),.032,.03,BLACK,10,8,UP)
            m.line((0,.468,0),(x,.662,z),.012,BRASS,METAL,7)
    m.lathe((0,0,0),[(.106,.054),(.149,.067),(.218,.067),(.238,.047),(.539,.044),
          (.58,.076),(.64,.126),(.68,.161)],TUBE,PAINT,16,UP)
    for y,r in [(.176,.071),(.261,.052),(.551,.056)]:m.pin((0,y,0),r,.019,BRASS,METAL,14,UP)
    m.lathe((0,0,0),[(.654,.304),(.683,.341),(.696,.379),(.719,.381),(.734,.374),
              (.742,.357)],OAK,GLOSS,28,UP)
    m.pin((0,.731,0),.357,.034,ENAMEL,PAINT,32,UP)
    m.pin((0,.746,0),.323,.011,IVORY,GLOSS,32,UP)
    for r in (.153,.319,.341):
        ring(m,(0,.752,0),r,.0037,BRASS,METAL,26,4,UP)
    for i in range(16):
        a=tau*i/16
        points=[(.111,-.037),(.296 if i%4==0 else .201,0),(.111,.037),(.079,0)]
        vs=[m.mesh.verts.new(vec((r*cos(a)-q*sin(a),.7534,r*sin(a)+q*cos(a)))) for r,q in points]
        polygon(m,vs[::-1],SEA if i%4==0 else OAK,GLOSS)
    m.lathe((0,.753,0),[(0,.081),(.01,.073),(.017,.059)],BRASS,METAL,15,UP)
    return m.commit()


def souvenirs():
    """The last espresso, a bottle of orange soda, and a dog-eared paper."""
    m=Piece('solTableSet')
    # Demitasse, hollow with a separate dark surface and a spoon.
    x,z=.086,.211
    m.lathe((x,.753,z),[(.004,.045),(.001,.076),(.012,.091),(.02,.089),(.01,.069),(.008,.04)],
            IVORY,GLOSS,18,UP)
    m.lathe((x,.763,z),[(.001,.023),(.009,.034),(.044,.045),(.082,.045),(.085,.041),(.066,.039)],
            CHALK,GLOSS,16,UP,caps=False)
    m.pin((x,.832,z),.039,.003,'512d20',13,16,UP)
    ring(m,(x,.837,z),.044,.0031,SEA,GLOSS,16,4,UP)
    ring(m,(x+.047,.811,z),.023,.006,IVORY,GLOSS,10,5)
    m.line((x-.043,.779,z+.047),(x-.056,.792,z-.072),.0042,SILVER,METAL,6)
    sphere(m,(x-.043,.781,z+.051),(.012,.004,.018),SILVER,METAL,7,4)
    # A returnable glass bottle with pressed shoulder and crown cap.
    x,z=-.242,-.039
    m.lathe((x,.755,z),[(0,.024),(.009,.035),(.064,.037),(.128,.036),(.151,.042),
            (.178,.031),(.202,.018),(.263,.015),(.27,.019),(.276,.013)],ORANGE,GLOSS,12,UP)
    m.pin((x,.849,z),.039,.067,CREAM,0,12,UP)
    m.pin((x,.85,z+.037),.019,.005,SCARLET,PAINT,9)
    m.pin((x,1.034,z),.021,.014,SCARLET,METAL,11,UP)
    ring(m,(x,.911,z),.042,.0027,HONEY,0,12,5,UP)
    # Slipped sheets and letterpress columns rather than a texture card.
    x,z=.059,-.19
    for i in range(3):
        m.box((x+.005*i,.76+.004*i,z),(.222,.0038,.181),IVORY if i==2 else SAND,0,turn=.042*(i-2),axis=UP)
    m.box((x+.011,.771,z-.066),(.191,.002,.023),MARINE)
    for i in range(7):
        w=.08-.006*(i%3)
        m.box((x+.061,.771,z-.033+.015*i),(w,.0028,.006),IRON)
    m.box((x-.04,.771,z+.009),(.079,.003,.107),OAK)
    for j in range(4):m.box((x-.038,.773,z-.017+j*.013),(.064,.0018,.005),HONEY)
    return m.commit()


def terrace_models():
    return [dining_chair(),table(),souvenirs()]
