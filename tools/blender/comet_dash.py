"""Comet C12 cockpit, an original 1989 sporting binnacle and leather wheel.

Build in Blender 5.3.1 with the project's atelier tools. Workshop dimensions
are millimetres. Axes match TITAN, with +Z toward the driver. The fixed dash
is in car space. The wheel, needle and clock hand use their own pivots.
The full build writes public/models/comet-dash.glb and a posed master at
.cache/blender/comet-dash.blend. To bake an edited master into the GLB,
open that file in background mode and run this script with -- --from-master.
"""
from pathlib import Path
from math import sin, cos, pi, tau, hypot
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from atelier import Part, reset, export, vec, bmesh, bpy
from mathutils import Matrix

# Driver's eye (-395,1009,-55), steering centre (-395,662,-693).
# Both instrument faces seat behind the original needle pivots at Z=-813.
X, EYE, WIDTH = -395, 1009, 974
SPEED, REV, Y, Z = -482, -308, 667, -813
RIM = 163
sides = (-1, 1)
rubber, charcoal, leather, grain, shadow = 0x191b21, 0x32353e, 0x3e4148, 0x484951, 0x0d1118
saddle, tan, cord, stitch = 0x9e5d40, 0xb9784d, 0x61311f, 0xd79c6b
alloy, brushed, nickel, gold = 0xbfb9ad, 0x93999b, 0x5b626b, 0xcb9759
cream, white, ember, amber, mint = 0xf7cb84, 0xe9e3ce, 0xec442e, 0xf09332, 0x53bf95


def mm(p):
    return tuple(i * .001 for i in p)


def span(n, a, b):
    return [a + (b-a)*i/n for i in range(n+1)]


def rounded(x, y, z, w, h, r, n):
    return [(x+sx*(w*.5-r)+r*cos(t), y+sy*(h*.5-r)+r*sin(t), z)
        for k, (sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1)))
        for t in span(n,k*pi*.5,(k+1)*pi*.5)]


class Trim(Part):
    def block(self, x, y, z, w, h, d, colour, shader=10, r=0, a=0, axis=(0,0,1)):
        self.box(mm((x,y,z)), mm((w,h,d)), colour, shader, r*.001, 1, a, axis)

    def turned(self, x, y, z, contour, colour, shader=2, n=40, solid=False):
        self.lathe(mm((x,y,z)), [mm(p) for p in contour], colour, shader, n, caps=solid)

    def rod(self, a, b, radius, colour, shader=10, n=8):
        self.line(mm(a), mm(b), radius*.001, colour, shader, n)

    def polygon(self, pts, colour, shader=10):
        mesh=bmesh.new()
        mesh.faces.new([mesh.verts.new(vec(mm(p))) for p in pts])
        self.include(mesh,(0,0,0),colour,shader)

    def skin(self, rows, colour, shader=10, wrap=False, cap=False, close=False):
        mesh=bmesh.new()
        strips=[[mesh.verts.new(vec(mm(p))) for p in row] for row in rows]
        for a,b in zip(strips,strips[1:]+([strips[0]] if close else [])):
            for i in range(0 if wrap else 1,len(a)):
                mesh.faces.new((a[i-1],a[i],b[i],b[i-1]))
        if cap:
            mesh.faces.new(strips[0][::-1])
            mesh.faces.new(strips[-1])
        self.include(mesh,(0,0,0),colour,shader)

    def frame(self, contour, colour, shader=10, n=3, cap=False):
        self.skin([rounded(*row,n) for row in contour],colour,shader,True,cap)

    def pad(self,x,y,z,w,h,d,r,colour,shader=10,e=1.5,n=3):
        e=min(e,d*.48,r*.76)
        rows=[(x,y,z-d,w,h,r)]
        if e:rows.append((x,y,z-e,w,h,r))
        rows.append((x,y,z,w-2*e,h-2*e,r-e))
        self.frame(rows,colour,shader,n,True)

    def stripe(self,points,width,colour,shader=10):
        # A continuous cut ribbon. Endpoints share their mitre, avoiding
        # overlapping triangles and double-bright strokes around bends.
        loop=points[-1]==points[0]
        if loop:points=points[:-1]
        rows=[]
        for i,(x,y,z) in enumerate(points):
            def normal(a,b):
                u=b[0]-a[0];v=b[1]-a[1]
                mag=max(.00001,hypot(u,v))
                return (-v/mag,u/mag)
            if i or loop:u,v=normal(points[i-1],points[i])
            else:u,v=normal(points[0],points[1])
            if i+1<len(points) or loop:du,dv=normal(points[i],points[(i+1)%len(points)])
            else:du,dv=u,v
            k=width*.5/max(.64,1+u*du+v*dv)
            rows.append([(x+s*(u+du)*k,y+s*(v+dv)*k,z) for s in sides])
        self.skin(rows,colour,shader,close=loop)

    def print(self,word,x,y,z,h,colour,shader=4,ratio=.701,weight=.141):
        width=h*ratio
        for i,char in enumerate(str(word)):
            off=x+(i-.5*(len(str(word))-1))*width
            for line in LETTERS[char]:
                self.stripe([(off+(p-3)*width/8.4,y+(q-5)*h/10,z)
                             for p,q in line],weight*h,colour,shader)


