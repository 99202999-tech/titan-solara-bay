"""Fenders, pressed steel panels, daylight openings and brightwork."""
import math
from math import sin,cos,pi
from form import blend,steps,door,mat

def wings(c,s):
    void,paint=c.void,c.paint
    p=c.proxy
    out=(s,0,0)
    def skin(nodes,name,part='body',upper=None):
        rows=[]
        for z,h in nodes:
            top=c.belt(z) if upper is None else upper
            # The waist is a sharp press line. Retain the same section at the
            # moving seam as the adjacent wing, even when the arches are tall.
            knots=([0,.42,.893,1] if p else
              [0,.068,.194,.402,.73,.85,.901,.94,.968,.988,1])
            rows.append([c.side(s,z,blend(h,top,k)) for k in knots])
        c.flank(name,rows,paint,s,part)
        c.stations.update(z for z,h in nodes)
    def apron(stations):
        skin([(z,c.floor) for z in stations],'Wing returns')
    for n,(_,y,w,r,tire,_) in enumerate(c.axles):
        half=r+.034
        belly=r+.096
        # Independently sized front and rear cut-outs, high enough for bump
        # travel, with a folded return and a dark inner wheelhousing.
        angles=steps(-pi/2,pi/2,6 if p else 18)
        # Intersect the actual screen edges with the wheel-house radius. A
        # shared knot prevents roof/deck cracks when viewed from the sill.
        angle=math.asin(((c.deck if n else c.bonnet)-w)/(half if p else half+.021))
        nearest=min(range(len(angles)),key=lambda i:abs(angles[i]-angle))
        if abs(angles[nearest]-angle)<.041:angles[nearest]=angle
        else:angles=sorted([*angles,angle])
        arc=[(w+half*sin(t),y+belly*cos(t))for t in angles]
        a=w-half-.009;b=w+half+.009
        path=[(a,c.floor),*arc,(b,c.floor)]
        # Normals along the opening, used to generate real rolled edges.
        edge=[(-1,0)]+[(sin(t),cos(t))for t in angles]+[(1,0)]
        bulge=.009 if c.sport else .005
        lip=[]
        for j,((z,h),(dz,dy)) in enumerate(zip(path,edge)):
            x,_,_=c.side(1,z,h)
            mask=0 if j==0 or j==len(path)-1 else 1
            q=[(s*(x-.035),h,z),(s*x,h,z),(s*(x+bulge*mask),h+.012*dy,z+.012*dz),
               (s*(x+bulge*mask),h+.021*dy,z+.021*dz),c.side(s,z+.021*dz,h+.021*dy)]
            lip.append(q)
        cover=[(row[-1][2],row[-1][1])for row in lip]
        lo=cover[0][0];hi=cover[-1][0]
        if p:
            cover=path;lo=a;hi=b
        else:
            c.sheet('Hemmed wheel opening',lip,paint,out=out)
            if c.cab or c.police:
                c.line('Rolled arch piping',[(x+s*.001,y,z) for x,y,z in
                  (row[2] for row in lip)],.006,c.chromium if c.cab else c.seal)
        skin(cover,'Front wing' if n==0 else 'Quarter panel')
        well=.558
        c.sheet('Wheelhouse liner',[[c.side(s,z,h,-.024 if not p else 0),(s*well,h,z)]
           for z,h in path],void,out=(0,-1,0))
        c.mesh('Inner arch','body',[(s*well,h,z)for z,h in path],
           [list(range(len(path)))],void,False)
        if n==0:
            apron([-c.a,-c.a+.081,-c.a+.194,lo])
            if hi<c.f:apron([hi,c.f])
        else:
            skin([(z,c.floor)for z in [c.b,.635,lo]],'Rear door')
            apron([hi,c.a-.207,c.a-.081,c.a])
    if p:
        apron([c.f,c.b]);return
    key=door(s)
    bridge=[c.f,blend(c.f,c.b,.118),blend(c.f,c.b,.481),blend(c.f,c.b,.878),c.b]
    skin([(z,c.sill)for z in bridge],'Pressed front door',key)
    skin([(z,c.floor)for z in (c.f,c.b)],'Threshold',upper=c.sill)
    def section(z):
        return [c.side(s,z,blend(c.sill,c.belt(z),u)) for u in
          [0,.068,.194,.402,.73,.85,.901,.94,.968,.988,1]]
    def inside(pt,zoff=0):
        return (s*.837,pt[1],pt[2]+zoff)
    for z,rel in [(c.f,1),(c.b,-1)]:
        row=section(z)
        c.sheet('Door return',[[pt,inside(pt,.006*rel)]for pt in row],
           c.pale,key,(0,0,-rel))
        c.sheet('Weather reveal',[[(pt[0]-s*.014,pt[1],pt[2]-.006*rel),
           (pt[0]-s*.099,pt[1],pt[2]-.006*rel)]for pt in row],c.pale,out=(0,0,rel))
        c.line('Shut line',[(x+s*.001,y,z)for x,y,z in row],.0042,void,key)
        c.line('Main bulb seal',[(s*.842,pt[1],pt[2]-.006*rel)for pt in row],.013,c.seal)
    bottom=[c.side(s,z,c.sill)for z in bridge]
    top=[c.side(s,z,c.belt(z))for z in bridge]
    c.sheet('Door underside',[[q,inside(q)]for q in bottom],c.pale,key,(0,-1,0))
    c.sheet('Door crown',[[q,inside(q)]for q in top],c.pale,key,(0,1,0))
    c.line('Lower seam',bottom,.004,void,key)
    c.box('Painted sill',(s*.789,c.sill-.031,(c.f+c.b)/2),
       (.214,.055,c.b-c.f+.006),c.pale,.007)
    c.box('Scuff plate',(s*.831,c.sill-.0015,(c.f+c.b)/2),
       (.074,.005,c.b-c.f-.072),c.silver)
    # The rear shut line traces the front curve of the wheel opening.
    cut=c.axles[-1][2]-c.axles[-1][3]-.088
    route=[(cut,c.floor+.071),(cut,.38),(cut+.018,.51),(cut+.076,.644),
      (cut+.143,.736),(cut+.188,.805),(cut+.199,.902)]
    route=[(z,min(h,c.belt(z)-.02))for z,h in route]
    route.append((route[-1][0],c.belt(route[-1][0])))
    c.line('Rear door press', [c.side(s,z,h,.0017)for z,h in route],.0037,void)
    c.line('Lower press', [c.side(s,z,c.floor+.071,.0014)for z in [c.b,cut]],.0033,void)

