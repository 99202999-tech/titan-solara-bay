"""TITAN • Solara, 1989. Build the principal costumes in Blender.

All the geometry, cutting patterns, lighting and materials in this file and
atelier.py are original. No third-party model, texture or plug-in is required.
The character heads are a separate pipeline and are not included here.
"""
import argparse
import json
from pathlib import Path
import struct
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import atelier
from export_fit import export_fit

# Y-up to Blender Z-up, with camera-facing surfaces on +Y.
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
GAME_VERTEX = np.dtype([('pos', '<f4', 3), ('normal', 'i1', 3), ('ao', 'i1'),
                        ('rgb', 'u1', 3), ('kind', 'u1'), ('uv', '<f4', 2)])
CRAFT = {0: ('Skin', 0, .63), 2: ('Old metal', .73, .36), 3: ('Glass', .32, .16),
         10: ('Leather', .024, .47), 11: ('Cotton', 0, .79), 12: ('Dyed fabric', 0, .77)}
CAST = {0: 'Alex Marín', 5: 'Hal', 6: 'Isa', 7: 'Nico', 8: 'Teo', 9: 'Mira',
        10: 'Luz', 11: 'Alba', 12: 'Rafa Mar', 14: 'Inés'}


def read_pattern(base):
    manifest = json.loads(base.with_suffix('.json').read_text(encoding="utf-8"))
    data = base.with_suffix('.mesh').read_bytes()
    count, accent, stride = struct.unpack_from('<III', data)
    assert (len(manifest['parts']), manifest['accent'], GAME_VERTEX.itemsize) == (count, accent, stride)
    pos = 12
    parts = {}
    for part in manifest['parts']:
        tag, nv, ni = struct.unpack_from('<16sII', data, pos)
        pos += 24
        assert (tag.rstrip(b'\0').decode(), nv, ni) == (part['id'], part['vertices'], 3 * part['triangles'])
        verts = np.frombuffer(data, GAME_VERTEX, nv, pos)
        pos += nv * stride
        faces = np.frombuffer(data, '<u4', ni, pos).reshape((-1, 3))
        pos += ni * 4
        parts[part['id']] = (verts, faces)
    assert pos == len(data), 'Unexpected bytes in the wardrobe pattern'
    return manifest, parts


