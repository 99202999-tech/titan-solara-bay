"""TITAN • the Solara uplands, native Blender tree geometry and TFM1 export.

Run in Blender 5.3.1. The palm nursery supplies the editable Part type,
shared atlas materials and quantizer. Neither source scene depends on
external models, image libraries or plug-ins.
"""
from pathlib import Path
from math import cos, sin, tau, pi, exp, sqrt
from random import Random
from struct import pack
import argparse
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE if (HERE / 'palms.py').is_file() else HERE.parent))
from palms import Part, tone, polar, clamp, UP, PHI, finishes, evaluated_tree

KINDS = ('pine', 'cypress', 'oak', 'bloom')
LIMITS = {'pine': (14., 3.6), 'cypress': (10., 1.9), 'oak': (9.5, 6.1), 'bloom': (7.5, 4.9)}
AXES = (Vector((1,0,0)), Vector((0,1,0)), UP)
BARK = (0xffe6cf, 0xede9da, 0xefd8be)
SOFTWOOD = (0xf9c9ae, 0xf0d4c2, 0xe9c7ab)


def colour(paint, scale):
    return sum(round(clamp(((paint >> i) & 255)*scale/255.)*255.) << i for i in (0,8,16))


def plane(tangent, guide):
    x = guide - tangent*tangent.dot(guide)
    if x.length < .001:
        return plane(tangent, min(AXES,key=lambda a:abs(tangent.dot(a))))
    return x.normalized()


def crown_bound(p, kind):
    """Growth eases off at the game's existing tree bounds."""
    ceiling, radius = LIMITS[kind]
    h = ceiling - .297
    if p.z > h:
        p.z = h + .286*(1.-exp((h-p.z)/.286))
    if kind in ('oak','bloom'):
        # Lift the tips of low street branches gently above head height.
        floor = 1.837 if kind=='oak' else 1.758
        if p.z < floor+.314:
            p.z = floor+.314*exp((p.z-floor-.314)/.314)
    if kind=='pine' and p.z<.486:
        p.z = .137+.349*exp((p.z-.486)/.349)
    edge = radius-.336
    r = sqrt(p.x*p.x + p.y*p.y)
    if r > edge:
        k = (edge+.321*(1.-exp((edge-r)/.321)))/r
        p.x *= k
        p.y *= k
    return p


def timber(m, path, radii, sides, col, phase, main=False, cap=False):
    """Transport a bark frame along a curved, tapering branch."""
    guide = polar(phase)
    last = []
    dist = 0.
    repeat = min(.891, 7.08 / sum((a-b).length for a,b in zip(path[1:],path)))
    u0 = .213 + .156*sin(phase)
    for i, p in enumerate(path):
        reach = min(i+1, len(path)-1)
        back = max(0, i-1)
        delta = path[reach]-path[back]
        tangent = delta.normalized()
        guide = plane(tangent,guide)
        side = tangent.cross(guide)
        taper = (radii[back]-radii[reach])/max(.001,delta.length)
        if i:
            dist += (p-path[i-1]).length
        root = clamp(.91-p.z*1.93) if main else 0.
        row = []
        for j in range(sides):
            a = tau*j/sides + .049*sin(dist*3.4+phase)
            ray = guide*cos(a) + side*sin(a)
            ripple = .052*sin(3*a+phase+dist*.761)+.031*sin(6*a-dist*1.39)
            flute = root*(.103*sin(5*a+phase)+.073*sin(3*a))
            q = p+ray*radii[i]*(1.+ripple+flute)
            n = (ray + tangent*taper - root*side*.17*cos(5*a+phase)).normalized()
            uv = (u0+j/sides, .178-dist*repeat+.013*sin(4*a+dist))
            k = (.96+ripple*.791+flute*.737)*(.63+.37*clamp(.24+p.z*1.359))
            row.append(m.vertex(q,tone(col,k),.934-root*.32,uv,n))
        if last:
            m.bridge(last,row,closed=True,flip=True,repeat=True)
        last = row
    if cap:
        ring = []
        for j, k in enumerate(last):
            a = tau*j/sides
            uv = (.49+.102*cos(a), .541+.102*sin(a))
            ring.append(m.vertex(m.positions[k],tone(0xf6bc84),.853,uv,tangent))
        m.face(tuple(ring))


def spur(m, p, q, radius, col, angle):
    """Thin distant forks have a single tapered cross-section on screen."""
    axis = (q-p).normalized()
    side = plane(axis, polar(angle+pi/2)+UP*.216)
    n = axis.cross(side)
    m.face((m.vertex(p-side*radius,tone(col,.72),.78,(.175,.28),n),
            m.vertex(q,tone(col,.91),.88,(.242,-.71),n),
            m.vertex(p+side*radius,tone(col,.85),.81,(.324,.31),n)))


