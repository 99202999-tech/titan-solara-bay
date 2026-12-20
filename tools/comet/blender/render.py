"""Render an existing Comet master with Blender Cycles, one CPU thread."""
import argparse
import bpy
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import render

p=argparse.ArgumentParser()
p.add_argument('--render',type=Path,required=True)
p.add_argument('--verify',type=Path)
p.add_argument('--samples',type=int,default=24)
p.add_argument('--width',type=int,default=1920)
p.add_argument('--frame',type=int,default=1)
p.add_argument('--camera',type=str,default='Rear')
args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
if args.verify:
    from export import from_scene
    from_scene(args.verify)
scene=bpy.context.scene
scene.render.threads_mode='FIXED'
scene.render.threads=1
scene.cycles.device='CPU'
scene.cycles.denoising_use_gpu=False
render(scene,args)