def deck(c,end):
    p=c.proxy
    start=c.bonnet if end<0 else c.deck
    extent=c.a-abs(start)
    # Spans begin on the curved base of the screen and end at a straight
    # grille. Squared-off corners meet the side sheet exactly at the edges.
    us=([-1,-.77,0,.77,1] if p else
      [-1,-.949,-.896,-.814,-.779,-.707,-.35,0,.35,.707,.779,.814,.896,.949,1])
    def at(t,u):
        edge=blend(start,end*c.a,t)
        x=c.side(1,edge,c.belt(edge))[0]
        z=edge+end*.093*(1-u*u)*(1-t)
        y=c.belt(edge)+.013*(1-u**4)
        y+=sin(t*pi)*(.011 if end>0 else .015)*(1-u**6)
        if end<0:y+=.009*max(0,1-abs(abs(u)-.779)*17)*sin(t*pi)
        return (u*x,y,z)
    ts=[0]+sorted((z-start)*end/extent for z in c.stations
       if (z-start)*end>.0001 and abs(z)<c.a-.0001)+[1]
    rows=[[at(t,u)for u in us]for t in ts]
    c.sheet('Raised bonnet' if end<0 else 'Boot lid',rows,c.paint,out=(0,1,0))
    if not p:
        for i in [2,-3]:
            c.line('Lid gap',[(x,y+.0008,z)for x,y,z in [row[i] for row in rows]],.0036,c.void)
        c.line('Rolled front edge',rows[-1],.0057,c.pale)
    # Pressed tail or nose from floor to the folded sheet, following exactly
    # the same edge both along the upper deck and the wheel-facing side.
    levels=([0,.42,.893,1] if p else [0,.068,.194,.402,.73,.85,.901,.94,.968,.988,1])
    face=[]
    for t in levels:
        line=[]
        for u in us:
            x,y,z=at(1,u);h=blend(c.floor,y,t)
            xx=c.side(1,z,blend(c.floor,c.belt(z),t))[0]
            line.append((u*xx,h,z))
        face.append(line)
    c.sheet('Front cross panel' if end<0 else 'Rear cross panel',face,c.paint,out=(0,0,end))

