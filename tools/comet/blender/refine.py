"""Generate the actual game asset and its editable Blender studio master."""
import bpy
import sys
import json
import time
import argparse
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from coach import Car
from wheels import undercarriage
from panels import coachwork
from packet import export

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--source',type=Path,required=True)
    parser.add_argument('--packet',type=Path,required=True)
    parser.add_argument('--blend',type=Path)
    parser.add_argument('--render',type=Path)
    parser.add_argument('--width',type=int,default=1920)
    parser.add_argument('--samples',type=int,default=24)
    parser.add_argument('--camera',type=str,default='Rear')
    parser.add_argument('--frame',type=int,default=1)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    t=time.process_time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.unit_settings.length_unit='METERS'
    scene.render.threads_mode='FIXED'
    scene.render.threads=1
    scene.render.engine='CYCLES'
    bpy.context.preferences.filepaths.save_version=0
    info=json.loads((args.source/'mounts.json').read_text())
    car=Car(info)
    car.import_panels(args.source/'panels.bin')
    undercarriage(car)
    coachwork(car)
    car.complete()
    print('Blender objects',len(car.objects),'in CPU',round(time.process_time()-t,3),flush=True)
    report=export(car,args.packet)
    report.update(version=bpy.app.version_string,seconds=round(time.process_time()-t,3),
        objects=len(car.objects),modifiers=sum(len(obj.modifiers)for obj in car.objects))
    (args.source/'geometry.json').write_text(json.dumps(report,indent=2))
    print('Game geometry',report['compressed'],report['decoded'],'in CPU',report['seconds'],flush=True)
    if args.blend or args.render:
        from studio import studio,render
        studio(car)
        if args.blend:
            args.blend.parent.mkdir(parents=True,exist_ok=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()),compress=True)
        if args.render:
            render(scene,args)
if __name__=='__main__':main()

