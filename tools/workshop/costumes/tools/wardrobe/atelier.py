"""Blender finishing room for original Solara garments."""
from math import hypot, atan2, cos, sin, pi
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


def bell(t):
    return np.exp(-t*t)


def smooth(lo, hi, t):
    x = np.clip((t-lo)/(hi-lo), 0., 1.)
    return x*x*(3.-2.*x)


def tailored_delta(rig_id, name, pos, driver):
    """Pattern corrections in millimetres. The upper seams, opening and all
    joint boundaries stay pinned. Adjacent pockets use the same fitting field.
    """
    x, f, y = pos.T
    result = np.zeros_like(pos)
    if rig_id == 'body' and name in {'Outer shell', 'Chest pocket', 'Taxi slip and welt',
                                      'Yoke stripe', 'Back yoke', 'Zipped pocket', 'Courier insignia',
                                      'Broadcast yokes', 'Radio badge', 'Welt pockets'}:
        # Loose cotton pulls around the buttonholes. The waxed nylon has
        # shorter, more angular tension lines gathered behind the zipper.
        right = np.abs(x)
        s = np.where(x < 0, -1., 1.)
        front = smooth(15, 96, f)
        rear = smooth(0, -78, f)
        weight = smooth(15, 47, right) * smooth(182, 138, right)
        weight *= smooth(506, 428, y) * smooth(55 if driver else 110, 150, y)
        if driver:
            fall = y - .38*right + 12*s + 3*np.sin(.043*x)
            tug = 2.45*np.cos((fall-22)*2*pi/67)*bell((right-43)/81)*bell((y-217)/106)
            fold = 1.99*bell((fall-246)/14) - 1.63*bell((fall-231)/9.76)
            tuck = 1.27*np.cos(.132*x-.027*y)*bell((y-122)/82)
            shift = 1.05*bell((y-363)/83)*bell((x-89)/65)
            # Pockets sag towards their contents.
            result[:, 2] -= weight*front*shift
        else:
            fall = y+.57*right-7*s+7*np.sin(.057*x+.009*y)
            tug = 3.64*bell((fall-211)/12) - 2.96*bell((fall-193)/10)
            fold = 2.28*bell((fall-325)/19.4) - 2.16*bell((fall-299)/16.8)
            tuck = np.cos(.115*x+.029*y)*2.34*bell((y-151)/38)
            result[:, 2] += .82*weight*tug*front
        field = front*(tug + fold + tuck) - rear*(
            2.56*bell((y+.34*right-261+19*s)/21)
            - 2.4*bell((y+.34*right-237+19*s)/14)
            + 1.71*np.sin(.074*x-.027*y)*bell((y-184)/72))
        result[:, 1] = field*weight
        result[:, 0] = field*weight*x/312.
    elif name == 'Sleeve':
        sign = 1 if rig_id.endswith('R') else -1
        radius = np.hypot(x, f)
        theta = np.arctan2(x, f)
        inner = smooth(.2, -.93, x*sign/np.maximum(radius, 1.))
        if rig_id.startswith('fore'):
            # Compress the lining just above the ribbed wrist and let the
            # top of the sleeve climb at the back of the elbow.
            line = y + .14*x*sign + .55*f + 5.6*np.cos(3*theta)
            amount = (2.31*bell((line+143)/12)-1.98*bell((line+129)/8.3)
                      + 1.47*bell((line+95)/11)-2.34*bell((line+84)/8.7))
            amount *= smooth(-204, -177, y) * smooth(-36, -72, y)
        else:
            line = y - .32*x*sign + .17*f + 4*np.cos(2*theta+.027*y)
            amount = (2.86*bell((line+91)/14)-2.2*bell((line+76)/10.5)
                      + 1.62*bell((line+51)/14)-1.2*bell((line+33)/12))
            amount *= smooth(0, -43, y)*smooth(-155, -122, y)
            if not driver:
                # The band is stitched to a pinned region.
                amount *= smooth(-101, -119, y)
                line = y-.22*x*sign+.57*f+5*np.sin(4*theta+.014*y)
                amount += ((2.48*bell((line+207)/12.6)-1.87*bell((line+191)/10)
                            + 1.42*bell((line+166)/9.8))
                           * smooth(-118, -158, y) * smooth(-269, -231, y))
        amount *= (1.-.83*inner)
        result[:, :2] = pos[:, :2]*(amount/np.maximum(radius, 1.))[:, None]
    elif name == 'Circumaural cushion':
        # The fitted faux leather compresses against the heavier overshirt.
        side = 1 if x.mean() > 0 else -1
        driver_axis = np.array([.358*side, 1., -.105])
        driver_axis /= np.linalg.norm(driver_axis)
        points = pos - np.array([89.*side, 107., 516.])
        depth = points @ driver_axis
        r = np.linalg.norm(points-depth[:, None]*driver_axis, axis=1)
        pressure = smooth(21., -3., depth)*smooth(8., 35., r)
        folds = (.47*np.sin(29.*np.arctan2(points[:, 0], points[:, 2])+.19*depth))
        result = ((1.38+folds)*pressure)[:, None]*driver_axis
    return result