def material(kind):
    name, metallic, roughness = CRAFT[kind]
    mat = bpy.data.materials.new(name)
    mat['TITAN kind'] = kind
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    pigment = nodes.new('ShaderNodeVertexColor')
    pigment.location = (-565, 305)
    pigment.layer_name = 'Pigment'
    links.new(pigment.outputs['Color'], bsdf.inputs['Base Color'])
    if kind in (10, 11, 12):
        # The Blender swatch is procedural. The game samples its own fabric
        # through precisely the same UVs, measured in metres.
        uv = nodes.new('ShaderNodeTexCoord')
        uv.location = (-995, -220)
        grain = nodes.new('ShaderNodeTexNoise')
        grain.location = (-765, -220)
        grain.inputs['Scale'].default_value = 1100 if kind == 10 else 875
        grain.inputs['Detail'].default_value = 1.37
        links.new(uv.outputs['UV'], grain.inputs['Vector'])
        bump = nodes.new('ShaderNodeBump')
        bump.location = (-474, -177)
        bump.inputs['Strength'].default_value = .18 if kind == 10 else .28
        bump.inputs['Distance'].default_value = .000135
        links.new(grain.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        bsdf.inputs['Sheen Weight'].default_value = .03 if kind == 10 else .14
        bsdf.inputs['Sheen Roughness'].default_value = .82
    return mat


def collection(name, parent):
    child = bpy.data.collections.new(name)
    parent.children.link(child)
    return child


def harness(manifest, parent):
    data = bpy.data.armatures.new('Cinematic rig')
    rig = bpy.data.objects.new('Rehearsal • 24 fps', data)
    parent.objects.link(rig)
    rig.show_in_front = False
    data.display_type = 'STICK'
    rig.hide_render = True
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    ids = list(manifest['frames'][0]['transforms'])
    bpy.ops.object.mode_set(mode='EDIT')
    for key in ids:
        bone = data.edit_bones.new(key)
        # Game geometry is already limb-local. With identity rest transforms,
        # each independent game-space pose is preserved exactly at its keys.
        bone.head = (0, 0, 0)
        bone.tail = (0, .028, 0)
        bone.roll = 0
    bpy.ops.object.mode_set(mode='OBJECT')
    previous = {}
    action = None
    scene = bpy.context.scene
    inv = C.inverted()
    for frame in manifest['frames']:
        n = frame['frame']
        if frame['action'] != action:
            action = frame['action']
            scene.timeline_markers.new(action.capitalize(), frame=n)
        for key in ids:
            bone = rig.pose.bones[key]
            values = frame['transforms'][key]
            transform = Matrix([values[i:i+4] for i in range(0, 16, 4)]).transposed()
            loc, quat, scale = (C @ transform @ inv).decompose()
            if key in previous:
                quat.make_compatible(previous[key])
            previous[key] = quat.copy()
            bone.rotation_mode = 'QUATERNION'
            bone.location, bone.rotation_quaternion, bone.scale = loc, quat, scale
            for prop in ('location', 'rotation_quaternion', 'scale'):
                bone.keyframe_insert(data_path=prop, frame=n, group=key)
    scene.frame_start = 1
    scene.frame_end = manifest['frames'][-1]['frame']
    scene.render.fps = 24
    rig.select_set(False)
    return rig


def attribute(mesh, name, kind, prop, data):
    layer = mesh.attributes.new(name=name, type=kind, domain='POINT')
    dtype = np.int32 if kind == 'INT' else np.float32
    layer.data.foreach_set(prop, np.ascontiguousarray(data, dtype=dtype).ravel())
    return layer


def convert_vectors(v):
    out = v[:, (0, 2, 1)].copy()
    out[:, 1] *= -1
    return np.ascontiguousarray(out, dtype=np.float32)


def piece(group, section, label, pattern, accent, fabrics):
    verts, faces = pattern
    v, t = section['v'], section['t']
    a = verts[v:v + section['vertexCount']]
    tris = np.ascontiguousarray(faces[t:t + section['triangleCount']], dtype=np.int32) - v
    assert np.min(tris) >= 0 and np.max(tris) < len(a)
    positions = convert_vectors(a['pos'])
    normals = convert_vectors(a['normal'] / 127.)
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(positions.tolist(), [], tris.tolist(), shade_flat=False)
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    group.objects.link(obj)
    obj['TITAN section'] = section['name']
    obj['TITAN start'] = v
    obj['TITAN triangles'] = section['triangleCount']
    obj['TITAN face start'] = t
    attribute(mesh, 'Game vertex', 'INT', 'value', np.arange(v, v+len(a)))
    attribute(mesh, 'Game normal', 'FLOAT_VECTOR', 'vector', normals)
    attribute(mesh, 'Cavity', 'FLOAT', 'value', a['ao'] / 127.)
    uv = mesh.uv_layers.new(name='Metres')
    uv.uv.foreach_set('vector', np.ascontiguousarray(a['uv'][tris]).ravel())
    srgb = a['rgb'].astype(np.float32) / 255.
    dye = np.array([(accent >> 16) & 255, (accent >> 8) & 255, accent & 255]) / 255.
    srgb[a['kind'] == 12] *= dye
    rgb = np.where(srgb > .04045, ((srgb + .055) / 1.055)**2.4, srgb / 12.92)
    rgba = np.c_[rgb, np.ones(len(a))]
    attribute(mesh, 'Pigment', 'FLOAT_COLOR', 'color', rgba)
    mesh.color_attributes.active_color_index = 0
    kinds, slots = np.unique(a['kind'][tris[:, 0]], return_inverse=True)
    for k in kinds:
        mesh.materials.append(fabrics[int(k)])
    mesh.polygons.foreach_set('material_index', slots.astype(np.int32))
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    return obj, positions, tris


def key_light(scene, centre):
    env = bpy.data.worlds.new('Overcast bay')
    scene.world = env
    env.node_tree.nodes.get('Background').inputs['Color'].default_value = (.158, .181, .205, 1.)
    stage = collection('Studio lights', scene.collection)

    def target(obj, point):
        obj.location = point
        obj.rotation_euler = (Vector(centre) - obj.location).to_track_quat('-Z', 'Y').to_euler()
        stage.objects.link(obj)

    for name, pos, color, size, power in [
        ('Window light', (1.7, 2.1, 3.45), (1., .865, .72), 2.28, 127),
        ('Water bounce', (-1.9, 1.6, 1.19), (.71, .86, 1.), 2.4, 49),
        ('Late sun', (-1.15, -.96, 2.56), (1., .75, .48), .83, 115),
    ]:
        light = bpy.data.lights.new(name, 'AREA')
        light.energy, light.color, light.size = power, color, size
        target(bpy.data.objects.new(name, light), pos)
    lens = bpy.data.cameras.new('Portrait lens')
    lens.lens, lens.sensor_width, lens.clip_start = 63., 36., .025
    cam = bpy.data.objects.new('Costume test', lens)
    target(cam, (-.41, 1.37, 1.421))
    scene.camera = cam
    scene.render.resolution_x = 840
    scene.render.resolution_y = 840
    scene.render.resolution_percentage = 100
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 1
    stage.hide_viewport = True


def build(base, destination, no_save=False):
    manifest, patterns = read_pattern(base)
    style = manifest['style']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.name = f'{CAST[style]} • Solara 1989'
    scene['TITAN style'] = style
    scene['TITAN schema'] = 1
    scene['TITAN layout'] = json.dumps({p['id']: [p['vertices'], p['triangles']] for p in manifest['parts']})
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'MILLIMETERS'
    fabrics = {k: material(k) for k in CRAFT}
    group = collection(CAST[style], scene.collection)
    rig = harness(manifest, group)
    cut = collection('Base patterns', group)
    detailing = collection('Hand finishing', group)
    workbench = atelier.Workbench(style, rig, detailing)
    for part in manifest['parts']:
        part_id = part['id']
        sub = collection(part_id, cut)
        for section in part['sections']:
            label = part_id + ' • ' + section['name']
            obj, positions, triangles = piece(sub, section, label, patterns[part_id],
                                             manifest['accent'], fabrics)
            workbench.fit(obj, part_id, positions, triangles)
    workbench.finish()
    key_light(scene, (0, .035, 1.287))
    scene.frame_set(1)
    bpy.context.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.clip_start = .005
                space.region_3d.view_distance = 1.079
                space.region_3d.view_location = (0, 0, 1.29)
                space.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
                space.shading.color_type = 'VERTEX'
                space.overlay.show_overlays = False
    print(f'{scene.name}: {len(scene.objects)} objects, {len(rig.pose.bones)} animated bones', flush=True)
    if not no_save:
        bpy.ops.wm.save_as_mainfile(filepath=str(destination.with_suffix('.blend')), compress=True)
    export_fit(destination.with_suffix('.bin'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=Path('.cache/tailor'))
    parser.add_argument('--output', type=Path, default=Path('.cache/tailor/out'))
    parser.add_argument('--styles', type=int, nargs='+', choices=CAST.keys(), default=list(CAST))
    parser.add_argument('--no-save', action='store_true', help='Only export the game files')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    args.output.mkdir(parents=True, exist_ok=True)
    for style in args.styles:
        build(args.input.resolve() / str(style), args.output.resolve() / str(style), args.no_save)


if __name__ == '__main__':
    main()

