"""Original South Pier fittings for TITAN in Blender 5.3.1.

The game uses Y up and +Z for the serving side. The glTF UV on wood is
measured in metres. The U coordinate always runs along the grain.
"""
from math import sin,cos,pi,tau,sqrt,atan2
from atelier import Part as Base, vec, bmesh, Vector, finish

SIDES=(-1,1)
UP=(0,1,0)
EAST=(1,0,0)
SOUTH=(0,0,1)
IVORY='f8eaca'
CHALK='fff5df'
CREAM='ffe1aa'
SILVER='cacdc6'
STEEL='8e9ba2'
IRON='475365'
SHADOW='372a31'
BLACK='13182a'
NAVY='162d45'
BLUE='2d699c'
MARINE='054c61'
AQUA='49cebf'
SEA='138e90'
TEAL='267574'
RUST='9d513b'
OCHRE='c47c4c'
COPPER='b76d42'
BRASS='d89b53'
GOLD='f9c253'
HONEY='ffde85'
SUN='ffae3e'
ORANGE='e16b32'
SCARLET='de4947'
SALMON='fc7a5a'
ROSE='ed7190'
FLAMINGO='ffb7ac'
ICE='adecd8'
PINE='24765f'
OLIVE='83a852'
LIME='bdd958'
AUBERGINE='51384d'
CEDAR='9e613c'
OAK='bc8756'
SAND='daab78'
WALNUT='714630'
UMBRA='57382e'
PAINT,METAL,GLASS,GLOW,LAMP,FABRIC,ACCENT,GLOSS,STRIP,TEAK=1,2,3,4,5,11,12,13,32,51


class Piece(Base):
    """Rigid mesh with optional per-board planar timber coordinates."""
    def __init__(self,name):
        super().__init__(name)
        self.boards=[]

    def timber(self,first,u=EAST,v=SOUTH,offset=None):
        # Tag the polygon span of one solid. No two boards share the exact
        # same cut through the texture, even when their lengths coincide.
        i=len(self.boards)
        uv=offset or ((i*7.3181)%31,(i*1.93971)%9)
        self.boards.append((first,len(self.mesh.faces),vec(u).normalized(),vec(v).normalized(),uv))

    def plank(self,p,size,color,u=EAST,v=SOUTH,r=0,n=1,turn=0,axis=SOUTH,offset=None):
        first=len(self.mesh.faces)
        self.box(p,size,color,TEAK,r,n,turn,axis)
        self.timber(first,u,v,offset)

    def commit(self,weighted=True):
        obj=super().commit(weighted)
        if not self.boards:return obj
        mesh=obj.data
        uv=mesh.uv_layers.new(name='Sawn metres',do_init=False)
        for start,end,u,v,(x,y) in self.boards:
            side=u.cross(v).normalized()
            for i in range(start,end):
                f=mesh.polygons[i]
                if not mesh.materials[f.material_index].name.startswith('T51-'):
                    raise ValueError(f'Bad board interval in {self.name} at face {i}')
                # Use end-grain across a cut and the adjacent tangent on
                # narrow sides. Blender inverts V when writing glTF.
                a=side if abs(f.normal.dot(u))>.816 else u
                b=side if abs(f.normal.dot(v))>.816 else v
                for index in f.loop_indices:
                    p=mesh.vertices[mesh.loops[index].vertex_index].co
                    uv.data[index].uv=(x+p.dot(a),1-y-p.dot(b))
        return obj


def polygon(m,points,color,shader=0):
    mat=finish(color,shader)
    if mat not in m.mats:m.mats.append(mat)
    index=m.mats.index(mat)
    face=m.mesh.faces.new(points)
    face.material_index=index


