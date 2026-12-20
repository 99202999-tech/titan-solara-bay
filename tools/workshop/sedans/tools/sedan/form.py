"""F88 coachbuilding surfaces in the game's metre / Y-up vehicle space."""
from math import sin,cos,pi
from mathutils import Vector
from coach import Car,bevel,vec
from materials import material as mat

def blend(a,b,t):
    return a+(b-a)*t

def steps(a,b,n):
    return [blend(a,b,i/n) for i in range(n+1)]

def door(s):
    return 'left' if s<0 else 'right'

def closed(obj):
    obj.hide_render=True
    return obj

def finish(obj,shade=1,uv=None):
    data=obj.data
    if shade!=1:
        field=data.attributes.new('c12_ao','FLOAT','POINT')
        for i,k in enumerate(field.data):
            k.value=shade(i) if callable(shade) else shade
    if uv:
        layer=data.uv_layers.new(name='C12 optical mapping')
        for i,loop in enumerate(data.loops):layer.data[i].uv=uv(loop.vertex_index)
    return obj

def contour(cx,cz,rx,rz,r,n=2):
    # Rounded rectangle. Each corner has its own tangent pair, so the long
    # planar surfaces keep their reflections when the profile is tapered.
    r=min(r,rx*.97,rz*.97)
    return [(cx+s*(rx-r)+r*cos(a),cz+t*(rz-r)+r*sin(a))
      for j,(s,t) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1)))
      for a in steps(j*pi/2,(j+1)*pi/2,n)]