def texture(patch, s, t, flip):
    if patch=='spruce':
        x = (1040+992*t)/2048
        y = (784+112*(1.+s*flip))/2048
        return x, y
    x,y,size = {'oak':(1536,1536,480), 'laurel':(1024,1536,480),
                'flower':(1280,1280,224)}[patch]
    return (x+16+.5*size*(1.+s*flip))/2048,(y+16+size*t)/2048


def sheet(m, kind, patch, p, tip, side, turn, span, arc, fold, hue, cols, rows,
          flip=1, outward=None, flower=0, shade=.653):
    """An individual shoot. The stem, leaf fan and open tips curve in depth."""
    delta = tip-p
    length = max(.001,delta.length)
    axis = delta/length
    right = plane(axis,side)
    normal = axis.cross(right)
    if outward is not None and normal.dot(outward)<-.031:
        normal, right = -normal, -right
    width = right*cos(turn)+normal*sin(turn)
    face = normal*cos(turn)-right*sin(turn)
    plume = patch=='spruce'
    # Keep narrow side sprays and distant boughs close to the branch axis
    # even when the centre vertex of the wider, folded shoot is omitted.
    edge_fold = (.423 if plume else .741) if cols==1 else 1.
    last = []
    for t in rows:
        center = p.lerp(tip,t)+arc*(4.*t*(1.-t))
        size = span*(.416+.084*t if plume else .358+.142*t)
        new = []
        for j in range(cols+1):
            s = j*2./cols-1.
            advance = .072*abs(s)*sin(t*pi) if plume else 0.
            q = center + width*s*size - face*(size*fold*edge_fold*s*s) + delta*advance
            q = crown_bound(q,kind)
            bend = 4.*(1.-2.*t)*arc.dot(face)/length
            n = face + width*(1.17*s*fold) - axis*bend
            if outward is not None:
                n += .349*outward
            normal = n.normalized()
            light = (shade+(1.065-shade)*t**.727)*(.993+.049*s)
            uv = texture(patch,s,t,flip)
            paint = flower if flower and (len(rows)==2 or t>.33) else hue
            new.append(m.vertex(q,tone(paint,light),.614+.386*t,uv,normal))
        if last:
            m.bridge(last,new)
        last = new


def petal(m, bud, a, direction, size, hue):
    normal = direction.normalized()
    x = plane(normal,polar(a))
    y = normal.cross(x)
    centre = m.vertex(bud,tone(0xffdf7e),normal=normal)
    for i in range(5):
        phase = a+tau*i/5
        row = []
        for off, reach, height in ((-.598,.739,.26),(0.,1.,.139),(.598,.793,.251)):
            ray = cos(phase+off)*x+sin(phase+off)*y
            p = bud+size*(ray*reach+normal*height)
            n = (normal+.34*ray).normalized()
            row.append(m.vertex(p,tone(hue,.931+.174*(off+.57)),normal=n))
        m.face((centre,*row))


