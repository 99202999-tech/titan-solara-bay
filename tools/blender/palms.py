"""TITAN • the Solara coastal nursery, Blender 5.3.1.

Build a native, editable .blend from the game's original foliage atlas, or
export an artist's existing nursery. Units are metres. Blender uses Z up.
Only the final export converts evaluated meshes to game Y up.
"""
from pathlib import Path
from math import sin, cos, pi, tau, sqrt, exp
from random import Random
from struct import pack
import argparse
import sys

import bpy
from mathutils import Vector

UP = Vector((0, 0, 1))
PHI = pi * (3 - sqrt(5))
STEM, LEAF, BARK = 16, 34, 35
ATLAS = (
    (0, 0, 1024, 512), (0, 512, 1024, 512),
    (1024, 0, 1024, 512), (1024, 512, 1024, 256),
    (1024, 1024, 256, 512), (1280, 1024, 256, 256),
)


def clamp(t):
    return min(1., max(0., t))


def tone(colour, k=1):
    return tuple(clamp(k * ((colour >> offset) & 255) / 255.) for offset in (16, 8, 0))


def polar(angle):
    return Vector((cos(angle), sin(angle), 0))


def material(name, kind, atlas, radial=False):
    """Match the game atlas unwrap. Pigment stores sRGB tint and vertex AO."""
    mat = bpy.data.materials.new(name)
    mat['titan_surface'] = kind
    mat.use_backface_culling = False
    if not mat.node_tree:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    nodes.clear()

    def node(typ, x, y, label=''):
        n = nodes.new('ShaderNode' + typ)
        n.location = x, y
        n.label = label
        return n

    def wire(value, target):
        if isinstance(value, bpy.types.NodeSocket):
            link(value, target)
        else:
            target.default_value = value

    def math(operation, x, y, a, b=None, c=None):
        n = node('Math', x, y)
        n.operation = operation
        for i, value in enumerate((a, b, c)):
            if value is not None:
                wire(value, n.inputs[i])
        return n.outputs[0]

    def product(x, y, c1, c2, label):
        n = node('MixRGB', x, y, label)
        n.blend_type = 'MULTIPLY'
        n.inputs[0].default_value = 1.
        wire(c1, n.inputs[1])
        wire(c2, n.inputs[2])
        return n.outputs[0]

    output = node('OutputMaterial', 1580, 340)
    bsdf = node('BsdfPrincipled', 580, 280)
    bsdf.inputs['Roughness'].default_value = .66
    tint = node('VertexColor', -140, 540, 'Pigment + occlusion')
    tint.layer_name = 'Pigment'
    pigment = tint.outputs['Color']
    ao = tint.outputs['Alpha']
    sheet = bsdf.outputs[0]

    if kind != STEM:
        uv = node('UVMap', -2650 if radial else -1400, 180)
        uv.uv_map = 'Atlas'
        st = uv.outputs[0]
        if radial:
            # Angular U is scaled by radius in the stored UV. Undo the
            # weighting after interpolation so the pleats converge to a point.
            axes = node('SeparateXYZ', -2460, 180)
            link(st, axes.inputs[0])
            x, y = axes.outputs['X'], axes.outputs['Y']
            weight = math('MULTIPLY', -2260, 0, y, -4.)
            weight = math('FRACT', -2070, 0, weight)
            weight = math('SUBTRACT', -1880, 0, weight, .010625)
            weight = math('MAXIMUM', -1690, 0, weight, .020625)
            weight = math('DIVIDE', -1500, 0, .958125, weight)
            delta = math('SUBTRACT', -1500, 270, x, .25)
            angular = math('MULTIPLY_ADD', -1300, 270, delta, weight, .25)
            angular = math('MAXIMUM', -1110, 270, angular, .0078125)
            angular = math('MINIMUM', -930, 270, angular, .4921875)
            coords = node('CombineXYZ', -735, 180, 'Radial fan')
            link(angular, coords.inputs['X'])
            link(y, coords.inputs['Y'])
            st = coords.outputs[0]
        elif kind == BARK:
            wrap = node('VectorMath', -1200, 180)
            wrap.operation = 'FRACTION'
            link(st, wrap.inputs[0])
            tile = node('VectorMath', -965, 180, 'Ringed palm tile')
            tile.operation = 'MULTIPLY_ADD'
            link(wrap.outputs[0], tile.inputs[0])
            tile.inputs[1].default_value = (.46875, .46875, 0)
            tile.inputs[2].default_value = (.015625, .015625, 0)
            st = tile.outputs[0]

        colour = node('TexImage', -500, 300, 'TITAN • surface pigment')
        detail = node('TexImage', -500, -30, 'TITAN • RG normal, B AO, A roughness')
        for n, image in zip((colour, detail), atlas):
            n.image = image
            n.interpolation = 'Linear'
            link(st, n.inputs['Vector'])
        nodes.active = colour
        pigment = product(58, 416, pigment, colour.outputs['Color'], 'Leaf age')
        channels = node('SeparateXYZ', -145, -30)
        link(detail.outputs['Color'], channels.inputs[0])
        ao = math('MULTIPLY', 58, 172, ao, channels.outputs['Z'])
        link(detail.outputs['Alpha'], bsdf.inputs['Roughness'])
        invert = node('VectorMath', -145, -310, 'Flip tangent V')
        invert.operation = 'MULTIPLY_ADD'
        link(detail.outputs['Color'], invert.inputs[0])
        invert.inputs[1].default_value = (1, -1, 0)
        invert.inputs[2].default_value = (0, 1, 1)
        normal = node('NormalMap', 164, -296)
        normal.uv_map = 'Atlas'
        normal.inputs['Strength'].default_value = .91
        link(invert.outputs[0], normal.inputs['Color'])
        link(normal.outputs[0], bsdf.inputs['Normal'])

    surface = product(334, 416, pigment, ao, 'Local shade')
    link(surface, bsdf.inputs['Base Color'])
    if kind == LEAF:
        scatter = node('BsdfTranslucent', 590, 586, 'Backlit blade')
        link(surface, scatter.inputs['Color'])
        diffuse = node('MixShader', 910, 430)
        diffuse.inputs[0].default_value = .17
        link(sheet, diffuse.inputs[1])
        link(scatter.outputs[0], diffuse.inputs[2])
        cut = math('GREATER_THAN', 940, 80, colour.outputs['Alpha'], .513)
        air = node('BsdfTransparent', 940, 670)
        mask = node('MixShader', 1280, 410, 'Atlas cutout')
        link(cut, mask.inputs[0])
        link(air.outputs[0], mask.inputs[1])
        link(diffuse.outputs[0], mask.inputs[2])
        sheet = mask.outputs[0]
    link(sheet, output.inputs['Surface'])
    return mat