# A monoline instrument typeface drawn on the panel maker's ten-unit grid.
LETTERS={
 '0':[[(2,0),(0,2),(0,8),(2,10),(4,10),(6,8),(6,2),(4,0),(2,0)]],
 '1':[[(.7,7.8),(3.3,10),(3.3,0)],[(1,0),(5.5,0)]],
 '2':[[(0,7.6),(1,9.3),(2.3,10),(4.5,10),(6,8.5),(6,6.6),(0,.7),(0,0),(6,0)]],
 '3':[[(0,9),(1.6,10),(4.6,10),(6,8.5),(6,6.7),(4.2,5),(6,3.3),(6,1.5),(4.5,0),(1.7,0),(0,.9)],
      [(4.2,5),(1.6,5)]],
 '4':[[(5,0),(5,10),(0,4),(0,3),(6.6,3)]],
 '5':[[(6,10),(.45,10),(.24,5.5),(4.5,5.5),(6,4),(6,1.5),(4.5,0),(1.5,0),(0,1.2)]],
 '6':[[(5.6,9),(4.3,10),(2,10),(0,8),(0,1.5),(1.5,0),(4.5,0),(6,1.5),(6,4.4),(4.5,5.9),(1.5,5.9),(0,4.4)]],
 '7':[[(0,10),(6,10),(1.8,0)]],
 '8':[[(1.5,5.4),(0,6.9),(0,8.5),(1.5,10),(4.5,10),(6,8.5),(6,6.9),(4.5,5.4),(1.5,5.4)],
      [(1.5,5.4),(0,3.9),(0,1.5),(1.5,0),(4.5,0),(6,1.5),(6,3.9),(4.5,5.4)]],
 '9':[[(.4,1),(1.7,0),(4,0),(6,2),(6,8.5),(4.5,10),(1.5,10),(0,8.5),(0,5.6),(1.5,4.1),(4.5,4.1),(6,5.6)]],
 'C':[[(6,9),(4.5,10),(1.5,10),(0,8.5),(0,1.5),(1.5,0),(4.5,0),(6,1)]],
 'K':[[(0,0),(0,10)],[(6,10),(0,4)],[(2.4,6.4),(6,0)]],
 'M':[[(0,0),(0,10),(3,4),(6,10),(6,0)]],
 '/':[[(0,0),(6,10)]],
 'H':[[(0,0),(0,10)],[(6,0),(6,10)],[(0,5),(6,5)]],
 'R':[[(0,0),(0,10),(4.5,10),(6,8.5),(6,6.5),(4.5,5),(0,5)],[(3,5),(6,0)]],
 'P':[[(0,0),(0,10),(4.5,10),(6,8.5),(6,6.5),(4.5,5),(0,5)]],
 'X':[[(0,10),(6,0)],[(6,10),(0,0)]]
}


