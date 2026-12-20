"""Blender 5.3 studio materials for the TITAN character workshop."""
import bpy
import math
from mathutils import Vector
from cast_profiles import ACTORS,rgb8

def rgb(c):
    return tuple((v/255.)**2.2 for v in c)+(1.,)

def start(name,color,rough=.52,metal=0.):
    m=bpy.data.materials.new(name)
    m.diffuse_color=rgb(color)
    tree=m.node_tree
    if tree is None:
        m.use_nodes=True
        tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.location=(360,160)
    tree.nodes.get('Material Output').location=(740,160)
    bs.inputs['Base Color'].default_value=rgb(color)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    return m,tree,bs

def add(tree,node,x,y,label):
    obj=tree.nodes.new('ShaderNode'+node)
    obj.location=(x,y)
    obj.label=label
    return obj

def skin(material_dir):
    m,t,bs=start('01 • Skin / layered pigment and pores',(201,139,112))
    edges=t.links
    bs.inputs['IOR'].default_value=1.41
    bs.inputs['Subsurface Weight'].default_value=.092
    bs.inputs['Subsurface Radius'].default_value=(1.,.51,.262)
    bs.inputs['Subsurface Scale'].default_value=.00135
    tc=add(t,'TexCoord',-1220,170,'Face UV set')
    def tex(filename,y,label):
        node=add(t,'TexImage',-970,y,label)
        source=bpy.data.images.load(str(material_dir/filename),check_existing=True)
        source.alpha_mode='CHANNEL_PACKED'
        source.colorspace_settings.name='Non-Color' if filename=='detail.png' else 'sRGB'
        source.pack()
        source.filepath='//'+filename
        node.image=source
        node.extension='EXTEND'
        node.interpolation='Linear'
        edges.new(tc.outputs['UV'],node.inputs['Vector'])
        return node
    skin=tex('skin.png',420,'Skin colour and ambient occlusion')
    details=tex('detail.png',-11,'Pore detail, oil and translucency')
    ao=add(t,'MixRGB',-637,421,'Contact occlusion')
    ao.blend_type='MULTIPLY'
    ao.inputs[0].default_value=.55
    edges.new(skin.outputs['Color'],ao.inputs[1])
    edges.new(skin.outputs['Alpha'],ao.inputs[2])
    adjustment=add(t,'MixRGB',-407,421,'Warm coastal skin')
    adjustment.blend_type='MULTIPLY'
    adjustment.inputs[0].default_value=1.
    adjustment.inputs[2].default_value=(.85,.961,1.083,1.)
    edges.new(ao.outputs[0],adjustment.inputs[1])
    attr=add(t,'Attribute',-652,686,'Root density')
    attr.attribute_name='Face channel'
    sep=add(t,'SeparateXYZ',-422,679,'Stubble mask')
    edges.new(attr.outputs['Vector'],sep.inputs[0])
    roots=add(t,'MixRGB',-144,457,'Hair root tone')
    roots.inputs[2].default_value=(.131,.098,.077,1)
    edges.new(sep.outputs[0],roots.inputs[0])
    edges.new(adjustment.outputs[0],roots.inputs[1])
    tone=add(t,'VertexColor',-158,821,'Matching throat shade')
    tone.layer_name='Pigment'
    neck=add(t,'MixRGB',106,481,'Feather to the costume neck')
    edges.new(sep.outputs[1],neck.inputs[0])
    edges.new(roots.outputs[0],neck.inputs[1])
    edges.new(tone.outputs[0],neck.inputs[2])
    edges.new(neck.outputs[0],bs.inputs['Base Color'])
    split=add(t,'SeparateColor',-631,-21,'Extract normal and roughness')
    split.mode='RGB'
    edges.new(details.outputs['Color'],split.inputs[0])
    make=add(t,'CombineColor',-405,-78,'Tangent normal')
    make.mode='RGB'
    make.inputs[2].default_value=1.
    edges.new(split.outputs[0],make.inputs[0])
    edges.new(split.outputs[1],make.inputs[1])
    edges.new(split.outputs[2],bs.inputs['Roughness'])
    mapnode=add(t,'NormalMap',-128,-80,'Skin surface in tangent space')
    mapnode.inputs['Strength'].default_value=.896
    mapnode.uv_map='Face atlas'
    edges.new(make.outputs[0],mapnode.inputs['Color'])
    edges.new(mapnode.outputs[0],bs.inputs['Normal'])
    weight=add(t,'Math',-434,-358,'Ear and lip transmission')
    weight.operation='MULTIPLY_ADD'
    weight.inputs[1].default_value=.226
    weight.inputs[2].default_value=.068
    edges.new(details.outputs['Alpha'],weight.inputs[0])
    edges.new(weight.outputs[0],bs.inputs['Subsurface Weight'])
    return m

