"""An original, self-contained product studio for Blender Cycles."""
import math
import time
from pathlib import Path
import bpy
from math import cos,sin,pi,tau
from mathutils import Vector
from coach import vec,collection
from materials import rgb

def aim(obj,target):
    obj.rotation_euler=(vec(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def stage_camera(coll,name,at,target,focal,aperture=11):
    d=bpy.data.cameras.new(name)
    eye=bpy.data.objects.new(name,d);coll.objects.link(eye)
    eye.location=vec(at)
    aim(eye,target)
    d.lens=focal;d.sensor_width=36;d.clip_start=.024;d.clip_end=160
    d.dof.use_dof=True
    d.dof.focus_distance=(eye.location-vec(target)).length-.85
    d.dof.aperture_fstop=aperture
    d.dof.aperture_blades=9
    return eye

def area(coll,name,at,target,w,h,power,color,roll=0):
    d=bpy.data.lights.new(name,'AREA')
    d.energy=power;d.shape='RECTANGLE';d.size=w;d.size_y=h
    d.color=color
    obj=bpy.data.objects.new(name,d);coll.objects.link(obj)
    obj.location=vec(at);aim(obj,target);obj.rotation_euler.rotate_axis('Z',roll)
    return obj

def sweep(coll):
    # A continuous cyclorama. The floor curves upward behind the subject.
    mat=bpy.data.materials.new('Studio • satin slate')
    mat.diffuse_color=rgb(0x292d36)
    if not mat.node_tree:mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=mat.diffuse_color
    bs.inputs['Roughness'].default_value=.368
    bs.inputs['Metallic'].default_value=.109
    bs.inputs['IOR'].default_value=1.469
    mat.roughness=.368
    profile=[(0,-.0002),(3.2,-.0002),(5.4,-.0002)]
    for j in range(13):
        t=pi*.5*j/12
        profile.append((7.2+2.7*sin(t),2.7*(1-cos(t))-.0002))
    profile.extend([(9.9,6.3),(9.9,12.0)])
    points=[];polys=[]
    steps=96
    for i,(r,h) in enumerate(profile):
        for j in range(steps):
            points.append((r*cos(j*tau/steps),r*sin(j*tau/steps),h))
            if i:
                a=(i-1)*steps+j;b=(i-1)*steps+(j+1)%steps
                polys.append([a,a+steps,b+steps] if i==1 else [a,a+steps,b+steps,b])
    data=bpy.data.meshes.new('Cyclorama')
    data.from_pydata(points,[],polys);data.materials.append(mat);data.update()
    for f in data.polygons:f.use_smooth=True
    obj=bpy.data.objects.new('Cyclorama • 20 m',data)
    coll.objects.link(obj)

def studio(car):
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.render.threads_mode='FIXED';sc.render.threads=1
    sc.cycles.device='CPU'
    sc.cycles.samples=24
    sc.cycles.preview_samples=6
    sc.cycles.use_denoising=True
    sc.cycles.denoiser='OPENIMAGEDENOISE'
    sc.cycles.denoising_use_gpu=False
    sc.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
    sc.cycles.use_adaptive_sampling=True
    sc.cycles.adaptive_threshold=.081
    sc.cycles.adaptive_min_samples=2
    sc.cycles.max_bounces=2
    sc.cycles.diffuse_bounces=1;sc.cycles.glossy_bounces=2
    sc.cycles.transparent_max_bounces=5;sc.cycles.transmission_bounces=2
    sc.cycles.sample_clamp_indirect=2.1;sc.cycles.sample_clamp_direct=8
    sc.cycles.caustics_reflective=False;sc.cycles.caustics_refractive=False
    sc.render.resolution_x=1920;sc.render.resolution_y=1080;sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGB'
    sc.render.image_settings.compression=28
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure=-.08
    world=bpy.data.worlds.new('Comet • neutral skylight')
    sc.world=world
    if not world.node_tree:world.use_nodes=True
    bg=world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.51,.611,.792,1)
    bg.inputs[1].default_value=.283

    cameras=collection('02 • Product cameras',sc.collection)
    setbuild=collection('03 • Infinity cove',sc.collection)
    lighting=collection('04 • Strip lights',sc.collection)
    sweep(setbuild)
    sc.camera=stage_camera(cameras,'Rear',(-5.821,1.936,6.869),(0,.493,.152),61)
    stage_camera(cameras,'Low',(-5.29,1.26,7.36),(0,.616,.18),61)
    stage_camera(cameras,'Front',(-5.735,2.045,-7.109),(0,.577,-.12),58)
    stage_camera(cameras,'Details',(-3.23,1.036,2.235),(-.873,.504,1.171),67,9)
    stage_camera(cameras,'Doors',(-6.87,2.54,4.14),(0,.52,0),49)
    area(lighting,'Key • linen',(-2.44,5.34,2.013),(0,.41,0),2.92,5.87,716,(.91,.944,1.0),.44)
    area(lighting,'Canopy • silk',(.28,4.66,-2.61),(0,.65,0),1.032,5.66,189,(1.0,.889,.717),-.51)
    area(lighting,'Rim • amber',(4.128,2.13,1.72),(.57,.451,.14),.43,4.93,238,(1.0,.557,.276),.25)
    area(lighting,'Door blade',(-4.42,1.327,-1.318),(-.51,.631,-.55),5.41,.211,93,(.631,.778,1.0),.05)
    area(lighting,'Sill graze',(-3.55,.227,.28),(-.76,.189,.05),3.94,.317,28,(.46,.658,1.0))
    area(lighting,'Nose edge',(1.078,2.966,-4.915),(-.069,.631,-1.24),4.792,.456,432,(.632,.789,1.0))
    area(lighting,'Tail fill',(-.721,2.063,5.976),(0,.5,1.672),2.689,1.389,159,(1.0,.804,.673),-.159)
    area(lighting,'Sweep wash',(2.74,2.97,-3.96),(4.32,.627,-7.683),5.81,3.56,693,(.439,.654,.997))
    for obj in car.objects:
        if obj.hide_render:obj.hide_set(True)
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                space=a.spaces.active
                space.overlay.show_overlays=False
                space.clip_start=.02;space.clip_end=160
                space.shading.color_type='MATERIAL'
                space.region_3d.view_perspective='CAMERA'

def render(scene,args):
    scene.frame_set(args.frame)
    scene.camera=bpy.data.objects[args.camera]
    scene.render.resolution_x=args.width
    scene.render.resolution_y=round(args.width*9/16)
    scene.render.resolution_percentage=100
    scene.cycles.samples=args.samples
    scene.cycles.adaptive_min_samples=min(2,args.samples)
    scene.cycles.use_adaptive_sampling=args.samples>=6
    scene.render.filepath=str(args.render.resolve())
    args.render.parent.mkdir(parents=True,exist_ok=True)
    t=time.process_time()
    bpy.ops.render.render(write_still=True)
    print('Render CPU seconds',round(time.process_time()-t,3),flush=True)