class Tree:
    def __init__(self, kind, v, lod):
        self.kind, self.v, self.lod = kind, v, lod
        self.near, self.far = lod==0, lod==2
        self.seed = (9401,25507,57193,88393)[KINDS.index(kind)]+v*739
        self.parts = []
        self.trunk = self.part('01 Bole and bark', 'trunk')
        self.roots = self.part('02 Roots', 'trunk')
        self.limbs = self.part('03 Boughs', 'trunk')
        self.forks = self.part('04 Forks and twigs', 'trunk')
        self.broken = self.part('05 Old growth', 'trunk')
        self.core = self.part('06 Inner crown', 'blade')
        self.outer = self.part('07 Sunlit foliage', 'blade')
        self.needles = self.part('08 Scale sprays', 'blade')
        self.spikes = self.part('09 New growth', 'blade')
        self.flowers = self.part('10 Flower sprays', 'blade')
        self.petals = self.part('11 Individual flowers', 'stem')
        if kind == 'pine':
            self.pine()
        elif kind == 'cypress':
            self.cypress()
        else:
            self.hardwood(kind=='bloom')

    def part(self,name,finish):
        part = Part(name,finish)
        self.parts.append(part)
        return part

    def stream(self, organ, serial=0):
        return Random(self.seed+organ*73751+serial*4111).uniform

    def root_fan(self, centre, radius, count, colour):
        if not self.near:
            return
        for i in range(count):
            rand = self.stream(1,i)
            a = PHI*i+self.v*.781
            f = polar(a)
            side = UP.cross(f)
            self.roots.group(f'Root {i+1:02d}')
            width = radius*rand(.317,.569)
            lean = side*radius*rand(-.823,.827)
            path = [centre(radius*1.097)+f*radius*.631,
                    centre(.213)+f*radius*1.028+lean*.19,
                    centre(.013)+f*radius*1.726+lean*.598,
                    centre(-.159)+f*radius*rand(2.17,3.396)+lean]
            radii = [width,width*.956,width*.573,width*.206]
            timber(self.roots,path,radii,5,colour,a)

    def deadwood(self, centre, bottom, count, col, scale=1.):
        if not self.near:
            return
        for i in range(count):
            rand = self.stream(2,i)
            h = max(.44,bottom*rand(.523,1.091))
            a = i*PHI+.459*self.v
            start = centre(h)
            f = polar(a)
            reach = rand(.389,.926)*scale
            tip = start+f*reach+UP*rand(-.091,.331)*scale
            corner = start.lerp(tip,.587)-UP*.086*scale
            self.broken.group(f'Broken stub {i+1:02d}')
            timber(self.broken,[start,corner,tip],[.076*scale,.048*scale,.025*scale],
                   4,col,a,cap=True)
            if i%2==0:
                q = corner + (polar(a+.831)*.271+UP*.231)*scale
                timber(self.broken,[corner,q],[.029*scale,.012*scale],3,col,a+.598,cap=True)


    def pine(self):
        v = self.v
        height = (13.594,13.19,12.704)[v]
        radius = (2.981,2.617,3.028)[v]
        skirt = (2.067,1.561,3.119)[v]
        lean = (.154,.428,-.491)[v]
        bark = SOFTWOOD[v]
        blue = (0xb3d2c3,0x93bace,0xd4d8ac)[v]
        sap = (0xd8e8ce,0xafd9df,0xe9e9bd)[v]
        light = (0xdaf0ad,0xc0f4bd,0xeff3ae)[v]
        sw = polar(1.37+v)*(.14,.226,.438)[v]

        def centre(z):
            t = z/height
            return Vector((lean*t*t+.082*sin(t*8.01),.132*sin(t*4.52),z))

        sections = ((-.361,.012,.116,.331,.962,1.742,2.611,3.743,5.576,7.53,9.622,11.132,height-.328),
                    (-.344,.223,1.773,4.323,8.096,height-.309),
                    (-.344,2.273,height-.627))[self.lod]
        radii = [(.267-.235*(max(z,0)/height)**1.11+.193*exp(-4.84*max(z,0))) for z in sections]
        timber(self.trunk,[centre(z) for z in sections],radii,(11,6,3)[self.lod],bark,.33*v,True)
        self.root_fan(centre,.269,5,bark)
        self.deadwood(centre,skirt,5,bark,.931)

        levels = (10,11,9)[v]
        for level in range(levels):
            t = level/levels
            z0 = skirt+(height-skirt-.511)*t
            radius_t = .462+(radius-.462)*(1.-t)**(.71,.796,.582)[v]
            phase = level*PHI+.291*v
            arms = 5+(level%3==0)-(level>=levels-2)
            for i in range(arms):
                if self.far and (level+2*i)%5 == 3:
                    continue
                serial = level*7+i
                rand = self.stream(11,serial)
                angle = phase+tau*i/arms+rand(-.198,.193)
                f = polar(angle)
                side = UP.cross(f)
                reach = radius_t*rand(.827,1.046)
                slip = rand(-.183,.213)*(1.-.48*t)
                depth = rand(.337,.557)*reach*(1.-.334*t)
                z = z0+rand(-.416,.393)*(1.-.33*t)
                p = centre(z+depth+.249)
                q = centre(z+slip)+f*reach+sw*t+side*rand(-.228,.291)*(1.-.38*t)
                bend = side*rand(-.091,.163)-UP*rand(.092,.294)*(1.-.6*t)
                span = (.597+.768*reach)*rand(.89,1.164)
                spin = rand(-.47,.594)
                outward = (f*.89+UP*.51).normalized()
                twist = -1 if i%2 else 1
                label = f'Whorl {level+1:02d} · {i+1}'
                bright = (.731+.362*t)*rand(.904,1.116)
                if self.near and (level<3 or level<6 and i%2==0):
                    self.limbs.group(label)
                    width = .021+.0146*reach
                    path = [p,p.lerp(q,.304)+bend*.83,p.lerp(q,.619)+bend*.94]
                    timber(self.limbs,path,[width,width*.642,width*.303],3,bark,angle)
                elif self.lod==1 and level<3:
                    self.limbs.group(label)
                    spur(self.limbs,p,p.lerp(q,.646)+bend*.785,.059,bark,angle)

                # A woody branch carries a central shoot, paired lateral
                # sprays and a fresh terminal shoot with its own turn.
                self.core.group(label)
                tip = p.lerp(q,1.142) if self.far else q
                sheet(self.core,'pine','spruce',p,tip,side,spin,
                      span*(.838,1.217,1.779)[self.lod],bend,.369,
                      colour(blue,bright),2 if self.near else 1,
                      (0.,.313,.666,1.) if self.near else (0.,1.),
                      flip=twist,outward=outward,shade=.731)
                if self.far:
                    continue

                for j in range(3 if self.near else 1 if serial%4==1 else 2):
                    rnd = self.stream(13+j,serial)
                    sign = (-1.,1.,.139)[j]
                    attach = (.178,.299,.518)[j]+rnd(-.084,.097)
                    root = p.lerp(q,attach)+bend*(4*attach*(1.-attach))
                    lift = rnd(-.396,.026) if j<2 else rnd(-.261,.227)
                    forward = (.623,.795,1.112)[j]
                    end = p.lerp(q,forward)+side*sign*span*rnd(.341,.457)+UP*lift
                    end += f*.087+sw*(.424*t)
                    shoulder = .337+span*rnd(.291,.408)
                    hue = colour(light if j==2 and serial%2 else sap,bright*rnd(.867,1.177))
                    turn = sign*rnd(.714,1.326)+spin*.615
                    self.outer.group(label+f' · {j+1}')
                    arc = UP*rnd(.017,.168)+side*.066*sign
                    sheet(self.outer,'pine','spruce',root,end,side,turn,
                          shoulder*(.954 if self.near else 1.379),arc,.274,
                          hue,1,(0.,.531,1.) if self.near else (0.,1.),
                          flip=twist,outward=outward,shade=.726)
                    if self.near and j<2 and level<levels-2:
                        # Small hanging twigs catch light on lower, visible
                        # whorls. They overlap the branch beneath at oblique views.
                        u = rnd(.349,.687)
                        joint = root.lerp(end,u)+arc*(4*u*(1-u))
                        ray = (f*rnd(.331,.733)+side*sign*rnd(-.227,.449)
                               - UP*rnd(.274,.772))
                        final = joint+ray*(.38+.236*reach)
                        self.outer.group(label+f' · Needle spray {j+1}')
                        sheet(self.outer,'pine','spruce',joint,final,side,
                              turn+sign*rnd(.416,.938),shoulder*rnd(.391,.624),
                              UP*.089,.203,colour(hue,rnd(.942,1.068)),
                              1,(0.,1.),flip=-twist,outward=outward,shade=.779)

        for i in range(7 if not self.far else 4):
            a = i*PHI+v
            f = polar(a)
            p = centre(height-1.833)
            tip = centre(height+.127-.162*i)+f*(.119+i*.081)+sw
            self.outer.group(f'Leader {i+1:02d}')
            sheet(self.outer,'pine','spruce',p,tip,f.cross(UP),sin(a)*.533,
                  .706 if self.near else .901,f*.133,.175,light,
                  1,(0.,.48,1.) if self.near else (0.,1.),outward=f)

    def cypress(self):
        v = self.v
        height = (9.612,8.412,9.347)[v]
        radius = (1.021,1.219,.898)[v]
        bottom = (.742,.487,1.239)[v]
        bark = BARK[v]
        old = (0x95ac99,0xc0ad76,0x7daba5)[v]
        tips = (0xb4dcac,0xe3da85,0x93d4d7)[v]
        new = (0xd9e8a4,0xece498,0xc2ecbd)[v]
        bend = (.122,-.24,.317)[v]

        def centre(z):
            t = z/height
            return Vector((bend*t+.066*sin(t*6.11),.142*sin(4.47*t),z))

        sections = ((-.293,.076,.241,.614,1.296,2.089,3.633,5.211,7.14,height-.521),
                    (-.293,.135,1.648,4.316,height-.646),
                    (-.293,2.179,height-.789))[self.lod]
        radii = [.186-.166*max(0.,z)/height+.094*exp(-5.43*max(z,0.)) for z in sections]
        timber(self.trunk,[centre(z) for z in sections],radii,(9,5,3)[self.lod],bark,.26*v,True)
        self.root_fan(centre,.186,4,bark)
        self.deadwood(centre,bottom,2,bark,.643)
        levels = 9 if v!=1 else 8
        arms = 6
        for level in range(levels):
            t = level/(levels-1)
            phase = PHI*level+.19*v
            spread = radius*(.672+.329*sin(pi*t**.716))*(1.-.56*t**3)
            z0 = bottom+(height-bottom-1.697)*t
            for i in range(arms):
                if self.far and (i+level)%3 == 2:
                    continue
                rand = self.stream(17,level*arms+i)
                a = phase+tau*i/arms+rand(-.167,.167)
                f = polar(a)
                side = f.cross(UP)
                reach = spread*rand(.736,1.021)
                z = z0+rand(-.321,.231)
                dz = rand(1.341,2.21)*(1.-.129*t**3)
                base = centre(z)
                root = base+f*((.128 if self.near else .249)*reach)
                target = centre(z+dz)+f*(reach*((.861 if self.near else 1.067 if self.far else .911)-.341*t**4))+side*rand(-.167,.213)
                elbow = root.lerp(target,.428)+f*(.207*reach)
                span = (.361+.874*reach)*rand(.871,1.139)
                spin = rand(-.768,.783)
                brightness = rand(.816,1.183)*(.776+.325*t)
                outward = (f+UP*(.207+.39*t)).normalized()
                twist = 1 if i%2 else -1
                label = f'Shell {level+1:02d} · {i+1}'
                if self.near and level<3:
                    self.limbs.group(label)
                    timber(self.limbs,[base,elbow],[.044,.021],3,bark,a)
                # Each ascending bough carries a broad interior spray, finer
                # lateral branchlets and pale growth at the crown margin.
                self.core.group(label)
                sheet(self.core,'cypress','spruce',root,target,side,spin,
                      span*(.988,1.232,1.829)[self.lod],f*(.222*reach),.314,
                      colour(old,brightness),2 if self.near else 1,
                      (0.,.46,1.) if self.near else (0.,1.),
                      flip=twist,outward=outward,shade=.806)
                if self.far:
                    continue
                for j in range(2):
                    if not self.near and j==1 and (level+i)%3:
                        continue
                    sign = (1 if j else -1)*twist
                    pivot = root.lerp(elbow,rand(.442,.818))
                    rise = rand(-.294,.211)
                    end = target+side*(sign*span*rand(.109,.301))+UP*rise+f*.132
                    arc = f*rand(.081,.223)
                    width = span*rand(.422,.719)*(1. if self.near else 1.39)
                    self.needles.group(label+f' · {j+1}')
                    sheet(self.needles,'cypress','spruce',pivot,end,side,
                          sign*.713+spin*.269,width,arc,.299,
                          colour(tips,brightness*rand(.884,1.179)),
                          2 if self.near and not j else 1,
                          (0.,.459,1.) if self.near else (0.,1.),
                          flip=sign,outward=outward,shade=.796)
                if self.near and (level+i)%2 == 0:
                    self.spikes.group(label)
                    end = target+UP*.191+f*.132
                    sheet(self.spikes,'cypress','spruce',elbow,end,side,-spin,span*.418,
                          f*.176,.246,colour(new,brightness),1,(0.,.582,1.),
                          flip=-twist,outward=f,shade=.742)

        for i in range(7 if not self.far else 4):
            a = PHI*i+v
            f = polar(a)
            p = centre(height-1.646)
            q = centre(height+.142-.117*i)+f*(.043+.045*i)
            self.spikes.group(f'Crown {i+1:02d}')
            sheet(self.spikes,'cypress','spruce',p,q,f.cross(UP),sin(a)*.426,
                  .408 if self.near else .627,f*.118,.25,new,
                  1,(0.,.46,1.) if self.near else (0.,1.),outward=f)


    def hardwood(self, bloom):
        v = self.v
        scale = .779 if bloom else 1.
        main = (5.493,5.972,5.409)[v]
        width = ((.319,.358,.293) if bloom else (.437,.361,.417))[v]
        lean = (.596,-.392,.817)[v]
        bark = BARK[v]
        greens = (0x819f45,0x6da051,0x62935d) if not bloom else (0x86a456,0x6e9846,0x8c9a52)
        fresh = (0xa5bc4d,0x90b84a,0x87b955)
        shadow = (0x5c7840,0x527b44,0x4a7359)
        buds = (0xff7796,0xc58bff,0xff9453)
        pale = (0xffbfbe,0xecbeff,0xffc675)
        offset = polar(.97+v*1.17)*(.21,.291,.416)[v]
        kind = 'bloom' if bloom else 'oak'

        def centre(z):
            t = z/(main*scale)
            x = lean*t*t + .166*(sin(6.711*t+v)-sin(v))
            y = .173*sin(5.946*t) + .063*sin(12.79*t)
            return Vector((x*scale,y*scale,z))

        sections = ((-.436,.057,.176,.364,.594,.912,1.31,1.76,2.24,2.682,3.368,4.157,4.888,main),
                    (-.436,.169,1.261,2.487,3.943,main),
                    (-.436,2.316,main))[self.lod]
        radii = [scale*width*(1.027-.841*max(0.,z/main)**1.37+.591*exp(-4.84*max(z,0.)))
                 for z in sections]
        timber(self.trunk,[centre(z*scale) for z in sections],radii,(13,6,4)[self.lod],bark,.38*v,True)
        self.root_fan(centre,width*scale,6,bark)
        self.deadwood(centre,2.571*scale,3,bark,.848*scale)

        count = (11,10,11)[v]
        for i in range(count):
            rand = self.stream(21,i)
            crown = i==count-1
            t = i/(count-1)
            phase = i*PHI+.66*v+rand(-.197,.246)
            f = polar(phase)
            side = UP.cross(f)
            root_z = main if crown else 1.736+t*2.466+rand(-.203,.251)
            p = centre(root_z*scale)
            reach = .294 if crown else rand(2.139,2.861)*(1.-.423*t*t)*(1.071,.951,1.109)[v]
            lift = .989 if crown else rand(2.34,3.18)*(.921,1.079,.953)[v]
            if not crown:
                # The Loma variety has a wide, spreading, partly weeping habit.
                # Windward and leeward shoots emerge at different heights.
                lift += (.461,.193,.392)[v]*sin(phase-.743)*(.96-.63*t)
                reach *= 1.+(.069,-.143,.136)[v]*sin(phase+2.316)
            target = centre((root_z+.46)*scale)+scale*(f*reach+side*rand(-.326,.353)+UP*(lift-.46)+offset*t)
            guide_a = p+scale*(f*reach*.423+side*rand(-.681,.657)+UP*lift*rand(.136,.486))
            guide_b = p.lerp(target,.721)+scale*(side*rand(-.682,.671)+UP*rand(-.351,.371)+f*.271)

            def curve(u):
                k = 1.-u
                return p*(k*k*k)+guide_a*(3.*k*k*u)+guide_b*(3.*k*u*u)+target*(u*u*u)

            start = curve(.369)
            elbow = curve(.698)
            girth = scale*width*rand(.413,.591)*(1.-.52*t)
            group = f'Bough {i+1:02d}'
            self.limbs.group(group)
            if self.near:
                timber(self.limbs,[p,curve(.143),start,curve(.535),elbow,target],
                       [girth*x for x in (1.121,.959,.789,.647,.446,.173)],5,bark,phase)
            elif self.far:
                spur(self.limbs,p,elbow,girth*1.17,bark,phase)
            else:
                timber(self.limbs,[p,elbow,target],[girth,.553*girth,.219*girth],3,bark,phase)
            size = scale*rand(.903,1.097)

            for twig, direction in enumerate((0,-1,1)):
                serial = 3*i+twig
                fork = self.stream(24,serial)
                label = group+f' · {twig+1}'
                angle = phase+direction*fork(.843,1.193)
                forward = polar(angle)
                across = UP.cross(forward)
                if direction:
                    launch = elbow
                    leaf_root = elbow + size*(forward*fork(.892,1.388)+across*fork(-.258,.298)+UP*fork(.159,.952))
                    self.forks.group(label)
                    if self.near:
                        shoulder = launch.lerp(leaf_root,.484)-UP*.137*size+across*fork(-.151,.179)
                        timber(self.forks,[launch,shoulder,leaf_root],
                               [.083*size,.064*size,.026*size],4,bark,angle)
                    elif not self.far:
                        spur(self.forks,launch,leaf_root,.089*size,bark,angle)
                else:
                    leaf_root = target
                for j in range(5):
                    if self.far and j!=0 and not (twig==0 and (j==1 or j==3 and i%2==0)):
                        continue
                    if self.lod==1 and j>1 and j!=(2 if (i+twig)%2 else 3):
                        continue
                    rng = self.stream(26+j,serial)
                    a = angle+(.047,-1.092,1.313,.654,-.531)[j]+rng(-.443,.428)
                    pitch = (.348,1.021,.739,-.531,-.234)[j]+rng(-.437,.431)+.259*t
                    if v==0 and t<.469:
                        pitch -= (.074 if j<2 else .188)
                    if crown:
                        pitch += .149
                    tip_axis = polar(a)*cos(pitch)+UP*sin(pitch)
                    turn = rng(-1.247,1.263)
                    length = size*rng(1.423,2.193)
                    span = size*rng(1.625,2.141)*(1.,1.359,1.862)[self.lod]
                    tip = leaf_root + length*(1.071 if self.far else 1.)*tip_axis + offset*.143
                    source = elbow if self.far else leaf_root
                    local_side = polar(a+pi/2)
                    bow = UP*rng(.141,.416)*size + local_side*rng(-.169,.151)*size
                    outward = (forward*(1.-t*.364)+UP*(.416+.49*t)).normalized()
                    pigment = fresh[v] if j==1 else shadow[v] if j==4 else greens[v]
                    hue = colour(pigment,rng(.869,1.218)*(.84+.283*t))
                    flower = bloom and (j==(i+twig)%5 or j==0 and (serial+1)%5==0)
                    patch = 'flower' if flower else 'laurel' if bloom else 'oak'
                    paint = colour(buds[v],rng(.897,1.171)) if flower else 0
                    m = self.flowers if flower else self.core if j in (3,4) else self.outer
                    m.group(label+f' · {j+1}')
                    sheet(m,kind,patch,source,tip,local_side,turn,span,bow,
                          rng(.142,.343),hue,2 if self.near and j<=2 else 1,
                          (0.,.488,1.) if self.near else (0.,1.),
                          flip=-1 if j%2 else 1,outward=outward,flower=paint)
                    if self.near and flower:
                        center = leaf_root.lerp(tip,.762)+bow*.73
                        self.petals.group(label+f' · {j+1}')
                        centre_bud = crown_bound(center,'bloom')
                        petal(self.petals,centre_bud,a,outward,rng(.062,.102),pale[v])

                    if self.near and j in (0,3):
                        # Fine leaves at the outer margin, with the supporting
                        # shoot emerging from the bent midrib of the larger one.
                        rnd = self.stream(33+j,serial)
                        sign = 1. if (serial+j)%2 else -1.
                        u = rnd(.494,.748)
                        start_tip = source.lerp(tip,u)+bow*(4*u*(1-u))
                        direction_tip = (tip_axis*rnd(.407,.771)
                                         + local_side*sign*rnd(.321,.619)
                                         + UP*(rnd(-.639,.179) if j==0 else -.42))
                        extent = size*rnd(.76,1.041)
                        final_tip = start_tip+extent*direction_tip
                        self.outer.group(label+f' · Young shoot {j+1}')
                        tint = greens[v] if j==3 else fresh[v]
                        sheet(self.outer,kind,'laurel' if bloom else 'oak',
                              start_tip,final_tip,local_side,turn+.597*sign,
                              extent*rnd(.736,1.039),UP*.076,.203,
                              colour(tint,rnd(.903,1.114)),1,(0.,.447,1.),
                              flip=int(sign),outward=outward,shade=.779)

                if i<8 and (twig==0 or not self.far and i%2==twig-1):
                    end = leaf_root + size*(forward*.792+across*.231-UP*fork(.941,1.486))
                    self.core.group(label+' · hanging')
                    sheet(self.core,kind,'laurel' if bloom else 'oak',elbow,end,across,
                          fork(-1.018,1.081),size*1.423,UP*.144,.301,shadow[v],
                          1,(0.,.514,1.) if self.near else (0.,1.),outward=forward)
            if self.near:
                # Small epicormic shoots on otherwise bare lower branches.
                self.core.group(group+' · spur')
                end = start+scale*(side*rand(-.597,.794)+UP*rand(.581,1.056))
                sheet(self.core,kind,'laurel' if bloom else 'oak',start,end,side,
                      rand(-1.17,.838),.793*size,UP*.147,.226,greens[v],2,(0.,.469,1.),outward=f)
                if i%2==0:
                    stub = start+scale*(-side*.39+UP*.31)
                    self.broken.group(group+' · pruned')
                    timber(self.broken,[start,stub],[.078*size,.041*size],4,bark,phase,cap=True)