def casing(m):
    # A rolled crash pad follows the windshield and sweeps back at the doors.
    # The panels below it stop short of one another, revealing the recessed
    # black backing between their flanges.
    def arc(x,y,z):
        q=x/WIDTH
        return (x,y-8*q*q,z-26*q*q)
    def wide(section,colour,shader=11):
        m.skin([[arc(x,y,z) for x in span(22,-WIDTH,WIDTH)]
            for y,z in section],colour,shader)
    wide([(275,-1110),(657,-1189),(724,-1160),(740,-1093),
          (746,-998),(744,-959),(739,-928),(731,-910),
          (719,-900),(703,-899),(696,-903),(693,-913)],leather)
    wide([(695,-913),(695,-945),(567,-945),(370,-968),(279,-1088)],shadow,10)
    wide([(712,-898),(709,-897),(705,-899)],charcoal)
    # Piping and interrupted saddle stitches around the top seam.
    wide([(730,-907),(730,-904),(728,-902),(725,-902),(724,-904)],charcoal)
    for a,b in [(-956,-612),(-176,954)]:
        row=round((b-a)/13)
        for i in range(row):
            x=a+i*(b-a)/row
            m.polygon([arc(x,722,-899),arc(x+7.7,722,-899),
                arc(x+8.8,724,-900),arc(x+1.1,724,-900)],0x9a8573,11)
    # Recessed defroster slots with individual curved vanes.
    for s in sides:
        ends=span(9,113,834)
        def cap(x,y,z):return arc(s*x,y,z)
        m.skin([[cap(x,y,z) for x in ends]for y,z in
            [(742,-1061),(747,-1057),(749,-993),(745,-989)]],rubber)
        for i in range(4):
            z=-1048+i*14.6
            m.skin([[cap(x,y,z+dz) for x in ends] for y,dz in
                [(748,-2.8),(753,-1.7),(753,2.4),(748,3.8)]],nickel,13)
        for x in (136,361,586,811):
            m.rod(cap(x,750,-1056),cap(x,754,-994),2.3,charcoal,10,5)
    m.block(0,239,-168,1920,60,2130,0x211c1d,11)
    m.block(0,400,-1094,1950,340,128,rubber,10)
    m.block(-529,482,-998,884,260,131,charcoal,11,22)
    # Wrapped knee rolls, glove-box lid, undercut hinges and recessed catch.
    for x,w in [(-803,290),(-395,502),(580,748)]:
        m.pad(x,466,-886,w,185,69,26,saddle,11,7)
        m.pad(x,430,-881,w-20,13,16,6.2,cord,11)
    m.pad(576,569,-905,748,232,57,20,rubber,10,4)
    m.pad(585,552,-885,693,176,38,12,tan,11,5)
    m.pad(585,563,-880,197,47,10,11,cord,11,3)
    m.pad(585,564,-869,173,29,18,8,charcoal,10,3)
    m.pad(585,575,-864,162,5,8,2,nickel,2,.8)
    m.turned(730,563,-881,[(0,13),(4,13),(6,11.1),(6.1,8.5)],brushed,2,20,True)
    m.block(730,563,-874,2.5,10,1.3,shadow)
    for x,w in [(-802,298),(575,746)]:
        m.pad(x,665,-898,w,65,57,8,saddle,11,4)
        m.pad(x,640,-892,w-2,7.8,14,2.8,nickel,2,1.1,2)
        m.pad(x,632,-893,w-2,5.5,11,2.3,rubber,10,.6,2)
    m.pad(368,668,-889,124,39,13,6.5,rubber,10,2,2)
    m.print('C12',380,668,-887,21,gold,2,.886,.116)
    for i,c in enumerate([0x90391d,0xc46026,0xe1a451]):
        m.block(320+i*6,668,-887,4,22,1.5,c,13,a=-.31)


def vent(m,x,y,z,w,h,tab=1):
    m.frame([(x,y,z-55,w+5,h+5,9),(x,y,z-6,w+4,h+4,8),
             (x,y,z-1,w,h,7),(x,y,z,w-9,h-7,5),
             (x,y,z-4,w-13,h-11,4),(x,y,z-43,w-16,h-15,4)],
             charcoal,10,2)
    m.frame([(x,y,z-.4,w-4,h-3,6.6),(x,y,z+1,w-5,h-4,6.5),
             (x,y,z+1.3,w-7.5,h-6.5,5.5)],nickel,2,2)
    m.block(x,y,z-30,w-7,h-8,3,shadow)
    for i in range(-2,3):
        m.block(x+i*(w-39)/4,y,z-27,3,h-10,19,0x15161a,a=.17,axis=(0,1,0))
    for i in range(-2,3):
        offset=y+i*(h-15)/5.2
        # The folded leading edge lets the sun pick out a thin highlight.
        m.skin([[(x+s*(w*.5-5),offset+u,z+v)for s in sides]for u,v in
            [(-3,-18),(2,-6),(1,-3),(-2,-3),(-3,-15)]],0x383942,10)
        m.skin([[(x+s*(w*.5-6),offset+u,z+v)for s in sides]for u,v in
            [(1,-2.8),(1.7,-3.6),(1.8,-6)]],0x686668,13)
    x+=w*.182*tab
    m.pad(x,y,z+3,17,29,11,3.1,rubber,10,1,2)
    for j in range(-1,2):m.block(x,y+j*5.2,z+4,12,2.2,3,brushed,2)


