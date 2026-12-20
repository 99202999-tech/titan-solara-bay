"""BRISA 87 — original dashboard FM/AM receiver and Solara compact cassette.

Run with Blender 5.3.1 in background mode using --python-exit-code 1.
Dimensions on the workshop drawings below are millimetres. GLB dimensions
are metres in game space, with the face of every part pointing along +Z.

Assembly in millimetres, relative to the centre of the 180 × 50 fascia:
    radioDial ×2       (±71.5, 0, 1.8)       turn around Z
    radioNeedle        (−41 … 41, 13.5, 2.4) 88 … 108 MHz
    cassette           (0, −3, 40 … −33.5)  rotate about X by −π/2 first
    cassetteSpool ×2   (±21.25, 4, 0)        in cassette space, turn around Z
"""
import sys
from pathlib import Path
from math import cos, sin, tau, pi

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from atelier import Part, reset, export, vec, bmesh

reset()
parts = []
ink, black, rubber = '161d29', '090f18', '222b35'
graphite, slate, blue = '303b47', '52616a', '143638'
alloy, chrome, light = '9ca8ac', 'd2d7d4', 'f7edd1'
gold, amber, coral = 'c99752', 'ffbd50', 'ff5538'
mint, sea, paper = '81f2ce', '27aa9a', 'ffe6b4'
film = '4b2d26'
across, up = (1, 0, 0), (0, 1, 0)


def mm(values):
    return tuple(i * .001 for i in values)


class Hardware(Part):
    def block(self, x, y, z, w, h, d, color, shader=0, edge=0, segments=2, turn=0):
        self.box(mm((x,y,z)), mm((w,h,d)), color, shader, edge*.001, segments, turn)

    def disc(self, x, y, z, r, d, color, shader=0, n=20, edge=0, axis=(0,0,1)):
        self.pin(mm((x,y,z)), r*.001, d*.001, color, shader, n, axis, edge*.001)

    def turned(self, x, y, contour, color, shader=0, n=40, solid=False):
        self.lathe(mm((x,y,0)), [mm(p) for p in contour], color, shader, n, caps=solid)

    def label(self, msg, x, y, z, h, color, shader=0, spacing=1.04, depth=0):
        self.text(msg, mm((x,y,z)), h*.001, color, shader, depth*.001, spacing)

    def print_shape(self, pts, z, color, shader=0):
        # Silk-screen graphics are actual die-cut polygons on the face.
        mesh = bmesh.new()
        mesh.faces.new([mesh.verts.new(vec(mm((x,y,z)))) for x,y in pts])
        self.include(mesh, (0,0,0), color, shader)

    def sweep(self, sections, color, shader=0, caps=False):
        # A series of closed transverse contours. All share their vertices
        # through each chamfer, even on the knurled knobs and tapered apertures.
        mesh = bmesh.new()
        rings = [[mesh.verts.new(vec(mm(p))) for p in section] for section in sections]
        for a,b in zip(rings,rings[1:]):
            for i in range(len(a)):
                mesh.faces.new((a[i-1],a[i],b[i],b[i-1]))
        if caps:
            mesh.faces.new(list(reversed(rings[0])))
            mesh.faces.new(rings[-1])
        self.include(mesh, (0,0,0), color, shader)

    def frame(self, contour, color, shader=0, caps=False, n=4):
        # Rows are [centre X and Y, depth, width, height, corner radius].
        # The inside opening is free to depart from the centre of the case.
        def section(x,y,z,w,h,r):
            out = []
            for j,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
                for i in range(n+1):
                    a = .5*pi*(j+i/n)
                    out.append((x+sx*(w*.5-r)+r*cos(a), y+sy*(h*.5-r)+r*sin(a), z))
            return out
        self.sweep([section(*row) for row in contour], color, shader, caps)

    def tile(self, x, y, z, w, h, r, d, color, shader=0, bevel=.15, n=3):
        e = min(bevel, d*.43, r*.75)
        rows = [(x,y,z-d,w,h,r)]
        if e:
            rows.append((x,y,z-e,w,h,r))
        rows.append((x,y,z,w-e*2,h-e*2,r-e))
        self.frame(rows, color, shader, True, n)

    def screw(self, x, y, z, a=0, r=1.12):
        self.disc(x,y,z-.13,r+.23,.34,black,10,14)
        self.disc(x,y,z+.055,r,.31,alloy,2,14,.095)
        for t in (a,a+pi*.5):
            self.block(x,y,z+.22,1.42*r,.28*r,.033,ink,10,turn=t)

    def finish(self):
        parts.append(self.commit())