def stage(scene, stands):
    studio = bpy.data.collections.new('Lighting and inspection')
    scene.collection.children.link(studio)
    camera_data = bpy.data.cameras.new('Nursery • 48 mm')
    camera = bpy.data.objects.new('Canopy inspection',camera_data)
    studio.objects.link(camera)
    camera.location = (16.71,-61.44,27.23)
    target = Vector((0.,.39,5.17))
    rotation = (target-camera.location).to_track_quat('-Z','Y')
    camera.rotation_euler = rotation.to_euler()
    camera_data.lens = 48
    scene.camera = camera

    sun = bpy.data.lights.new('Highland sun','SUN')
    sun.energy = 3.78
    sun.angle = .087
    sun.color = (1.,.876,.741)
    light = bpy.data.objects.new('Late morning',sun)
    studio.objects.link(light)
    light.rotation_euler = Vector((.64,.173,-.71)).to_track_quat('-Z','Y').to_euler()
    scene.world = bpy.data.worlds.new('Cool sky')
    scene.world.color = (.473,.674,.914)
    ground = bpy.data.meshes.new('Inspection ground')
    ground.from_pydata([(-500,-500,-.025),(500,-500,-.025),(500,500,-.025),(-500,500,-.025)],
                       [],[(0,1,2,3)])
    floor = bpy.data.objects.new('Ground • excluded from export',ground)
    studio.objects.link(floor)
    meadow = bpy.data.materials.new('Model stage')
    meadow.diffuse_color = (.242,.241,.124,1.)
    meadow.roughness = .93
    ground.materials.append(meadow)
    for screen in bpy.data.screens:
        if not screen.name.startswith('Layout'):
            continue
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                if space.region_3d:
                    space.region_3d.view_distance = 43.1
                    space.region_3d.view_rotation = rotation
                    space.region_3d.view_location = target
                    space.region_3d.view_perspective = 'CAMERA'
                    space.overlay.show_overlays = False
                    space.shading.type = 'MATERIAL'
                    space.shading.use_scene_world = True
                    space.shading.use_scene_lights = True
    for collection in stands[1:]:
        collection.hide_render = True
        collection.hide_viewport = True

    scene.render.engine = 'CYCLES'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 1
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 3
    scene.cycles.transparent_max_bounces = 32
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = .38