def switch(m,x,y,z,r,turn):
    m.turned(x,y,z,[(-22,r),(-17,r+2),(-14,r+2),(-13,r-.6)],shadow,10,24,True)
    m.turned(x,y,z,[(-13,r-2),(-9,r),(-5,r),(-3,r-1),(-2,r-3)],
              nickel,2,28,True)
    m.turned(x,y,z,[(-2.1,r-4),(-1,r-4),(0,r-5.3)],rubber,10,24,True)
    for i in range(18):
        t=tau*i/18
        m.block(x+r*sin(t),y+r*cos(t),z-7,2.5,1.8,5.5,charcoal,10,a=-t)
    a=turn
    m.block(x+(r-9)*sin(a),y+(r-9)*cos(a),z+.7,2.8,8,1.6,cream,4,a=-a)


def console(m):
    # A real DIN opening. BRISA 87 is an independently loaded prop whose
    # 180 by 50 mm front panel is enlarged 1.62 times in the cockpit.
    x=19
    m.frame([(x,539,-961,350,386,30),(x,537,-737,341,390,19),
          (x,538,-699,338,382,17),(x,540,-688,334,372,16),
          (x,540,-686,306,354,9),(x,540,-718,306,354,9)],charcoal,11,3)
    m.block(x,540,-877,329,369,15,shadow)
    m.pad(x,710,-688,307,23,39,5,charcoal,11,2,2)
    m.pad(x,621,-688,307,24,39,3,charcoal,11,1.7,2)
    m.pad(x,508,-688,307,24,39,4,charcoal,11,1.7,2)
    m.pad(x,663,-687,17,85,44,4,charcoal,11,2,2)
    for s in sides:
        m.pad(x+s*147,663,-687,13,91,46,3,charcoal,11,1.1,2)
    m.frame([(x,563,-687,308,99,10),(x,563,-682,306,95,9),
          (x,563,-681,300,89,7),(x,563,-693,298,87,7)],nickel,2,3)
    m.frame([(x,563,-692,298,87,7),(x,563,-859,298,87,7)],shadow,10,3)
    for s in sides:
        m.pad(x+s*164,531,-692,9,301,117,4,saddle,11,2,2)
        vent(m,x+s*75,665,-674,135,67,-s)
        vent(m,s*833,663,-863,166,63,-s)
        switch(m,s*696,663,-851,15,s*.35)
        switch(m,s*938,663,-863,13.8,-s*.59)
    for i in range(-3,4):
        m.pad(x+i*41.4,621,-678,37,16,17,3.6,rubber,10,1.4,2)
        if i:
            m.block(x+i*41.4,621,-677,14,2.8,2,nickel,2)
        else:
            m.stripe([(x-6,616,-676),(x,626,-676),(x+6,616,-676),(x-6,616,-676)],
                     1.9,ember,4)
    m.pad(x,451,-677,301,100,26,8,0x1d2129,10,2.1,2)
    for i in (-1,0,1):
        cx=x+i*99
        for j,t in enumerate(span(10,-2.2,2.2)):
            col=(0x7eb4cf if j<5 else 0xce4b34) if i==1 else 0x9e9a89
            m.block(cx+34*sin(t),450+34*cos(t),-675,2.8,7.4,2.3,col,13,a=-t)
        switch(m,cx,450,-660,24,(-1.28,-.35,.67)[i+1])
    m.pad(x,375,-680,279,42,39,5.6,rubber,10,2.4,2)
    m.pad(x,384,-674,139,8,15,3.3,brushed,2,1.5,2)
    m.block(71,306,-251,271,176,833,charcoal,11,18)
    for s in sides:m.block(71+s*126,389,-250,24,27,841,saddle,11,7)
    for dx,z in [(-31,-504),(-14,-519),(1,-527),(23,-517),(33,-505)]:
        m.rod((82+dx,396,z),(82+dx,396,z+65),2.3,brushed,2,5)
    m.rod((94,372,-473),(98,512,-467),11,alloy,2,12)
    boot=[(396,64),(406,57),(416,59),(422,44),(433,47),(438,33),(449,35),(455,19),(464,16)]
    m.lathe(mm((97,0,-472)),[mm(q) for q in boot],rubber,11,16,(0,1,0),False)
    m.lathe(mm((98,0,-467)),[mm(q)for q in
        [(503,15),(507,21),(517,27),(540,34),(553,34),(566,28),(571,20)]],
        0x592e21,13,16,(0,1,0))
    m.pin(mm((98,572,-467)),.017,.003,gold,2,16,(0,1,0))