def chassis(m):
    # Folded metal enclosure, vent banks and an insulated antenna connector.
    for s in (-1,1):
        m.block(0,23.73*s,-61,177,1.4,110,alloy,2,.49)
        m.block(88*s,0,-61,1.4,46.6,110,alloy,2,.45)
        for j in range(13):
            m.block(88.74*s,.6,-96+j*5.45,.12,22,2.4,slate,10)
        for x in (-64,64):
            for j in range(9):
                m.block(x,24.45*s,-94+j*7.36,26,.1,3.8,slate,10)
                m.block(x,24.55*s,-95.7+j*7.36,25,.22,.52,chrome,2)
    m.block(0,0,-115.3,175.6,46.9,1.4,alloy,2,.38)
    # Flush, recessed inputs and the rear heat sink stay inside DIN depth.
    for i in range(15):
        m.block(-73+3.4*i,1,-116.7,1.4,32,1.8,slate,2,.23)
    m.block(23,-.5,-116.7,37,18,1.8,ink,10,.4)
    for i in range(8):
        for y in (-4.2,3.2):
            m.block(8+4.25*i,y,-117.74,2.24,2.85,.56,gold,2)
    m.disc(66,0,-116.8,5.1,2.2,alloy,2,20,.42)
    m.disc(66,0,-117.98,3.5,.24,black,10)
    m.disc(66,0,-118.16,1.32,.37,gold,2,12)
    # The outer moulding rolls into an open cassette throat. No opaque card
    # sits across the aperture, which accepts the full 100.4 × 12 tape.
    m.frame([(0,0,-8,179,49,3.6),(0,0,-7.5,179.83,49.83,3.75),
             (0,0,-1.25,179.83,49.83,3.75),(0,0,-.55,179.6,49.6,3.56),
             (0,0,0,178.2,48.2,3.1),(0,-3,0,104.8,14.2,1.86),
             (0,-3,-72,104.8,14.2,1.86)],graphite,10,n=6)
    m.frame([(0,0,-1.48,180,50,3.7),(0,0,-.95,180,50,3.7),
             (0,0,-.58,179.86,49.73,3.55),(0,0,-.51,179.14,49.1,3.32)],chrome,2)
    m.frame([(0,0,.02,177.7,47.7,2.9),(0,0,.18,176.8,46.8,2.68),
             (0,0,.19,175.78,45.78,2.31)],slate,2)
    for x in (-85.4,85.4):
        for y in (-19.9,19.9):
            m.screw(x,y,.16,x*y*.024)
    for s in (-1,1):
        m.block(0,-3+s*6.92,-37,104.2,.43,69.8,black,10)
        m.block(52.15*s,-3,-37,.49,13.4,69.8,black,10)
    m.block(0,-3,-72,105,14.3,1.2,black,10)
    m.frame([(0,-3,-.24,109.8,16.9,2.54),(0,-3,1.24,109.8,16.9,2.54),
             (0,-3,1.57,109.04,16.14,2.26),(0,-3,1.57,106.9,15.46,2.07),
             (0,-3,1.31,106.24,14.8,1.91),(0,-3,.03,104.76,14.2,1.84),
             (0,-3,-2.14,104.28,13.9,1.3)],ink,10)
    m.block(0,4.92,1.61,101,.23,.09,alloy,2)
    for s in (-1,1):
        m.block(53.66*s,-3,1.624,.63,4.68,.14,amber,4)
    # Side rails keep the cassette level, with 0.6 mm play on either side.
    for x in (-51.31,51.31):
        m.block(x,-3,-31,1,6.6,63,rubber,10,.42)