def build(atlas):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'TITAN • Solara highlands'
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'METERS'
    surfaces = finishes(atlas)
    # Keep bark UVs editable in local tile coordinates. The game loader adds
    # a four-tile offset to select the same hardwood sampler at run time.
    bark = surfaces['trunk']
    bark.name = 'T35 • Highland bark'
    tile = next(n for n in bark.node_tree.nodes if n.label=='Ringed palm tile')
    tile.label = 'Hardwood tile'
    tile.inputs[1].default_value = (.234375,.234375,0.)
    tile.inputs[2].default_value = (.7578125,.2578125,0.)
    surfaces['blade'].name = 'T34 • Needles, scale sprays and leaves'
    surfaces['stem'].name = 'T16 • Petals'
    names = ('Loma', 'Sierra', 'Viento')
    stands = []
    for lod, label in enumerate(('Near', 'Grove', 'Horizon')):
        collection = bpy.data.collections.new(f'LOD {lod} | {label}')
        scene.collection.children.link(collection)
        stands.append(collection)
        for key in KINDS:
            species = KINDS.index(key)
            family = ('Pine','Cypress','Oak','Flowering tree')[species]
            for v, name in enumerate(names):
                root = bpy.data.objects.new(f'{family} {name} · L{lod}',None)
                collection.objects.link(root)
                root.empty_display_size = .47
                root.location = ((-14.41,-8.28,.157,12.41)[species],(v-1)*11.61,0.)
                root['titan_species'] = key
                root['titan_detail'] = lod
                root['titan_variant'] = v
                tree = Tree(key,v,lod)
                for section in tree.parts:
                    section.build(root,collection,surfaces)
    stage(scene,stands)
    about = bpy.data.texts.new('About the highland nursery')
    about.write(
        'One native tree per root, three visible variants per species. Other LODs are hidden.\n'
        'Use Material Preview or Rendered to view the leaf cutouts. Select individual branches\n'
        'with their named vertex groups. The Atlas UVs and Pigment colour attribute are editable.\n'
        'The alpha channel of Pigment controls local occlusion. Keep titan_surface on materials\n'
        'and titan_species, titan_variant, titan_detail on each root empty. Add titan_exclude\n'
        'to omit a temporary mesh. Use forest.py with --reexport after editing this scene.\n')
    bpy.context.view_layer.update()