class Sedan(Car):
    def __init__(self,info):
        super().__init__(info)
        self.key=info['key']
        self.root.name='01 • '+info['name']
        self.car.name='F88 • '+info['name']
        self.cab=self.key=='cab';self.police=self.key=='patrol'
        self.sport=self.key=='saloon'
        self.proxy=False
        self.L=info['length']*.5
        self.a=self.L-.083
        self.w=info['width']*.5
        self.f=info['left']['pivot'][2]
        self.b=info['left']['stand'][2]+.032
        self.sill=info['left']['sill']
        self.floor=self.sill-.077
        self.hip=info['left']['seat'][1]
        self.axles=info['wheels'][1::2]
        self.high,self.waist,self.bonnet,self.aTop,self.cTop,self.deck,self.roofW={
          'cab':(1.493,.949,-1.114,-.529,.891,1.585,.737),
          'patrol':(1.447,.921,-1.19,-.52,.829,1.639,.734),
          'saloon':(1.418,.899,-1.108,-.471,.756,1.538,.704)}[self.key]
        self.paint=mat(0xffffff,1,finish='Fleet enamel')
        self.pale=mat(0xf0f0ef,1,finish='Return enamel')
        self.silver=mat(0xc8c9ca,2,finish='brushed')
        self.chromium=mat(0xe4e1d9,2,finish='lathe')
        self.cast=mat(0x727274,2)
        self.ebony=mat(0x1d2027,13)
        self.void=mat(0x10141b,10)
        self.seal=mat(0x28272a,10,finish='rubber')
        self.shadow=mat(0x181a20,10)
        self.amber=mat(0xffcd6b,5)
        self.royal=mat(0x1c3455,13)
        self.wood=mat(0x713729 if self.cab else 0x39211e,13)
        self.cloth=mat(0x925332 if self.cab else 0x374251 if self.police else 0x69574c,11)
        self.panel=mat(0x522f26 if self.cab else 0x272d3b if self.police else 0x403531,11)
        self.piping=mat(0xd38b54 if self.cab else 0x687387 if self.police else 0xbba089,11)
        self.tint=mat(0x243949,3)
        self.gasket=mat(0x151519,10)
        self.mirror=mat(0x9caab5,3)

    def attach(self,obj,part):
        if self.proxy:part='traffic'
        super().attach(obj,part)
        if part=='traffic':closed(obj)
        return obj

    def belt(self,z):
        # Distinct pressed character lines, with more crown towards both ends.
        a=max(0,(-z-.94)/(self.a-.94))
        b=max(0,(z-1.6)/(self.a-1.6))
        return self.waist+.018*z-.081*a**1.65-.054*b**1.78

    def width(self,z):
        t=max(0,(abs(z)-self.a+.357)/.357)
        return self.w-.007*(z/self.a)**2-.091*t**2.67

    def side(self,s,z,y,d=0):
        v=max(0,min(1,(y-self.floor)/(self.belt(z)-self.floor)))
        return (s*(self.width(z)-.072*(1-v)**3.6-.064*v**16+d),y,z)

    def roof(self,z):
        u=(z-self.aTop)/(self.cTop-self.aTop)
        return self.high-.024*(2*u-1)**2+.004*(u-.5)

    def frame(self,s,z,t,d=0):
        base=self.side(1,z,self.belt(z))[0]
        u=(z-self.aTop)/(self.cTop-self.aTop)
        top=self.roofW-.018*(2*u-1)**2
        return s*(blend(base,top,t)+.018*sin(pi*t)+d),blend(self.belt(z),self.roof(z)-.033,t),z

    def edge(self,end,t):
        if end<0:return blend(self.bonnet,self.aTop,t)-.036*sin(t*pi)
        return blend(self.deck,self.cTop,t)+.035*sin(t*pi)

    def screen(self,end,t,u):
        # The lower lip continues into the bonnet, the upper into the header.
        z=self.edge(end,t)
        x,y,_=self.frame(1,z,t)
        return (u*x,y+blend(.013,.033,t)*(1-u**4),z+end*(1-u*u)*blend(.093,.049,t))

    def flank(self,name,rows,finish,s,part='body'):
        # Match the underlying analytic surface across the shut lines. The
        # panels keep distinct edge vertices and movable hinges, but share
        # the same tangent field, even at the curved ends of a wing.
        obj=self.sheet(name,rows,finish,part,(s,0,0))
        normals=[]
        e=.0003
        for vertex in obj.data.vertices:
            _,z,y=vertex.co
            z=-z
            y=min(y,self.belt(z)-e*1.1)
            dy=(self.side(1,z,y-e)[0]-self.side(1,z,y+e)[0])/(2*e)
            dz=(self.side(1,z-e,y)[0]-self.side(1,z+e,y)[0])/(2*e)
            normals.append(vec((s,dy,dz)).normalized())
        obj.data.normals_split_custom_set_from_vertices(normals)
        return obj

    def sheet(self,name,rows,mat,part='body',out=None,smooth=True,shade=1):
        if out:
            nr=len(rows);nc=len(rows[0]);i=(nr-2)//2;j=(nc-2)//2
            a,b,c=(Vector(p) for p in (rows[i][j],rows[i][j+1],rows[i+1][j]))
            if (b-a).cross(c-a).dot(Vector(out))<0:rows=rows[::-1]
        return finish(self.meshgrid(name,part,rows,mat,False,smooth),shade)

    def line(self,name,path,r,mat,part='body',loop=False):
        return self.tube(name,part,path,r,mat,4,loop)

    def box(self,name,center,size,mat,r=0,part='body',tilt=0,steps=1):
        x,y,z=center
        a,b,c=(q*.5 for q in size)
        pts=[(x+i,y+j*cos(tilt)-k*sin(tilt),z+j*sin(tilt)+k*cos(tilt))
          for i in (-a,a) for j in (-b,b) for k in (-c,c)]
        fs=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
        obj=self.mesh(name,part,pts,fs,mat,False)
        return bevel(obj,r,steps) if r and not self.proxy else obj

    def rings(self,name,rows,mat,part='body',smooth=True):
        n=len(rows[0]);end=(len(rows)-1)*n
        pts=[p for row in rows for p in row]
        f=[list(range(n)),list(range(end,end+n))]
        f.extend((a+i,a+j,a+j+n,a+i+n)for a in range(0,end,n)
          for i in range(n)for j in [(i+1)%n])
        obj=self.mesh(name,part,pts,f,mat,smooth,True)
        # Keep the cap highlights crisp with non-planar side walls.
        for poly in obj.data.polygons:
            if len(poly.vertices)>4:poly.use_smooth=False
        return obj

    def loft(self,name,profiles,mat,part='body',n=2):
        return self.rings(name,[[(u,y,v) for u,v in contour(x,z,rx,rz,r,n)]
          for x,y,z,rx,rz,r in profiles],mat,part)

    def lens(self,name,role,rows,col,out):
        obj=self.sheet(name,rows,mat(col,36,role),out=out)
        w=len(rows[0]);h=len(rows)
        return finish(obj,uv=lambda i:(role*2+(i%w)/(w-1),i//w/(h-1)))
