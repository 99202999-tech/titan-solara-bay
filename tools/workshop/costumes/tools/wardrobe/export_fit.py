"""Export the active Blender fitting as a sparse game-rig update.

Standalone example: blender -b 0.blend -t 1 --python export_fit.py -- 0.bin
"""
from pathlib import Path
import json
import struct
import sys
import bpy
import numpy as np


HEADER = struct.Struct('<4sBBH')
BLOCK = struct.Struct('<16sIIIIII')
EDIT = np.dtype([('index','<u2'), ('xyz','i1',3), ('normal','i1',3)])
ADD = np.dtype([('xyz','<i2',3), ('normal','i1',3), ('ao','i1'),
                ('pigment','u1',3), ('material','u1')])
assert EDIT.itemsize == 8 and ADD.itemsize == 14


def signature(data):
    h = 2166136261
    for b in data:
        h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return h


def coordinates(array):
    out = array[:, (0, 2, 1)].copy()
    out[:, 2] *= -1
    return out


def column(data, attr, columns=3, dtype=np.float32):
    array = np.empty(len(data)*columns, dtype=dtype)
    data.foreach_get(attr, array)
    return array.reshape((-1, columns)) if columns > 1 else array


def unit(vectors):
    norm = np.linalg.norm(vectors, axis=1)
    return vectors/np.maximum(norm[:, None], 1.e-10)


def polygon_normals(positions, triangles):
    a, b, c = np.transpose(positions[triangles], (1, 0, 2))
    normals = np.cross(b-a, c-a)
    result = np.zeros_like(positions)
    for indices in triangles.T:
        np.add.at(result, indices, normals)
    return unit(result)


def update(obj, mesh, transform):
    # Evaluate the finished shape against the artist's Basis. Preserve the
    # analytic normals along UV seams by applying only the change in slope.
    source = obj.data
    if len(mesh.vertices) != len(source.vertices) or len(mesh.polygons) != obj['TITAN triangles']:
        raise RuntimeError(f'{obj.name}: topology changed. Use a new hardware object instead.')
    keys = source.shape_keys
    base = column(keys.reference_key.data if keys else source.vertices, 'co')
    current = column(mesh.vertices, 'co')
    current = current @ transform[:3, :3].T + transform[:3, 3]
    delta = np.rint(coordinates(current-base)*20000)
    active = np.any(delta != 0, axis=1)
    if not np.any(active):
        return None
    if np.max(np.abs(delta)) > 127:
        raise RuntimeError(f'{obj.name}: refinement exceeds 6.35 mm or bind pose changed')
    mesh.calc_loop_triangles()
    faces = column(mesh.loop_triangles, 'vertices', dtype=np.int32)
    ids = column(source.attributes['Game vertex'].data, 'value', 1, np.int32)
    normals = column(source.attributes['Game normal'].data, 'vector')
    normals = unit(normals + polygon_normals(current, faces) - polygon_normals(base, faces))
    edits = np.empty(np.count_nonzero(active), dtype=EDIT)
    edits['index'] = ids[active]
    edits['xyz'] = delta[active]
    edits['normal'] = np.rint(coordinates(normals[active])*127)
    return edits


def srgb(rgb):
    return np.rint(np.clip(np.where(rgb>.0031308, rgb**(1/2.4)*1.055-.055, rgb*12.92), 0, 1)*255)


