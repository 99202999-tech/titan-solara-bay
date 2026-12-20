"""TITAN • Solara Bay 1989. VISTA, the Flying Marlin.

Blender 5.3.1. From the project root:
blender -b --factory-startup --threads 1 --python-exit-code 1 -P tools/blender/vista.py

Local metres, X right, Y up, Z facing the avenue. All curves, fins, cast
lettering and scallops are constructed here from original profiles. The GLB
contains one instance of each part. A second assembly in the native Blender
file shows how they fit the existing two street elevations.
"""
from pathlib import Path
import sys
from math import cos, sin, tau, pi, sqrt, atan2
sys.path.insert(0,str(Path(__file__).parent))
from atelier import Part, reset, export, vec, bmesh, Vector, finish, bpy, ROOT

SIDES=(-1,1)
UP=(0,1,0)
BRASS='d89e53'
HONEY='fec573'
GILT='ffe9ab'
CHAMPAGNE='ffe1ae'
BRONZE='97522c'
COPPER='b56a3e'
VERDIGRIS='326a6c'
MOSS='17404b'
PETROL='08767a'
TEAL='0d9c99'
BLUE='1e6381'
INK='10263b'
NIGHT='0e1e2a'
BLACK='11121a'
IVORY='f4e3bf'
SALMON='e96d4d'
APRICOT='ff9749'
CREAM='ffdea2'
AQUA='6bead9'
PAINT,METAL,GLASS,GLOW,LAMP,FABRIC,GLOSS,STRIP=1,2,3,4,5,11,13,32


def polygon(m,vertices,color,shader=0):
    mat=finish(color,shader)
    if mat not in m.mats:m.mats.append(mat)
    index=m.mats.index(mat)
    m.mesh.faces.new(vertices).material_index=index


def grid(m,points,color,shader=0,wrap=False,caps=False,palette=None):
    """Skin a family of bent profiles. All neighbours share edge vertices."""
    r=[[m.mesh.verts.new(vec(p)) for p in path] for path in points]
    for j,(a,b) in enumerate(zip(r,r[1:])):
        for i in range(len(a) if wrap else len(a)-1):
            k=(i+1)%len(a)
            col,mat=palette(j,i) if palette else (color,shader)
            polygon(m,(a[i],a[k],b[k],b[i]),col,mat)
    if caps:
        polygon(m,list(reversed(r[0])),color,shader)
        polygon(m,r[-1],color,shader)


def curve(a,b,c,d,n):
    return [tuple((1-t)**3*x+3*t*(1-t)**2*y+3*t*t*(1-t)*z+t**3*w
             for x,y,z,w in zip(a,b,c,d)) for t in (j/n for j in range(n+1))]