def finishes(folder):
    maps = []
    for filename in ('palm-2048.webp', 'palm-detail-2048.webp'):
        image = bpy.data.images.load(str(folder / filename))
        if image.size[:] != (2048, 2048):
            raise ValueError(f'Expected a 2048 × 2048 atlas at {folder / filename}')
        if 'detail' in filename:
            image.alpha_mode = 'CHANNEL_PACKED'
            image.colorspace_settings.name = 'Non-Color'
        image.pack()
        maps.append(image)
    return {
        'fan': material('T34 • Pleated palmate blades', LEAF, maps, True),
        'blade': material('T34 • Pinnae, fruit, old sheaths', LEAF, maps),
        'trunk': material('T35 • Ringed palm bark', BARK, maps),
        'stem': material('T16 • Petioles and spathes', STEM, maps),
    }


class Part:
    """One named Blender mesh. Each organ can be selected as a vertex group."""
    def __init__(self, name, coating):
        self.name = name
        self.coating = coating
        self.positions, self.colours, self.normals = [], [], []
        self.uv, self.corners, self.polygons = [], [], []
        self.groups, self.seams = [], set()

    def group(self, name):
        self.groups.append((name, len(self.positions)))

    def vertex(self, p, colour, ao=1., uv=(0, 0), normal=None):
        idx = len(self.positions)
        self.positions.append(p)
        self.colours.append((*colour, clamp(ao)))
        self.normals.append(normal if normal is not None else (0., 0., 0.))
        self.uv.append(uv)
        return idx

    def face(self, ids, seam=()):
        self.polygons.append(ids)
        for i in ids:
            u, v = self.uv[i]
            self.corners.append((u + int(i in seam), 1 - v))
        if seam:
            self.seams.add(tuple(sorted(seam)))

    def bridge(self, a, b, closed=False, flip=False, repeat=False):
        if len(a) == 1:
            for j in range(len(b) - 1):
                face = (a[0], b[j], b[j+1])
                self.face(face[::-1] if flip else face)
            return
        if len(b) == 1:
            for j in range(len(a) - 1):
                face = (a[j], b[0], a[j+1])
                self.face(face[::-1] if flip else face)
            return
        assert len(a) == len(b)
        for i in range(len(a) if closed else len(a) - 1):
            j = (i + 1) % len(a)
            face = (a[i], b[i], b[j], a[j])
            self.face(face[::-1] if flip else face, (a[0], b[0]) if repeat and not j else ())

    def build(self, root, collection, materials):
        if not self.polygons:
            return
        name = f'{root.name} | {self.name}'
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.positions, [], self.polygons, shade_flat=False)
        mesh.update()
        if mesh.validate():
            raise ValueError(f'{name} invalid geometry')
        mesh.materials.append(materials[self.coating])
        for e in mesh.edges:
            if tuple(sorted(e.vertices)) in self.seams:
                e.use_seam = True
        atlas = mesh.uv_layers.new(name='Atlas')
        for loop, uv in zip(atlas.uv, self.corners, strict=True):
            loop.vector = uv
        colours = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='POINT')
        for item, rgba in zip(colours.data, self.colours, strict=True):
            item.color_srgb = rgba
        mesh.normals_split_custom_set_from_vertices(self.normals)
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        obj.parent = root
        for i, (label, start) in enumerate(self.groups):
            end = self.groups[i+1][1] if i+1 < len(self.groups) else len(self.positions)
            if end > start:
                obj.vertex_groups.new(name=label).add(list(range(start, end)), 1., 'REPLACE')
        return obj


def blade(part, patch, columns, rows, point, paint, flip=1, base_light=.64):
    """Build a curved leaf surface in 3D, retaining analytic normals at every LOD."""
    x, y, w, h = ATLAS[patch]
    fan = patch < 2
    feather = patch in (2, 3)
    last = []
    for t in rows:
        new = []
        apex = (fan and t == 0) or (feather and columns == 1 and t in (0, 1))
        for j in range(1 if apex else columns + 1):
            s = 0 if apex else j * 2 / columns - 1
            q = point(s, t)
            along = point(s, min(1., t+.002)) - point(s, max(0., t-.002))
            across = point(min(1., s+.002), t) - point(max(-1., s-.002), t)
            normal = along.cross(across).normalized()
            a = .5 + .5 * flip * s * ((t+.022)/1.022 if fan else 1.)
            u = (x + 16 + (w-32) * (t if feather else a)) / 2048
            v = (y + 16 + (h-32) * (a if feather else t)) / 2048
            light = (base_light + (1.-base_light)*t**.63) * (.993 + .041*s)
            new.append(part.vertex(q, tone(paint, light), .64+.36*t**.5, (u, v), normal))
        if last:
            part.bridge(last, new)
        last = new