def scale(m):
    # Recessed, luminous tuning scale. A separate telltale can traverse the
    # full FM range without passing through the legends or the metal surround.
    y = 13.5
    m.frame([(0,y,-.6,110,15.46,2.4),(0,y,1.58,110,15.46,2.4),
             (0,y,1.97,109.22,14.68,2.06),(0,y,2,107.95,13.43,1.58),
             (0,y,1.51,107,12.5,1.2),(0,y,.31,106.24,11.94,.97)],black,10)
    m.frame([(0,y,1.94,109.36,14.82,2.13),(0,y,2.04,109.14,14.6,2.05),
             (0,y,2.04,108.7,14.16,1.84)],alloy,2)
    m.tile(0,y,.52,106.9,12.42,1.31,.66,blue,13)
    # Continuous hand-painted rails and staggered, engraved divisions.
    m.block(0,13.75,.691,85,.17,.13,mint,4)
    for i in range(101):
        h = 2.03 if i%10==0 else 1.24 if i%5==0 else .7
        w = .29 if i%10==0 else .145
        m.block(-41+i*.82,13.75+h*.5,.786,w,h,.14,mint,4)
    for i in range(6):
        m.label(str(88+i*4),-41+i*16.4,17.42,.77,2.39,mint,4)
    marks = [(-41,53),(-32,60),(-16,70),(-3,80),(8,90),(17,100),(30,130),(41,160)]
    for j,(x,number) in enumerate(marks):
        m.label(str(number),x,9.37,.78,2.1,amber,4)
        m.block(x,12.41,.77,.24,1.86,.13,amber,4)
        if j:
            prev = marks[j-1][0]
            for k in range(1,5):
                m.block(prev+(x-prev)*k/5,12.94,.77,.14,.8,.13,gold,4)
    for x in (-44.96,44.96):
        m.block(x,13.5,.7,.21,10,.12,sea,4)
    for x,high,low in ((-49,'FM','AM'),(48.9,'MHz','x10')):
        m.label(high,x,16.3,.77,1.97,mint,4)
        m.label(low,x,10.75,.77,1.93,amber,4)
    m.block(0,20.55,2.07,102,.35,.17,slate,2)


def dial_wells(m):
    for side in (-1,1):
        x = side*71.5
        m.turned(x,0,[(-.3,14.45),(.67,14.48),(.94,14.16),(1,13.47),
                      (.68,13.1),(.6,12.16)],alloy,2,48)
        m.disc(x,0,.49,13.15,1,black,10,52)
        m.turned(x,0,[(.96,12.23),(1.28,12.18),(1.46,11.96),(1.46,11.45)],gold,2)
        for i in range(-10,11):
            a = i*pi/14
            r = 15.58
            h = 1.61 if i%5==0 else .89
            m.block(x-r*sin(a),r*cos(a),.25,.36,h,.22,
                    light if i%5==0 else alloy,0,turn=a)
        m.tile(x,-18.54,.56,22.72,5.81,.94,.71,ink,10)
    # Counterweighted branding, tuning legend and stereo indicator.
    m.label('BRISA',-74.45,19.41,.42,3.55,light,0,1.17,.064)
    m.tile(-62,19.48,.49,6.65,4.2,.62,.56,gold,2)
    m.label('87',-62,19.48,.65,2.73,ink)
    m.label('VOL   BAL',-71.5,-18.46,.75,2.12,light,0,1.08)
    m.label('TUNING',71.5,-18.46,.75,2.14,light,0,1.13)
    m.label('STEREO',73.91,19.52,.42,2.28,light,0,1.1)
    m.disc(62.98,19.5,.47,1.73,1.09,black,10,16,.21)
    m.disc(62.98,19.5,1.03,1.13,.91,coral,4,16,.27)
    for x in (-82.82,82.82):
        m.disc(x,-12.1,.33,.79,.51,amber,4,12)