def rounded(w,h,r,n=5):
    out=[]
    for i,(dx,dy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for j in range(n+1):
            q=(i+j/n)*pi*.5
            out.append((dx*(w*.5-r)+r*cos(q),dy*(h*.5-r)+r*sin(q)))
    return out


def casting(m,p,w,h,r,profile,color,shader=METAL,steps=4,cap=False):
    """Turned castings with a separate oxidised return and polished lip."""
    x,y,z=p
    edges=[[(x+a,y+b,z+t) for a,b in rounded(w-2*d,h-2*d,r-d,steps)]
           for t,d in profile]
    grid(m,edges,color,shader,True,cap)


def elliptical(m,p,axes,color,shader=METAL,n=12,lat=7):
    x,y,z=p;rx,ry,rz=axes
    paths=[]
    for k in range(lat+1):
        a=-pi*.497+.994*pi*k/lat
        paths.append([(x+rx*cos(a)*cos(q),y+ry*cos(a)*sin(q),z+rz*sin(a)) for q in (tau*i/n for i in range(n))])
    grid(m,paths,color,shader,True,True)


def ridge(m,pts,r,col=BRASS,material=METAL,n=5):
    m.pipe(pts,r,col,material,n)


def swept(m,profile,radius,color,shader=METAL,n=12):
    """Sections normal to a curved centreline, with a round end cap."""
    rings=[]
    for i,(x,y,z) in enumerate(profile):
        a=profile[max(0,i-1)];b=profile[min(len(profile)-1,i+1)]
        q=atan2(b[1]-a[1],b[0]-a[0])
        r=radius[i]
        rings.append([(x-r*sin(q)*cos(t),y+r*cos(q)*cos(t),z+r*sin(t)) for t in (tau*j/n for j in range(n))])
    grid(m,rings,color,shader,True,True)


def bevel_wave(m,path,z,height,projection,top,bottom):
    for k,col in enumerate((top,bottom)):
        a=[(x,y-height*k/2,z+projection*(k==0)) for x,y,_ in path]
        b=[(x,y-height*(k+1)/2,z+projection*(k==1)) for x,y,_ in path]
        grid(m,[a,b],col,METAL)


def marlin(m,mini):
    # The mantle and belly are lofted through an asymmetric spine. Pectoral
    # fins pitch out of the relief, and their cast ribs fan back to the tail.
    rows=[
      (-1.428,-.297,.113,.048,.041),(-1.322,-.284,.124,.084,.057),
      (-1.079,-.228,.158,.121,.092),(-.873,-.157,.179,.17,.134),
      (-.598,-.042,.196,.249,.193),(-.311,.092,.203,.317,.231),
      (-.098,.193,.206,.344,.252),(.207,.304,.186,.367,.258),
      (.404,.371,.159,.355,.235),(.618,.431,.129,.288,.192),
      (.818,.485,.104,.211,.144),(.995,.548,.074,.132,.096),
      (1.147,.618,.04,.078,.054),(1.286,.678,.034,.052,.044),
      (1.677,.872,.017,.031,.027),(2.167,1.153,-.014,.009,.008)]
    n=8 if mini else 16
    rings=[]
    def point(i,q):
        x,y,z,h,d=rows[i]
        a=rows[max(0,i-1)];b=rows[min(len(rows)-1,i+1)]
        turn=atan2(b[1]-a[1],b[0]-a[0])
        return (x-sin(turn)*cos(q)*h,
                y+cos(turn)*cos(q)*h,z+d*sin(q))
    for j in range(len(rows)):
        rings.append([point(j,tau*i/n) for i in range(n)])
    def color(j,i):
        if j>=12:return (HONEY if i<n*.5 else BRASS,METAL)
        k=abs(2*(i+.5)/n-1)
        if k>.747:return (INK,PAINT)
        if k>.628:return (BLUE,PAINT)
        if k>.491:return (TEAL,PAINT)
        if k>.36:return (HONEY,METAL)
        if k>.2:return (IVORY,METAL)
        return (COPPER,METAL)
    grid(m,rings,COPPER,METAL,True,True,color)
    if not mini:
        ridge(m,[point(j,pi*.49) for j in range(1,13)],.014,GILT,METAL)
        # Golden flanks, turquoise side bars and two chased lines at the gills.
        for j in range(3,9):
            pt=[point(j,t) for t in (.39,.737,1.073,1.33)]
            ridge(m,[(x-.068*(i/3)**2,y,z+.004) for i,(x,y,z) in enumerate(pt)],.016,IVORY,METAL)
        for h in (.0,.071):
            p=curve((.577+h,.661,.27),(.349+h,.428,.431),(.449+h,.167,.361),(.737+h,.172,.181),7)
            ridge(m,p,.022,BRASS,METAL)
        ridge(m,curve((.787,.439,.249),(1.024,.454,.186),(1.143,.493,.115),(1.392,.681,.083),6),.016,NIGHT,GLOSS)
        ridge(m,curve((.831,.427,.233),(1.015,.427,.124),(1.199,.487,.061),(1.472,.709,.054),6),.02,HONEY)
    if mini:
        m.pin((.782,.561,.244),.071,.066,BLACK,GLOSS,8)
    else:
        m.lathe((.776,.55,.227),[(-.013,.079),(.023,.096),(.041,.094),(.056,.076)],BRASS,METAL,16)
        elliptical(m,(.776,.55,.282),(.071,.067,.033),NIGHT,GLASS,12,4)
        m.pin((.799,.567,.312),.021,.009,GILT,LAMP,8)
    fin(m,[
       (-1.131,-.167,.116),(-.953,-.028,.137),(-.776,.114,.166),(-.515,.234,.163),
       (-.316,.381,.139),(-.186,.547,.152),(-.069,.744,.142),(.018,.956,.12),(.068,1.175,.113),(.105,1.325,.124),
       (.135,1.262,.12),(.215,1.158,.127),(.267,1.039,.128),(.341,.866,.119),(.492,.642,.126)],
       (-.04,.261,.181),mini,False)
    # The forked caudal fin curls around the left edge of the sun dial.
    fin(m,[(-1.172,-.192,.118),(-1.404,.014,.134),(-1.726,.307,.141),
           (-2.048,.469,.188),(-1.782,.104,.171),(-1.598,-.259,.139),
           (-1.595,-.393,.116),(-1.874,-.767,.089),(-2.141,-.98,.067),
           (-1.808,-.863,.048),(-1.555,-.676,.074),(-1.332,-.411,.071),
           (-1.188,-.327,.091)],(-1.467,-.288,.131),mini,True)
    # Far pectoral, anal and nearer sickle-shaped pectoral.
    fin(m,[(.334,.287,.096),(.307,.033,-.049),(.382,-.217,-.123),(.566,-.459,-.237),
           (.344,-.379,-.166),(.202,-.197,-.064),(.132,.076,.087)],(.226,.099,-.063),mini,False)
    fin(m,[(-.61,-.181,.144),(-.812,-.376,.119),(-1.153,-.464,.109),(-1.013,-.27,.094)],(-.842,-.253,.125),mini,False)
    fin(m,[(.564,.374,.327),(.294,.299,.448),(.001,.12,.527),(-.316,-.159,.563),
           (-.54,-.284,.587),(-.822,-.399,.599),(-.55,-.394,.605),(-.249,-.381,.566),
           (.081,-.218,.541),(.367,.011,.451),(.53,.194,.364)],
        (.31,.18,.466),mini,True)


def fin(m,outline,anchor,mini,raised):
    # Deliberately model both sides and the burnished rim of a cast fin.
    a=Vector(anchor)
    thickness=.042 if raised else .026
    width=.084 if raised else .048
    rims=[]
    for s in SIDES:
        rim=[(x,y,z+s*thickness*.5) for x,y,z in outline]
        verts=[m.mesh.verts.new(vec(p)) for p in rim]
        center=m.mesh.verts.new(vec((a.x,a.y,a.z+s*width)))
        for j,v in enumerate(verts):
            vertices=[v,verts[(j+1)%len(verts)],center]
            if s<0:vertices.reverse()
            col=BLUE if j%2 else PETROL
            polygon(m,vertices,col,PAINT)
        rims.append(verts)
    l,r=rims
    for j,v in enumerate(l):
        k=(j+1)%len(l)
        polygon(m,(v,l[k],r[k],r[j]),COPPER,METAL)
    if not mini:
        ridge(m,[(x,y,z+.021) for x,y,z in outline],.018,HONEY,METAL)
        for x,y,z in outline[1:-1:2]:
            if (Vector((x,y,z))-a).length>.229:
                m.line((a.x,a.y,a.z+width),(x,y,z+.018),.009,BRASS,METAL,5)


def crest(mini=False):
    m=Part('vistaSeal' if mini else 'vistaMarlin')
    n=21 if mini else 44
    m.lathe((0,0,0),[(-.592,.712),(-.376,.774),(-.348,1.161),(-.295,1.379),
                     (-.196,1.439),(-.113,1.396)],BRONZE,METAL,n)
    m.lathe((0,0,0),[(-.135,1.352),(-.087,1.322),(-.064,1.286)],SALMON,STRIP,n)
    m.lathe((0,0,0),[(-.067,.804),(-.044,.761),(-.02,.669)],APRICOT,STRIP,n)
    # Eight fluted leaves make the sun resemble a fan shell when seen at sea.
    for i in range(8):
        def p(k,r,z):
            a=pi*(.018+.964*(i+k)/8)
            return (r*cos(a),r*sin(a),z)
        rows=[[p(.025,.775,-.057),p(.5,.778,-.032),p(.975,.775,-.057)],
              [p(.025,1.221,-.066),p(.5,1.267,-.008),p(.975,1.221,-.066)]]
        grid(m,rows,HONEY,STRIP)
        if not mini:
            m.line(p(.023,.757,-.051),p(.023,1.274,-.038),.015,GILT,METAL,5)
    if not mini:
        for r,z,t,col in [(1.406,-.168,.041,BRASS),(1.313,-.064,.023,GILT)]:
            p=[(r*cos(tau*j/n),r*sin(tau*j/n),z) for j in range(n)]
            ridge(m,p+p[:1],t,col,METAL,6)
    for i in range(3):
        q=2.172-i*.429
        path=[(q*(j/24-.5)*1.683,-.601-.251*i+.112*sin(j*pi/7)+.032*sin(.51*j+.37),.147-.091*i) for j in range(25)]
        bevel_wave(m,path,.104-i*.064,.137,.063,[AQUA,TEAL,IVORY][i],[PETROL,BLUE,BRASS][i])
        if not mini:
            ridge(m,[(x,y,.179-.064*i) for x,y,z in path],.02,[AQUA,IVORY,HONEY][i],LAMP)
    marlin(m,mini)
    return m.commit()


def blade():
    # The light channels keep the original five letters at the same height.
    # A shallow enamel armature, flanked by polished runners, covers the old
    # flat strokes. From a distance their silhouette is still legible.
    m=Part('vistaSpine')
    casting(m,(0,9.653,1.016),3.181,18.539,.304,
            [(0,.061),(.156,0),(.214,.046)],BRONZE,METAL,5,True)
    casting(m,(0,9.653,1.224),3.074,18.435,.225,
            [(0,0),(.044,.018),(.081,.055)],'0b5861',PAINT,5,True)
    cast_letters(m,'VISTA',True)
    for s in SIDES:
        m.box((s*2.251,10.03,.754),(.462,19.112,.206),BRONZE,METAL,.031,1)
        m.box((s*2.273,10.077,.873),(.327,18.994,.076),MOSS,PAINT)
        for u,w in [(1.957,.082),(2.066,.093),(2.536,.113)]:
            z=1.076 if u<2 else .974
            m.box((s*u,10.059,z),(w,19.433,.09),BRASS,METAL)
        for j in range(6):
            y=.914+j*3.113
            m.box((s*2.27,y+1.384,.95),(.132,2.793,.086),APRICOT,STRIP,.034,1)
            m.box((s*2.27,y-.092,.979),(.407,.143,.163),HONEY,METAL)
            if j:
                m.pin((s*2.27,y-.095,1.08),.068,.068,IVORY,LAMP,7)
        for j in range(3):
            y=19.181-j*.481;length=3.878-j*.696
            shape=curve((2.161,y),(2.856,y-.033),(4.451-j*.421,y-.14),(2.161+length,y+.292),9)
            path=[(s*x,q,0) for x,q in shape]
            bevel_wave(m,path,.823,.317,.114,HONEY,BRONZE)
            ridge(m,[(x,q-.156,.949) for x,q,_ in path],.042,AQUA,LAMP,6)
        for j in range(2):
            u=(.483+j*.359)
            path=curve((s*u,19.273,1.112),(s*(u+.48),19.423,1.351),
                      (s*(u+1.98),19.948,1.199),(s*(u+2.878),21.301,1.004),15)
            swept(m,path,[.139-.119*(j/15)**2 for j in range(16)],BRASS,METAL,8)
            ridge(m,[(x,y,z+.101-.068*(k/15)**2) for k,(x,y,z) in enumerate(path)],.026,
                       AQUA if j==0 else HONEY,LAMP,6)
            if j:
                grid(m,[base,path],TEAL,PAINT)
            base=path
    return m.commit()


def scallop(m,p,r,n=9):
    x,y,z=p
    def q(t,a,h):
        angle=pi*(.139+.722*t)
        return x+r*cos(angle)*a,y+r*sin(angle)*a,z+r*h
    for j in range(n):
        bank=[q((j+k)/n,.083,-.065) for k in (0,.5,1)]
        fan=[q((j+k)/n,1+.046*sin(k*pi),.11*sin(k*pi)) for k in (0,.5,1)]
        grid(m,[bank,fan],HONEY if j%2 else BRASS,METAL)
    elliptical(m,(x,y+.089*r,z),(.181*r,.136*r,.09*r),IVORY,LAMP,8,4)


def board():
    m=Part('vistaMarquee')
    casting(m,(0,4.104,1.758),7.566,1.809,.346,
       [(0,.072),(.196,0),(.272,.036),(.282,.091)],BRONZE,METAL,5,True)
    casting(m,(0,4.104,1.994),7.427,1.668,.271,
       [(0,.033),(.077,0),(.12,.031),(.129,.063)],HONEY,METAL,5,True)
    casting(m,(0,4.104,2.116),7.298,1.544,.208,
       [(0,0),(.045,.044),(.057,.092)],MOSS,PAINT,5,True)
    casting(m,(0,4.104,2.184),7.106,1.343,.12,[(0,.0),(.022,.027)],BRASS,METAL,4)
    for s in SIDES:
        x=2.965*s
        scallop(m,(x,3.874,2.191),.492)
        for j in range(3):
            u=3.041-j*.117
            m.box((x,3.752-.066*j,2.2),(.765-.17*j,.035,.057),AQUA,LAMP)
        # Reeded brass returns close the sides of the old metal sign box.
        m.box((s*3.721,4.104,1.177),(.107,1.579,1.357),BRONZE,METAL,.052,1)
        m.box((s*3.773,4.104,1.189),(.087,1.473,1.268),MOSS,PAINT,.032,2)
        for t in (.662,1.765):
            m.line((s*3.824,3.456,t),(s*3.824,4.739,t),.039,HONEY,METAL,7)
        for j in range(5):
            y=3.588+j*.261
            strip=curve((s*3.819,y,.688),(s*3.84,y+.056,.97),
                        (s*3.847,y+.044,1.464),(s*3.829,y+.002,1.746),5)
            ridge(m,strip,.051,BRASS,METAL,6)
            if j==2:
                ridge(m,[(a+s*.052,b,c) for a,b,c in strip],.028,AQUA,LAMP,6)
        # Small shoulder vents echo the stepped tower fins.
        for j in range(3):
            length=1.782-.339*j
            y=4.552-j*.321
            path=curve((3.639,y),(4.144,y-.03),(4.54,y-.083),(3.639+length,y+.188),8)
            bevel_wave(m,[(s*a,b,0) for a,b in path],.68,.176,.064,BRASS,COPPER)
            ridge(m,[(s*a,b-.078,.754) for a,b in path],.025,AQUA,STRIP,5)
        for h in (3.434,4.767):
            m.pin((3.481*s,h,2.171),.041,.051,BRONZE,METAL,9)
            m.pin((3.481*s,h,2.212),.029,.035,GILT,LAMP,7)
        m.line((s*.919,4.956,1.935),(s*.307,5.542,1.944),.049,BRASS,METAL,7)
    return m.commit()


def cast_letters(m,label,vertical=False):
    # Cast channel letters. Tubular opal glass sits over the brass face.
    s_top=curve((.325,.265),(.25,.621),(-.377,.601),(-.345,.259),7)
    s_middle=curve((-.345,.259),(-.323,-.071),(.344,.126),(.344,-.229),9)
    s_bottom=curve((.344,-.229),(.369,-.543),(-.243,-.609),(-.357,-.243),8)
    oval=[(.387*cos(tau*j/24),.495*sin(tau*j/24)) for j in range(25)]
    paths={
       'V':[[(-.381,.489),(0,-.478),(.383,.489)]],
       'I':[[(0,-.489),(0,.489)],[(-.208,.489),(.208,.489)],[(-.208,-.489),(.208,-.489)]],
       'S':[s_top+s_middle[1:]+s_bottom[1:]],
       'T':[[(0,-.495),(0,.479)],[(-.366,.49),(.366,.49)]],
       'A':[[(-.393,-.483),(0,.492),(.392,-.483)],[(-.248,-.174),(.251,-.174)]],
       'H':[[(-.329,-.487),(-.329,.485)],[(.326,-.487),(.326,.485)],[(-.323,.017),(.33,.017)]],
       'O':[oval],
       'E':[[(.326,.483),(-.304,.483),(-.303,-.478),(.32,-.478)],[(-.303,.029),(.177,.029)]],
       'L':[[(-.279,.493),(-.279,-.482),(.319,-.482)]]}
    for i,k in enumerate(label):
        x=(i-2)*1.002
        for line in paths[k]:
            if k in 'VA' and len(line)==3:
                # Small mitre at the vertex keeps the hot glass continuous.
                p,q,r=line
                close=lambda end:tuple(.914*a+.086*b for a,b in zip(q,end))
                line=[p,close(p),q,close(r),r]
            if vertical:
                y=9.659+(2-i)*3.613
                line=[(u*2.554,y+v*2.677) for u,v in line]
                ridge(m,[(u,v,1.471) for u,v in line],.244,BRASS,METAL,9)
                ridge(m,[(u,v,1.64) for u,v in line],.171,CREAM,STRIP,8)
            else:
                line=[(u+x,v+4.109) for u,v in line]
                ridge(m,[(u,v,2.229) for u,v in line],.085,BRASS,METAL,8)
                ridge(m,[(u,v,2.293) for u,v in line],.057,CREAM,STRIP,8)


def lettering(label):
    m=Part('vistaLetters' if label=='VISTA' else 'vistaHotel')
    cast_letters(m,label)
    return m.commit()


def canopy():
    # A scalloped shell canopy fixes under the existing ledge. Each copper
    # cassette bellies down and fans outward along a changing elliptic arc.
    m=Part('vistaShell')
    count=14
    def p(i,v,k=0):
        q=pi*(i/count-.5)
        x=sin(q)*(3.186+v*.987)
        z=1.808+v*(.34+1.284*cos(q))+.048*k*v
        y=3.102-.066*v-.047*v*v-.087*k*sin(pi*v)
        return x,y,z
    for j in range(count):
        rows=[[p(j+k,v,sin(k*pi)) for k in (0,.5,1)] for v in (0,.116,.281,.52,.79,1)]
        grid(m,rows,[PETROL,VERDIGRIS][j%2],PAINT)
        edge=[]
        for k in (0,.25,.5,.75,1):
            t=sin(k*pi)
            a,b,c=p(j+k,1,t)
            edge.append([(a,b,c),(a,b-.055,c+.036),(a,b-.139-.041*t,c+.031)])
        grid(m,edge,BRASS,METAL)
        x,y,z=p(j+.5,.804,1)
        m.pin((x,y-.021,z),.086,.027,BRONZE,METAL,9,UP)
        m.lathe((x,y-.065,z),[(-.013,.044),(.014,.069),(.039,.071)],CHAMPAGNE,LAMP,8,UP)
    for j in range(count+1):
        a,b,c=p(j,0);d,e,f=p(j,1)
        m.line((a,b-.021,c),(d,e-.026,f),.036,BRASS,METAL,6)
    edge=[p(j,1) for j in range(count+1)]
    for h,z,t,col,mat in [(.014,-.023,.053,COPPER,METAL),(-.081,.038,.024,AQUA,LAMP),
                           (-.151,.022,.038,HONEY,METAL)]:
        ridge(m,[(x,y+h,a+z) for x,y,a in edge],t,col,mat,6)
    # Bronze brace under each of the two outer ribs.
    for s in SIDES:
        m.line((s*3.735,3.051,.42),(s*3.991,2.964,2.423),.047,COPPER,METAL,6)
    return m.commit()


def sconce():
    # Parts below head height stay on the existing pilaster. The two angled
    # supports and the glowing lamp project only above the pedestrian path.
    m=Part('vistaLantern')
    m.box((0,2.642,.317),(.328,.891,.088),BRONZE,METAL,.026,1)
    m.box((0,2.636,.383),(.271,.73,.079),MOSS,PAINT,.028,2)
    for y in (2.31,2.918):
        m.box((0,y,.518),(.131,.104,.379),BRASS,METAL,.029,1)
    m.lathe((0,2.576,.698),[(-.445,.061),(-.387,.101),(-.351,.18),(-.273,.186),
              (-.244,.143),(.274,.166),(.305,.218),(.349,.197),(.434,.071)],
               COPPER,METAL,10,UP)
    m.lathe((0,2.576,.698),[(-.251,.163),(-.131,.176),(.215,.201),(.277,.171)],IVORY,LAMP,12,UP)
    for i in range(6):
        a=i*tau/6
        m.line((.17*cos(a),2.302,.698+.17*sin(a)),(.202*cos(a),2.843,.698+.202*sin(a)),.013,BRASS,METAL,5)
    for dy,h,r in [(-.349,.029,.191),(-.258,.032,.18),(.276,.031,.213),(.346,.026,.213)]:
        m.pin((0,2.576+dy,.698),r,h,HONEY,METAL,10,UP)
    elliptical(m,(0,2.104,.698),(.079,.067,.079),BRASS,METAL,8,4)
    for dx in SIDES:
        x=dx*.171
        ridge(m,curve((x,2.76,.471),(x,2.87,.91),(x,3.082,1.391),(x,3.029,1.798),9),.041,BRONZE,METAL)
        ridge(m,curve((x,2.986,.317),(x,3.139,1.332),(x,3.029,1.938),(x,3.008,2.459),10),.037,HONEY,METAL)
        for z in (1.786,2.411):
            m.pin((x,3.073,z),.059,.116,BRONZE,METAL,8,UP)
            m.pin((x,3.089,z),.081,.047,BRASS,METAL,8,UP)
        m.box((x,1.389,.293),(.047,1.667,.062),BRASS,METAL,.012,1)
    for j in range(3):
        m.box((0,1.952+j*.078,.271),(.344-.069*j,.043,.089),BRASS,METAL)
    return m.commit()


def awning():
    # Tensioned fabric between two swept arms, a stitched valance and
    # scalloped textile return. Ocean green, faded ivory and amber piping.
    m=Part('vistaAwning')
    n=11
    def point(j,t):
        x=(j/n-.5)*(3.891+.181*t)
        y=4.879-.757*t**1.762-.048*(sin(j*pi)**2)*sin(t*pi)
        z=.31+1.178*sin(1.448*t)
        return (x,y,z)
    for j in range(n):
        c=TEAL if j%2==0 else IVORY
        if j==n//2:c=SALMON
        k=[j,j+.5,j+1]
        rows=[[point(i,t) for i in k] for t in (0,.144,.307,.482,.68,.899,1)]
        grid(m,rows,c,FABRIC)
        l,y,z=point(j,1)
        r,_,_=point(j+1,1)
        f=[(l+(r-l)*t,y,z+.016) for t in (0,.114,.271,.5,.729,.886,1)]
        g=[(a,b-.132-.137*sin(pi*(a-l)/(r-l)),z+.042) for a,b,_ in f]
        grid(m,[f,g],c,FABRIC)
        ridge(m,g,.012,HONEY,FABRIC,4)
    for j in (0,n):
        pts=[point(j,t) for t in (0,.14,.31,.52,.74,.92,1)]
        ridge(m,pts,.033,BRASS,METAL,6)
        x,y,z=pts[-1]
        m.line((x,y,z),(x,3.739,.257),.033,BRONZE,METAL,6)
        m.pin((x,3.742,.267),.079,.047,HONEY,METAL,8)
    m.line(point(0,0),point(n,0),.061,BRASS,METAL,7)
    m.line(point(0,1),point(n,1),.033,COPPER,METAL,6)
    return m.commit()


def portal():
    # The embossed transom sits entirely on the two private vestibules.
    # Keep every latch, escutcheon and hinge inside the existing reveal.
    m=Part('vistaPortal')
    casting(m,(0,1.49,.167),3.484,2.862,.276,
            [(0,0),(.073,.017),(.142,.046),(.151,.09)],BRONZE,METAL,6)
    casting(m,(0,1.49,.301),3.306,2.679,.189,
            [(0,.007),(.022,.038)],BRASS,METAL,5)
    for s in SIDES:
        x=1.682*s
        for y in (.491,1.453,2.458):
            m.pin((x,y,.287),.047,.204,COPPER,METAL,8,UP)
            m.pin((x,y,.287),.049,.084,HONEY,METAL,8,UP)
        # A reeded side plate and a porcelain doorbell above the thumb-turn.
        u=1.874*s
        m.box((u,1.519,.253),(.239,.812,.062),NIGHT,PAINT,.026,2)
        for t in SIDES:
            m.box((u+t*.097,1.521,.296),(.021,.752,.032),HONEY,METAL)
        for j in range(3):
            m.box((u,1.217+j*.047,.294),(.153,.021,.022),BRASS,METAL)
        m.pin((u,1.495,.289),.071,.035,HONEY,METAL,12)
        m.pin((u,1.495,.314),.052,.019,IVORY,GLOSS,12)
        m.box((u,1.752,.298),(.137,.202,.019),CHAMPAGNE,LAMP,.009,1)
        # The lower kick plate is separate for each leaf.
        m.box((s*.832,.302,.288),(1.398,.116,.039),COPPER,METAL,.017,1)
        m.box((s*.832,.304,.309),(1.308,.061,.019),HONEY,METAL,.009,1)
        for t in SIDES:
            m.pin((s*.832+t*.594,.302,.326),.013,.009,NIGHT,METAL,7)
        m.pin((s*.22,.719,.264),.052,.037,BRASS,METAL,10)
        m.box((s*.22,.719,.286),(.016,.043,.012),NIGHT)
        # Stained fanlight split by hand-bent brass reeds.
        for j in range(4):
            path=curve((.115*s,2.237,.316),(.483*s,2.279,.316),
                       ((.573+j*.262)*s,2.194,.305),((.457+j*.308)*s,2.719,.305),6)
            ridge(m,path,.014,HONEY,METAL,5)
    m.pin((0,2.467,.306),.211,.047,BRASS,METAL,20)
    m.pin((0,2.467,.331),.181,.037,MOSS,PAINT,20)
    scallop(m,(0,2.402,.359),.154,7)
    return m.commit()


def blade_sign():
    # This two-faced sign is a perpendicular bracket from the arch spring.
    m=Part('vistaPennant')
    m.box((-.307,4.114,0),(.106,.947,.34),MOSS,PAINT,.045,2)
    m.box((-1.543,4.598,0),(2.522,.089,.092),BRASS,METAL,.032,2)
    for s in SIDES:
        ridge(m,curve((-.325,3.823,s*.089),(-.987,3.882,s*.092),
                      (-.868,4.647,s*.083),(-1.874,4.609,s*.064),12),
              .037,BRONZE,METAL,6)
    x=-1.887;y=3.586
    for s in SIDES:
        m.line((x+s*.381,4.613,0),(x+s*.381,4.227,0),.026,BRASS,METAL)
    profile=[(-.113,.763),(-.086,.822),(.086,.822),(.113,.763)]
    m.lathe((x,y,0),profile,BRASS,METAL,24)
    m.pin((x,y,0),.743,.257,MOSS,PAINT,24)
    for s in SIDES:
        a=[(x+.686*cos(q),y+.686*sin(q),s*.137) for q in (i*tau/24 for i in range(25))]
        ridge(m,a,.026,HONEY,LAMP,5)
        for t in SIDES:
            m.line((x+t*.427,y+.399,s*.158),(x,y-.523,s*.158),.062,BRASS,METAL,7)
            m.line((x+t*.427,y+.399,s*.206),(x,y-.523,s*.206),.03,CHAMPAGNE,STRIP,6)
        m.pin((x,y+.249,s*.167),.153,.047,SALMON,STRIP,14)
        for j in range(2):
            m.line((x-.187+j*.061,y+.093-j*.083,s*.189),
                   (x+.187-j*.061,y+.093-j*.083,s*.189),.023,AQUA,LAMP,6)
    return m.commit()


def model():
    reset()
    return [crest(),crest(True),blade(),board(),lettering('HOTEL'),lettering('VISTA'),
            canopy(),sconce(),awning(),blade_sign(),portal()]


def assembly_guide(step,count):
    # A lightweight fitting template for the workshop. The actual walls and
    # windows in TITAN continue to be generated by the city and its workers.
    m=Part('Workshop • pier spacing')
    m.box((0,3.187,.956),(8.684,.184,2.117),PETROL,PAINT,.089,2)
    m.box((0,4.104,.868),(7.318,1.622,1.749),INK)
    for s in SIDES:
        m.box((.797*s,1.429,.163),(1.552,2.721,.173),INK,GLASS,.046,2)
        m.box((.797*s,2.186,.261),(1.552,.064,.043),BRASS,METAL)
        m.box((.797*s,.424,.255),(1.511,.342,.031),BRONZE,METAL)
        m.pin((.214*s,1.127,.313),.031,.578,HONEY,METAL,8,UP)
    m.box((0,.241,.001),(step*count,.441,.19),COPPER)
    for i in range(count+1):
        x=(i-count*.5)*step
        m.box((x,2.456,.061),(.431,4.989,.281),IVORY,0,.043,2)
        m.box((x,2.762,.088),(.579,.241,.329),PETROL)
        m.box((x,.28,.112),(.569,.464,.297),COPPER)
        if i<count:
            points=[]
            for j in range(12):
                a=j*pi/11
                u=x+step*.5-(step-.431)*.5*cos(a)
                points.append([(u,2.938+1.689*sin(a),.037),(u,4.986,.037)])
            grid(m,points,IVORY)
    return m.commit()


def atelier(objects):
    """Editable native workfile with linked instances on both VISTA elevations.
    The simple cyan backing, lamps and camera are for inspecting the joinery
    in Blender only. Export runs first so none of these enter the game.
    """
    scene=bpy.context.scene
    bpy.context.preferences.filepaths.save_version=0
    scene.unit_settings.system='METRIC'
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.render.resolution_x=1920
    scene.render.resolution_y=1080
    scene.render.resolution_percentage=100
    scene['Project']='TITAN • VISTA Hotel • Solara, 1989'
    scene['Workshop']='Matching entries on the paseo and arrival court. Game X east, Y up, Z south.'
    def collection(name):
        c=bpy.data.collections.new(name)
        scene.collection.children.link(c)
        return c
    library=collection('01 • Master castings • GLB')
    front=collection('02 • Paseo entrance')
    side=collection('03 • Arrival entrance')
    plate=collection('04 • VISTA crown')
    display=collection('05 • Workshop backing and cameras • excluded from GLB')
    assets={o.name:o for o in objects}
    for obj in objects:
        obj.select_set(False)
        for c in obj.users_collection:c.objects.unlink(obj)
        library.objects.link(obj)
    library.hide_viewport=True
    library.hide_render=True
    for name in assets:
        assets[name]['Instance family']=name
    def link(name,where,p=(0,0,0),yaw=0,s=1):
        obj=assets[name].copy()
        where.objects.link(obj)
        obj.location=vec(p)
        obj.rotation_euler.z=yaw
        obj.scale=(s,s,s)
        return obj
    w,d,h=25.436063,34.529717,24.776359
    for turn,col,length in [(0,front,(w-2.15)/5),(pi*.5,side,(d-2.12)/7)]:
        obj=assembly_guide(length,7 if turn else 5)
        for group in obj.users_collection:group.objects.unlink(obj)
        display.objects.link(obj)
        obj.location=vec((w*.5,0,0) if turn else (0,0,d*.5))
        obj.rotation_euler.z=turn
        def mount(name,x=0,y=0,z=0,s=1,angle=0):
            p=(w*.5+z,y,-x) if turn else (x,y,d*.5+z)
            return link(name,col,p,turn+angle,s)
        mount('vistaMarquee')
        mount('vistaHotel' if turn else 'vistaLetters')
        mount('vistaShell')
        mount('vistaPortal')
        mount('vistaSeal',0,5.483,2.117,.351)
        mount('vistaPennant',length*1.5*(-1 if turn else 1),angle=pi*.5)
        for a in SIDES:
            mount('vistaLantern',length*.5*a)
            mount('vistaAwning',length*2*a)
    link('vistaSpine',plate,(w*.5,5.16,0),pi*.5)
    link('vistaMarlin',plate,(w*.5+1.692,h+.873,0),pi*.5)
    backing=Part('Workshop • assembly jig')
    backing.box((0,2.472,0),(w,4.994,d),MOSS,PAINT,.476,4)
    backing.box((0,5.077,0),(w+.522,.217,d+.522),IVORY,METAL,.103,2)
    backing.box((0,15.011,0),(w-1.157,19.694,d-1.157),'b76858',0,3.257,6)
    backing.box((w*.5+.132,15.514,0),(1.256,21.586,5.281),'e1a775',0,.142,3)
    backing.box((w*.5+.762,15.92,0),(.485,21.487,3.985),PETROL,PAINT,.114,2)
    for k in range(1,6):
        y=5.16+(h-5.16)*k/6
        backing.box((0,y,.121),(w+.369,.316,d+.687),IVORY,0,.142,2)
        backing.box((0,y+.547,.121),(w+.214,.703,d+.499),TEAL,PAINT,.229,3)
    backing.box((0,-.116,0),(w+12,.211,d+12),'c8ac92')
    obj=backing.commit()
    for c in obj.users_collection:c.objects.unlink(obj)
    display.objects.link(obj)
    for name,position,power,size,color in [
        ('Afternoon key',(17,31,37),5400,23,(1,.72,.56)),
        ('Ocean fill',(-12,19,24),3500,17,(.51,.79,1)),
        ('Enamel rim',(42,4,-21),4900,14,(1,.88,.69))]:
        l=bpy.data.lights.new(name,'AREA')
        l.energy=power;l.shape='DISK';l.size=size;l.color=color
        obj=bpy.data.objects.new(name,l);display.objects.link(obj)
        obj.location=vec(position)
        obj.rotation_euler=(vec((9,9.3,9))-obj.location).to_track_quat('-Z','Y').to_euler()
    for material in bpy.data.materials:
        if not material.name.startswith(('T32-','T05-')):continue
        bsdf=material.node_tree.nodes.get('Principled BSDF')
        if not bsdf:continue
        bsdf.inputs['Emission Color'].default_value=material.diffuse_color
        bsdf.inputs['Emission Strength'].default_value=.38 if material.name.startswith('T32-') else .24
    world=bpy.data.worlds.new('Paseo daylight')
    scene.world=world
    world.color=(.239,.293,.402)
    for name,p,t,f in [
      ('Arrival • corner',(42,10,38),(7.7,11.204,6.176),31),
      ('Entry • paseo',(5.26,2.437,28.887),(0,3.396,18.483),33),
      ('The flying marlin',(21.866,26.541,2.064),(14.29,25.69,0),49)]:
        camera=bpy.data.cameras.new(name)
        obj=bpy.data.objects.new(name,camera)
        display.objects.link(obj)
        camera.lens=f
        obj.location=vec(p)
        obj.rotation_euler=(vec(t)-obj.location).to_track_quat('-Z','Y').to_euler()
        if 'Entry' in name:scene.camera=obj
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.region_3d.view_perspective='CAMERA'
                view.shading.color_type='MATERIAL'
                view.overlay.show_overlays=False
    dest=ROOT/'.cache'/'blender'/'vista.blend'
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)


if __name__=='__main__':
    objects=model()
    export('vista.glb',objects)
    atelier(objects)