def iris(style):
    m,t,bs=start('02 • Eye / radial iris and limbal ring',(118,93,65),.14)
    bs.inputs['IOR'].default_value=1.376
    bs.inputs['Coat Weight'].default_value=.61
    bs.inputs['Coat Roughness'].default_value=.071
    tc=add(t,'TexCoord',-1400,300,'Sphere space')
    center=add(t,'VectorMath',-1178,283,'Eye centre')
    center.operation='SUBTRACT'
    center.inputs[1].default_value=(.5,.5,.5)
    t.links.new(tc.outputs['Generated'],center.inputs[0])
    norm=add(t,'VectorMath',-946,267,'Correct the axial radii')
    norm.operation='MULTIPLY'
    norm.inputs[1].default_value=(4.142,0.,3.702)
    t.links.new(center.outputs[0],norm.inputs[0])
    radius=add(t,'VectorMath',-727,266,'Iris radius')
    radius.operation='LENGTH'
    t.links.new(norm.outputs[0],radius.inputs[0])
    ramp=add(t,'ValToRGB',-531,271,'Pupil / iris / limbus / sclera')
    ramp.color_ramp.interpolation='EASE'
    elements=ramp.color_ramp.elements
    elements[0].color=rgb((5,6,8))
    elements[1].color=rgb((207,194,183))
    warm=style=='0'
    for pos,c in [(.272,(7,8,11)),(.322,(67,44,21)),(.38,(147,89,44) if warm else (154,112,62)),
       (.516,(108,65,41) if warm else (114,100,60)),(.657,(118,75,47) if warm else (98,100,65)),
       (.739,(33,27,22)),(.768,(45,41,38)),(.797,(195,188,177))]:
        if style=='9':
            coastal={.322:(47,48,36),.38:(103,108,76),.516:(57,107,105),.657:(71,117,117),.739:(20,38,43)}
            c=coastal.get(pos,c)
        if style in ACTORS and pos in (.322,.38,.516,.657,.739):
            value={.322:.68,.38:1.291,.516:1.,.657:.877,.739:.36}[pos]
            c=tuple(k*value for k in rgb8(ACTORS[style].iris))
        elements.new(pos).color=rgb(c)
    t.links.new(radius.outputs['Value'],ramp.inputs[0])
    grain=add(t,'TexNoise',-535,-109,'Iris pigment')
    grain.inputs['Scale'].default_value=63.
    grain.inputs['Detail'].default_value=2.
    t.links.new(norm.outputs[0],grain.inputs[0])
    blend=add(t,'MixRGB',-165,215,'Iris flecks')
    blend.blend_type='MULTIPLY'
    blend.inputs[0].default_value=.34
    t.links.new(ramp.outputs[0],blend.inputs[1])
    t.links.new(grain.outputs['Fac'],blend.inputs[2])
    t.links.new(blend.outputs[0],bs.inputs['Base Color'])
    return m

def painted(label,color,rough,anisotropy=0):
    m,t,bs=start(label,color,rough)
    node=add(t,'VertexColor',30,303,'Per-strand pigment' if anisotropy else 'Surface pigment')
    node.layer_name='Pigment'
    t.links.new(node.outputs['Color'],bs.inputs['Base Color'])
    if anisotropy:
        bs.inputs['Anisotropic'].default_value=anisotropy
        bs.inputs['Sheen Weight'].default_value=.091
        bs.inputs['IOR'].default_value=1.52
    return m

def lens():
    m,t,bs=start('08 • Reading glass / anti-reflection coating',(235,241,247),.044)
    t.nodes.remove(bs)
    a=add(t,'BsdfTransparent',-92,239,'Thin optical layer')
    a.inputs['Color'].default_value=(.977,.99,.998,1.)
    b=add(t,'BsdfGlass',-92,-68,'Curved surface reflection')
    b.inputs['IOR'].default_value=1.476
    b.inputs['Roughness'].default_value=.053
    k=add(t,'MixShader',304,166,'Coating reflectance')
    k.inputs[0].default_value=.101
    t.links.new(a.outputs[0],k.inputs[1])
    t.links.new(b.outputs[0],k.inputs[2])
    t.links.new(k.outputs[0],t.nodes.get('Material Output').inputs[0])
    return m

def palette(directory,style):
    return {
        0:skin(directory),
        1:iris(style),
        2:painted('03 • Hair / individually tinted fibres',(78,62,54),.475,.38),
        3:painted('04 • Enamel / soft ivory',(213,203,184),.347),
        4:painted('05 • Inner mouth / warm tissue',(101,47,51),.367),
        6:painted('07 • Studio fitting collar',(224,190,154),.791),
        7:lens(),
        8:painted('09 • Hair / shaded base',(117,94,83),.548,.26),
    }

def lighting(scene,collection,style,dest):
    def link(name,data,position,target=(0,-.013,.071)):
        ob=bpy.data.objects.new(name,data)
        collection.objects.link(ob)
        ob.location=position
        ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
        return ob
    world=bpy.data.worlds.new('Studio • Late afternoon')
    scene.world=world
    if not world.node_tree:world.use_nodes=True
    sky=world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value=(.105,.195,.279,1.)
    sky.inputs[1].default_value=.51
    for name,power,color,size,pos in [
      ('01 • Window',13.5,(1.,.823,.679),.552,(-.398,-.61,.52)),
      ('02 • Soft fill',8.5,(.655,.782,1.),.66,(.412,-.48,.26)),
      ('03 • Golden rim',19.1,(1.,.794,.641),.368,(.352,.234,.427)),
      ('04 • Eye light',1.33,(.841,.916,1.),.139,(-.11,-.54,.148))]:
        light=bpy.data.lights.new(name,'AREA')
        light.energy=power
        light.shape='DISK'
        light.size=size
        light.color=color
        link(name,light,pos)
    data=bpy.data.cameras.new('Portrait lens')
    data.lens=73
    data.sensor_width=36
    data.clip_start=.01
    data.clip_end=9
    cam=link('Portrait • 73 mm',data,(.179,-.704,.114))
    scene.camera=cam
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=6
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=4
    scene.cycles.transparent_max_bounces=6
    scene.render.threads_mode='FIXED'
    scene.render.threads=1
    scene.render.resolution_x=456
    scene.render.resolution_y=546
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.filepath='//portrait.png'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.exposure=-.31
    scene.unit_settings.system='METRIC'
    scene.unit_settings.length_unit='MILLIMETERS'
    scene.unit_settings.scale_length=1.