def petiole(m, points, radii, colour, sides=3, lighten=1.):
    """A tapered triangular petiole, with a pale dorsal rib."""
    rings = []
    guide = None
    for i, (p, r) in enumerate(zip(points, radii, strict=True)):
        tangent = (points[min(i+1, len(points)-1)] - points[max(i-1, 0)]).normalized()
        if guide is None:
            guide = UP.cross(tangent).normalized()
            if guide.length < .1:
                guide = polar(0)
        else:
            guide = (guide - tangent*guide.dot(tangent)).normalized()
        normal = tangent.cross(guide).normalized()
        t = i/(len(points)-1)
        ring = []
        for j in range(sides):
            a = tau*j/sides + pi/2
            edge = cos(a)*guide + sin(a)*normal
            col = tone(colour, (.69+.31*t)*(.93+.19*sin(a))*lighten)
            q = p + r * (cos(a)*guide + .77*sin(a)*normal)
            ring.append(m.vertex(q, col, .71+.26*t, normal=edge))
        if rings:
            m.bridge(rings[-1], ring, closed=True, flip=True)
        rings.append(ring)


def fibre(m, points, r, colour, wobble):
    """Several loose strips trail from a broken frond. The last tapers to a point."""
    last = []
    for i, p in enumerate(points):
        t = i/(len(points)-1)
        col = tone(colour, .72+.34*t)
        if i+1 == len(points):
            row = [m.vertex(p, col)]
        else:
            width = r * (1.-.73*t) * polar(wobble+t*2.)
            row = [m.vertex(p-width, col), m.vertex(p+width, col)]
        if last:
            m.bridge(last, row)
        last = row


def seed(m, top, direction, size, colour, phase):
    """Tapered coconut with three soft longitudinal lobes."""
    axis = direction.normalized()
    side = axis.cross(polar(phase)).normalized()
    front = axis.cross(side)
    last = []
    for z, r in ((0., 0.), (.277, .827), (.567, .984), (.798, .763), (1., 0.)):
        row = []
        for i in range(6 if r else 1):
            a = tau*i/6
            rim = front*cos(a) + side*sin(a)
            q = top + size*(axis*2.7*z + r*rim*(1.+.081*cos(3*a)))
            n = (r*rim + 1.53*(z-.5)*axis).normalized()
            col = tone(colour, .73+.34*z+.086*sin(a*3+phase))
            row.append(m.vertex(q, col, .64+.34*z, normal=n))
        if last:
            if len(last)==1:
                m.bridge(last, row+[row[0]])
            elif len(row)==1:
                m.bridge(last+[last[0]], row)
            else:
                m.bridge(last, row, closed=True)
        last = row