def addition(obj, mesh, transform):
    mesh.calc_loop_triangles()
    verts = np.empty(len(mesh.vertices), dtype=ADD)
    points = column(mesh.vertices, 'co')
    positions = coordinates(points@transform[:3, :3].T + transform[:3, 3])
    pos = np.rint(positions*32768)
    if np.max(np.abs(pos)) > 32767:
        raise RuntimeError(f'{obj.name}: trim is outside its bone space')
    faces = column(mesh.loop_triangles, 'vertices', dtype=np.int32)
    a, b, c = np.transpose(pos[faces], (1, 0, 2))
    areas = np.cross(b-a, c-a)
    # A rare sub-quantum bevel corner can collapse in the 16-bit stream.
    keep = np.any(areas != 0, axis=1)
    faces = faces[keep]
    normals = column(mesh.vertices, 'normal')
    normals = unit(coordinates(normals @ np.linalg.inv(transform[:3, :3])))
    if np.any(np.linalg.norm(normals, axis=1) < .99):
        raise RuntimeError(f'{obj.name}: zero vertex normal')
    if transform is not None and np.linalg.det(transform[:3, :3]) < 0:
        faces = faces[:, ::-1]
    verts['xyz'] = pos
    verts['normal'] = np.rint(normals*127)
    verts['ao'] = round(np.clip(obj['Cavity'], 0., 1.)*127)
    material = obj.data.materials[0]
    verts['pigment'] = srgb(np.array(material.diffuse_color[:3]))
    verts['material'] = material['TITAN kind']
    return verts, faces


def export_fit(file):
    scene = bpy.context.scene
    style = scene['TITAN style']
    layout = json.loads(scene['TITAN layout'])
    assert scene['TITAN schema'] == 1
    rig = next(o for o in scene.objects if o.type == 'ARMATURE')
    restore = rig.data.pose_position
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    output = {key: ([], [], [], []) for key in layout}
    try:
        for obj in sorted(scene.objects, key=lambda o: o.name):
            if 'TITAN bone' not in obj:
                continue
            key = obj['TITAN bone']
            retired, edits, added, indices = output[key]
            if obj.get('TITAN retire'):
                retired.append((obj['TITAN face start'], obj['TITAN triangles']))
                continue
            if obj.hide_render:
                continue
            evaluated = obj.evaluated_get(depsgraph)
            mesh = evaluated.to_mesh()
            matrix = np.array(evaluated.matrix_world, dtype=np.float64)
            try:
                if obj.get('TITAN added'):
                    verts, tris = addition(obj, mesh, matrix)
                    indices.append(tris+sum(len(v) for v in added))
                    added.append(verts)
                else:
                    changes = update(obj, mesh, matrix)
                    if changes is not None:
                        edits.append(changes)
            finally:
                evaluated.to_mesh_clear()
    finally:
        rig.data.pose_position = restore
        bpy.context.view_layer.update()

    payload = bytearray()
    count = 0
    totals = [0, 0, 0, 0]
    for key, (retired, edits, added, indices) in output.items():
        if not (retired or edits or added):
            continue
        nv, nt = layout[key]
        edit = np.concatenate(edits) if edits else np.empty(0, dtype=EDIT)
        extra = np.concatenate(added) if added else np.empty(0, dtype=ADD)
        tris = np.concatenate(indices) if indices else np.empty((0, 3), dtype=np.int32)
        assert nv < 65536 and len(extra) < 65536
        assert np.unique(edit['index']).size == len(edit)
        assert not len(edit) or np.max(edit['index']) < nv
        assert not len(tris) or 0 <= np.min(tris) <= np.max(tris) < len(extra)
        payload += BLOCK.pack(key.encode(), nv, nt, len(retired), len(edit), len(extra), len(tris))
        for start, n in sorted(retired, reverse=True):
            payload += struct.pack('<II', start, n)
            totals[0] += n
        payload += np.sort(edit, order='index').tobytes()
        payload += extra.tobytes()
        payload += tris.astype('<u2').tobytes()
        count += 1
        totals[1] += len(edit)
        totals[2] += len(extra)
        totals[3] += len(tris)
    data = HEADER.pack(b'TFIT', 1, style, count) + payload
    data += struct.pack('<I', signature(data))
    Path(file).write_bytes(data)
    print(f'{Path(file).name}: {len(data)} bytes, {count} parts, {totals[0]} faces retired, '
          f'{totals[1]} edits, {totals[2]} new vertices, {totals[3]} new triangles', flush=True)


if __name__ == '__main__':
    export_fit(Path(sys.argv[sys.argv.index('--')+1]).resolve())

