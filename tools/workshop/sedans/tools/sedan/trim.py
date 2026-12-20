"""Hand-lettered badges and fleet liveries. No external fonts or images."""
import math
from math import sin,cos,pi
from form import steps,door,mat

# Bespoke F88 signwriter's grid, 7 x 9. Each contour is an ordered centreline.
LETTERS={
 '1':'174940 1070','2':'082959777541120070',
 '3':'091959777554 24547372501000','4':'590270 6760','5':'790905547372501000',
 '6':'59391802106073752404','7':'097920','8':'190706246476775919 240302106072736424',
 '9':'70602158776859692907031464', 'A':'00394970 1353','B':'00095977765404 5473725000',
 'C':'692907021060','E':'79090070 0464','F':'000979 0464','I':'0979 3930 0070',
 'L':'090070','O':'190702106072775919','P':'00095977755404','R':'00095977755404 4470',
 'S':'79290706156473725000','T':'0979 3930','V':'09304079','X':'0970 0079','-':'1464',
 'Z':'09790070','/':'0079','·':'3435'}
LETTERS['0']=LETTERS['O']

def sign(c,name,string,at,width,height,ink,part='body',weight=.14,slant=0):
    # The supplied surface takes a horizontal and vertical distance. It can
    # wrap a sloping roof light, wheel cap or a convex steel door pressing.
    pts=[];faces=[]
    scale=width/(len(string)*10-3)
    for i,letter in enumerate(string):
        for stroke in LETTERS.get(letter,'').split():
            path=[((i*10+int(stroke[j]))*scale-width/2, (int(stroke[j+1])/9-.5)*height)
              for j in range(0,len(stroke),2)]
            normals=[]
            for (x,y),(xx,yy) in zip(path,path[1:]):
                h=max(.00001,math.hypot(xx-x,yy-y))
                normals.append(((y-yy)/h,(xx-x)/h))
            for j,(x,y) in enumerate(path):
                a=normals[max(0,j-1)];b=normals[min(len(normals)-1,j)]
                scale2=weight*height*.5/max(.63,1+a[0]*b[0]+a[1]*b[1])
                for s in (-1,1):
                    u=x+s*(a[0]+b[0])*scale2;v=y+s*(a[1]+b[1])*scale2
                    pts.append(at(u+slant*v,v))
                if j:
                    n=len(pts)
                    faces.append((n-4,n-2,n-1,n-3))
    if faces:return c.mesh(name,part,pts,faces,ink,False)

def roof_light(c):
    p=c.proxy
    y=c.high
    z=.087
    if c.cab:
        if p:
            c.box('Taxi plinth',(0,y+.008,z),(.674,.04,.232),c.seal)
        else:
            c.loft('Vacuum feet',[(0,y-.012,z,.34,.145,.044),
              (0,y+.018,z,.332,.14,.044),(0,y+.024,z,.324,.133,.04)],c.seal)
            c.loft('Roof lamp bezel',[(0,y+.023,z,.325,.135,.04),
              (0,y+.04,z,.317,.128,.036)],c.silver)
        rows=[(0,y+.031,z,.316,.125,.032),(0,y+.148,z,.254,.084,.026),
            (0,y+.165,z,.219,.078,.022)]
        c.loft('Brisa opal lamp',rows,mat(0xffda73,5),n=1 if p else 3)
        for end in (-1,1):
            def front(u,v):return end*u,y+.09+v,z+end*(.106-v*.35)
            sign(c,'TAXI','TAXI',front,.315,.081,c.void,weight=.212)
            if p:continue
            for s in (-1,1):
                for i in range(3):
                    x=s*(.192+i*.019)
                    c.sheet('Status bars',[[front(x+u,v)for u in (-.006,.006)]
                      for v in (-.026,.026)],mat(0xc73710 if i==2 else 0x39251c,13),out=(0,0,end))
    if c.police:
        for s in (-1,1):
            c.box('Lightbar clamp',(s*.512,y+.012,0),(.116,.08,.157),c.seal,.009)
        c.box('Lightbar plinth',(0,y+.042,0),(1.391,.044,.222),c.ebony,.016)
        for s in (-1,1):
            col=mat(0xe3262b,9) if s<0 else mat(0x2353d0,8)
            c.loft('Emergency optic',[(s*.439,y+.061,0,.24,.103,.08),
              (s*.439,y+.144,0,.236,.099,.075),
              (s*.439,y+.156,0,.222,.085,.067)],col,n=1 if p else 3)
            if p:continue
            for d in (.319,.557):
                c.box('Optic band',(s*d,y+.106,0),(.012,.091,.207),c.chromium,.004)
        c.box('Siren horn',(0,y+.093,0),(.382,.107,.194),c.seal,.012)
        if not p:
            for i in range(4):c.box('Siren grille',(0,y+.069+.018*i,-.097),(.318,.009,.009),c.cast)