class Palm:
    def __init__(self, species, variant, detail):
        self.fan = species == 'fan'
        self.v = variant
        self.lod = detail
        self.near = detail == 0
        self.far = detail == 2
        self.seed = (6907 if self.fan else 42043) + variant*727
        self.parts = []
        self.shaft = self.part('01 Stipe and rings', 'trunk')
        self.foot = self.part('02 Adventitious roots', 'trunk')
        self.boots = self.part('03 Pruned leaf bases', 'trunk')
        self.stalks = self.part('04 Petioles', 'stem')
        blade_type = 'fan' if self.fan else 'blade'
        self.older = self.part('05 Old fans' if self.fan else '05 Old fronds', blade_type)
        self.live = self.part('06 Green blades', blade_type)
        self.spears = self.part('07 Heart spears', blade_type)
        self.dry = self.part('08 Skirt', 'blade')
        self.loose = self.part('09 Broken strips', 'stem')
        self.sprigs = self.part('10 Inflorescences', 'blade')
        self.fruits = self.part('11 Fruit and spathes', 'stem')

        v = variant
        self.height = (13.19, 12.63, 12.07)[v] if self.fan else (10.18, 9.91, 9.29)[v]
        self.base = (.237, .216, .266)[v] if self.fan else (.194, .221, .211)[v]
        self.bend = (.269, -.548, .514)[v] if self.fan else (1.39, 1.89, -1.72)[v]
        self.lean = (.217, .118, -.274)[v] if self.fan else (.483, -.353, .526)[v]
        self.arc = (.237, .361, -.324)[v] if self.fan else (.571, .836, -.784)[v]
        self.wind = polar(.679+v*.49)
        self.crown = self.spine(self.height)
        self.tint = (0xfff3e7, 0xf1eddc, 0xffedcf)[v]
        self.build_trunk()
        if self.near:
            self.build_roots()
            self.build_boots()
        if self.fan:
            self.washingtonia()
        else:
            self.cocos()
        self.skirt()
        if self.near:
            self.fruit()

    def part(self, name, coating):
        p = Part(name, coating)
        self.parts.append(p)
        return p

    def stream(self, organ, serial=0):
        return Random(self.seed + organ*13091 + serial*347).uniform

    def spine(self, z):
        t = z/self.height
        x = self.bend * t*(1.97-.97*t) - .067*sin(t*tau)
        y = self.lean*t + self.arc*sin(pi*t)*(1.33-.58*t)
        return Vector((x, y, z))

    def radius(self, z):
        t = z/self.height
        flare = .928*exp(-abs(z)*3.81) if z >= 0 else .927
        neck = .72*clamp((t-.895)*10.)**1.87
        return self.base * (1.084 - .316*t + flare + neck + .027*sin(t*27.+self.v))

    def uv(self, a, z):
        return (a/tau + self.v*.214 + .006*sin(1.47*z),
                -z/(1.82 if self.fan else 1.59) + self.v*.29 - .009*cos(3*a+.26))

    def trunk_point(self, a, z, extra=0):
        return self.spine(z) + polar(a)*(self.radius(z)+extra)

    def build_trunk(self):
        m = self.shaft
        rand = self.stream(0)
        n = (18, 7, 4)[self.lod]
        rings = [(-.39, .03, -.09)]
        h = self.height
        if self.near:
            rings += [(.017, .015, .18), (.142, .008, .22), (.302, -.005, .044), (.59, .003, .0)]
            # Short paired scar lips nearest a person walking past the tree.
            for j, z in enumerate((.92, 1.49, 2.26)):
                a = z + rand(-.109, .098)
                rings += [(a-.044, -.004, -.092), (a, .008, .149)]
            for j in range(8):
                t = (j/7.)*.643 + .268
                rings.append((h*t, rand(-.007, .007), rand(-.068, .059)))
            rings += [(h*.956, .025, -.12)]
        elif not self.far:
            rings += [(.185, .031, .09), (h*.156, .019, 0), (h*.434, .015, 0),
                      (h*.762, .013, 0), (h*.943, .015, 0)]
        else:
            rings += [(.358, .041, .09), (h*.455, .025, 0)]
        rings.append((h+.163, -.018, .21))
        last = []
        for z, lip, edge in rings:
            row = []
            t = z/h
            flare = exp(-max(0., z)*3.12)
            r = self.radius(z)
            slope = (self.radius(z+.004)-self.radius(z-.004))/.008
            axis = (self.spine(z+.004) - self.spine(z-.004))/.008
            for j in range(n):
                a = .21*self.v + tau*j/n
                f = polar(a)
                bark = .038*sin(4*a+t*10.4) + .022*sin(7*a-t*8.6)
                flare_rib = .058*sin(5*a+.69) - .043*cos(3*a)
                drift = .015*sin(3*a+9*t) + .014*cos(a+5*t)
                radius = r*(1.+bark+flare*flare_rib)+lip
                p = self.spine(z)+f*radius + UP*drift
                an = a-flare*(.226*cos(5*a+.69)+.119*sin(3*a))
                nrm = (polar(an) + UP*(edge-slope-f.dot(axis))).normalized()
                light = (.965+1.3*bark+.521*flare*flare_rib)
                light *= (.57+.43*clamp(z/.89))*(1.-.31*clamp((t-.84)*7.))
                light *= (1.+lip*6.2) if self.near else 1.
                row.append(m.vertex(p, tone(self.tint, light), .93-.284*flare, self.uv(a,z), nrm))
            if last:
                m.bridge(last, row, closed=True, flip=True, repeat=True)
            last = row

    def build_roots(self):
        # A palm forms a short collar of round adventitious roots. Sink both
        # margins of each ridge under the stipe to avoid open, flat shoulders.
        m = self.foot
        for i in range(10 if self.fan else 8):
            rand = self.stream(1, i)
            m.group(f'Root {i+1:02d}')
            a = (PHI*i+self.v*.61) % tau
            reach = rand(.038, .081)
            width = rand(.108, .173)
            z0 = rand(.244, .478)
            curl = rand(-.158,.173)
            last = []
            for t, extra, breadth in ((0., -.036, .58), (.46, reach*.492, .86),
                                      (.76, reach, 1.), (1., reach*.94, .821)):
                row = []
                z = z0*(1.-t)-.071*t
                for j in (-1., -.47, .47, 1.):
                    theta = a + j*width*breadth + curl*t*t
                    offset = extra*(1.-j*j) - .057*j*j
                    pos = self.trunk_point(theta, z, offset)
                    hue = tone(self.tint, (.896-.248*t)*(.93-.177*abs(j)))
                    n = (polar(theta+j*.71)+UP*(.408+.286*t)).normalized()
                    row.append(m.vertex(pos, hue, .834-.225*t, self.uv(theta,z), n))
                if last:
                    m.bridge(last, row)
                last = row

    def build_boots(self):
        """Pruned petioles leave overlapping split stubs beneath the live crown."""
        m = self.boots
        count = (32, 24, 45)[self.v] if self.fan else (17, 26, 19)[self.v]
        drop = (2.68, 2.04, 3.28)[self.v] if self.fan else (1.24, 1.78, 1.43)[self.v]
        for i in range(count):
            rand = self.stream(2, i)
            m.group(f'Cut base {i+1:02d}')
            age = i/count
            a = (i*PHI+.291*self.v) % tau
            start = self.height-.247-age*drop
            right = rand(.11, .26)
            rim = rand(.128, .284)*(1.-.59*age)
            width = rand(.64, .89)
            hue = (0xf9ce88, 0xefa971, 0xf6d8b7, 0xedcc9a)[i%4]

            def v(angle, dz, offset, k):
                z = start+dz
                theta = a+angle
                light = (.78+.19*age)*k
                return m.vertex(self.trunk_point(theta,z,offset), tone(hue, light),
                                min(.95,.44+.42*k), self.uv(theta,z))
            base = v(0, -.26, -.016, .57)
            left = v(-width, -.052, -.031, .793)
            center = v(.018, -.064, rim*.45, .997)
            right_side = v(width, -.01, -.014, .684)
            blade_l = v(-.313, right, rim, 1.32)
            blade_c = v(.025, right-.071, rim*.71, .91)
            blade_r = v(.337, right+.03, rim*.981, 1.26)
            back = v(.014, right+.021, -.02, .643)
            m.face((base, center, left))
            m.face((base, right_side, center))
            m.face((left, center, blade_c, blade_l))
            m.face((center, right_side, blade_r, blade_c))
            m.face((blade_l, blade_c, back))
            m.face((blade_c, blade_r, back))


    def washingtonia(self):
        count = (42, 38, 45)[self.v]
        for i in range(count):
            if self.far and (i % 3 == 2 or i == count-2):
                continue
            rand = self.stream(3, i)
            age = i/(count-1)
            a = PHI*i+.38*self.v+rand(-.142, .136)
            short = (i+self.v*2) % 4 == 2
            old = age < .24
            spear = age > .879
            f = polar(a)
            side = UP.cross(f)
            pivot = self.crown + .133*f + UP*((age-.48)*.599)
            inclination = -.685+2.183*age+.128*sin(tau*age)+rand(-.134, .135)
            length = rand(1.43, 1.819)*(1.-.19*age**6)*(.911 if short else 1.)
            length *= (1., 1.069, 1.151)[self.lod]
            reach = rand(.906, 1.335)*(1.-.149*age**5)*(.497 if short else 1.)
            rake = rand(-.163, .145)
            heel = pivot + f*(cos(inclination)*reach) + UP*(sin(inclination)*reach) + side*rake
            pitch = inclination+rand(-.192, .173)-.218*(1.-age)-.099*sin(pi*age)
            cp, sp = cos(pitch), sin(pitch)
            spread = rand(1.278, 1.589) - 1.083*age**9
            roll = rand(-.82, .825)
            rain = rand(.536, .922)*(1.08-.66*age)
            crimp = rand(.067, .158)
            bend = rand(.093, .321)
            swerve = rand(.021, .134)
            young = age > .44 or (age > .29 and rand(0.,1.) > .61)
            paint = (0xf9cd7d, 0xf1dfbe, 0xe7ebd8, 0xf8f8e6, 0xfffcd3)[min(4, int(age*5))]

            def point(s, t):
                angle = spread*(s+.036*sin(pi*s))
                r = length*(t+.022)
                edge = t**2.87
                wave = .111*sin(s*9.37+a)+.123*sin(s*5.2+i)
                wing = sin(angle)*r*(.925 if self.far else .845)
                outward = cos(angle)*r*(1.-(.053 if self.far else .177)*edge)
                pleat = t*crimp*(.73*sin(9.03*s+a)+.31*sin(4.92*s+i))
                cup = -(bend+.11)*abs(s)*t + pleat - .075*t*t
                spin = roll*(.66+.34*t) + .106*edge
                d = cos(spin)*cup + sin(spin)*wing
                w = cos(spin)*wing - sin(spin)*cup
                end = (rain+wave)*edge*(.63 if self.far else 1.)
                root = pivot.lerp(heel,t) if self.far else heel
                return (root + f*(cp*outward-sp*d) + side*w +
                        UP*(sp*outward+cp*d-end) + self.wind*(swerve*t*t))

            label = f'Fan {i+1:02d}'
            m = self.spears if spear else self.older if old else self.live
            m.group(label)
            if not self.far:
                self.stalks.group(label)
                tip = point(0., .082)
                if self.near:
                    stem = 0xb69b58 if old else 0xa2a34e if young else 0x7d8447
                    if i % 3 == 0:
                        knee = pivot.lerp(tip,.53) + UP*.044
                        petiole(self.stalks, (pivot,knee,tip), (.104,.063,.029), stem)
                    else:
                        petiole(self.stalks, (pivot,tip), (.092,.034), stem)
                else:
                    root = tone(0x758045,.73)
                    self.stalks.face((self.stalks.vertex(pivot-.091*side, root, .72),
                                      self.stalks.vertex(tip, tone(0x9d9756)),
                                      self.stalks.vertex(pivot+.091*side, root, .72)))
            cols = ((5 if short or spear else 8), (2 if short or spear else 3), 3)[self.lod]
            rows = ((0.,.327,.704,1.), (0.,.532,1.), (0.,1.))[self.lod]
            blade(m, int(young), cols, rows, point, paint, -1 if i%2 else 1, .61 if old else .692)
            if self.near and (i%2 == 0 or old) and not spear:
                # The last few loose divisions extend beyond a torn old fan.
                self.loose.group(label)
                for k in range(2 if old else 1):
                    s = rand(-.77, .77)
                    fall = rand(.197, .456)*(1.36 if old else .83)
                    p = point(s,.57)
                    q = point(s+.026,.791)
                    r = point(s+.031,.917) - UP*(fall*.42)
                    end = r + .067*f + side*rand(-.083,.112) - UP*fall
                    fibre(self.loose, (p,q,r,end), rand(.009,.021),
                          0xa99351 if old else 0x718743, a+.78)

        if not self.far:
            for i in range(4):
                a = .393*self.v + i*PHI
                f = polar(a)
                side = UP.cross(f)
                start = self.crown + .078*f + UP*.021
                length = (2.49,1.77,1.931,1.68)[i]
                tilt = (.213,.631,.513,.791)[i]
                width = (.166,.338,.284,.319)[i]
                def bud(s,t):
                    r = tilt*t**1.53 + .186*abs(s)*t
                    w = s*width*(.036+sin(pi*t*.788)**.739)
                    h = length*t*(1.-.276*abs(s))
                    return start + f*r + side*w + UP*h
                self.spears.group(f'Unfolding {i+1:02d}')
                blade(self.spears,1,3 if self.near else 2,
                      (0.,.391,.708,1.) if self.near else (0.,1.),
                      bud,0xfffcbe,1,.69)

    def cocos(self):
        count = (24, 27, 24)[self.v]
        for i in range(count):
            if self.far and i%11 == 5:
                continue
            rand = self.stream(4,i)
            age = i/(count-1)
            old = age < .21
            spear = age > .82
            a = PHI*i + .53*self.v + rand(-.151,.153)
            f = polar(a)
            side = UP.cross(f)
            reach = (3.53+1.246*sin(age*pi)-1.96*age**4)*rand(.89,1.076)
            lift = (.924+.692*sin(age*pi)-.536*age**5)*rand(.831,1.214)
            rise = -3.404+6.46*age+rand(-.479,.516)-.158*age**5
            breadth = (.856-.433*age**3)*rand(.844,1.169)*(1., 1.061, 1.388)[self.lod]
            bend = rand(-.759,.769)
            roll = rand(-.491,.448)
            ripple = rand(.112,.199)
            sway = rand(.101,.263)
            pivot = self.crown + f*.119 + UP*.554*(age-.57)
            young = age > .52 or (age > .22 and rand(0.,1.) > .674)
            paint = (0xfad993, 0xe9e5bf, 0xe0e7ce, 0xf5ecd1, 0xfffac8)[min(4, int(age*5))]

            def rib(t):
                return (pivot + f*(reach*t*(1.312-.312*t)) + side*bend*t*t +
                        self.wind*sway*t*t + UP*(rise*t+4*t*(1.-t)*lift))

            def point(s,t):
                lead = (.087 if self.far else .162)*abs(s)
                swept = t + lead*sin(t*pi)
                w = breadth*(.059+.941*max(0.,sin(pi*t))**.486)
                twist = roll+.249*sin(t*6.37+i)
                droop = w*(.132*abs(s)+(.157 if self.far else .523)*s*s+twist*s)
                drop = ripple*abs(s)*sin(t*16.72+a+s*.93)
                return rib(swept) + side*(w*s) - UP*(droop+drop)

            label = f'Frond {i+1:02d}'
            m = self.spears if spear else self.older if old else self.live
            m.group(label)
            if self.near:
                self.stalks.group(label)
                petiole(self.stalks, (pivot,rib(.141),rib(.299)), (.102,.052,.025),
                        0xad8a4c if old else 0x9f974d)
            near_rows = ((0., .113, .249, .393, .569, .74, .901, 1.) if not spear
                         else (0., .145, .357, .61, .836, 1.))
            columns = (4,2,1)[self.lod]
            rows = (near_rows, (0.,.315,.666,1.), (0.,.331,.664,1.))[self.lod]
            blade(m, 3 if young else 2, columns, rows, point, paint, -1 if i%2 else 1, .62)
            if self.near and not spear:
                self.loose.group(label)
                for k in range(4 if old else 2):
                    s = -1 if k%2 else 1
                    t = rand(.19,.837)
                    p = point(s*.13,t)
                    q = point(s*.53,t)
                    r = point(s*.838,t) - UP*rand(.087,.33)
                    end = r + .087*f + side*(s*.081) - UP*rand(.193,.519)
                    fibre(self.loose,(p,q,r,end),rand(.014,.028),
                          0xb98f45 if old else 0x779245, a+.12)

    def skirt(self):
        count = (17, 13, 19)[self.v] if self.fan else (8, 10, 7)[self.v]
        for i in range(count):
            if self.far and i%3 or self.lod == 1 and i%3 == 2:
                continue
            rand = self.stream(5,i)
            a = PHI*i+self.v*.631 + rand(-.15,.151)
            f = polar(a)
            side = UP.cross(f)
            reach = rand(.573,.855) if self.fan else rand(.478,.841)
            length = rand(1.982, 3.34) if self.fan else rand(1.928, 2.93)
            if i%3 == 0:
                length *= 1.214
            width = rand(.526,.818) if self.fan else rand(.322,.51)
            root = self.crown + f*.207 + UP*rand(-.391, .114)
            drift = rand(-.267,.32)
            pitch = rand(-.089,.117)
            paint = (0xebd2a9, 0xeddbc5, 0xfee8b6, 0xefc186)[i%4]

            skeletal = not self.fan and i%3 == 0
            def point(s,t):
                if skeletal:
                    curve = sin(pi*t)
                    r = reach*(.036 + .98*t + 1.09*curve)
                    h = -length*t + .36*curve - .27*s*s*curve
                    d = width*s*(.071+1.32*curve) + drift*t
                    return root + f*r + UP*h + side*d
                r = reach*(.041 + 1.17*sin(2.84*t+.054)**.712 - .265*s*s)
                h = pitch*s + .184*sin(t*pi) - length*t
                d = width*s + drift*t + .069*sin(t*8.224+a)
                return root + f*r + UP*h + side*d

            label = f'Spent leaf {i+1:02d}'
            self.dry.group(label)
            rows = ((0.,.203,.447,.732,1.), (0.,.476,1.), (0.,1.))[self.lod]
            if skeletal:
                rows = (0.,.533,1.) if self.far else (0.,.318,.648,1.)
            if not self.fan and self.near:
                rows = (0.,.167,.322,.532,.748,1.)
            blade(self.dry, 2 if skeletal else 4, 2 if self.near else 1,
                  rows,point,0xff904d if skeletal else paint,-1 if i%2 else 1,.71)
            if self.near:
                self.loose.group(label)
                if i%2 == 0:
                    p = point(0.,.061)
                    petiole(self.loose,(root,p,point(.1,.372)),(.052,.037,.021),0x92633d)
                s = rand(-.41,.4)
                p = point(s,.379)
                q = point(s,.628)
                r = point(s+.034,.826)
                end = r + side*rand(-.151,.138) - UP*rand(.214,.682)
                fibre(self.loose,(p,q,r,end),.027,0xba8d56,a+.49)

    def fruit(self):
        for i in range(6 if self.fan else 3):
            rand = self.stream(6,i)
            a = PHI*i+.59*self.v
            f = polar(a)
            side = UP.cross(f)
            length = rand(.79,1.349) if self.fan else rand(.62,.85)
            base = self.crown+f*.23+UP*rand(-.067,.229)
            support = base+f*(length*.682)+UP*rand(.09,.286)
            label = f'Inflorescence {i+1:02d}'
            self.fruits.group(label)
            petiole(self.fruits,(base,support),(.045,.021),0xb3904e)

            def point(s,t):
                r = length*(.814*t+.377*sin(.852*pi*t)-.114*s*s)
                return support+f*r+UP*(.081*t-1.42*length*t*t)+side*(.418*s+.182*t)

            self.sprigs.group(label)
            blade(self.sprigs, 5, 2, (0.,.341,.712,1.), point, 0xffe6bc)
            if not self.fan:
                for j in range(3):
                    self.fruits.group(f'Coconut {i+1} · {j+1}')
                    center = base.lerp(support,.66+.134*j)
                    top = center+side*(.022*(j-1))
                    axis = .312*f + .927*(j-1)*side - UP
                    hue = (0x8e9b38, 0xb58836, 0x789036)[(i+j)%3]
                    seed(self.fruits,top,axis,rand(.124,.163),hue,a+j)