def switches(m):
    # Moulded piano keys and stamped transport pictograms.
    m.tile(0,-17.24,.63,109.7,10.17,1.75,1,black,10)
    colors = (rubber,slate,'aec6be',slate,rubber,'d15937',rubber)
    for i,c in enumerate(colors):
        x = (i-3)*15.41
        m.tile(x,-17.24,3.18,14.48,8.94,1.19,3.06,c,10,.59)
        m.block(x,-20.56,3.24,10.93,.26,.13,chrome if i==2 else ink,2)
        y = -16.88
        if i in (1,2,3,5):
            n = 1 if i in (2,5) else 2
            s = -1 if i==1 else 1
            if i==5:
                m.print_shape([(x-2.85,y-.57),(x+2.85,y-.57),(x,y+2.09)],3.32,light)
                m.block(x,y-1.42,3.32,5.78,.57,.13,light)
            else:
                for j in range(n):
                    q = x+(j-.5*(n-1))*3.75
                    pts = [(q-s*1.52,y-1.89),(q+s*1.61,y),(q-s*1.52,y+1.89)]
                    m.print_shape(pts if s>0 else list(reversed(pts)),3.32,ink if i==2 else light)
        elif i==4:
            for d in (-1,1):
                m.block(x+1.44*d,y,3.28,1.18,3.88,.17,light)
        else:
            m.label('BAND' if i==0 else 'LOUD',x,y,3.35,2.08,light,0,1.1)
    for x,c in ((-55.92,amber),(55.92,mint)):
        m.block(x,-17.24,.47,.68,5.58,.65,c,4)


def receiver():
    m = Hardware('radio')
    chassis(m)
    scale(m)
    dial_wells(m)
    switches(m)
    m.finish()


def controls():
    m = Hardware('radioDial')
    m.turned(0,0,[(-1.28,8.5),(-.28,8.5),(-.12,10.36),(.19,11.07),
                  (.8,11.1),(8.44,11.1),(8.68,10.8)],black,10,52,True)
    # Forty-eight true longitudinal flutes cut into the rubber grip.
    def teeth(z,r):
        row = []
        for i in range(48):
            for f,t in ((0,-.52),(.175,0),(.635,0),(.875,-.52)):
                a = tau*(i+f)/48
                row.append(((r+t)*cos(a),(r+t)*sin(a),z))
        return row
    m.sweep([teeth(.57,11.08),teeth(1.05,11.48),teeth(8.17,11.48),teeth(8.61,11.04)],rubber,10)
    m.turned(0,0,[(8.49,10.66),(8.85,10.86),(9.39,10.8),(10.18,10.19),
                  (10.53,9.74),(10.64,9.33),(10.5,8.72)],chrome,2,52)
    m.turned(0,0,[(8.58,9.38),(10.47,9.36),(10.76,8.92),(11.14,8.38)],
             slate,2,48,True)
    m.disc(0,0,11.15,7.44,.32,graphite,13,48,.09)
    m.turned(0,0,[(11.3,6.71),(11.37,6.49)],alloy,2,44)
    m.block(0,7.1,11.417,.96,5.06,.36,amber,4,.16)
    m.disc(0,0,11.34,1.26,.28,alloy,2,18,.11)
    m.finish()
    m = Hardware('radioNeedle')
    m.block(0,0,0,.87,12.39,.53,coral,4,.18)
    m.block(0,0,.265,.29,11.91,.094,light,4)
    m.tile(0,5.42,.34,2.36,1.63,.32,.68,coral,4)
    m.finish()


