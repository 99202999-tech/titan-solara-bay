"""Render transparent vehicle portraits from TITAN meshes via Cycles.
Run through garage-art.mjs to generate the geometry input.
"""
from pathlib import Path
import math
import sys
import json
import bpy
from mathutils import Vector

source, output_dir, samples = sys.argv[sys.argv.index('--') + 1:]
models = json.loads(Path(source).read_text())
scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = int(samples)
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .012
scene.cycles.adaptive_min_samples = min(32,int(samples))
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.sample_clamp_indirect = 3.5
scene.render.film_transparent = True
scene.render.resolution_x = 520
scene.render.resolution_y = 274
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 96
scene.view_settings.view_transform = 'Khronos PBR Neutral'
scene.view_settings.look = 'None'
scene.view_settings.exposure = -0.62
scene.render.image_settings.color_depth = '8'
# Conservative edge-preserving filter for polished panels and small metal parts.
modern=bpy.app.version>=(5,0,0)
if modern:
    tree=bpy.data.node_groups.new('Garage compositor','CompositorNodeTree')
    scene.compositing_node_group=tree
    tree.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
else:
    scene.use_nodes=True
    tree=scene.node_tree
tree.nodes.clear()
render=tree.nodes.new('CompositorNodeRLayers')
filter_node=tree.nodes.new('CompositorNodeBilateralblur')
if modern:
    for label,value in [('Iterations',1),('Space Sigma',.95),('Color Sigma',.125)]:
        socket=filter_node.inputs.get(label)
        if socket: socket.default_value=value
else:
    filter_node.iterations=1
    filter_node.sigma_space=.95
    filter_node.sigma_color=.125
composite=tree.nodes.new('NodeGroupOutput' if modern else 'CompositorNodeComposite')
tree.links.new(render.outputs[0],filter_node.inputs[0])
tree.links.new(render.outputs[0],filter_node.inputs[1])
tree.links.new(filter_node.outputs[0],composite.inputs[0])


def vec_color(c):
    return [((c >> shift) & 255) / 255 for shift in (16,8,0)]

def linear(x):
    return x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4

def paint(entry, colors):
    r,g,b,slot = entry
    rgb = [v / 255 for v in (r,g,b)]
    if slot in (1,12):
        tint = vec_color(colors[0 if slot == 1 else 1])
        rgb = [a*b for a,b in zip(rgb,tint)]
    value = [linear(v) for v in rgb] + [1]
    name = 'Surface %s %02x%02x%02x' % (slot,r,g,b)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    p = mat.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value = value
    p['Roughness'].default_value = .46
    p['Specular IOR Level'].default_value = .36
    if slot in (1,12,13):
        p['Roughness'].default_value = .248
        p['Metallic'].default_value = .32
        p['Coat Weight'].default_value = .67
        p['Coat Roughness'].default_value = .141
    elif slot == 2:
        p['Metallic'].default_value = .86
        p['Roughness'].default_value = .207
    elif slot == 3:
        p['Roughness'].default_value = .164
        p['Metallic'].default_value = .49
        p['Coat Weight'].default_value = .84
        p['Coat Roughness'].default_value = .09
    elif slot in (10,11):
        p['Roughness'].default_value = .691
        p['Specular IOR Level'].default_value = .205
    elif slot in (4,5,6,7,8,9,14,15):
        p['Roughness'].default_value = .212
        p['Emission Color'].default_value = value
        p['Emission Strength'].default_value = {4:.6,5:.67,6:.58,7:1.75,8:.79,9:.79,14:.51,15:.51}[slot]
    if slot in (1,12,13,2):
        bevel = mat.node_tree.nodes.new('ShaderNodeBevel')
        bevel.samples = 4
        bevel.inputs['Radius'].default_value = .009
        mat.node_tree.links.new(bevel.outputs['Normal'],p['Normal'])
        mat.node_tree.links.new(bevel.outputs['Normal'],p['Coat Normal'])
    return mat

def area(name, xyz, width, height, power, rgb, target=(0,0,.72)):
    source=bpy.data.lights.new(name, 'AREA')
    source.shape='RECTANGLE'
    source.size=width
    source.size_y=height
    source.energy=power
    source.color=rgb
    light=bpy.data.objects.new(name,source)
    scene.collection.objects.link(light)
    light.location=xyz
    light.rotation_euler=(Vector(target)-light.location).to_track_quat('-Z','Y').to_euler()
    return light

# Broad, warm key, cool rear contour and narrower reflected light strips.
area('Key',(-4.3,4.7,6.6),5.4,2.4,755,(1,.82,.67))
area('Nose',(2.4,5.6,2.8),3.7,1.3,381,(1,.935,.88))
area('Roof',(1.1,-.8,6.4),5.6,1.2,491,(.81,.928,1))
area('Rim',(2.2,-4.8,3.8),4.4,1.4,784,(.44,.72,1))
side_light=area('Side',(-4.1,-3.9,1.7),4.8,.42,272,(1,.521,.31))
area('Strip',(-4.5,.4,3.6),.66,4.8,231,(.59,.78,1))