def nursery(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'TITAN • Solara palm nursery'
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'METERS'
    surfaces = finishes(folder)
    names = ('Mirador', 'Coral', 'Puerto')
    stands = []
    for lod, label in enumerate(('Near', 'Street', 'Horizon')):
        collection = bpy.data.collections.new(f'LOD {lod} | {label}')
        scene.collection.children.link(collection)
        stands.append(collection)
        for key in ('fan', 'palm'):
            family = 'Washingtonia' if key == 'fan' else 'Cocos'
            for v, name in enumerate(names):
                root = bpy.data.objects.new(f'{family} {name} · L{lod}', None)
                collection.objects.link(root)
                root.empty_display_size = .41
                root.location = ((v-1)*(11.6 if key == 'fan' else 13.6),
                                 5.86 if key == 'fan' else -5.86, 0)
                root['titan_species'] = key
                root['titan_variant'] = v
                root['titan_detail'] = lod
                tree = Palm(key, v, lod)
                for section in tree.parts:
                    section.build(root, collection, surfaces)
    # A small editable staging setup is excluded from all game exports.
    studio = bpy.data.collections.new('Lighting and inspection')
    scene.collection.children.link(studio)
    camera_data = bpy.data.cameras.new('Nursery • 48 mm')
    camera = bpy.data.objects.new('Nursery camera', camera_data)
    studio.objects.link(camera)
    camera.location = (24.68, -54.7, 15.18)
    target = Vector((0,0,6.83))
    rotation = (target - camera.location).to_track_quat('-Z', 'Y')
    camera.rotation_euler = rotation.to_euler()
    camera_data.lens = 48
    scene.camera = camera

    sun = bpy.data.lights.new('Afternoon', 'SUN')
    sun.energy = 3.8
    sun.angle = .069
    sun.color = (1.,.876,.716)
    lamp = bpy.data.objects.new('Solara sun', sun)
    studio.objects.link(lamp)
    lamp.rotation_euler = Vector((.64,.173,-.71)).to_track_quat('-Z','Y').to_euler()
    world = bpy.data.worlds.new('Gulf sky')
    scene.world = world
    if not world.node_tree:
        world.use_nodes = True
    nodes = world.node_tree.nodes
    link = world.node_tree.links.new
    env = nodes.get('Background')
    env.inputs['Strength'].default_value = .847
    tex = nodes.new('ShaderNodeTexCoord')
    tex.location = (-1230,20)
    axes = nodes.new('ShaderNodeSeparateXYZ')
    axes.location = (-964,20)
    link(tex.outputs['Normal'], axes.inputs[0])
    offset = nodes.new('ShaderNodeMath')
    offset.operation = 'MULTIPLY_ADD'
    offset.location = (-738,20)
    offset.inputs[1].default_value = -1.86
    offset.inputs[2].default_value = .413
    link(axes.outputs['Z'], offset.inputs[0])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.location = (-526,20)
    ramp.color_ramp.elements[0].color = (1.,.894,.72,1.)
    ramp.color_ramp.elements[1].color = (.155,.461,.891,1.)
    ramp.color_ramp.elements.new(.41).color = (.715,.875,1.,1.)
    link(offset.outputs[0], ramp.inputs[0])
    link(ramp.outputs['Color'], env.inputs['Color'])

    sand = bpy.data.meshes.new('Inspection ground')
    sand.from_pydata([(-500,-500,-.025), (500,-500,-.025), (500,500,-.025), (-500,500,-.025)],
                     [], [(0,1,2,3)])
    floor = bpy.data.objects.new('Ground • excluded from export', sand)
    studio.objects.link(floor)
    ground = bpy.data.materials.new('Inspection ground')
    ground.diffuse_color = (.427,.341,.218,1.)
    ground.roughness = .922
    sand.materials.append(ground)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                if space.region_3d:
                    space.region_3d.view_distance = 42.8
                    space.region_3d.view_rotation = rotation
                    space.region_3d.view_location = target
                    space.overlay.show_overlays = False
                    space.shading.color_type = 'TEXTURE'
                    if screen.name.startswith('Layout'):
                        space.region_3d.view_perspective = 'CAMERA'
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
    scene.cycles.transparent_max_bounces = 24
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = .34
    instructions = bpy.data.texts.new('About the Solara nursery')
    instructions.write(
        'Select Material Preview or Rendered to view the leaf cutouts.\n'
        'The three collections contain aligned LODs. Show only one at a time.\n'
        'Each organ can be selected in Edit Mode by its vertex group.\n'
        'Both foliage textures are packed into this file. Atlas uses radius-weighted\n'
        'U coordinates on palmate fans and repeated UVs on bark. Pigment stores\n'
        'sRGB tint and AO in its alpha channel. Root empties define local pivots.\n'
        'Keep the three titan_ properties on each root. Edit child meshes to\n'
        'update the game asset. Run palms.py with --reexport after editing.\n')
    bpy.context.view_layer.update()


def game(p):
    return p.x, p.z, -p.y


def octahedral(n):
    x, y, z = game(n)
    length = abs(x) + abs(y) + abs(z)
    if length < 1e-6:
        raise ValueError('Undefined corner normal')
    x, y, z = x/length, y/length, z/length
    if z < 0:
        x, y = ((1-abs(y))*(1 if x >= 0 else -1), (1-abs(x))*(1 if y >= 0 else -1))
    return round(x*127), round(y*127)


def encode(p, normal, pigment, kind, u, v):
    x, y, z = game(p)
    pos = round(x*4096), round((y-8)*2048), round(z*4096)
    if kind == BARK:
        if u >= 3.:
            raise ValueError('Palm bark must not address the hardwood tile')
        uv = pack('<hh', round(u*4096), round(v*4096))
    elif kind == LEAF:
        uv = pack('<HH', round(u*65535), round(v*65535))
    else:
        uv = b'\x00'*4
    rgb = tuple(round(clamp(s)*255) for s in pigment[:3])
    code = (STEM, LEAF, BARK).index(kind)*64 + round(clamp(pigment[3])*63)
    return pack('<hhhbb4B', *pos, *octahedral(normal), *rgb, code) + uv


def evaluated_tree(root, deps):
    """Read Blender's evaluated geometry including edits, UV seams and modifiers."""
    origin = root.evaluated_get(deps).matrix_world.inverted()
    vertices, triangles = {}, []
    for obj in sorted(root.children_recursive, key=lambda x:x.name):
        if obj.type != 'MESH' or obj.get('titan_exclude'):
            continue
        ev = obj.evaluated_get(deps)
        transform = origin @ ev.matrix_world
        axes = transform.to_3x3()
        normals = axes.inverted().transposed()
        negative = axes.determinant() < 0
        data = ev.to_mesh(preserve_all_data_layers=True, depsgraph=deps)
        try:
            data.calc_loop_triangles()
            uv = data.uv_layers['Atlas'].uv
            paint = data.color_attributes['Pigment']
            corners = data.corner_normals
            kinds = [m['titan_surface'] for m in data.materials]
            loops = []
            for loop in data.loops:
                i, j = loop.index, loop.vertex_index
                colour = paint.data[j if paint.domain=='POINT' else i].color_srgb
                p = transform @ data.vertices[j].co
                n = (normals @ corners[i].vector).normalized()
                u, v = uv[i].vector
                loops.append((p, n, tuple(colour), u, 1.-v))
            loop_indices = {}
            for tri in data.loop_triangles:
                kind = kinds[tri.material_index]
                indices = []
                for i in tri.loops:
                    key = (i, kind)
                    if key not in loop_indices:
                        p, n, colour, u, v = loops[i]
                        blob = encode(p,n,colour,kind,u,v)
                        loop_indices[key] = vertices.setdefault(blob, len(vertices))
                    indices.append(loop_indices[key])
                if len(set(indices)) != 3:
                    raise ValueError(f'{obj.name} has a collapsed triangle')
                triangles.append(pack('<3H', *(indices[::-1] if negative else indices)))
        finally:
            ev.to_mesh_clear()
    return vertices, triangles


def export(path):
    roots = {}
    visible = {}
    for ob in bpy.context.scene.objects:
        if ob.type != 'EMPTY' or 'titan_species' not in ob:
            continue
        species = ('fan', 'palm').index(ob['titan_species'])
        key = (species, ob['titan_detail'], ob['titan_variant'])
        if key in roots:
            raise ValueError(f'Duplicate palm {key}')
        roots[key] = ob
        for collection in ob.users_collection:
            if collection.hide_viewport:
                visible[collection] = True
                collection.hide_viewport = False
    if sorted(roots) != [(s,l,v) for s in range(2) for l in range(3) for v in range(3)]:
        raise ValueError('Expected two families, three LODs and three variants')
    body = bytearray()
    try:
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        for key, root in sorted(roots.items()):
            vertices, triangles = evaluated_tree(root, deps)
            nv, nt = len(vertices), len(triangles)
            if not nv or not nt:
                raise ValueError(f'No geometry in {root.name}')
            body.extend(pack('<4BHH', *key, 0, nv, nt))
            body.extend(b''.join(vertices.keys()))
            body.extend(b''.join(triangles))
            print(f'{root.name:30s} {nv:>5} vertices  {nt:>5} tris')
    finally:
        for collection in visible:
            collection.hide_viewport = True
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = pack('<4sHHI', b'TPM1', len(roots), 16, len(body)) + body
    path.write_bytes(payload)
    print(f'Wrote {len(payload):,} bytes to {path}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--atlas', type=Path, default=Path('public/surfaces'))
    parser.add_argument('--scene', type=Path, default=Path('palms.blend'))
    parser.add_argument('--out', type=Path, default=Path('public/models/palms.bin'))
    parser.add_argument('--reexport', action='store_true', help='Use the currently opened .blend')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if not args.reexport:
        nursery(args.atlas.resolve())
        scene_path = args.scene.resolve()
        scene_path.parent.mkdir(parents=True, exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(scene_path), compress=True)
    export(args.out.resolve())


if __name__ == '__main__':
    main()