def sheet(m,points,color,shader=0,closed=False,caps=False,palette=None):
    rows=[[m.mesh.verts.new(vec(p)) for p in path] for path in points]
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        for i in range(len(a) if closed else len(a)-1):
            k=(i+1)%len(a)
            col,material=palette(j,i) if palette else (color,shader)
            polygon(m,(a[i],a[k],b[k],b[i]),col,material)
    if caps:
        polygon(m,list(reversed(rows[0])),color,shader)
        polygon(m,rows[-1],color,shader)


def curve(a,b,c,d,steps=8):
    return [tuple((1-t)**3*x+3*t*(1-t)**2*y+3*t*t*(1-t)*z+t**3*w
             for x,y,z,w in zip(a,b,c,d)) for t in (j/steps for j in range(steps+1))]


def rounded(w,h,r,n):
    out=[]
    for i,(dx,dy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for j in range(n+1):
            q=(i+j/n)*pi*.5
            out.append((dx*(w*.5-r)+r*cos(q),dy*(h*.5-r)+r*sin(q)))
    return out


def panel(m,p,w,h,r,profile,color,shader=0,n=4,caps=True):
    x,y,z=p
    edges=[[(x+a,y+b,z+t) for a,b in rounded(w-2*d,h-2*d,r-d,n)] for t,d in profile]
    sheet(m,edges,color,shader,True,caps)


def tier(m,p,w,d,r,profile,color,shader=0,n=4,caps=True):
    x,y,z=p
    edges=[[(x+a,y+t,z-b) for a,b in rounded(w-2*s,d-2*s,r-s,n)] for t,s in profile]
    sheet(m,edges,color,shader,True,caps)


def sphere(m,p,axes,color,shader=0,n=12,lat=7):
    x,y,z=p;rx,ry,rz=axes
    paths=[]
    for k in range(lat+1):
        a=-pi*.497+.994*pi*k/lat
        paths.append([(x+rx*cos(a)*cos(q),y+ry*sin(a),z-rz*cos(a)*sin(q)) for q in (tau*i/n for i in range(n))])
    sheet(m,paths,color,shader,True,True)


def ring(m,p,r,t,color,shader=METAL,n=20,n2=5,axis=SOUTH):
    x,y,z=p
    if axis==UP:
        pts=[(x+r*cos(a),y,z+r*sin(a)) for a in (tau*i/n for i in range(n))]
    elif axis==EAST:
        pts=[(x,y+r*sin(a),z+r*cos(a)) for a in (tau*i/n for i in range(n))]
    else:
        pts=[(x+r*cos(a),y+r*sin(a),z) for a in (tau*i/n for i in range(n))]
    m.pipe(pts+[pts[0]],t,color,shader,n2)


def vertical(m,x,z,y0,y1,r,color=STEEL,shader=METAL,n=8):
    m.pin((x,(y0+y1)/2,z),r,y1-y0,color,shader,n,UP)


def nameplate(m,msg,p,h,w,color=CREAM,shader=STRIP,depth=.009,spacing=1.04):
    # A shallow physical extrusion. Fit the word to the actual bezel rather
    # than assuming a fixed width for capitals such as I, M or W.
    start=len(m.mesh.verts)
    m.text(msg,p,h,color,shader,depth,spacing)
    m.mesh.verts.ensure_lookup_table()
    vs=[m.mesh.verts[i] for i in range(start,len(m.mesh.verts))]
    lo=min(v.co.x for v in vs);hi=max(v.co.x for v in vs)
    base=(lo+hi)*.5
    scale=min(w/(hi-lo),1.296)
    for v in vs:v.co.x=p[0]+(v.co.x-base)*scale


def star(m,p,outer,inner,segments,color,shader=0):
    x,y,z=p
    ctr=m.mesh.verts.new(vec(p))
    vs=[]
    for j in range(segments*2):
        a=j*pi/segments
        r=inner if j%2 else outer
        vs.append(m.mesh.verts.new(vec((x+sin(a)*r,y+cos(a)*r,z))))
    for j,v in enumerate(vs):polygon(m,(ctr,vs[(j+1)%len(vs)],v),color,shader)