def dial(m,x,tach):
    # The bezel is a real annular roll. Leave the space in front of the
    # number ring clear for the full 261-degree sweep of the pointer.
    m.turned(x,Y,Z,[(-41,82),(-29,84),(-9,84),(-4.3,82.4),(-4.3,79),
                  (-11,78)],rubber,10,44)
    m.turned(x,Y,Z,[(-4.8,81.7),(-1.5,81),(-.4,79.8),(-.4,78.6),
                  (-2.3,77),(-8.2,76)],alloy,2,48)
    m.turned(x,Y,Z,[(-1,77),(-3,75.2),(-17,72.7),(-17,71.9)],
                 0x222732,13,44)
    m.turned(x,Y,Z,[(-20,75),(-16,75)],0x10141b,10,44,True)
    m.turned(x,Y,Z,[(-15.9,71.6),(-14.6,71.1),(-14.6,69.9)],
           0x896948,2,40)
    def mark(a,r,w=-10):
        return (x-sin(a)*r,Y+cos(a)*r,Z+w)
    count=32 if tach else 54
    stride=4 if tach else 6
    sweep=lambda i:2.28-4.56*i/count
    if tach:
        for i in range(25,32):
            a=sweep(i+.053);b=sweep(i+.947)
            m.polygon([mark(t,r,-12.5)for t,r in [(a,54),(a,70),(b,70),(b,54)]],
                    0x953426 if i<27 else 0xc53521,4)
    for i in range(count+1):
        a=sweep(i)
        major=i%stride==0
        secondary=(i%2==0 if tach else i%3==0)
        thick=1.65 if major else 1.24 if secondary else .73
        start=54.1 if major else 60 if secondary else 64
        red=tach and i>=26
        c=0xffbea4 if red else cream if major else 0xb69d78 if secondary else 0x877969
        m.polygon([mark(a+s*thick/r,r)for s,r in
                   [(-1,start),(-1,69.1),(1,69.1),(1,start)]],c,4)
        if major:
            a,b,_=mark(a,43 if tach else 41.7)
            m.print(i//stride if tach else i*5,a,b,Z-9,14 if tach else 10.1,
                    ember if red else cream,4,.72 if tach else .556,.132)
    if tach:
        m.print('RPM',x,Y-21,Z-10,8.5,0xd18d4d,4,.83,.143)
        m.print('X1000',x,Y-33,Z-10,6.5,0xbc8454,4,.82,.16)
    else:
        m.print('KM/H',x,Y-23,Z-10,7.9,0xc98d52,4,.86,.143)
    m.turned(x,Y-59,Z,[(-16.1,5),(-8,5),(-5,3.8)],nickel,2,10,True)


def instruments(m):
    # Leather-covered hood tapering into the pad ahead of the driver.
    edge=[(0,783),(73,782),(126,779),(157,775),(184,767),(207,754),
          (224,737),(234,715),(240,686),(242,609)]
    path=[(-u,y)for u,y in edge[:0:-1]]+edge
    def hood(scale,offset,z):
        return [(X+u*scale,y+offset,z-10*(u/242)**2) for u,y in path]
    m.skin([hood(*v)for v in [(.886,-64,-1033),(.95,-18,-966),
        (.99,-3,-915),(1,0,-846),(1,0,-795),(.996,-2,-780),
        (.989,-6,-774),(.978,-12,-773)]],0x38363c,11)
    m.skin([hood(*v)for v in [(.978,-12,-773),(.974,-14,-774),(.97,-15,-777)]],
          saddle,11)
    m.skin([hood(*v)for v in [(.97,-15,-777),(.961,-16,-782),
        (.955,-16,-809),(.948,-20,-851)]],rubber,10)
    m.pad(X,666,-845,469,196,104,72,shadow,10,5.4,6)
    m.pad(X,574,-811,436,29,76,11,charcoal,11,4.2,3)
    for x in (SPEED,REV):dial(m,x,x==REV)
    for s in sides:
        # Blinker arrows are wired to the car's existing turn signal channel.
        left=s<0
        x=X+s*27
        m.pad(x,740,-837,29,17,10,4,0x1e3133,10,1,2)
        m.polygon([(x+s*u,740+v,-835)for u,v in
            [(-10,3),(1,3),(1,7),(10,0),(1,-7),(1,-3),(-10,-3)]],
            mint,14 if left else 15)
        x=X+s*194
        m.pad(x,662,-837,29,98,10,10,rubber,10,2,2)
        for j in range(4):
            m.pad(x,659+12*j,-831,18,6.6,8,2,nickel,13,.7,1)
        m.turned(x,633,-825,[(-14,11),(-11,11),(-8,10),(0,10),(2,9)],nickel,2,14,True)
        m.block(x,633,-822,3.1,12,1.6,shadow,a=-.49*s)
    # Brake warning lens and printed exclamation mark.
    m.turned(X,711,-834,[(-14,10),(-1,10),(0,8)],0x411d16,10,16,True)
    m.turned(X,711,-833,[(-1,8.2),(1,8.1),(1,6.8)],0xca3121,6,16)
    m.block(X,712,-832,2.4,6,1,0xe6462e,6)
    m.block(X,707,-832,2.4,2.4,1,0xe6462e,6)
    # A narrow column clears the inner ends of both speedometer sweeps.
    m.rod((X,582,-854),(X,637,-765),24,rubber,10,14)
    m.rod((X,635,-767),(X,662,-716),25,charcoal,10,14)
    for s in sides:
        m.rod((X,618,-776),(X+s*182,608,-782),6,nickel,13,7)
        m.rod((X+s*167,609,-782),(X+s*230,619,-779),12,rubber,10,10)
        m.rod((X+s*209,617,-780),(X+s*213,617.6,-780),13,brushed,2,10)