def greenhouse(c):
    p=c.proxy
    U=steps(-1,1,4 if p else 12)
    T=steps(0,1,2 if p else 7)
    for end in (-1,1):
        inside=end<0
        rows=[[c.screen(end,t,u)for u in U]for t in T]
        glass=c.tint if p else mat(0x538396 if inside else 0x426072,50)
        part='body' if p else 'glass'
        c.sheet('Panoramic windscreen' if inside else 'Heated rear screen',rows,glass,part,
           (0,.4,end),shade=1 if p else .55 if inside else .245)
        if not p:
            for row in (rows[0],rows[-1]):
                c.line('Screen seal',row,.015,c.gasket)
                c.line('Window locking strip',[(x,y+.012,z+end*.008)for x,y,z in row],
                   .0058,c.chromium if c.cab else c.cast)
            if not inside:
                for t in (.096,.185,.273,.361,.449,.537,.625,.713):
                    # Heater wires inside the rear glass.
                    r=[c.screen(1,t,u)for u in U[1:-1:2]]
                    c.line('Heater trace',[(x,y-.004,z-.003)for x,y,z in r],.00067,mat(0x5b4633,2))
            else:
                for center in (-.376,.351):
                    blade=[c.screen(-1,.076+.038*j,center-.319+j*.638)for j in (0,.5,1)]
                    blade=[(x,y+.013,z-.009)for x,y,z in blade]
                    c.line('Wiper blade',blade,.008,c.seal)
                    c.line('Wiper arm',[c.screen(-1,0,center-.268),
                       (blade[0][0]+.095,blade[0][1]+.014,blade[0][2]-.03),blade[1]],.006,c.cast)
        for s in (-1,1):
            # A and C pillars widen smoothly towards their lower ends.
            def post(t):return c.edge(end,t)-end*blend(c.f-c.bonnet+.002 if inside else .298,.063 if inside else .194,t)
            postrows=[[c.frame(s,z,t)for z in steps(c.edge(end,t),post(t),1 if p else 3)]for t in T]
            c.sheet('A pillar' if inside else 'Sail panel',postrows,c.paint,out=(s,0,0))
            if not p:
                seam=[row[0]for row in postrows]
                c.line('Pillar outer radius',seam,.023 if inside else .03,c.paint)
                c.line('Pillar glass seal',[c.screen(end,t,s*.969)for t in T],.014,c.seal)
                c.line('Inside pillar',[(x-s*.029,y-.013,z-end*.033) for x,y,z in seam],
                   .034,c.panel)
                c.line('Pillar reveal',[row[-1] for row in postrows],.012,c.gasket)
            # Fixed B-post stays behind the portière during both entry animations.
            def middle(t):return c.b+(-.001 if inside else .091)+.023*t
            pane=[]
            carrier=.014 if inside and not p else 0
            for k in T:
                t=k*(.948 if carrier else 1)
                pane.append([c.frame(s,z,t,-.004)for z in
                   steps(post(t)+carrier,middle(t)-carrier,1 if p else 3)])
            if carrier:
                # The sedan has framed doors. Rail, seal, glass and bright
                # strip follow one hinge and stay together under deformation.
                bow=[row[0]for row in pane]+pane[-1][1:-1]+[row[-1]for row in reversed(pane)]
                c.line('Window carrier',bow,.015,c.gasket,door(s))
                wire=[(x+s*.013,y,z)for x,y,z in bow]
                c.line('Window bright strip',wire,.005,c.chromium if c.cab else c.cast,door(s))
            clr=c.tint if p else mat(0x4c7284 if inside else 0x426477,50)
            part='body' if p else door(s)+'Glass' if inside else 'glass'
            c.sheet('Front drop glass' if inside else 'Rear side window',pane,clr,part,
               (s,0,0),shade=1 if p else .42 if inside else .303)
            if not p:
                z0=c.b-.001 if inside else c.b+.091
                z1=post(0)
                c.line('Beltline seal',[c.frame(s,z,0,.003)for z in steps(z0,z1,4)],.012,
                   c.gasket,door(s) if inside else 'body')
                c.line('B pillar piping',[c.frame(s,middle(t),t,.002)for t in T],.009,c.seal)
                if not inside:
                    c.line('Quarter divider',[c.frame(s,blend(middle(t),post(t),.796),t,.003)
                      for t in T],.014,c.silver if c.cab else c.seal)
    # The roof rails share the vent-window curve with the glass. The centre
    # of each panel is crowned in two directions, with a folded rain gutter.
    def roof(k,u):
        z=blend(c.aTop,c.cTop,k)
        w,h,_=c.frame(1,z,1)
        return (w*u,h+.033*(1-u**4),z+.049*(1-u*u)*(k*2-1))
    top=[[roof(k,u)for u in U]for k in T]
    c.sheet('Pressed roof panel',top,c.paint,out=(0,1,0))
    if not p:
        c.sheet('Headlining',[[(x,y-.019,z)for x,y,z in row]for row in top],c.panel,out=(0,-1,0))
    for s in (-1,1):
        post=[[c.frame(s,c.b+dz+.023*t,t)for dz in (-.001,.091)]for t in T]
        c.sheet('B pillar',post,c.ebony if c.sport else c.paint,out=(s,0,0))
        if p:continue
        c.line('B post trim',[c.frame(s,c.b+.045+.023*t,t,-.028)for t in T],.038,c.seal)
        gutter=[roof(k,s) for k in T]
        c.line('Roof cant rail',gutter,.024,c.paint)
        c.line('Rain channel',[(x+s*.02,y+.009,z)for x,y,z in gutter],
           .008,c.chromium if c.cab else c.seal)
        c.line('Roof seal',[(x-s*.009,y-.022,z)for x,y,z in gutter],.017,c.gasket)

def shell(c):
    c.stations=set()
    for s in (-1,1):wings(c,s)
    for end in (-1,1):deck(c,end)
    greenhouse(c)
    c.box('Floorpan',(0,c.floor+.015,0),(1.205,.047,c.L*1.894),c.shadow)
    if c.proxy:return
    c.box('Interior carpet',(0,c.floor+.031,0),(1.66,.067,1.94),c.shadow)
    for end in (-1,1):
        c.box('Inner bulkhead',(0,c.belt(end)*.57,end*1.01),
          (1.42,.695,.101),c.panel)
    for s in (-1,1):
        c.box('Lower sill cover',(s*(c.w-.061),c.floor+.021,.005),
           (.074,.059,1.98),c.seal,.013)