def cassette():
    m = Hardware('cassette')
    # The casing has an open centre. Both hubs can turn inside their own
    # circular cut-outs. The print and screw heads are clear of the tape path.
    m.frame([(0,4,-4.88,72.2,22.94,10.7),(0,4,-5.24,73.2,23.93,11.1),
             (0,.12,-5.24,99.44,62.22,2.38),(0,.12,-4.75,100.4,63.16,2.91),
             (0,.12,4.75,100.4,63.16,2.91),(0,.12,5.24,99.44,62.22,2.38),
             (0,4,5.24,73.2,23.93,11.1),(0,4,4.88,72.2,22.94,10.7),
             (0,4,-4.88,72.2,22.94,10.7)],rubber,10,n=7)
    for s in (-1,1):
        m.frame([(s*21.25,4,-3.84,21.8,21.8,10.84),(s*18.5,4,-3.84,37,23.32,1.3),
                 (s*18.5,4,3.83,37,23.32,1.3),(s*21.25,4,3.83,21.8,21.8,10.84),
                 (s*21.25,4,-3.84,21.8,21.8,10.84)],ink,13,n=7)
        m.frame([(0,6.83,s*5.31,93.62,42.51,2.43),(0,4,s*5.31,74.24,24.77,11.34)],
                paper if s>0 else 'aaa795',n=6)
        # Tempered central window and footage ruler, visible between reels.
        m.block(0,4,3.96*s,19.7,14,.32,blue,13)
        for i in range(-4,5):
            m.block(i*2.08,4,4.21*s,.32,5.2 if i%2==0 else 2.61,.12,light)
        # Tapered pad over the heads and apertures for the capstans.
        shape = [(-35.42,-31.2),(35.42,-31.2),(36.08,-30.6),(31.39,-16.29),
                 (30.63,-15.58),(-30.63,-15.58),(-31.39,-16.29),(-36.08,-30.6)]
        m.sweep([[(x,y,z) for x,y in shape] for z in (5.16*s,5.84*s)],graphite,10,True)
        for x in (-23.81,-12.56,12.56,23.81):
            r = 2.74 if abs(x)>20 else 2.03
            m.disc(x,-25.5,5.88*s,r+.38,.08,slate,0,16)
            m.disc(x,-25.5,5.95*s,r,.09,black,10,16)
        for j in range(10):
            m.block(s*43.77,-28.16+j*1.14,5.36,8.35,.49,.28,slate,10)
        for y in (-28.27,28.27):
            m.screw(46.91*s,y,5.41,s*y*.57,1.24)
        for i in range(6):
            m.block((38.3+i*1.36)*s,-31.59,0,.52,.22,7.49,slate,10)
    # The five transport windows face the listener as the tape slides in.
    # A thin copper edge catches the light on the exposed oxide ribbon.
    for x in (-28.23,-15.8,0,15.8,28.23):
        w = 7.94 if x else 14.45
        m.block(x,-31.48,0,w,.19,7.62,black,10)
        m.block(x,-31.59,0,w-.69,.091,3.94,film)
        m.block(x,-31.65,1.58,w-.95,.072,.44,'a76035',2)
    m.screw(0,-19.42,5.73,.8,1.22)
    # A limited-print Solara mixtape. A broad pennant identifies side A.
    m.tile(-38.3,21.77,5.46,10.9,9.96,1.02,.16,ink,0,.03)
    m.label('A',-38.3,21.77,5.62,7.1,light)
    m.label('SOLARA   89',-10.87,22.36,5.54,4.76,ink,0,1.17)
    m.label('C60',35.12,21.94,5.54,4.8,ink,0,1.03)
    for i,c in enumerate((sea,'f1a634',coral)):
        x = 9.38+i*4.74
        m.print_shape([(x,17.09),(x+3.46,17.09),(x+8.05,27.23),(x+4.59,27.23)],5.55,c)
    m.block(-11.38,18.15,5.42,36.16,.33,.15,ink)
    for j,c in enumerate((coral,gold,sea)):
        m.block(0,-12.6+j*1.38,5.45,91.89,1.21,.17,c)
    m.label('L',-41.42,3.84,5.56,4.24,ink)
    m.label('R',41.42,3.84,5.56,4.24,ink)
    m.label('60',0,9.17,4.29,1.72,light)
    for s in (-1,1):
        m.disc(s*39.99,-22.11,5.59,2.6,.38,black,10,16)
        m.disc(s*39.99,-22.11,5.84,1.29,.21,slate,2,14)
    m.finish()


def reel():
    m = Hardware('cassetteSpool')
    # A short length of oxide tape around an ivory nylon hub. The six driving
    # dogs point inward so this mesh can be reused on either spindle.
    m.turned(0,0,[(-4.25,8.13),(-4.25,10.42),(4.25,10.42),(4.25,8.13)],film,0,40)
    m.turned(0,0,[(-4.88,4.92),(-5.04,5.23),(-5.04,7.85),(-4.76,8.14),
                  (4.76,8.14),(5.04,7.85),(5.04,5.23),(4.88,4.92),(-4.88,4.92)],light,0,36)
    for s in (-1,1):
        for r in (8.88,9.73):
            m.turned(0,0,[(s*4.33,r),(s*4.34,r+.24)],'79412b',0,40)
        m.turned(0,0,[(s*5.1,6.79),(s*5.11,7.46)],gold,0,32)
    for i in range(6):
        a = i*tau/6
        m.block(-4.49*sin(a),4.49*cos(a),0,1.75,1.77,9.31,light,0,.21,1,a)
        m.disc(-6.19*sin(a),6.19*cos(a),5.099,.61,.09,coral if i==0 else ink,0,10)
    m.finish()


receiver()
controls()
cassette()
reel()
export('radio.glb', parts)
