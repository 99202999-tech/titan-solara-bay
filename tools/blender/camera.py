"""Original ALBA 35 rangefinder, detachable flash and perforated film.

Run in Blender 5.3 with --background --factory-startup -P tools/blender/camera.py.
The bench dimensions below are millimetres. GLB pivots are in metres, Y up,
with the subject in +Z. Place lens at (.002,-.006,.019) and flash at
(0,.0425,0) relative to camera. Roll stands on its own base, away from the body.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from atelier import *

reset()

X, Y, Z = (1,0,0), (0,1,0), (0,0,1)
black, ink, leather, gun = '12141a', '21242a', '2b3034', '48505a'
chrome, satin, pearl = 'd3d9d8', 'bdbfb8', 'f1ebcf'
brass, gold, oxblood = 'b67942', 'eab360', '873427'
red, orange, mint = 'e14d32', 'ff9a37', '5ac4b2'
glass, lake, violet = '102533', '166879', '514977'


class CameraPart(Part):
    def commit(self):
        bmesh.ops.scale(self.mesh, vec=Vector((.001,)*3), verts=list(self.mesh.verts))
        return super().commit()

    def shell(self, lo, hi, width, depth, corner, lip, color, shader, x=0, z=0):
        """Stamped outer cover, with different plan and edge radii."""
        mesh=bmesh.new()
        last=None
        profile=[(lo,lip),(lo+.27*lip,.29*lip),(lo+lip,0),
                 (hi-lip,0),(hi-.27*lip,.29*lip),(hi,lip)]
        w=width*.5-corner
        d=depth*.5-corner
        for y, bevel in profile:
            ring=[]
            radius=corner-bevel
            for k,(xc,zc) in enumerate([(w,d),(-w,d),(-w,-d),(w,-d)]):
                for i in range(7):
                    a=(k+i/6)*pi*.5
                    ring.append(mesh.verts.new(vec((xc+radius*cos(a),y,zc+radius*sin(a)))))
            if last:
                for i in range(len(ring)):
                    mesh.faces.new((last[i-1],ring[i-1],ring[i],last[i]))
            else:
                mesh.faces.new(ring)
            last=ring
        mesh.faces.new(list(reversed(last)))
        self.include(mesh,(x,0,z),color,shader)

    def grip(self, p, radius, depth, ribs, color, axis=Y, rise=.41):
        """Machine-cut flutes, two continuous rings instead of individual boxes."""
        mesh=bmesh.new()
        count=2*ribs
        rings=[]
        for h in [-depth*.5,depth*.5]:
            ring=[]
            for j in range(count):
                a=tau*j/count
                r=radius-(j%2)*rise
                ring.append(mesh.verts.new((cos(a)*r,sin(a)*r,h)))
            rings.append(ring)
        low, high=rings
        for j in range(count):
            mesh.faces.new((low[j-1],low[j],high[j],high[j-1]))
        mesh.faces.new(list(reversed(low)))
        mesh.faces.new(high)
        basis=Vector(Z).rotation_difference(vec(axis).normalized()).to_matrix()
        self.include(mesh,p,color,2,rotation=basis)

    def screw(self, x, y, z, angle=0, side=1, radius=1.35):
        self.pin((x,y,z),radius,.52,satin,2,12,Z,.18)
        self.box((x,y,z+side*.27),(1.39*radius,.31,.16),black,turn=angle)

    def label(self, msg, p, height, color, axis=Z, turn=0, spacing=1.06):
        # Fold the type into this object's topology, including rear/upward text.
        first=len(self.mesh.verts)
        self.text(msg,p,height,color,depth=.044,spacing=spacing,turn=turn+pi if axis==Y else turn)
        if axis!=Z:
            mat=Matrix.Rotation(pi,3,vec(Y)) if axis==(0,0,-1) else Matrix.Rotation(-pi*.5,3,vec(X))
            offset=vec(p)
            self.mesh.verts.ensure_lookup_table()
            for i in range(first,len(self.mesh.verts)):
                v=self.mesh.verts[i]
                v.co=offset+mat@(v.co-offset)


def sunrise(m, x, y, z, size):
    """Three cutout stripes form the ALBA sunrise."""
    for k,w in enumerate((1,.89,.53)):
        m.box((x,y+(k-1)*size*.195,z),(size*w,.143*size,.19),red if k==0 else orange)


def strap_eye(m, side):
    x=side*69
    m.pin((x,11,0),3.7,1.9,gun,2,16,X,.32)
    m.pin((x+1.6*side,11,0),2,3.8,chrome,2,14,X,.3)
    m.pin((x+3.1*side,11,0),3.55,1.35,chrome,2,16,X,.32)
    wire=[(x+2*side,11+4.3*sin(i*tau/20),.97*(1-cos(i*tau/20))+4*cos(i*tau/20))
          for i in range(21)]
    m.pipe(wire,.72,chrome,2,7)
    # Folded leather keeper with a through-rivet, hanging below the split ring.
    m.box((x+2*side,-.55,2),(2.6,17.4,6.7),'78402e',10,1.24,3,.025*side)
    m.pin((x+3.37*side,3.1,2),1.48,.65,brass,2,12,X,.14)


def top_controls(m):
    # Winding drum, sprung lever, ruby shutter release and exposure counter.
    m.pin((-48,41.45,-3),9.2,1.9,gun,2,32,Y,.31)
    m.grip((-48,43.6,-3),8.35,2.7,33,satin)
    m.pin((-48,45.35,-3),7.8,1.25,chrome,2,28,Y,.3)
    m.box((-55.3,46.6,-7.3),(21.2,1.6,5.4),chrome,2,.75,2,-.54,Y)
    m.box((-63.5,46.6,-12.4),(10.2,3.45,5.5),ink,10,1.63,3,-.54,Y)
    m.pin((-48,47.6,-3),4.3,1.7,gun,2,22,Y,.3)
    m.pin((-48,48.5,-3),2.6,.6,chrome,2,18,Y,.16)
    m.box((-48,48.85,-3),(3.8,.14,.56),black,turn=.52,axis=Y)
    m.pin((-53,41.4,10),4.55,1.1,satin,2,22,Y,.22)
    m.pin((-53,42,10),3.82,.35,ink,0,22,Y)
    m.label('24',(-53,42.23,10),2.9,pearl,Y)
    m.pin((-33.8,41.8,6),6.85,2.3,gun,2,28,Y,.49)
    m.pin((-33.8,43.4,6),5.9,1.9,chrome,2,28,Y,.42)
    m.pin((-33.8,44.3,6),4.83,1.35,oxblood,13,28,Y,.34)
    m.lathe((-33.8,45,6),[(-.5,4.35),(.29,4.33),(.68,4.03),(1.08,2.1)],red,13,28,Y)

    # Continuous shutter-speed scale and a retracted rewind crank.
    m.pin((-20.45,41.55,-4),9.76,1.8,black,10,32,Y,.5)
    m.grip((-20.45,44.4,-4),9.45,4.4,40,gun)
    m.pin((-20.45,46.75,-4),9,.84,satin,2,36,Y,.3)
    m.pin((-20.45,47.2,-4),8.16,.33,ink,10,32,Y)
    for k in range(20):
        a=k*tau/20
        m.box((-20.45+7.13*sin(a),47.42,-4+7.13*cos(a)),
              (.36,.13,1.82 if k%4==0 else .87),orange if k==0 else pearl,turn=a,axis=Y)
    m.label('125',(-20.45,47.52,-4),3.45,pearl,Y)
    m.pin((49,41.45,1),11.62,1.9,ink,2,36,Y,.34)
    m.grip((49,43.55,1),11.1,3.4,38,satin)
    m.pin((49,45.55,1),10.75,1.2,chrome,2,36,Y,.35)
    m.pin((49,46.3,1),9.1,.42,gun,2,32,Y)
    m.box((49,47,1),(18.2,1.65,4.7),chrome,2,.72,3,-.44,Y)
    m.pin((55.4,48.15,4),2.43,1.21,black,10,16,Y,.24)
    m.pin((42.3,47.97,-2.16),1.28,.65,satin,2,14,Y,.18)
    # Centre contact and rails can also be viewed without the flash attached.
    m.box((0,41.54,0),(18.9,1.68,16.3),gun,2,.51,2)
    m.box((0,42.38,0),(13.7,.26,15.2),black)
    m.pin((0,42.52,0),1.69,.2,brass,2,14,Y)
    for s in (-1,1):
        m.box((8.54*s,42.52,0),(1.53,2.31,15.73),chrome,2,.29,2)
        m.box((7.38*s,43.5,0),(3.83,.64,15.73),chrome,2,.25,2)


def front(m):
    # Exposed aluminium, leather wrap, rubber fingertip grip and self-timer.
    m.shell(-33.7,16.9,138,37,10,.89,leather,10)
    m.shell(-41,-33.5,138,37,10,1.21,satin,2)
    m.shell(16.7,41,138,37,10,1.46,satin,2)
    m.shell(16.55,17.35,137.9,37.42,10,.24,brass,2)
    m.shell(-34.03,-33.12,137.9,37.46,10,.26,gun,2)
    m.box((-48,-8.8,18),(22.4,46,8.9),ink,10,4.27,5)
    for k in range(10):
        x=-55.85+1.74*k
        m.box((x,-8.8,22.43),(.91,39,.82),'424749',10,.38,2)
    for s in (-1,1):
        m.box((s*59.7,-8.36,18.62),(.74,43.24,.52),'80593b',11)
        for k in range(13):
            m.box((s*59.7,-28+k*3.23,18.96),(.43,1.82,.22),'b58b61',11)
        strap_eye(m,s)
        for k in range(10):
            m.box((68.95*s,-12,1.73*k-7.74),(.49,33.9,.52),'383c3e',10,.21,1)
        m.pin((68.99*s,28,-1),1.48,.46,gun,2,12,X,.14)
        m.box((69.24*s,28,-1),(.12,1.88,.34),black)

    # Recessed bayonet and index marks remain stationary when the lens turns.
    m.box((2,-6,18.8),(56.4,51,5.1),gun,2,2.52,4)
    m.box((2,-6,21.32),(54.6,49.05,1.39),ink,10,.62,3)
    for sx in (-1,1):
        for sy in (-1,1):
            m.screw(2+24.47*sx,-6+20.74*sy,22.15,.84*sx+.45*sy,radius=1.2)
    m.pin((2,-6,21.42),26.1,3.54,chrome,2,56,Z,.82)
    m.pin((2,-6,22.77),25.4,1.52,black,10,56,Z,.35)
    m.box((2,20.8,19.01),(2.64,1.1,.7),red,13,.28,2)
    m.pin((42,-7,19.17),4.56,2.94,gun,2,18,Z,.54)
    m.pin((42,-7,21.14),3.49,1.81,chrome,2,18,Z,.39)
    m.box((45.1,-13.1,22.68),(3.16,16.7,1.54),chrome,2,.75,2,.476)
    m.pin((42,-7,23.76),2.52,1.19,gun,2,16,Z,.29)
    m.box((48.26,-19.35,23.03),(4.9,6.11,2.28),red,13,1.04,3,.476)
    m.pin((41.97,5.49,18.99),3.39,1.65,chrome,2,20,Z,.37)
    m.pin((41.97,5.49,19.99),2.65,.98,black,10,18,Z,.24)
    m.pin((41.97,5.49,20.52),1.85,.56,red,13,16,Z,.25)

    # Maker's plate, independent rangefinder window and coated Albada finder.
    sunrise(m,-55.6,28.27,18.65,7.36)
    m.label('ALBA',(-35.3,28.56,18.58),7.99,ink,spacing=1.17)
    m.label('35',(-13.25,28.56,18.58),7.65,oxblood)
    m.box((-30.6,22.79,18.56),(44.6,.33,.15),brass)
    m.box((5.64,28.57,18.76),(11.82,13.69,2.23),gun,2,1.09,3)
    m.box((5.64,28.57,20),(9.76,11.3,.82),black,10,.39,3)
    m.box((5.64,28.57,20.5),(7.22,8.8,.66),lake,3,.31,3)
    m.box((5.1,30.9,20.87),(4,.52,.11),mint)
    m.box((23.79,28.57,18.69),(17.36,12.12,1.51),ink,10,.74,2)
    for j in range(3):
        for i in range(5-j%2):
            x=17.57+3.1*i+1.55*(j%2)
            m.pin((x,25.9+j*2.7,19.67),1.55,.61,'76664e',2,6)
            m.pin((x,25.9+j*2.7,20),1.21,.23,'c6a567',3,6)
    m.box((47.11,28.57,18.94),(25.93,17.69,3.71),gun,2,1.79,4)
    m.box((47.11,28.57,20.72),(24.13,15.77,1.52),chrome,2,.72,3)
    m.box((47.11,28.57,21.55),(22.36,14.01,.92),black,10,.42,3)
    m.box((47.11,28.57,21.92),(18.75,11.64,.81),glass,3,.39,2)
    m.box((46.1,28.9,22.37),(15.1,8.99,.23),'163c4c',3,.11,1)
    m.box((44.8,32.4,22.51),(10.9,.52,.09),'497480',3)
    m.pin((51.91,28.36,22.55),2.73,.27,gun,2,20)
    m.pin((51.91,28.36,22.69),2.18,.21,glass,3,20)
    for x,y in [(-55,-37.5),(55,-37.5),(-58.83,36.64),(59,36.64)]:
        m.screw(x,y,18.66,x*.83+y*.13)


def rear(m):
    # Film door seam, pressure plate, leather back and two-piece hinge.
    m.box((0,-8.48,-18.68),(117.71,48.81,1.37),black,10,.68,2)
    m.box((0,-8.48,-19.51),(114.25,46.24,2.16),gun,2,1.06,2)
    m.box((0,-8.48,-20.47),(112.3,44.55,1.11),leather,10,.53,2)
    for k in range(5):
        m.pin((57.84,-27.26+k*9.39,-20.23),1.63,9.12,gun if k%2 else chrome,2,12,Y,.19)
    for k in range(6):
        m.box((-43.73,6.2-k*3.65,-21.21),(18.17,1.52,1.62),ink,10,.75,3,-.08)
    m.box((-58,-9,-18.97),(5,30.47,2.85),satin,2,1.39,3)
    m.box((-58,-4,-20.46),(3.4,11.47,1.43),gun,2,.58,2)

    # A folded bank receipt under the film memo. The exposed ruled edge and
    # handwritten pencil strokes make this camera feel used rather than pristine.
    m.box((9.3,-7.5,-21.03),(41.1,32.73,.95),black,10,.46,2)
    m.box((7.73,-3.3,-21.66),(29.74,31.29,.43),'b6c4ac',11,.19,2,-.102)
    m.box((6.4,10.26,-21.95),(24.81,.49,.21),'597e70',turn=-.102)
    for k in range(4):
        m.box((4.3+4.1*k,8.8-.42*k,-21.95),(2.58,.29,.12),gun,turn=-.106)
    m.box((9.3,-7.65,-22.05),(35.2,25.04,.48),pearl,11,.23,2)
    m.box((9.3,-.31,-22.36),(34.67,8.9,.24),'db7c2d')
    m.box((9.3,-5.24,-22.44),(34.67,1.21,.15),oxblood)
    m.label('ALBA',(9.3,-.34,-22.52),5.08,black,(0,0,-1),spacing=1.3)
    m.label('400',(9.3,-12.56,-22.41),8.3,ink,(0,0,-1),spacing=1.17)
    for side in (-1,1):
        m.box((9.3+17.6*side,-8.91,-22.61),(2.72,26.3,2.42),gun,2,.77,2)
    m.box((9.3,-21.41,-22.39),(37.9,3.31,2.82),satin,2,.97,2)

    # Soft eyecup, flash ready lamp and user-adjustable film-speed reminder.
    m.box((47.11,28.43,-19.4),(26.87,17.39,3.69),gun,2,1.83,4)
    m.box((47.11,28.43,-22.34),(24.43,15.17,5.33),ink,10,2.64,4)
    m.box((47.11,28.43,-24.86),(17.82,11.93,1.11),black,10,.54,3)
    m.box((47.11,28.43,-25.5),(13.94,9.26,.53),lake,3,.25,2)
    m.box((47.11,28.43,-25.8),(11.2,7.44,.27),glass,3,.13,2)
    for k,c in enumerate([red,mint]):
        m.pin((28.71,25.8+k*6,-18.97),2.14,1.27,gun,2,14)
        m.pin((28.71,25.8+k*6,-19.85),1.48,.78,c,13,14)
    m.pin((-39,28,-19.12),9.2,1.78,gun,2,28,Z,.48)
    m.grip((-39,28,-21.09),8.33,2.75,27,chrome,Z)
    m.pin((-39,28,-22.58),7.8,.86,ink,10,28,Z,.28)
    for k in range(17):
        a=k*tau/17
        m.box((-39-6.46*sin(a),28+6.46*cos(a),-23.04),
              (.43,1.28,.15),orange if k==0 else pearl,turn=a)
    m.label('ASA',(-39,28,-23.11),3.48,pearl,(0,0,-1))
    for k in range(3):
        m.box((-11,26+k*2.35,-18.58),(27,.78,.28),gun)
    for x,y in [(-54.4,-37.4),(54.4,-37.4),(-58.2,28),(58.2,-26)]:
        m.screw(x,y,-18.64,x*.3-y*.17,-1)


def patina(m):
    # Tiny clusters of worn nickel at contact edges, away from moving controls.
    for x,y,w,k in [(-58,38.52,3.8,.04),(-26,38.13,2.01,-.21),(-31,-39.5,4.61,.09),
                    (-33.2,-38.9,2.1,.11),(42,-38.91,2.18,-.18),(55,18.97,3.11,.16)]:
        m.box((x,y,18.56),(w,.18,.12),'897a64',2,turn=k)
    m.pin((2,-41.14,-2),5.81,.42,gun,2,24,Y)
    m.pin((2,-41.43,-2),3.95,.36,brass,2,20,Y)
    m.pin((2,-41.67,-2),2.77,.25,black,10,20,Y)
    m.pin((-42,-41.21,3),2.84,.76,chrome,2,16,Y,.23)


def body():
    m=CameraPart('camera')
    front(m)
    rear(m)
    top_controls(m)
    patina(m)
    return m.commit()


def ring(m, lo, hi, radius, bore, color, shader=2, edge=.34, n=52):
    contour=[(lo,radius-edge),(lo+edge,radius),(hi-edge,radius),
             (hi,radius-edge),(hi,bore+edge),(hi-edge,bore),(lo,bore)]
    m.lathe((0,0,0),contour,color,shader,n,caps=False)


def lens():
    m=CameraPart('lens')
    m.lathe((0,0,0),[(2.13,23.36),(4.5,23.36),(5.4,24.38),(7.7,24.38),
                     (8.25,22.64),(12.47,22.64),(12.9,21.95),(29.7,21.95)],gun,2,52)
    ring(m,5.1,7.88,24.8,23.89,chrome,edge=.27)
    ring(m,7.99,9.12,23.94,22.33,brass,edge=.26)
    m.grip((0,0,11.76),23.67,4.52,74,ink,Z,.5)
    ring(m,14.01,17.92,23.06,21.61,satin)
    for k in range(52):
        a=k*tau/52
        m.box((-23.09*sin(a),23.09*cos(a),16.87),
              (.5,.15,1.9 if k%4==0 else .98),red if k==0 else black,turn=a)
    ring(m,17.61,18.64,23.62,21.18,gun,edge=.24)
    m.grip((0,0,23.42),24.27,9.57,66,ink,Z,.68)
    ring(m,28.28,30.26,23.67,21.66,chrome)
    ring(m,30.12,33.29,23.27,20.27,gun)
    ring(m,33.02,34.41,23.48,22.39,satin,edge=.23)
    ring(m,31.1,33.38,22.67,16.22,black,10)
    ring(m,32.27,33.46,16.6,15.78,brass,edge=.18)
    # Individual raised letters follow the curvature of the filter thread.
    for caption,base,step in [('ALBA   38 mm',1,.148),('1:2.0   0717',-1,.125)]:
        for i,ch in enumerate(caption):
            if ch==' ':
                continue
            a=(i-.5*(len(caption)-1))*step
            m.label(ch,(19.47*sin(a),base*19.47*cos(a),33.47),2.98,pearl,turn=-base*a)
    for s in (-1,1):
        m.pin((19.5*s,0,33.5),.72,.23,red,13,12)

    # Recessed optical stack. The coated convex elements show different
    # reflections as the player turns the camera under the studio lights.
    ring(m,26.8,32.7,16.01,14.76,ink,10)
    ring(m,28.34,31,14.88,14.24,gun,edge=.18)
    ring(m,28.93,30.16,14.44,13.69,violet,3,edge=.17)
    m.lathe((0,0,0),[(28.3,13.77),(30,13.73),(30.75,12.19),(31.49,10.07),
                     (31.7,9.5)],'104b5c',3,48)
    m.lathe((0,0,0),[(31.6,9.54),(31.9,8.94),(32.11,7.65)],glass,3,48)
    m.pin((0,0,32.17),7.51,.21,ink,2,36)
    # Nine aperture leaves. Each meets the next on one common edge.
    for k in range(9):
        blade=bmesh.new()
        prev=None
        for radius,turn in [(5.22,0),(6.09,.106),(7.54,.409)]:
            row=[]
            for j in range(2):
                a=(k+j)*tau/9+turn
                row.append(blade.verts.new(vec((radius*cos(a),radius*sin(a),32.44-.117*j))))
            if prev:
                blade.faces.new((prev[0],row[0],row[1],prev[1]))
            prev=row
        m.include(blade,(0,0,0),'304353',2)
    m.pin((0,0,32.51),5.48,.24,'090e1b',3,9)
    m.lathe((0,0,0),[(32.55,4.9),(32.8,3.54),(32.94,.97)],'11172b',3,28)
    return m.commit()


def flash():
    m=CameraPart('flash')
    m.box((0,.29,0),(14.91,.54,14.31),chrome,2,.22,2)
    m.box((0,1.6,0),(10.24,2.4,11.97),ink,10,.64,2)
    m.grip((0,3.98,0),10.85,3.14,31,gun)
    m.pin((0,5.72,0),9.35,1.77,satin,2,26,Y,.35)
    m.box((0,9.46,0),(16.53,7.39,13.85),black,10,1.32,3)
    m.shell(12,44,58,31,4.19,1.81,ink,10)
    m.shell(13.45,17.68,58.4,31.56,4.4,.74,satin,2)
    m.box((0,30,15.25),(53.2,23.48,3.54),gun,2,1.72,3)
    m.box((0,30,16.78),(50.66,20.82,1.87),satin,2,.92,3)
    m.box((0,30,17.71),(47.96,17.88,.97),pearl,13,.44,2)
    for k in range(9):
        m.box((0,22.52+1.87*k,18.19),
              (46.66,1.25,.84),'ccc9b8',3,.37,2)
    for x in [-20.72,-17.29,17.29,20.72]:
        m.box((x,30,18.62),(.37,17.6,.18),pearl,13)
    for s in (-1,1):
        for k in range(3):
            m.box((29*s,24+k*2.85,0),(.38,1.25,15.87),gun,2)
    m.box((0,29.3,-15.52),(50.92,19.92,1.28),gun,2,.61,2)
    m.box((0,29.3,-16.16),(48.72,17.47,.74),black,10,.34,2)
    m.pin((14.74,29,-16.67),7.15,.88,chrome,2,24,Z,.24)
    m.grip((14.74,29,-18.48),6.37,3.26,23,gun,Z)
    m.pin((14.74,29,-20.28),5.81,.68,ink,10,20,Z,.2)
    m.box((15.77,31.39,-20.66),(.86,4.31,.17),pearl,turn=-.41)
    m.pin((-17.89,30.4,-16.67),3.37,1.15,chrome,2,16)
    m.pin((-17.89,30.4,-17.58),2.63,1.12,red,13,16,Z,.45)
    for k in range(4):
        m.box((-5,24.17+3.46*k,-16.61),(12.57,1.41,.2),[mint,gold,orange,red][k])
    return m.commit()


def film():
    m=CameraPart('roll')
    m.pin((0,21.26,0),12.41,40.31,'e8a534',0,36,Y,.27)
    m.pin((0,2.1,0),12.77,3.54,black,10,36,Y,.54)
    m.pin((0,.76,0),8.83,1.52,gun,2,26,Y,.21)
    m.pin((0,40.85,0),12.76,3.42,ink,10,36,Y,.43)
    m.pin((0,43.04,0),8.58,1.92,gun,2,28,Y,.32)
    m.pin((0,44.68,0),5.87,3.19,black,10,22,Y,.19)
    for s in (-1,1):
        m.box((s*3.48,46.84,0),(2.81,2.82,5.64),ink,10,.37,2)
    for y,h,color in [(8.44,6.99,oxblood),(12.47,1.64,red),(36.55,3.59,red)]:
        m.pin((0,y,0),12.49,h,color,0,36,Y)
    # Wrap the paper and its ink around the cylinder. Raised type stays
    # clear of the substrate even at the ends of the widest glyphs.
    for lo,hi,arc,radius,color in [(14.26,33.92,.723,12.55,pearl),(15.62,17.29,.612,12.68,red)]:
        sticker=bmesh.new()
        prev=None
        for i in range(19):
            a=arc*(i/9-1)
            row=[sticker.verts.new(vec((radius*sin(a),y,radius*cos(a)))) for y in (lo,hi)]
            if prev:
                sticker.faces.new((prev[0],row[0],row[1],prev[1]))
            prev=row
        m.include(sticker,(0,0,0),color,11)
    first=len(m.mesh.verts)
    m.label('ALBA',(0,29.3,12.77),3.48,ink)
    m.label('400',(0,21.9,12.77),5.15,ink)
    m.mesh.verts.ensure_lookup_table()
    for i in range(first,len(m.mesh.verts)):
        v=m.mesh.verts[i]
        a=v.co.x/12.77
        radius=-v.co.y
        v.co.x=radius*sin(a)
        v.co.y=-radius*cos(a)
    m.box((11.97,21.68,4.35),(4.36,37.73,3.18),black,10,.61,2)
    # Continuous film leader with punched sprocket holes along both edges.
    film_mesh=bmesh.new()
    def edge(t):
        span=4.04*max(0,t-6.1)
        x=13.7+4.57*t
        z=4.38+10.7*(1-cos(t*.367))
        row=(3.82+span,5.64+span,7.53+span,35.27,37.16,38.98)
        return [film_mesh.verts.new(vec((x,y,z))) for y in row]
    first=edge(0)
    for i in range(9):
        for punched,t in enumerate([i+.56,i+1]):
            last=edge(t)
            for k in range(5):
                if not punched and k in (1,3):
                    continue
                film_mesh.faces.new((first[k],last[k],last[k+1],first[k+1]))
            first=last
    film_mesh.normal_update()
    bmesh.ops.solidify(film_mesh,geom=list(film_mesh.faces),thickness=.16)
    m.include(film_mesh,(0,0,0),'6f3727',13)
    return m.commit()


parts=[body(),lens(),flash(),film()]
export('camera.glb',parts)