area('Glass pane',(4.92,-.64,4.74),.674,4.4,54,(.42,.651,1))
window_card=area('Window pane',(-3.9,-4.8,4.1),1.2,3.7,144,(.47,.764,1))
world=scene.world
world.use_nodes=True
nodes,links=world.node_tree.nodes,world.node_tree.links
nodes.clear()
wout=nodes.new('ShaderNodeOutputWorld')
bg=nodes.new('ShaderNodeBackground')
coord=nodes.new('ShaderNodeTexCoord')
split=nodes.new('ShaderNodeSeparateXYZ')
ramp=nodes.new('ShaderNodeValToRGB')
r=ramp.color_ramp
r.elements.remove(r.elements[-1])
r.elements[0].position=0
r.elements[0].color=(.119,.136,.182,1)
for loc,col in [
    (.073,(.226,.229,.291,1)),(.087,(1.352,1.229,.991,1)),
    (.138,(.96,.957,1.024,1)),(.256,(.264,.366,.521,1)),
    (.671,(.412,.593,.855,1)),(.976,(.991,1.011,1.136,1))
]:
    r.elements.new(loc).color=col
links.new(coord.outputs['Normal'],split.inputs[0])
links.new(split.outputs['Z'],ramp.inputs[0])
links.new(ramp.outputs[0],bg.inputs['Color'])
bg.inputs['Strength'].default_value=.68
links.new(bg.outputs[0],wout.inputs['Surface'])

# The floor contributes bounce light and reflections only, preserving alpha.
bpy.ops.mesh.primitive_plane_add(size=70,location=(0,0,-.013))
floor=bpy.context.object
floor.visible_camera=False
floor.data.materials.append(paint((82,88,103,10),(0,0)))
camera_data=bpy.data.cameras.new('Garage camera')
camera=bpy.data.objects.new('Garage camera',camera_data)
scene.collection.objects.link(camera)
scene.camera=camera
camera_data.lens=57
camera_data.sensor_width=36
camera_data.sensor_fit='HORIZONTAL'

def fit_camera(points,azimuth,elevation):
    # Optimize the perspective framing over every vertex, including mirrors
    # and rotor tips. A fixed margin keeps each vehicle usable as a cutout.
    a=math.radians(azimuth)
    e=math.radians(elevation)
    toward=Vector((-math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)))
    forward=-toward
    right=forward.cross(Vector((0,0,1))).normalized()
    up=right.cross(forward).normalized()
    middle=Vector([(min(x)+max(x))/2 for x in zip(*points)])
    coords=[(p.dot(right),p.dot(up),p.dot(toward)) for p in (v-middle for v in points)]
    aspect=scene.render.resolution_x/scene.render.resolution_y
    f=camera_data.lens/camera_data.sensor_width
    lo=max(v[2] for v in coords)+.04
    hi=60.
    for _ in range(24):
        d=(lo+hi)*.5
        xs=[f*x/(d-z) for x,y,z in coords]
        ys=[f*y/(d-z) for x,y,z in coords]
        dx=max(xs)-min(xs)
        dy=(max(ys)-min(ys))*aspect
        if dx>.942 or dy>.879:
            lo=d
        else:
            hi=d
    camera.location=middle+toward*d
    camera.rotation_euler=forward.to_track_quat('-Z','Y').to_euler()
    camera_data.shift_x=(min(xs)+max(xs))*.5
    camera_data.shift_y=(min(ys)+max(ys))*.5

for item in models:
    key=item['key']
    # Tall flat panels would otherwise reflect the warm strip head-on.
    tall=key in ('dune','van','freight')
    side_light.data.energy=53 if tall else 272
    side_light.data.color=(.519,.741,1) if tall else (1,.521,.31)
    window_card.data.energy=81 if tall else 144
    mesh=bpy.data.meshes.new(key)
    model=bpy.data.objects.new(key,mesh)
    scene.collection.objects.link(model)
    scale=4.7/item['length']
    points=[Vector(p)*scale for p in item['positions']]
    mesh.from_pydata(points,[],item['faces'])
    for entry in item['materials']:
        mesh.materials.append(paint(entry,item['colors']))
    mesh.polygons.foreach_set('material_index',item['labels'])
    mesh.update()
    if 'normals' in item:
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        mesh.normals_split_custom_set_from_vertices(item['normals'])
    az,el={
        'comet':(52,10),'volt':(52,10),'jet':(56,15),'moto':(58,8),
        'heli':(56,8),'freight':(50,9),'van':(50,9)
    }.get(key,(51,9))
    fit_camera(points,az,el)
    floor.location.z=min(v.z for v in points)-.003
    scene.render.filepath=str(Path(output_dir)/(key+'.webp'))
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(model,do_unlink=True)
    bpy.data.meshes.remove(mesh)
