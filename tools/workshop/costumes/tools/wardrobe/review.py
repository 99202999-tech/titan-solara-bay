"""Headless quality checks on the saved, independently editable .blend files."""
from pathlib import Path
import argparse
import json
import sys
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_fit import export_fit
from studio import CAST


def verify(pattern, output, target, style):
    original = json.loads((pattern / f'{style}.json').read_text(encoding="utf-8"))
    bpy.ops.wm.open_mainfile(filepath=str(output / f'{style}.blend'), load_ui=False)
    scene = bpy.context.scene
    assert scene['TITAN style'] == style
    controls = next(o for o in scene.objects if o.type == 'ARMATURE')
    objects = [o for o in scene.objects if 'TITAN section' in o]
    assert len(objects) == sum(len(part['sections']) for part in original['parts'])
    assert all(o.data.uv_layers.get('Metres') for o in objects)
    assert all(o.data.attributes.get('Game vertex') for o in objects)
    assert all(o.data.color_attributes.get('Pigment') for o in objects)
    shapes = sum(1 for o in objects if o.data.shape_keys)
    hardware = [o for o in scene.objects if o.get('TITAN added')]
    curves = sum(1 for o in hardware if o.type == 'CURVE')
    assert shapes >= 3 and curves >= 2 and len(hardware) >= 10
    assert len(controls.pose.bones) == 17
    # Compare world-space transforms on a representative of every pattern,
    # including bone-parented Bezier curves. Subtract the source bind pose
    # mathematically, independent of the export code.
    conversion = np.array([[1., 0, 0, 0], [0, 0, -1., 0], [0, 1., 0, 0], [0, 0, 0, 1.]])
    # Hidden placeholders have no evaluated matrix in Blender. Temporarily
    # enable them so the same motion test covers the fallback patches.
    for obj in objects:
        obj.hide_viewport = False
    maximum = 0.
    for pose in original['frames']:
        scene.frame_set(pose['frame'])
        bpy.context.view_layer.update()
        for obj in objects+hardware:
            bone = obj['TITAN bone']
            M = np.array(pose['transforms'][bone]).reshape((4, 4), order='F')
            expected = conversion @ M @ conversion.T
            actual = np.asarray(obj.matrix_world)
            error = np.max(np.abs(actual-expected))
            if error > maximum and error > .000004:
                print(obj.name, pose['frame'], actual, expected, flush=True)
            maximum = max(maximum, error)
    assert maximum < .000004, f'{style}: animation discrepancy of {maximum}'
    scene.frame_set(1)
    roundtrip = target / f'{style}.bin'
    export_fit(roundtrip)
    data = roundtrip.read_bytes()
    source = (output / f'{style}.bin').read_bytes()
    if data != source:
        offset = next(i for i, (a, b) in enumerate(zip(data, source)) if a != b)
        raise AssertionError(f'Export differs after reopening {style}.blend, byte {offset}')
    print(f'Verified {style}: {len(objects)} pieces, {shapes} shape keys, {curves} Bezier curves, '
          f'{len(original["frames"])} frames. Maximum transform delta {maximum:.9f}. '
          f'Identical {len(data)}-byte export.', flush=True)


if __name__ == '__main__':
    script = argparse.ArgumentParser(description=__doc__)
    script.add_argument('--input', type=Path, default=Path('.cache/tailor'))
    script.add_argument('--output', type=Path, default=Path('.cache/tailor/out'))
    script.add_argument('--styles', type=int, nargs='+', choices=CAST.keys(), default=list(CAST))
    args = script.parse_args(sys.argv[sys.argv.index('--')+1:])
    root = args.input.resolve()
    target = root/'verify'
    target.mkdir(exist_ok=True, parents=True)
    for s in args.styles:
        verify(root, args.output.resolve(), target, s)

