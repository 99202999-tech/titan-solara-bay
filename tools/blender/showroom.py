"""Assemble the four actual Blender meshes for a studio still.
First run horizonte.py, then blender -b --factory-startup -P tools/blender/showroom.py -- 1920 12
"""
from pathlib import Path
import math,sys
sys.path.insert(0,str(Path(__file__).parent))
from atelier import *
from mathutils import Vector
base=ROOT/'.cache'/'blender'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
w=int(args[0]) if args else 1920
samples=int(args[1]) if len(args)>1 else 12
bpy.ops.wm.open_mainfile(filepath=str(base/'horizonte.blend'))
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.device='CPU'
sc.cycles.samples=samples
sc.cycles.use_denoising=True
sc.cycles.max_bounces=5
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=3
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=.03
sc.render.resolution_x=w
sc.render.resolution_y=int(w*9/16)
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.25
world=bpy.data.worlds.new('Nightfall')
world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.24,.35,.55,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.22
sc.world=world
collider=bpy.context.collection
def place(name,loc,rot=0,axis=1,copy=False):
    obj=bpy.data.objects[name]
    if copy:
        obj=obj.copy();collider.objects.link(obj)
    obj.location=vec(loc)
    obj.rotation_euler[axis]=rot
    return obj
for s in [-1,1]:
    place('spool',(s*.112,.217,.105),-.37 if s<0 else -1.14,copy=s>0)
    place('vu',(-.145+s*.031,.041,.102),.18 if s>0 else -.28,copy=s>0)
place('mic',(.358,0,.065),-.31,2)

# A worktop and louvred sound baffle, outside the game's mesh collection.
rack=Part('Booth')
rack.box((0,-.035,0),(4,.07,2.4),'7b4124',0,.006)
rack.box((0,.88,-.79),(5,2,.08),'091220',10)
for j in range(-39,40):
    rack.box((.055*j,.75,-.72),(.039,1.67,.07),'192337' if j%2==0 else '101d26',10,.003)
for y in (.11,.465):
    rack.box((0,y,-.605),(5,.03,.044),'0f131d',10,.003)
    rack.box((0,y,-.577),(5,.007,.01),'efa055' if y>.12 else '0e887a',4,.002)
for j in range(-17,18):
    for k in range(3+(abs(j*9)%5)):
        rack.box((.081*j,.222+.012*k,-.596),(.062,.006,.009),'d45632' if k>=5 else '22beaa',4,.002)
rack.commit()
# Walnut fibres modulate the tabletop without affecting the source models.
wood=finish('7b4124')
nodes=wood.node_tree.nodes;links=wood.node_tree.links
grain=nodes.new('ShaderNodeTexNoise')
grain.inputs['Scale'].default_value=46
grain.inputs['Detail'].default_value=5
grain.inputs['Roughness'].default_value=.58
mapping=nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY'
mapping.inputs[1].default_value=(.073,1.,2.)
coord=nodes.new('ShaderNodeTexCoord')
links.new(coord.outputs['Object'],mapping.inputs[0])
links.new(mapping.outputs[0],grain.inputs[0])
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.16
ramp.color_ramp.elements[1].position=.82
ramp.color_ramp.elements[0].color=(.047,.012,.007,1)
ramp.color_ramp.elements[1].color=(.28,.092,.03,1)
bsdf=nodes.get('Principled BSDF')
links.new(grain.outputs['Fac'],ramp.inputs['Fac'])
links.new(ramp.outputs['Color'],bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value=.37
bump=nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value=.19
bump.inputs['Distance'].default_value=.0009
links.new(grain.outputs['Fac'],bump.inputs['Height'])
links.new(bump.outputs[0],bsdf.inputs['Normal'])

def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def softbox(name,pos,target,color,size,energy,h):
    data=bpy.data.lights.new(name,'AREA');data.color=color
    data.energy=energy;data.shape='RECTANGLE';data.size=size;data.size_y=h
    obj=bpy.data.objects.new(name,data);collider.objects.link(obj);obj.location=pos;aim(obj,target)
softbox('Key',(-.48,-.56,.84),(-.08,0,.22),(1.,.76,.51),.64,16,.48)
softbox('Silver',(.28,-.85,.40),(.11,0,.15),(.86,.95,1.),.14,5,.58)
softbox('Window',(.6,.11,.73),(.04,0,.17),(.29,.80,1.),.25,15,.71)
softbox('Warm',(-.61,.12,.44),(-.14,-.11,.1),(1.,.29,.073),.22,10,.5)
softbox('Ceiling',(.035,.09,.96),(0,0,.07),(1.,.95,.74),.7,7,.14)
softbox('Mint',(.38,-.2,.19),(.54,.02,.28),(.13,1.,.88),.09,1,.08)
data=bpy.data.cameras.new('Studio • 55 mm')
camera=bpy.data.objects.new('Lens',data)
collider.objects.link(camera);sc.camera=camera
camera.location=(-.302,-1.276,.465)
focus=(.048,-.045,.193)
aim(camera,focus)
data.lens=51;data.clip_start=.025;data.clip_end=30
data.dof.use_dof=True
data.dof.focus_distance=(camera.location-Vector((.058,-.098,.205))).length
data.dof.aperture_fstop=6
if 'mic' in args:
    camera.location=(.133,-.531,.377)
    aim(camera,(.318,-.072,.243));data.lens=57
    data.dof.focus_distance=(camera.location-Vector((.338,-.115,.26))).length
    data.dof.aperture_fstop=7
if 'reels' in args:
    camera.location=(-.315,-.503,.349)
    aim(camera,(-.034,-.09,.184));data.lens=49
    data.dof.focus_distance=(camera.location-Vector((-.058,-.11,.203))).length
    data.dof.aperture_fstop=9
# Downstream publication uses only the rendered photograph.
mode=next((k for k in ['mic','reels'] if k in args),'recorder')
sc.render.filepath=str(base/(mode+'-'+str(w)+'.png'))
bpy.ops.wm.save_as_mainfile(filepath=str(base/'studio.blend'),compress=True)
bpy.ops.render.render(write_still=True)
