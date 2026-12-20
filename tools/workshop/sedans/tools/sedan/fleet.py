"""Original F88 fleet collection. See build.mjs for the entry point."""
import json
from pathlib import Path
from types import SimpleNamespace
import sys
import bpy
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent/'comet'/'blender')]
from packet import export
from materials import _surfaces,rgb,multiply
from studio import studio
from form import Sedan
from shell import shell
from trim import roof_light,side_bands
from fascia import fascia
from running import running
from cabin import cabin

def finish(c):
    # The game applies per-instance paint. In Blender the same shader slots
    # are shown in the canonical fleet paint for each variant.
    swatch={'cab':0xffbd30,'patrol':0xf3f1e8,'saloon':0x4284ba}[c.key]
    for mat in _surfaces.values():
        shader=mat['titan_id']
        node=mat.node_tree.nodes.get('Principled BSDF')
        if shader==1:
            color=multiply(rgb(swatch),rgb(mat['titan_color']))
            node.inputs['Base Color'].default_value=color
            mat.diffuse_color=color
        if shader in (5,8,9):
            node.inputs['Emission Color'].default_value=rgb(mat['titan_color'])
            node.inputs['Emission Strength'].default_value=1.6 if shader==5 else 1.15

def build(info,folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    _surfaces.clear()
    c=Sedan(info)
    c.scene['titan_fleet']=c.key
    c.scene['titan_format']=info['signature']
    for proxy in (False,True):
        c.proxy=proxy
        shell(c)
        running(c)
        fascia(c)
        roof_light(c)
        for s in (-1,1):side_bands(c,s)
        if not proxy:cabin(c)
    c.proxy=False
    c.complete()
    finish(c)
    bake(c,info,folder)
    studio(c)
    bpy.context.scene.world.name='F88 • neutral skylight'
    bpy.ops.wm.save_as_mainfile(filepath=str((folder/(c.key+'.blend')).resolve()),compress=True)

def bake(c,info,folder):
    stats=export(c,folder,info['filename'],info['signature'])
    stats.update(blender=bpy.app.version_string,partsOrder=info['parts'],
       objects=len(c.objects),modifiers=sum(len(obj.modifiers)for obj in c.objects))
    (folder/(info['key']+'.json')).write_text(json.dumps(stats,indent=2))
    print(info['key'],stats['compressed'],'bytes,',stats['buffers'],'GPU bytes,',
      sum(row['triangles']for row in stats['parts'].values()),'triangles',flush=True)

def reexport(info,folder):
    # Re-open artists' edits instead of regenerating the source surfaces.
    # Only game components are exported. Studio props, rig helpers and the
    # mirrored caliper display copy stay in the master file.
    master=folder/(info['key']+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(master),use_scripts=False)
    scene=bpy.context.scene
    if scene.get('titan_fleet')!=info['key'] or scene.get('titan_format')!=info['signature']:
        raise ValueError('Incompatible F88 master '+master.name)
    objects=[o for o in scene.objects if o.get('c12_part') and not o.get('c12_reference')]
    if set(o['c12_part']for o in objects)!=set(info['parts']):
        raise ValueError('Missing F88 component in '+master.name)
    for obj in objects:obj.hide_set(False)
    objects.sort(key=lambda obj:(obj.get('c12_order',1_000_000),obj.name))
    canonical={'frontRim','rearRim','caliper'}
    nodes={key:bpy.data.objects['Axis • '+key]for key in canonical}
    car=SimpleNamespace(info=info,objects=objects,nodes=nodes,canon=canonical)
    bake(car,info,folder)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    source=Path(args[0]).resolve()
    operation=reexport if '--edited' in args else build
    for spec in json.loads(source.read_text()).values():operation(spec,source.parent)