def mm(x, y, depth):
    """Physical millimetres, X right, Y upward, depth towards the camera."""
    return x*.001, depth*.001, y*.001


def oval(w, h, count):
    return [(w/2*cos(2*pi*i/count), h/2*sin(2*pi*i/count)) for i in range(count)]


def rounded(w, h, r, subdivisions=3):
    result = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(subdivisions+1):
            t = (i+j/subdivisions)*pi/2
            result.append((sx*(w*.5-r)+r*cos(t), sy*(h*.5-r)+r*sin(t)))
    return result


def srgb(rgb):
    return [((v/255.+.055)/1.055)**2.4 if v > 10 else v/3294.6
            for v in (rgb >> 16, rgb >> 8 & 255, rgb & 255)]


class Workbench:
    def __init__(self, style, rig, group):
        self.style = style
        self.rig = rig
        self.group = group
        self.surfaces = {}
        self.finishes = {}
        self.replace = {12: {'Medallion'}, 0: {'Zip hardware'},
                        9: {'Jade pendant', 'Driver grilles'}, 6: {'Lifeguard whistle'},
                        7: {'Pilot wings'}, 8: {'Pocket radio'}, 10: {'Zip hardware'},
                        11: {'Camera and strap'},
                        14: {'Family locket'}}.get(style, set())
        self.corrections = 0

    def bind(self, obj, key):
        obj['TITAN bone'] = key
        obj.parent = self.rig
        # Bone parenting lets a curve remain editable with its control
        # handles and bevel, without conversion to a rigid mesh in the file.
        obj.parent_type = 'BONE'
        obj.parent_bone = key
        obj.matrix_parent_inverse.translation = (0., -.028, 0.)

    def fit(self, obj, rig_id, positions, triangles):
        section = obj['TITAN section']
        self.bind(obj, rig_id)
        if section in self.replace:
            obj.hide_viewport = True
            obj.hide_render = True
            obj['TITAN retire'] = True
            return
        delta = tailored_delta(rig_id, section, positions.astype(np.float64)*1000, self.style == 12)
        active = np.max(np.abs(delta), axis=1) > .035
        if np.any(active):
            # Leave shape keys editable for the artist and keep the original
            # flattened pattern as Basis for sparse runtime reconstruction.
            delta[~active] = 0.
            obj.shape_key_add(name='Basis', from_mix=False)
            key_name = 'Darts and bias' if rig_id == 'body' else 'Gather at elbow'
            if section == 'Circumaural cushion':
                key_name = 'Pad compression'
            key = obj.shape_key_add(name=key_name, from_mix=False)
            positions = (positions+delta*.001).astype(np.float32)
            key.data.foreach_set('co', positions.ravel())
            key.value = 1.
            lock = obj.vertex_groups.new(name='Sewn edges')
            pinned = np.flatnonzero(~active)
            if len(pinned):
                lock.add(pinned.tolist(), 1., 'REPLACE')
            self.corrections += int(np.sum(active))
        if section == 'Turned lapel' and self.style == 11:
            side='Left lapel' if positions[:, 0].mean() < 0 else 'Right lapel'
            self.surfaces[side] = BVHTree.FromPolygons(
                positions.tolist(), triangles.tolist(), all_triangles=True)
        if rig_id == 'nape':
            # Neutral head pivot in the local shirt pattern. The neck is a
            # separate moving piece; the lower chain rests on the ribbing.
            positions = positions + np.array([0., .020, .644])
        if rig_id in ('body', 'nape') and section in {
            'Ribbed undershirt', 'Clavicles and throat', 'Outer shell', 'Facing and plackets', 'Chest pocket'
        }:
            self.surfaces[section] = BVHTree.FromPolygons(
                positions.tolist(), triangles.tolist(), all_triangles=True)

    def depth(self, x, y, *sections):
        """Fit hardware against the actual triangulated garment in Blender."""
        distances = []
        for name in sections:
            src = Vector(mm(x, y, 270))
            hit, _, _, _ = self.surfaces[name].ray_cast(src, Vector((0., -1., 0.)), .27)
            if hit is not None:
                distances.append(hit.y*1000)
        if not distances:
            raise RuntimeError(f'No cloth underneath ({x}, {y}) on {sections}')
        return max(distances)

    def attach(self, label, geom, rgb, kind=2, ao=.97, bone='body'):
        obj = bpy.data.objects.new(label, geom)
        self.group.objects.link(obj)
        self.bind(obj, bone)
        obj['TITAN added'] = True
        obj['Cavity'] = ao
        if (kind, rgb) not in self.finishes:
            mat = bpy.data.materials.new(f'Enamel {rgb:06x}' if kind != 2 else f'Alloy {rgb:06x}')
            mat['TITAN kind'] = kind
            mat.diffuse_color = [*srgb(rgb), 1.]
            node = mat.node_tree.nodes.get('Principled BSDF')
            node.inputs['Base Color'].default_value = mat.diffuse_color
            node.inputs['Metallic'].default_value = .78 if kind == 2 else .06
            node.inputs['Roughness'].default_value = .33 if kind == 2 else .41
            self.finishes[kind, rgb] = mat
        mat = self.finishes[kind, rgb]
        geom.materials.append(mat)
        obj.color = mat.diffuse_color
        if obj.type == 'MESH':
            # Solid vertex-colour preview as well as physically based render.
            attr = geom.color_attributes.new('Pigment', 'FLOAT_COLOR', 'POINT')
            attr.data.foreach_set('color', np.tile(mat.diffuse_color, len(geom.vertices)).astype(np.float32))
        return obj

    def plate(self, label, center, contour, thickness, rgb, *, bevel=.22,
              hole=None, angle=0, tilt=0, kind=2, ao=.97):
        """A cast or stamped piece, with optional true punched opening."""
        x, y, depth = center
        ca, sa = cos(angle), sin(angle)
        n = len(contour)
        def pos(a, b, d):
            return mm(x+a*ca-b*sa, y+a*sa+b*ca, depth+d+tilt*b)
        verts = [pos(a, b, d) for loop in ([contour, hole] if hole else [contour])
                 for d in (-thickness/2, thickness/2) for a, b in loop]
        faces = []
        for i in range(n):
            j = (i+1) % n
            faces.append((i, j, j+n, i+n))
            if hole:
                assert len(hole) == n
                faces += [(i+2*n, i+3*n, j+3*n, j+2*n),
                          (i+n, j+n, j+3*n, i+3*n), (i, i+2*n, j+2*n, j)]
        if not hole:
            faces += [tuple(range(n-1, -1, -1)), tuple(range(n, 2*n))]
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel:
            selected = [edge for edge in bm.edges if edge.is_manifold and edge.calc_face_angle() > .83]
            bmesh.ops.bevel(bm, geom=selected, offset=bevel*.001, segments=2,
                            affect='EDGES', clamp_overlap=True)
        for face in bm.faces:
            face.smooth = True
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        return self.attach(label, mesh, rgb, kind, ao)

    def wire(self, name, points, radius, rgb, *, sides=6, resolution=3, kind=2, closed=False):
        geom = bpy.data.curves.new(name, 'CURVE')
        geom.dimensions = '3D'
        geom.resolution_u = resolution
        geom.bevel_depth = radius*.001
        geom.bevel_resolution = max(0, (sides-4)//2)
        geom.use_fill_caps = not closed
        geom.twist_mode = 'MINIMUM'
        spline = geom.splines.new('BEZIER')
        spline.bezier_points.add(len(points)-1)
        for control, p in zip(spline.bezier_points, points):
            control.co = mm(*p)
            control.handle_left_type = control.handle_right_type = 'AUTO'
        spline.use_cyclic_u = closed
        return self.attach(name, geom, rgb, kind)

    def finish(self):
        if self.style == 9:
            self.headphones()
        elif self.style == 12:
            self.medallion()
        elif self.style == 0:
            self.zipper()
        else:
            from occupations import finish_costume
            finish_costume(self)
        print(f'{self.corrections} fitted vertices, {len(self.group.objects)} pieces of hardware',
              flush=True)


    def medallion(self):
        bronze, bright, patina = 0x9C6039, 0xD6A966, 0x776047
        star, night = 0xDAB370, 0x253D42
        base = ['Ribbed undershirt', 'Clavicles and throat']
        contact = self.depth(0, 478, *base)
        depth = contact+2.55
        # The old brass pendant is slightly tilted against the chest. The
        # bail has a real opening and sits inside the eye of the chain.
        def cast(name, centre, *args, **kwargs):
            return self.plate('Mariners • '+name, centre, *args, tilt=-.109, **kwargs)
        cast('brass blank', (0, 478, depth), oval(24.4, 27, 24), 3.85,
             bronze, bevel=.74, ao=.87)
        cast('raised rim', (0, 478, depth+1.97), oval(23.6, 26.1, 24), 1.33, bright,
             bevel=.33, hole=oval(20, 22.6, 24))
        cast('vitreous enamel', (0, 478, depth+1.905), oval(19.98, 22.56, 23), .95,
             night, bevel=.25, kind=10)
        # A compass rose with a longer north point. Leaving the corners
        # crisp catches the warm light in profile.
        rose = []
        for i in range(16):
            t = i*pi/8
            radius = (8.13 if i % 4 == 0 else 5.94) if i % 2 == 0 else 2.67
            if i == 4:
                radius = 9.91
            rose.append((radius*cos(t), radius*sin(t)))
        # Stamp the narrow rays as a ridged crown. Single wide facets at
        # the points survive the game stream's 1/32768 m quantisation.
        mesh = bpy.data.meshes.new('Wind rose')
        verts, faces = [], []
        for i, (a, b) in enumerate(rose):
            verts.append(mm(a, 478+b, depth+2.23-.109*b))
        for i, (a, b) in enumerate(rose):
            level = 3.28 if i%2 == 0 else 2.85
            verts.append(mm(a*.75, 478+b*.75, depth+level-.109*b*.75))
        verts.append(mm(0, 478, depth+3.46))
        for i in range(16):
            j = (i+1) % 16
            faces += [(i, 16+j, j), (i, 16+i, 16+j), (i+16, 32, j+16)]
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        self.attach('Mariners • compass rose', mesh, star)
        cast('riveted centre', (0, 478, depth+3.53), oval(3.21, 3.21, 10), 1.22,
             bronze, bevel=.32)
        cast('crown', (0, 491.9, depth-1.6), oval(6.7, 9.15, 14), 2.6,
             bright, hole=oval(4., 6.4, 14), bevel=.34)
        for side in (-1, 1):
            # The necklace is fitted to skin and cotton simultaneously. A
            # catenary-like path passes beneath the lapels at the shoulders.
            points = []
            for x, y in ((0, 494), (8, 497.2), (18, 501.9), (24, 506.5),
                         (31, 512), (38, 521), (43, 533.5), (46, 545), (49, 555.5),
                         (54, 564.5), (59, 570.1), (64, 573)):
                x *= side
                d = self.depth(x, y, *base)
                if x == 0:
                    d = depth-1.56
                elif y < 514:
                    d = max(d+1.6, depth-1.77-(y-494)*.3)
                elif y < 565:
                    d += 1.74
                else:
                    d -= (y-565)*.65
                points.append((x, y, d))
            self.wire('Rope chain', points, 1.04, bright, resolution=3)
            # Fine articulated highlights across the chain. In a close-up
            # the antique bronze border catches the side light too.
            for j in (2, 4, 6, 8):
                x, y, d = points[j]
                a, b = points[j-1], points[j+1]
                theta = atan2(b[1]-a[1], b[0]-a[0])
                self.plate('Crimp', (x, y, d), oval(3.92, 3.03, 7), 2.56,
                           bronze if j == 6 else bright, angle=theta, bevel=.42)
        # A cap and clip both make contact with the actual curved pocket.
        x = 132
        d = self.depth(x, 434, 'Chest pocket')
        self.wire('Pocket clip • turned edge',
                  [(x+1, 455, d+1.2), (x, 452, d+5.4), (x-2, 437, d+4.8),
                   (x-2.7, 432, d+2.23)], 1.19, patina)
        self.plate('Pocket clip • steel point', (x-2.8, 431.72, d+2.53),
                   oval(4.5, 6, 9), 2.72, bright, bevel=.56)

    def zipper(self):
        gunmetal, nickel, brass = 0x71665A, 0xB9AA90, 0xB99768
        enamel, underside = 0x226960, 0x453A33
        front = ['Facing and plackets', 'Outer shell']
        z = max(self.depth(d, 406, *front) for d in (-4., -2., 2., 4.))
        # Tapered lower crown, worn nickel upper edge and a punched tab
        # hanging from a separate loop. The undercut is open on both sides.
        outline = [(5.9, -10.3), (6.2, -2.), (8.15, 4.1), (7.5, 8.86),
                   (4.11, 10.83), (-4.11, 10.83), (-7.5, 8.86), (-8.15, 4.1),
                   (-6.2, -2.), (-5.9, -10.3)]
        self.plate('Zip • slider', (0, 406.5, z+2.7), outline, 6.82,
                   gunmetal, bevel=1.16, ao=.9)
        self.plate('Zip • turned crown', (0, 407, z+5.56), rounded(11.9, 14.8, 2.62),
                   2.66, nickel, bevel=.58)
        self.wire('Zip • pivot', [(0, 411.1, z+5.14), (0, 410.5, z+10.38),
                                  (-.61, 404.4, z+10.9), (-.8, 401.4, z+5.)],
                  1.54, brass, sides=8)
        depth = z+8.94
        center = (-2.03, 393.5, depth)
        angle = -.122
        tilt = .048
        hole = [(x, y+1.45) for x, y in rounded(8.15, 19.2, 2.78, 4)]
        self.plate('Zip • punched pull', center,
                   rounded(12.6, 27.1, 3.2, 4), 2.67, nickel, bevel=.55, hole=hole,
                   angle=angle, tilt=tilt)
        self.plate('Zip • inlaid enamel', (-3.38, 382.85, depth+.937),
                   rounded(9.43, 3.23, .95, 2), 1., enamel, kind=10, bevel=.18,
                   angle=angle, tilt=tilt)
        self.plate('Zip • rivet', (-3.18, 382.8, depth+1.49),
                   oval(1.43, 1.43, 7), .48, brass, bevel=.1, angle=angle)
        # A pair of pocket riders, each fitted to its own draped facing.
        # The grain and position of the two brass tabs are intentionally
        # different. The jacket is worn in, even with the pockets closed.
        for side in (-1, 1):
            f = 261 if side < 0 else 219
            center_x = (76.1 + (f-160)*.385)*side
            point = self.depth(center_x, f, 'Outer shell')
            target = self.depth(center_x-side*6.37, f-18, 'Outer shell')
            angle = -.36*side
            self.plate('Pocket • enamel seat', (center_x, f, point+4.65),
                       rounded(8.42, 12.77, 2.26, 2), 4.35,
                       underside, kind=10, angle=angle, bevel=.74)
            self.plate('Pocket • brass grip', (center_x-side*2.85, f-8.91, max(point, target)+8.7),
                       rounded(6.59, 19.7, 2.11, 2), 2.17, brass,
                       hole=rounded(3.45, 12.7, 1.45, 2), bevel=.37, angle=angle)
            self.wire('Pocket • swivel',
                      [(center_x, f+1.2, point+5.3), (center_x, f, max(point, target)+10.31),
                       (center_x-side*1.52, f-4.1, point+5.5)], .985, nickel, resolution=3)


    def headphones(self):
        bronze, light, grille = 0x9E835C, 0xD9B770, 0x303335
        coral, silver, black = 0xC46750, 0xAEA797, 0x222325
        for side in (-1, 1):
            # The faceplates are constructed in a planar metal workshop,
            # then seated on the tilted axes of their two injection-moulded
            # cups. The orientation matches the driver's local coordinates.
            normal = Vector((.358*side, 1., -.105)).normalized()
            right = Vector((1., -.358*side, 0.)).normalized()
            up = right.cross(normal)
            seat = Matrix((right, normal, up)).transposed().to_4x4()
            seat.translation = (.089*side, .107, .516)

            def mount(obj):
                obj.data.transform(seat)
                return obj

            mount(self.plate('Monitor • anodised rim', (0., 0., 39.83), oval(54.65, 60.2, 24),
                             4.77, silver, hole=oval(46.4, 51.66, 24), bevel=.64))
            mount(self.plate('Monitor • grille backing', (0., 0., 39.75), oval(47.2, 52.3, 26),
                             2.96, black, kind=10, bevel=.45))
            perimeter = [(x, y, 41.58) for x, y in oval(44.51, 49.2, 11)]
            mount(self.wire('Monitor • coral edging', perimeter, .695, coral,
                            sides=6, resolution=3, closed=True, kind=10))
            # The grating is physical relief in front of the foam. The
            # recesses between the ribs remain visible from a grazing angle.
            for j in range(-5, 6):
                y = 3.46*j
                x = 20.25*(1.-(y/22.15)**2)**.5
                mount(self.wire('Monitor • grille rib', [(-x, y, 41.54), (0., y, 41.67), (x, y, 41.54)],
                                .47, grille, sides=4, resolution=1, kind=10))
            for j, height in enumerate([6.7, 11.6, 19.8, 13.9, 25.7, 17.1, 7.3]):
                x = side*4.44*(j-3)
                mount(self.plate('Monitor • station mark', (x, 0., 42.64),
                                 rounded(2.36, height, .94, 2), 1.68,
                                 coral if j == 4 else light, bevel=.23, kind=10 if j == 4 else 2))
            for y in (-27.82, 27.82):
                mount(self.plate('Monitor • rivet', (0, y, 42.09),
                                 oval(2.51, 2.51, 7), 1.03, bronze, bevel=.22))
        # A small sea-glass drop worn on a short brass chain. Its curve
        # follows both the lower throat and the ribbed cotton underneath.
        under = ['Ribbed undershirt', 'Clavicles and throat']
        contact = self.depth(0, 478, *under)+2.16
        self.plate('Sea glass • seat', (0, 478, contact), oval(21.3, 25.1, 18),
                   3.4, bronze, bevel=.75)
        self.plate('Sea glass • bezel', (0, 478, contact+1.67), oval(20.8, 24.7, 18),
                   1.79, light, hole=oval(17.92, 21.67, 18), bevel=.39)
        self.plate('Sea glass • stone', (0, 478, contact+2.42), oval(18.14, 21.86, 20),
                   4.02, 0x2D7976, kind=10, bevel=1.84)
        self.wire('Sea glass • glint', [(-6.2, 481.3, contact+4.4),
                                       (-5.35, 483.6, contact+4.6),
                                       (-3.82, 484.83, contact+4.62)], .49, 0x92C6AF, kind=10)
        self.plate('Sea glass • bail', (0., 491.2, contact-.14), oval(5.1, 7., 13),
                   2.1, light, hole=oval(2.52, 4.84, 13), bevel=.27)
        for side in (-1, 1):
            course = []
            for x, y in ((0, 493), (9, 497.1), (21, 503.2), (28, 510.7),
                         (34, 521.4), (37, 528), (40, 536), (44, 547.2),
                         (48, 555.3), (51, 562.8), (57, 571.6)):
                x *= side
                d = self.depth(x, y, *under)
                if x == 0:
                    d = contact-.27
                elif y <= 532:
                    d = max(d+1.75, contact-(y-493)*.23)
                elif y < 561:
                    d += 2.57
                else:
                    d -= (y-561)*.95
                course.append((x, y, d))
            self.wire('Sea glass • trace chain', course, 1.03, light, sides=6, resolution=3)