def clock(m):
    # Low quartz pod above the two vents. A warm constant scale is joined
    # by blue-green luminescent quarter markers after dusk. Both hands
    # reference the same local datum and carry their own luminous insert.
    x=19;y=775;z=-739
    m.frame([(x,y-21,-908,139,60,29),(x,y-8,-826,147,84,36),
        (x,y-2,-786,151,88,41),(x,y-3,-747,148,88,40),
        (x,y-3,-740,141,83,37),(x,y-3,-736,134,76,34)],
        0x343338,11,5)
    m.pad(x,y-3,-742,137,79,22,32,shadow,10,3,4)
    m.turned(x,y,z,[(-7,35),(-1,35),(3.1,34.4),(4.5,33.2),
        (4.5,31.9),(3.6,30.9),(0,30)],brushed,2,36)
    m.turned(x,y,z,[(-2.8,30.5),(1.6,30.5),(1.6,28.6),(-1,28.4)],nickel,13,36)
    m.turned(x,y,z,[(-2,29),(.2,29)],0x10161b,10,36,True)
    for i in range(12):
        t=i*tau/12
        cardinal=i%3==0
        r=23.2 if cardinal else 24.9
        m.block(x+r*sin(t),y+r*cos(t),z+1,
            3.1 if cardinal else 1.9,8 if cardinal else 5.2,1.3,cream,4,a=-t)
        if cardinal:
            m.block(x+15.9*sin(t),y+15.9*cos(t),z+1,3.8,3.8,1.2,mint,5,a=-t)
    m.turned(x,y,z,[(7,4.7),(8.2,4.7),(9,3.3)],gold,2,14,True)
    for s in sides:
        k=x+s*48
        m.turned(k,y-4,z,[(-3,6.6),(1.8,6.6),(2.7,5.6)],nickel,2,12,True)
        m.turned(k,y-4,z,[(2.4,4.7),(4.5,4.5)],charcoal,10,10,True)
        m.print('H' if s<0 else 'M',k,y+9,z+2,6,0xb38b62,4,.9,.16)


def clock_hand(m):
    m.polygon([(x,y,0)for x,y in
               [(-2.3,-4),(2.3,-4),(2.3,6),(1.7,21),(0,24),(-1.7,21),(-2.3,6)]],
              0x382a22)
    m.polygon([(x,y,.6)for x,y in
               [(-1.6,-3),(1.6,-3),(1.4,20),(0,23),(-1.4,20)]],
              0xffc677,4)


