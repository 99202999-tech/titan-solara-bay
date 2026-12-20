"""Blender finishing pass. Rolled slats, scalloped cooling inlets, folded
headlamp reflectors and the body-colour separator around each opening."""
import math
from math import sin,cos,pi
from coach import bevel
from materials import material

def lamp(car,s):
    key='lamps'
    # The cover and operating side cheeks are part of the imported cage.
    # This optical block rotates around the very same headlamp spindle.
    x=.618;y=.537;z=-1.945
    glass=material(0xafa690,36,6)
    chrome=material(0xbab5a8,2,finish='lathe')
    rubber=material(0x1b1715,10)
    def pt(q,r,h):
        return (s*(x+q),y+r,z-h)
    def rounded(a,b,r):
        return [(u+r*cos(t),v+r*sin(t)) for k,(u,v) in enumerate(
            [(a-r,b-r),(-a+r,b-r),(-a+r,-b+r),(a-r,-b+r)]) for t in (k*pi/2,k*pi/2+pi/4,(k+1)*pi/2)]
    def ring(name,levels,mat):
        rows=[[pt(q,r,h)for q,r in rounded(a,b,t)]for a,b,t,h in levels]
        return car.meshgrid(name,key,rows,mat,True)
    ring('Lamp weather boot',[(.132,.059,.022,-.007),(.132,.059,.022,.001),
        (.13,.057,.022,.004),(.124,.051,.019,.005)],rubber)
    ring('Stamped aluminium bezel',[(.126,.053,.019,.003),(.125,.052,.019,.006),
        (.122,.049,.016,.008),(.117,.044,.014,.006)],chrome)
    aperture=rounded(.119,.046,.014)
    rows=[]
    for f,h in [(1,.0065),(.88,.009),(.49,.012),(.007,.013)]:
        rows.append([pt(f*q,f*r,h) for q,r in aperture])
    front=car.meshgrid('Fluted safety glass',key,rows,glass,True)
    mesh=front.data
    uv=mesh.uv_layers.new(name='C12 optical mapping')
    for loop in mesh.loops:
        v=mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(12.5+(s*v.x-x)/.238,.5+(v.z-y)/.092)
    # A thin retaining strip over the centre is visible in both lamp states.
    q=x-.618
    car.mesh('Centre lens divider',key,[pt(q+a,b,.014) for a,b in
        [(-.0014,-.038),(.0014,-.038),(.0014,.038),(-.0014,.038)]],[(0,1,2,3)],chrome)
    for k in (-1,1):
        car.tube('Retaining lug',key,[pt(k*.125,.004,.004),pt(k*.125,.012,.007)],.002,rubber)

def grilles(car):
    graphite=material(0x363539,13)
    nearblack=material(0x1f2021,10)
    for i,rail in enumerate(car.info['rear']):
        # Cross-section has a narrow polished edge and a folded underside.
        rows=[]
        for x,y,z in rail:
            rows.append([(x,y+dy,z+dz) for dy,dz in [
              (.002,0),(.002,.007),(.005,.011),(.009,.011),(.013,.008),(.017,-.001)]])
        car.meshgrid(f'Exhaust louvers {i+1:02}', 'body',rows,graphite)
    for s in (-1,1):
        p=[rail[3] for rail in car.info['rear']]
        rail=[(s*.203,y,z+.008)for x,y,z in p[::2]+p[-1:]]
        car.tube('Grille press brace','body',rail,.0034,nearblack)
    for rail in car.info['front']:
        rows=[]
        for x,y,z in rail:
            rows.append([(x,y+dy,z+dz)for dy,dz in [(-.004,0),(-.003,-.006),
                (.002,-.008),(.005,-.001)]])
        car.meshgrid('Duct blade','body',rows,graphite)
    for i,p in enumerate(car.info['front'][0]):
        x,y,z=p
        u,v,w=car.info['front'][-1][i]
        car.tube('Nose vent web','body',[(x,y-.021,z-.002),(u,v+.021,w-.002)],.0038,nearblack)

def ducts(car):
    body=material(0xffffff,1);carbon=material(0x383636,13)
    for info in car.info['fins']:
        s,key=info['side'],info['part']
        rows=[]
        for k in (0,1,3,6,9,10):
            z,y,wall,depth,r=info['sections'][k]
            d=max(.003,depth)
            rows.append([(wall+s*x*d,y+v*r,z)for x,v in [(-.125,-.92),
                (.84,-.683),(1,-.28),(1,.42),(.83,.782),(-.125,1)]])
        strip=car.meshgrid('Scalloped intake spear',key,rows,body,False)
        # Subdivision runs in Blender. Keep the end rings at the two door
        # jambs so the two separate castings still meet when closed.
        mod=strip.modifiers.new('Matched intake tangency','SUBSURF')
        mod.levels=1;mod.render_levels=2
        mod.boundary_smooth='PRESERVE_CORNERS'
    for info in car.info['vanes']:
        side=info['s']
        rows=[]
        for x,y,z in info['curve'][::2]:
            rows.append([(x+side*u,y,z+v)for u,v in
                [(-.006,-.007),(.003,-.003),(.004,.003),(-.004,.012)]])
        car.meshgrid('Scoop turning vane','body',rows,carbon)

def cantrails(car):
    # Match the pressed A and C pillar edges at both ends, then gently roll
    # their profile down into the roof. The rubber channel has its own wall.
    guide=car.info['cantrail']
    for side in (-1,1):
        cap=[];seal=[]
        for x,y,camber,z in guide:
            point=lambda u,h:(x*side*u,y+camber*(1-u*u)+h,z)
            t=min(1,(z-guide[0][3])/.157,(guide[-1][3]-z)/.157)
            height=1-.63*t*t*(3-2*t)
            profile=[point(.95,-.0012)]
            for u in (.95,.961,.982,.998,1):
                lift=.006+.009*sin(pi*(u-.95)/.05)
                profile.append(point(u,lift*height))
            profile.append(point(1,-.002))
            gasket=[point(.941,.0002),point(.943,.0019),point(.949,.0019),
                    point(.951,.0008)]
            if side>0:
                profile.reverse()
                gasket.reverse()
            cap.append(profile)
            seal.append(gasket)
        car.meshgrid('Rolled cantrail','body',cap,material(0xffffff,1))
        car.meshgrid('Header weatherstrip','body',seal,material(0x342c2b,10))


def coachwork(car):
    lining=material(0x341e1c,10)
    for seam in car.info['seams']:
        car.tube(seam['name'],'body',seam['path'],seam['r'],lining)
    for side in (-1,1):lamp(car,side)
    grilles(car)
    ducts(car)
    cantrails(car)