def export(path):
    roots = {}
    hidden = set()
    for obj in bpy.context.scene.objects:
        if obj.type != 'EMPTY' or 'titan_species' not in obj:
            continue
        key = (KINDS.index(obj['titan_species']), obj['titan_detail'], obj['titan_variant'])
        if key in roots:
            raise ValueError(f'Duplicate tree {key}')
        roots[key] = obj
        for collection in obj.users_collection:
            if collection.hide_viewport:
                hidden.add(collection)
                collection.hide_viewport = False
    if sorted(roots)!=[(s,l,v) for s in range(len(KINDS)) for l in range(3) for v in range(3)]:
        raise ValueError('Expected four species, three LODs and three variants')
    body = bytearray()
    try:
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        for key, root in sorted(roots.items()):
            vertices,triangles = evaluated_tree(root,deps)
            nv,nt = len(vertices),len(triangles)
            if not nv or not nt:
                raise ValueError(f'No geometry in {root.name}')
            body.extend(pack('<4BHH', *key, 0, nv, nt))
            body.extend(b''.join(vertices))
            body.extend(b''.join(triangles))
            print(f'{root.name:30s} {nv:>5} vertices  {nt:>5} tris',flush=True)
    finally:
        for collection in hidden:
            collection.hide_viewport = True
    payload = pack('<4sHHI', b'TFM1', len(roots), 16, len(body))+body
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(payload)
    print(f'Wrote {len(payload):,} bytes to {path}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--atlas',type=Path,default=Path('public/surfaces'))
    parser.add_argument('--scene',type=Path,default=Path('forest.blend'))
    parser.add_argument('--out',type=Path,default=Path('public/models/forest.bin'))
    parser.add_argument('--reexport',action='store_true',help='Use the currently opened .blend')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if not args.reexport:
        build(args.atlas.resolve())
        scene_path = args.scene.resolve()
        scene_path.parent.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(scene_path),compress=True)
    export(args.out.resolve())


if __name__ == '__main__':
    main()