def column(m):
    # The steering shaft sits inside a two-piece moulded cover. An inserted
    # key, separate split ring and stitched leather tab hang below the lock.
    m.pad(X,507,-839,396,124,119,31,0x3e322f,11,6,4)
    m.pad(X,517,-829,381,95,20,20,rubber,10,4,3)
    m.pad(X,530,-815,351,61,23,14,charcoal,11,2.4,3)
    m.pad(X,567,-807,410,8,7,3.6,nickel,2,1,2)
    m.pad(X,509,-809,351,7,13,2.8,shadow,10,1.3,2)
    m.frame([(X,552,-846,120,105,24),(X,558,-806,117,92,24),
        (X,581,-770,105,92,26),(X,620,-740,87,77,25),
        (X,645,-731,76,60,26)],0x24252a,10,4,True)
    m.frame([(X,581,-770,106,93,27),(X,585,-767,104,91,25)],
            0x59555a,13,4)
    x=X+79;y=527;z=-806
    m.turned(x,y,z,[(-14,21),(-8,23),(-3,22),(0,20)],shadow,10,22,True)
    m.turned(x,y,z,[(-2,18),(1,18),(3,16),(3,12),(1,11)],alloy,2,22)
    m.turned(x,y,z,[(0,13),(2,12)],nickel,2,18,True)
    for i in range(4):
        t=.38*i
        m.block(x+15*sin(t),y+15*cos(t),z+3.4,1.9,3.1,1.4,charcoal,10,a=-t)
    m.block(x,y,z+9,4,11,19,brushed,2,a=.71)
    m.pad(x+1,y-2,z+29,20,26,13,6,shadow,10,2,2)
    m.turned(x,y-15,z+31,[(-1,12),(.6,12),(1.2,11),(.8,9),(-.7,9)],brushed,2,18)
    m.pad(x-2,y-49,z+34,28,54,6,8,0x783323,11,2.1,3)
    m.pad(x-2,y-49,z+35,21,46,3,6,0xbe613a,11,1.1,3)
    m.turned(x-2,y-31,z+36,[(-1,4.3),(1,4),(1.4,3.3)],gold,2,12,True)
    m.print('C',x-2,y-54,z+36,13,cream,13,.83,.135)
    for i in range(3):
        q=X-142+i*32
        m.pad(q,531,-806,29,31,18,4,shadow,10,1.3,2)
        m.pad(q,531,-802,24,26,9,3.4,nickel,13,1.1,2)
        m.block(q,536,-801,11,3.3,2,(0x5c7067,0xb47c40,0x66696e)[i],13)
    # A thin welt interrupts the lower panel. It is tucked above the knee roll.
    for u,b in [(X,456), (585,492)]:
        w=437 if u==X else 648
        m.pad(u,b,-875,w,4.7,15,2.1,cord,11,.8,2)
        for i in range(round(w/16)-1):
            t=u-w/2+13+i*16.1
            m.polygon([(t,b+2.7,-873),(t+8,b+2.7,-873),
                       (t+9,b+4.4,-873),(t+1,b+4.4,-873)],stitch,11)


def pointer(m):
    # Local +Y is the zero-rotation direction. Keep the counterweight low
    # and taper the lit blade to the reinforced outer tick marks.
    m.polygon([(-3,-16,1.2),(3,-16,1.2),(1.6,64,1.2),(-1.6,64,1.2)],0x541e19)
    m.polygon([(-2.6,-13,1.8),(2.6,-13,1.8),(1.1,63,1.8),(-1.1,63,1.8)],ember,4)
    m.polygon([(-.86,8,2.1),(.85,8,2.1),(.5,63,2.1),(-.5,63,2.1)],0xffb779,4)
    m.turned(0,0,0,[(-6.2,6.5),(1,8.5),(4,8.5),(5.4,6.9)],charcoal,10,18,True)
    m.turned(0,0,0,[(5,5),(6,5),(6.7,4.1)],brushed,2,16,True)


def spoke(m,a):
    # Offset-pressed aluminium with an open, radiused slot all the way
    # through the spoke. Press the front and back faces at a shallow dish.
    def place(r,t,k):
        return (r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),k+10-r*.104)
    def row(x,w,h,r,z):
        return [place(*p) for p in rounded(x,0,z,w,h,r,4)]
    m.skin([row(*v) for v in [(96,124,37,8,-2.8),(96,124,37,8,2),
         (96,121,34,7,3.8),(100,74,16,7.8,3.8),
         (100,70,12,5.9,1.9),(100,70,12,5.9,-2.2),
         (100,74,16,7.8,-3.9),(96,121,34,7,-3.9)]],
         0xa39e92,2,True,False,True)
    m.skin([row(*v) for v in [(100,70.8,12.8,6.3,1.8),
             (100,69,11,5.45,1.3),(100,69,11,5.45,-1.7)]],
           0x4c4946,13,True)
    for s in sides:
        m.skin([[place(r,t*s,4.2) for r in (62,135)] for t in (12.2,13.2)],
            0xcac1b2,2)


