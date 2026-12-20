"""Game material metadata and the photographic finish used by Cycles."""
import bpy

_surfaces = {}

def rgb(col):
    def linear(channel):
        c = channel/255
        return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return tuple(linear((col>>i)&255) for i in [16,8,0])+(1,)

def multiply(a,b):
    return tuple(x*y for x,y in zip(a,b))

def material(col, shader=0, role=-1, finish=''):
    key=(col,shader,role,finish)
    if key in _surfaces:
        return _surfaces[key]
    base=rgb(col)
    metal,rough={1:(.26,.224),2:(.815,.256),3:(.94,.101),10:(.012,.692),
        11:(0,.561),12:(.19,.259),13:(.11,.304),36:(.083,.174),50:(.09,.064)}.get(shader,(.018,.49))
    if shader==1:
        base=multiply(base,rgb(0xc4130a))
    if shader==12:
        base=multiply(base,rgb(0xf4b84b))
    if finish=='lathe':
        rough=.189
        metal=.829
    if finish=='brushed':
        rough=.317
        metal=.704
    if finish=='rubber':
        rough=.595
    name=finish or {1:'Cinnabar',2:'Alloy',3:'Mirror',10:'Rubber',11:'Leather',12:'Coach line',
        13:'Polished',36:'Optic',50:'Laminated'}.get(shader,'Base')
    mat=bpy.data.materials.new(f'{name} · {shader:02d} / {col:06X}'+(f' / {role}' if role>=0 else ''))
    _surfaces[key]=mat
    mat['titan_id']=shader
    mat['titan_color']=col
    mat['titan_role']=role
    mat.diffuse_color=base
    mat.metallic=metal
    mat.roughness=rough
    if not mat.node_tree:mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    def node(kind,x,y):
        n=nodes.new(kind);n.location=(x,y);return n
    bs=nodes.get('Principled BSDF');out=nodes.get('Material Output')
    bs.location=(200,200);out.location=(730,200)
    setv=lambda name,value:bs.inputs[name].__setattr__('default_value',value)
    setv('Base Color',base);setv('Roughness',rough);setv('Metallic',metal)
    if shader==1:
        setv('Coat Weight',.873)
        setv('Coat Roughness',.128)
        setv('Coat IOR',1.487)
        setv('IOR',1.51)
        # Subtle paint peel in clearcoat only, about 9 micrometres peak relief.
        tex=node('ShaderNodeTexCoord',-780,180)
        flakes=node('ShaderNodeTexNoise',-548,180)
        flakes.inputs['Scale'].default_value=410
        flakes.inputs['Detail'].default_value=1.2
        link(tex.outputs['Object'],flakes.inputs['Vector'])
        bump=node('ShaderNodeBump',-184,180)
        bump.inputs['Strength'].default_value=.117
        bump.inputs['Distance'].default_value=.000009
        link(flakes.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],bs.inputs['Coat Normal'])
    if shader in (10,11):
        setv('IOR',1.435)
        setv('Specular IOR Level',.225 if shader==10 else .399)
        if shader==11:setv('Sheen Weight',.174)
        if finish=='rubber' or shader==11:
            tex=node('ShaderNodeTexCoord',-720,80)
            noise=node('ShaderNodeTexNoise',-480,80)
            noise.inputs['Scale'].default_value=755 if shader==10 else 618
            noise.inputs['Detail'].default_value=1
            link(tex.outputs['Object'],noise.inputs['Vector'])
            bump=node('ShaderNodeBump',-180,80)
            bump.inputs['Strength'].default_value=.196
            bump.inputs['Distance'].default_value=.000124
            link(noise.outputs['Fac'],bump.inputs['Height']);link(bump.outputs['Normal'],bs.inputs['Normal'])
    if shader==3:
        setv('Base Color',rgb(0xd1d7de))
        setv('Roughness',.057)
    if shader==50:
        # A thin, lightly green-tinted laminate. The world is reflected by a
        # physical Fresnel term, with a transparent shadow path into the cabin.
        setv('Base Color',rgb(0x899aa1))
        setv('Metallic',1)
        setv('Roughness',.066)
        thick=node('ShaderNodeFresnel',185,537);thick.inputs['IOR'].default_value=1.51
        transmission=node('ShaderNodeBsdfTransparent',115,409)
        transmission.inputs['Color'].default_value=rgb(0xb5c8cb if col==0x538396 else 0x9eb7bb)
        mix=node('ShaderNodeMixShader',480,340)
        link(thick.outputs[0],mix.inputs[0]);link(transmission.outputs[0],mix.inputs[1]);link(bs.outputs[0],mix.inputs[2])
        link(mix.outputs[0],out.inputs['Surface'])
    if shader==36:
        if role==9:
            setv('Metallic',.18);setv('Roughness',.56)
        else:
            setv('Coat Weight',.71);setv('Coat Roughness',.081)
            coord=node('ShaderNodeTexCoord',-772,222)
            ridge=node('ShaderNodeTexWave',-553,222)
            ridge.wave_type='BANDS';ridge.bands_direction='X'
            ridge.inputs['Scale'].default_value={0:11.2,1:3.3,2:3.3,3:3.8,5:14.3,6:7.8}.get(role,5.9)
            ridge.inputs['Distortion'].default_value=0
            ridge.inputs['Detail'].default_value=0
            link(coord.outputs['UV'],ridge.inputs['Vector'])
            bump=node('ShaderNodeBump',-91,36)
            bump.inputs['Distance'].default_value=.001
            bump.inputs['Strength'].default_value=.31
            link(ridge.outputs['Fac'],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
            if role in (0,4,6):
                emission={0:0xea1205,4:0xd68131,6:0xffe6c6}[role]
                setv('Emission Color',rgb(emission))
                gain=node('ShaderNodeMath',-176,-168)
                gain.operation='MULTIPLY_ADD'
                gain.inputs[1].default_value={0:.29,4:.12,6:2.9}[role]
                gain.inputs[2].default_value={0:.17,4:.04,6:1.55}[role]
                link(ridge.outputs['Fac'],gain.inputs[0]);link(gain.outputs[0],bs.inputs['Emission Strength'])
    return mat

