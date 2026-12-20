"""The elevated timber walk, Lucero overlooks and boarding ladders."""
from pier_forms import *

WIDTH=7.728
SPAN=WIDTH/6
boards=['b18962','bc926e','a77a57','b38966','a47454','b3815c','a67c59','b08257',
        '9c734f','b68860','a87550','b28b6c','a1724f','b5855f','99714f','ba9167',
        'ad8058','b4845d','b58a62','a97d5b']


def cut(m,x,z,w,d,col,j,k,offset=None):
    """Just the upper arris on each sawn slab. Keep the wide faces flat:
    smoothing a 3 mm bevel across a 6 m plank makes it look like a ridge.
    """
    lo=.0102
    hi=.016+.00068*sin(j*4.371)
    a=m.mesh
    first=len(a.faces)
    def rim(y,r):
        return [a.verts.new(vec((x+sx*(w*.5-r),y,z+sz*(d*.5-r))))
               for sx,sz in [(-1,1),(1,1),(1,-1),(-1,-1)]]
    back=rim(lo,0);face=rim(hi,.0032)
    for i in range(4):
        t=(i+1)%4
        polygon(m,(back[i],back[t],face[t],face[i]),col,TEAK)
    polygon(m,face,col,TEAK)
    m.timber(first,EAST,SOUTH,offset or (11+3.617*j+5.754*k,5.87+1.753*j))