def side_bands(c,s):
    p=c.proxy
    out=(s,0,0)
    ranges=[(-1.886,c.f,'body'),(c.f,c.b,door(s)),(c.b,1.944,'body')]
    # Below the shoulder only the sheet between the axles is available.
    # An unbroken decal here would hover over the tyres in profile.
    end=c.axles[1][2]-c.axles[1][3]-.081
    lower=[(c.f,c.b,door(s)),(c.b,end,'body')]
    def strip(name,a,b,k,mat,y0,y1,d=.004,warp=lambda z:0,segments=2,vertical=1):
        gap=.002 if not p else 0
        qs=[]
        for z in steps(a+gap,b-gap,segments):
            ys=steps(y0(z)if callable(y0)else y0,y1(z)if callable(y1)else y1,vertical)
            qs.append([c.side(s,z,y+warp(z),d)for y in ys])
        c.flank(name,qs,mat,s,k)
    if c.cab:
        cream=mat(0xffedc4,13)
        def y(z):
            curve=.819+.017*z+.032*max(0,abs(z)-.68)**2
            lift=.026*max(0,1-((z-c.axles[0][2])/.47)**2)
            return min(c.belt(z)-.073,curve+lift)
        for a,b,k in ranges:
            strip('Brisa ribbon',a,b,k,c.ebony,-.024,.042,.005,y,3 if p else 8,1 if p else 3)
            if p:continue
            strip('Cream outline',a,b,k,cream,.039,.047,.006,y,7)
            strip('Vermilion keyline',a,b,k,mat(0xb22f18,13),-.039,-.027,.007,y,6)
            # Pairs of offset pennants align at the moving door seams.
            for j in range(math.ceil(a/.082),math.floor(b/.082)):
                for kx in (0,1):
                    z=.082*j+kx*.041
                    strip('Checker',z,z+.041,k,cream,kx*.029-.019,kx*.029+.01,.0087,y,1)
        if p:return
        # The cream disk and three horizontal pinstripes form the Brisa mark.
        z=-.43;h=.626
        def at(u,v,d):return c.side(s,z-s*u,h+v,d)
        for r,d,col in ((.126,.004,c.ebony),(.115,.006,cream),(.103,.008,c.ebony)):
            coords=[at(r*cos(a),r*sin(a),d)for a in steps(0,2*pi,26)[:-1]]
            c.mesh('Medallion',door(s),coords,[list(range(len(coords)))],col,False)
        sign(c,'Brisa','BRISA',lambda u,v:at(u,v+.012,.011),.16,.045,cream,
            door(s),.155,.135)
        for i in range(3):
            strip('Medallion steps',z-.069+.011*i,z+.069-.011*i,door(s),cream,
              h-.032-i*.012,h-.027-i*.012,.011,segments=1)
        sign(c,'Call number','87',lambda u,v:c.side(s,.608-s*u,.613+v,.005),.153,.117,
          c.ebony,weight=.155,slant=.076)
    if c.police:
        for a,b,k in lower:
            strip('Service stripe',a,b,k,c.royal,.57,.756,.004,segments=3)
            if not p:
                for h in (.543,.77):
                    strip('Service piping',a,b,k,c.royal,h,h+.016,.005,segments=3)
        if p:return
        def at(u,v,d=.007):return c.side(s,-.433-s*u,.66+v,d)
        for r,d,col in ((1,.007,c.silver),(.9,.0085,c.royal),(.8,.01,mat(0xdfb66c,2))):
            points=[at(u*r,v*r,d)for u,v in
              [(-.138,.108),(0,.167),(.138,.108),(.124,-.057),(.09,-.116),(0,-.176),
              (-.09,-.116),(-.124,-.057)]]
            c.mesh('Coast shield',door(s),points,[list(reversed(range(len(points))))],col,False)
        sign(c,'Service initials','SSP',lambda u,v:at(u,v+.013,.014),.152,.061,c.royal,
           door(s),.181)
        sign(c,'Unit number','07',lambda u,v:c.side(s,.636-s*u,.666+v,.008),.176,.108,
           mat(0xe7e2cc,13),weight=.176)
    if c.sport and not p:
        for a,b,k in lower:
            strip('Lower pinstripe',a,b,k,c.silver,.418,.433,segments=5)
            strip('Lower body moulding',a,b,k,c.seal,.366,.414,segments=6,vertical=2)
    if p:return
    for a,b,k in ranges:
        point=lambda z:c.side(s,z,c.belt(z)-.014,.003)
        c.line('Shoulder moulding',[point(z)for z in steps(a+.003,b-.003,7)],.008,
          c.chromium if c.cab else c.seal,k)
    for a,b,k in lower:
        # Separate rally stripes move with the doors and never bridge a gap.
        part='rally' if k=='body' else 'rallyLeft' if s<0 else 'rallyRight'
        strip('Rally flash',a,b,part,mat(0xffffff,12),.312,.345,.007,segments=5)
        strip('Rally pinstripe',a,b,part,c.seal,.348,.361,.008,segments=5)
    for z,part in ((c.b-.16,door(s)),(.941,'body')):
        y=c.belt(z)-.097
        x=c.side(s,z,y,.004)[0]
        c.box('Handle recess',(x,y,z),(.014,.059,.191),c.seal,.006,part)
        c.box('Door pull',(x+s*.013,y+.009,z-.01),(.024,.024,.145),
          c.silver if c.cab else c.cast,.009,part)
        c.box('Lock barrel',(x+s*.008,y,z+.077),(.009,.021,.022),c.silver,.004,part)