def steering(m):
    def ring(a,t,d=0):
        k=16+3*abs(sin(a))**8+d
        r=RIM+k*cos(t)
        return (r*sin(a),r*cos(a),k*sin(t))
    # The 163 mm centreline matches the articulated grip. Gentle thumb
    # swells use the original contact envelope, even at full lock.
    m.skin([[ring(a,t)for t in span(12,0,tau)[:-1]]for a in span(64,0,tau)[:-1]],
        0x28272a,11,True,False,True)
    m.skin([[ring(a,t,1.8)for t in span(12,0,tau)[:-1]]for a in [-.056,0,.056]],
           0xffffff,12,True)
    m.skin([[ring(a,t,.77)for a in span(64,0,tau)[:-1]]for t in [2.01,2.24,2.36]],
           0x463029,11,True)
    for i in range(1,89):
        a=tau*i/90
        m.skin([[ring(t,u,1.68)for t in [a+k,a+k+.013]]for u,k in [(1.94,0),(2.43,.017)]],
               0xba6c46,11)
    for a in (-.244,pi+.244,-pi*.5):spoke(m,a)
    m.turned(0,0,0,[(-66,29),(-39,36),(-17,42),(-5,48),(3,52),(8,52),(11,50)],
            rubber,10,40,True)
    m.turned(0,0,0,[(9,47),(12,46),(12.3,29),(11,27)],nickel,2,40)
    for i in range(6):
        x=39*sin(tau*i/6);y=39*cos(tau*i/6)
        m.turned(x,y,0,[(11,5.5),(13,5.5),(14,4.4)],alloy,2,10,True)
        m.turned(x,y,0,[(13.9,2.86),(14.6,2.86)],rubber,10,6,True)
    m.turned(0,0,0,[(11,34),(14,33),(15,30)],0x15161a,10,36,True)
    m.turned(0,0,0,[(15,29),(18,28),(18.1,26)],gold,2,36)
    m.turned(0,0,0,[(15.7,27),(18,26.8),(19,25.9)],0x11151c,13,36,True)
    # The same two tapered marks appear on the exterior centre locks.
    m.polygon([(x,y,19.5) for x,y in
               [(-8,-20),(3,-3),(8,21),(-3,4)]],0xffcf80,13)
    m.polygon([(x,y,20.0) for x,y in
               [(-21,-3),(-4,3),(20,7),(4,1)]],0xfcc574,13)


def studio(objects):
    # GLB parts have already been exported in local coordinates. Pose the
    # editable master exactly as the game does without baking the movement.
    scene=bpy.context.scene
    scene.render.threads_mode='FIXED'
    scene.render.threads=1
    scene.frame_start=1;scene.frame_end=120
    scene.render.fps=30
    _,wheel,speed,minute=objects
    rev=speed.copy()
    rev.name='needle • rev counter'
    bpy.context.collection.objects.link(rev)
    wheel.location=vec(mm((X,662,-693)))
    speed.location=vec(mm((SPEED,Y,Z)))
    rev.location=vec(mm((REV,Y,Z)))
    hour=minute.copy()
    hour.name='clockHand • hours'
    bpy.context.collection.objects.link(hour)
    minute.location=vec(mm((19,775,-734)))
    hour.location=vec(mm((19,775,-736)))
    hour.scale=(.67,.67,.67)
    minute.rotation_euler.y=tau/6
    hour.rotation_euler.y=tau*(10+1/6)/12
    for obj,turns in [(wheel,[0,-.8,1.62,0]),
        (speed,[2.28,.8,-1.1,2.28]),(rev,[1.75,-1.8,-.4,1.75])]:
        for frame,value in zip((1,44,74,120),turns):
            obj.rotation_euler.y=-value
            obj.keyframe_insert(data_path='rotation_euler',index=1,frame=frame)
    scene.frame_set(1)
    camera=bpy.data.cameras.new('Cockpit camera')
    eye=bpy.data.objects.new('Driver',camera)
    bpy.context.collection.objects.link(eye)
    scene.camera=eye
    eye.location=vec(mm((X,EYE,-55)))
    eye.rotation_euler=(vec(mm((-239,684,-801)))-eye.location).to_track_quat('-Z','Y').to_euler()
    camera.lens=18
    camera.clip_start=.024
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                space=a.spaces.active
                space.overlay.show_overlays=False
                space.shading.color_type='MATERIAL'
                space.region_3d.view_perspective='CAMERA'
    dest=Path(__file__).resolve().parents[2]/'.cache'/'blender'/'comet-dash.blend'
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)


def main():
    reset()
    dash=Trim('dash')
    casing(dash)
    console(dash)
    instruments(dash)
    column(dash)
    clock(dash)
    wheel=Trim('wheel')
    steering(wheel)
    needle=Trim('needle')
    pointer(needle)
    hand=Trim('clockHand')
    clock_hand(hand)
    objects=[part.commit() for part in (dash,wheel,needle,hand)]
    for obj in objects:
        obj.data.calc_loop_triangles()
        print(obj.name,len(obj.data.vertices),'vertices',
            len(obj.data.loop_triangles),'triangles',flush=True)
    export('comet-dash.glb',objects)
    studio(objects)


def edited():
    # Keep one copy of each moving part. The duplicate hands and needles
    # are references for the preview. Drop their poses only in this process.
    objects=[bpy.data.objects[key] for key in ('dash','wheel','needle','clockHand')]
    for obj in objects:
        obj.animation_data_clear()
        obj.parent=None
        obj.matrix_world=Matrix.Identity(4)
    bpy.context.view_layer.update()
    export('comet-dash.glb',objects)


if __name__=='__main__':
    if '--from-master' in sys.argv:edited()
    else:main()