def joints(j,k):
    # Butt joints stagger over the joists instead of lining up in columns.
    # Eight different stagger intervals leave no visible mesh boundaries.
    def shift(i):
        if i in (0,5):return 0
        return (-1,0,1,0,1,-1,1,0)[(3*j+5*i+j//3)%8]
    a=-3+shift(k)
    b=3+shift(k+1)
    if b-a<=5 and (j+2*k)%3!=0:return [(a*SPAN,b*SPAN)]
    c=min(b-2,max(a+2,(j*7+k*3+j//5)%3-1))
    return [(a*SPAN,c*SPAN),(c*SPAN,b*SPAN)]


def decking(k,simple=False):
    """Five complementary sections per six-metre bay. Opposite end boards
    meet the inboard edge of the original beams. The near and far courses
    use the exact same cuts, pigment, UV offset and elevation.
    """
    m=Piece(('pierCourse' if simple else 'pierTeak')+str(k))
    for j in range(20):
        z=.3*(j-9.5)
        for i,(l,r) in enumerate(joints(j,k)):
            col=boards[(j*3+k*11+i*7+j*k*2)%len(boards)]
            offset=(.317+((j*3.617+i*5.754+k*2.914)%47),.87+((1.753*j+k*3.169+i*.733)%28))
            h=.016+.00068*sin(j*4.371)
            if simple:
                first=len(m.mesh.faces)
                sheet(m,[[(l,h,z+.15),(r,h,z+.15)],[(l,h,z-.15),(r,h,z-.15)]],col,TEAK)
                m.timber(first,EAST,SOUTH,offset)
            else:cut(m,(l+r)*.5,z,r-l-.006,.296,col,j,i,offset)
    obj=m.commit(False)
    for face in obj.data.polygons:face.use_smooth=False
    return obj


def fasteners(k):
    m=Piece('pierCalk'+str(k))
    def puck(x,y,z,r,c):
        pts=[(x+r*cos(a),y,z-r*sin(a)) for a in (i*tau/6 for i in range(6))]
        polygon(m,[m.mesh.verts.new(vec(p)) for p in pts],c,METAL)
    for j in range(20):
        z=.3*(j-9.5)
        y=.016+.00068*sin(j*4.371)
        spans=joints(j,k)
        for l,r in spans:
            for d in SIDES:
                b=z+d*(.066+.003*cos(j*119.1+k*.4))
                for x in (l+.076+.004*sin(j),r-.077+.004*cos(j)):
                    puck(x,y+.0028,b,.014,WALNUT)
                    puck(x,y+.0051,b,.009,STEEL)
        if (j+k)%3!=1:
            s=SIDES[(j+k)%2]
            x=spans[0][0]+.021 if s<0 else spans[-1][1]-.021
            a=.136+.068*sin(j*1.742+k)
            pts=[]
            for g in range(4):
                t=.012*sin(j*7+g*1.7)
                pts.append([(x-s*g*a,y+.003,z+t),(x-s*g*a,y+.003,z+t+.012-.0026*g)])
            sheet(m,pts,WALNUT)
    return m.commit(False)



def apron():
    """A short run of timber track follows the sand into the first bay."""
    m=Piece('pierApron')
    w=5.274
    for j in range(5):
        cut(m,0,.3*(j-2),w,.296,boards[j*3],j,0)
    for s in SIDES:
        m.plank((s*(w*.5-.112),.021,0),(.173,.009,1.496),WALNUT,SOUTH,EAST)
        m.box((s*(w*.5-.112),.027,0),(.074,.006,1.478),CREAM)
    return m.commit(False)


def stringers():
    # A six-metre section of the outside fascia above the high tide mark.
    m=Piece('pierFascia')
    for j,c in enumerate((CEDAR,OAK,WALNUT)):
        m.plank((0,-.139-.179*j,.032),(5.986,.17,.107),c,EAST,UP,.011)
    m.plank((0,-.054,.051),(5.991,.084,.144),OAK,EAST,UP,.015)
    m.box((0,-.092,.131),(5.976,.021,.022),BRASS,METAL)
    for x in (-2.706,0,2.704):
        m.box((x,-.319,.093),(.164,.538,.054),IRON,METAL,.017,1)
        for y in (-.499,-.18):m.pin((x,y,.126),.046,.044,STEEL,METAL,6)
    return m.commit()


def tyre():
    m=Piece('pierFender')
    # A salvaged creosote fender hung below the deck on two bent chains.
    m.lathe((0,-1.021,.142),[(-.101,.397),(-.08,.467),(-.039,.492),(.144,.492),
        (.197,.447),(.221,.388),(.204,.289),(.157,.261),(-.073,.261),(-.096,.328)],
        '24232b',10,20,caps=False)
    for r in (.287,.42):
        ring(m,(0,-1.021,.352),r,.013,'39363b',10,20,4)
    for k in range(20):
        q=k*tau/20
        m.box((.49*cos(q),-1.021+.49*sin(q),.193),(.019,.059,.168),'353238',10,turn=q)
    for s in SIDES:
        m.pin((s*.49,-.231,.154),.057,.07,RUST,METAL,7)
        pts=[(s*.49,-.231,.18),(s*.393,-.436,.212),(s*.233,-.823,.222)]
        m.pipe(pts,.027,IRON,METAL,6)
        for i in range(5):
            ring(m,(s*(.463-.047*i),-.318-.091*i,.238),.041,.01,
                 RUST if i%2 else STEEL,METAL,7,4)
    return m.commit()


def ladder():
    """Local positive Z points out to sea. Feet are anchored to the lip
    outside the main walking field. The bottom rung remains below low water.
    """
    m=Piece('pierSteps')
    for s in SIDES:
        x=.454*s
        pts=[(x,-3.729,.353),(x,-.192,.353),(x,.213,.346)]
        pts+=curve((x,.213,.346),(x,.589,.342),(x,.618,-.193),(x,.188,-.196),8)[1:]
        pts.append((x,.032,-.196))
        m.pipe(pts,.047,SILVER,METAL,8)
        m.pin((x,.055,-.196),.136,.041,IRON,METAL,10,UP)
        m.pin((x,.101,-.196),.081,.066,BRASS,METAL,9,UP)
        for y in (-.392,-2.769):
            m.line((x,y,-.079),(x,y,.382),.051,STEEL,METAL)
            m.pin((x,y,.041),.108,.073,IRON,METAL,9)
            m.pin((x,y,.422),.04,.061,BRASS,METAL,7)
        for v in (.068,.185):
            m.pin((x,v,.35),.053,.066,SCARLET,GLOSS,9,UP)
        m.pin((x,-3.71,.353),.058,.061,COPPER,METAL,9,UP)
    for j in range(12):
        y=-.086-.309*j
        m.box((0,y,.352),(.884,.05,.101),STEEL,METAL,.016,1)
        m.box((0,y+.031,.351),(.684,.016,.084),GOLD if j in (0,1,7) else IRON,10)
        for k in range(3):
            m.box((0,y+.041,.329+k*.023),(.653,.006,.009),SILVER,METAL)
    return m.commit()


def bunting():
    # One catenary bay from post to post. The lamps swing clear of a
    # standing player. Each pennant has a folded ridge down the windward face.
    m=Piece('pierLamps')
    def y(x):return 2.854+.332*(x/13)**2
    pts=[(x,y(x),0) for x in (j*26/21-13 for j in range(22))]
    m.pipe(pts,.019,IRON,METAL,5)
    for i in range(19):
        x=(i-9)*1.316
        h=y(x)
        if i%2==0:
            s=.27*sin(i*1.5)
            a,b=(x-.357,h-.025,.005),(x+.357,h-.025,.009)
            c=(x+s,h-.451,.203)
            d=(x+.051,h-.336,.029)
            for p in [(a,b,d),(b,c,d),(c,a,d)]:
                polygon(m,[m.mesh.verts.new(vec(v)) for v in p],
                    [TEAL,IVORY,SCARLET,SUN,BLUE][i%5],FABRIC)
        else:
            m.pin((x,h-.092,0),.059,.206,IRON,METAL,6,UP)
            m.lathe((x,h-.217,0),[(-.113,.036),(-.051,.095),(.031,.084),(.079,.041)],
                [CREAM,AQUA,SALMON][i%3],LAMP,7,UP)
    return m.commit(False)


def compass():
    # Horizontal marquetry. Lettering is readable from the promenade and
    # aligned to world north, independent of the side of the pier.
    m=Piece('pierCompass')
    m.pin((0,.023,0),1.826,.007,BRASS,METAL,40,UP)
    m.pin((0,.028,0),1.78,.005,MARINE,PAINT,40,UP)
    for r,c in [(1.749,HONEY),(1.428,BRASS),(1.052,AQUA),(.598,BRASS)]:
        ring(m,(0,.032,0),r,.0085,c,METAL,40,4,UP)
    for k in range(32):
        a=k*tau/32
        def p(x,y,z):
            return (x*cos(a)-z*sin(a),y,z*cos(a)+x*sin(a))
        if k%2==0:
            tip=1.327 if k%8==0 else .961 if k%4==0 else .685
            h=.0365+.0024*(k%4==0)+.0023*(k%8==0)
            for s in SIDES:
                pts=[p(0,h,-tip),p(s*.161,h,-.349),p(0,h,-.106)]
                polygon(m,[m.mesh.verts.new(vec(q)) for q in pts],IVORY if s<0 else GOLD if k%8==0 else OCHRE)
        if k%8:
            m.line(p(0,.034,-1.618),p(0,.034,-1.704),.009,CREAM,METAL,4)
    letters={
      'N':[[(-1,1),(-1,-1),(1,1),(1,-1)]],
      'S':[[(1,-1),(-1,-1),(-1,0),(1,0),(1,1),(-1,1)]],
      'W':[[(-1.3,-1),(-.8,1),(0,-.48),(.8,1),(1.3,-1)]],
      'E':[[(1,-1),(-1,-1),(-1,1),(1,1)],[(-1,0),(.53,0)]]}
    for l,x,z in [('N',0,-1.596),('W',-1.596,0),('E',1.596,0),('S',0,1.596)]:
        for path in letters[l]:
            m.pipe([(x+.081*u,.036,z+.112*v) for u,v in path],.013,CREAM,METAL,5)
    m.pin((0,.039,0),.196,.012,IVORY,0,22,UP)
    m.pin((0,.046,0),.158,.006,SCARLET,PAINT,22,UP)
    return m.commit()


def lookout():
    """Cantilevered clam-shell awning, clamped to an existing lamp standard.
    Local positive Z is inland. The shaft, lamp and its light cone stay free.
    """
    m=Piece('pierLookout')
    z0=2.67
    m.lathe((0,2.214,0),[(-.052,.128),(-.035,.152),(.082,.151),(.104,.137)],
            MARINE,PAINT,12,UP)
    for s in SIDES:
        path=curve((.086*s,2.249,.055),(.712*s,2.31,.662),
                   (.548*s,3.407,.632),(.234*s,3.542,1.66),8)
        m.pipe(path+[(.097*s,3.892,z0)],.063,SEA,PAINT,8)
        lower=curve((.105*s,2.213,.072),(.917*s,2.458,.924),
                    (1.491*s,2.701,1.15),(1.593*s,3.188,1.427),8)
        m.pipe(lower,.045,BRASS,METAL,7)
        m.pin((.127*s,2.242,.086),.04,.053,BRASS,METAL,6,EAST)
    # Radial stitched gores curve down over the ends of the ribs.
    rings=[];N=72
    for radius,y,fall,flare in [(.102,4.387,0,0),(.476,4.083,.035,0),
            (1.038,3.815,.068,0),(1.759,3.613,.083,.05),
            (2.208,3.46,.087,.113),(2.242,3.241,.106,.066),
            (2.213,3.201,.232,.059)]:
        row=[]
        for i in range(N):
            a=tau*i/N
            t=sin(pi*(i%6)/6)
            r=radius+t*flare
            row.append((r*cos(a),y-fall*t,z0+r*sin(a)))
        rings.append(row)
    def gore(j,i):
        if j==4:return (GOLD,PAINT)
        return (('fff6de' if (i//6)%2 else 'ffffff'),(FABRIC if (i//6)%2 else ACCENT))
    sheet(m,rings,IVORY,FABRIC,True,palette=gore)
    for i in range(12):
        a=tau*i/12
        def p(r,y):return r*cos(a),y,z0+r*sin(a)
        m.pipe([p(.03,3.838),p(.665,3.737),p(1.539,3.511),p(2.208,3.426),p(2.24,3.188)],.024,SILVER,METAL,6)
        m.line(p(.07,3.738),p(1.732,3.342),.018,BRASS,METAL,6)
        vertical(m,*[p(1.732,0)[k] for k in (0,2)],3.342,3.492,.019)
        m.lathe(p(2.242,3.162),[(-.084,.019),(-.034,.061),(.029,.044)],
                CREAM if i%2 else FLAMINGO,LAMP,7,UP)
    m.lathe((0,3.923,z0),[(-.269,.104),(-.202,.202),(-.081,.203),(.112,.111),(.495,.157)],
            MARINE,PAINT,14,UP)
    m.lathe((0,3.582,z0),[(-.131,.067),(-.053,.138),(.087,.102),(.122,.032)],HONEY,LAMP,12,UP)
    m.lathe((0,4.501,z0),[(-.091,.173),(-.027,.181),(.026,.092),(.107,.064),(.209,.011)],BRASS,METAL,12,UP)
    return m.commit()


def inlay():
    # A scalloped shell fan in the two outer shoulders of the entrance.
    m=Piece('pierShell')
    for s in SIDES:
        for i in range(1,6):
            q=s*.257*i
            def p(r,t,z):return r*sin(t),r*cos(t),z
            a=1.113-.043*i
            m.pipe([p(.102,q,.0),p(.88*a,q-.119,.01),p(a,q,.02),p(.88*a,q+.119,.027),p(.102,q,.033)],.034,
                   HONEY if i%2 else SALMON,STRIP,6)
        rod=curve((s*1.092,.296,.019),(s*1.31,.522,.005),(s*1.791,.522,.005),(s*2.013,.406,.02),5)
        m.pipe(rod,.038,ICE,STRIP,6)
        m.line((s*1.361,.217,.015),(s*1.791,.217,.015),.031,ICE,STRIP,6)
    m.pin((0,.109,.04),.196,.128,BRASS,METAL,14)
    m.pin((0,.109,.111),.143,.061,CREAM,LAMP,14)
    m.line((0,.109,.031),(0,1.141,.019),.044,HONEY,STRIP,6)
    return m.commit(False)


def arch():
    # Arch rises from the first two kiosks with a free span over the walk.
    # The central section stays open to the Lucero wheel and the sky.
    m=Piece('pierGate')
    span=12.951
    reach=span*2
    def y(x):return 6.782-2.836*(x/span)**2
    for s in SIDES:
        x=s*span
        m.box((x,3.212,0),(.613,.174,.53),MARINE,PAINT,.039,2)
        for q in SIDES:
            vertical(m,x,q*.142,3.22,4.599,.086,SEA,PAINT,10)
            vertical(m,x,q*.142,3.24,3.516,.121,BRASS,METAL,10)
            m.line((x,3.307,q*.142),(x-1.865*s,y(x-1.865*s),q*.142),.06,SEA,PAINT,7)
            m.line((x-1.29*s,y(x-1.29*s)-.445,q*.142),(x-.792*s,y(x-.792*s),q*.142),.038,BRASS,METAL,6)
        vertical(m,x,0,4.382,5.282,.079,BRASS,METAL,10)
        m.lathe((x,5.372,0),[(-.213,.11),(-.097,.21),(.059,.222),(.167,.157),(.213,.065)],CREAM,LAMP,12,UP)
        m.line((x,3.221,-.252),(x,4.511,.118),.055,BRASS,METAL,6)
    for i in range(3):
        h=.557 if i==2 else 0
        z=0 if i==2 else (-.142 if i==0 else .142)
        path=[(x,y(x)+h,z) for x in (reach*j/44-span for j in range(45))]
        m.pipe(path,.097 if i==2 else .081,MARINE,PAINT,8)
        if i==2 or i==1:
            m.pipe([(a,b,c+.085) for a,b,c in path],.029,HONEY,STRIP,6)
    brace=[]
    for j in range(45):
        x=reach*j/44-span
        h=.557 if j%2==0 else 0
        brace.append((x,y(x)+h,.0 if h else .142))
        if j%2==0:
            m.line((x,y(x),-.142),(x,y(x)+.557,0),.041,SEA,PAINT,6)
            m.pin((x,y(x)+.547,.111),.068,.117,CREAM,LAMP,7)
        else:m.line((x,y(x),-.142),(x,y(x),.142),.042,SEA,PAINT,6)
    m.pipe(brace,.039,SEA,PAINT,7)
    # Cast letters follow the curvature. Two materials keep the bulb face
    # visible at night while the dark cast edge is readable against the sun.
    for depth,z,col,sh in [(.116,0,MARINE,PAINT),(.022,.132,CREAM,STRIP)]:
        start=len(m.mesh.verts)
        nameplate(m,'SOUTH PIER',(0,1.502,z),1.739,14.088,col,sh,depth,1.119)
        m.mesh.verts.ensure_lookup_table()
        for i in range(start,len(m.mesh.verts)):
            v=m.mesh.verts[i]
            v.co.z+=y(v.co.x)
    return m.commit(False)


def deck_models():
    return [part for k in range(5) for part in (decking(k),decking(k,True),fasteners(k))]+[apron(),stringers(),tyre(),
            ladder(),bunting(),compass(),lookout(),arch(),inlay()]
