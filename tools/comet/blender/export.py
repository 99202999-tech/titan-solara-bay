"""Re-export a manually edited Blender master, without rebuilding the car."""
import argparse
import bpy
import json
import sys
from pathlib import Path
from types import SimpleNamespace
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from packet import export

PARTS=['body','left','right','glass','leftGlass','rightGlass','lamps',
       'frontRim','rearRim','caliper','street','rally','rallyLeft','rallyRight']

def from_scene(target):
    objects=[o for o in bpy.context.scene.objects if o.get('c12_part') and not o.get('c12_reference')]
    if not objects or set(o['c12_part'] for o in objects)!=set(PARTS):
        raise ValueError('Missing C12 component in the current scene')
    hidden=[o for o in objects if o.hide_get()]
    canonical={'frontRim','rearRim','caliper'}
    nodes={name:bpy.data.objects['Axis • '+name] for name in canonical}
    car=SimpleNamespace(info={'parts':PARTS},objects=objects,nodes=nodes,canon=canonical)
    for o in hidden:o.hide_set(False)
    try:
        # Keep a deterministic order inside each part, including after loading.
        car.objects.sort(key=lambda o:o.get('c12_order',1_000_000))
        result=export(car,target)
        result.update(version=bpy.app.version_string,objects=len(objects),source='Blender master')
        (target/'geometry.json').write_text(json.dumps(result,indent=2))
        print('Re-exported',result['compressed'],result['decoded'],flush=True)
        return result
    finally:
        for o in hidden:o.hide_set(True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--packet',type=Path,required=True)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    from_scene(args.packet)

