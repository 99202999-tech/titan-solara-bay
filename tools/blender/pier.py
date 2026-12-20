"""TITAN • South Pier in Blender 5.3.1.

Run with Blender -b --factory-startup --threads 1 --python-exit-code 1
-P tools/blender/pier.py. Both packed GLBs contain only the reusable
parts. The final .blend contains their real-world assembly as linked copies.
The lighting, supporting geometry and preview nodes stay in the workfile.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from atelier import bpy,ROOT,reset,export
from pier_forms import *
from pier_deck import deck_models,WIDTH
from pier_market import market_models,STALLS

COLOURS=('e76622','217aad','cd565d','c86d98','028a83','c97f23')


def preview_surfaces():
    for material in bpy.data.materials:
        if not material.node_tree:continue
        nodes=material.node_tree.nodes
        links=material.node_tree.links
        bsdf=nodes.get('Principled BSDF')
        if not bsdf:continue
        if material.name.startswith(('T32-','T05-')):
            bsdf.inputs['Emission Color'].default_value=material.diffuse_color
            bsdf.inputs['Emission Strength'].default_value=.44 if material.name.startswith('T32-') else .28
        if not material.name.startswith('T51-'):continue
        # The editable workfile uses the same sawn-metre UVs as the game.
        # Long fibres, a satin finish and a subtle surface ripple.
        def node(kind,pos):
            n=nodes.new(kind);n.location=pos
            return n
        uv=node('ShaderNodeTexCoord',(-1130,190))
        scale=node('ShaderNodeVectorMath',(-907,190));scale.operation='MULTIPLY'
        scale.inputs[1].default_value=(.94,28,1)
        links.new(uv.outputs['UV'],scale.inputs[0])
        noise=node('ShaderNodeTexNoise',(-667,175))
        noise.inputs['Scale'].default_value=2.61
        noise.inputs['Detail'].default_value=4.15
        noise.inputs['Roughness'].default_value=.62
        links.new(scale.outputs[0],noise.inputs['Vector'])
        patina=node('ShaderNodeValToRGB',(-406,281))
        rgb=material.diffuse_color[:3]
        for k,weight in enumerate((.39,1.596)):
            key=patina.color_ramp.elements[k]
            key.position=.245+.48*k
            key.color=tuple(v*weight for v in rgb)+(1,)
        links.new(noise.outputs['Fac'],patina.inputs[0])
        links.new(patina.outputs[0],bsdf.inputs['Base Color'])
        bump=node('ShaderNodeBump',(-343,-31))
        bump.inputs['Strength'].default_value=.146
        bump.inputs['Distance'].default_value=.002
        links.new(noise.outputs['Fac'],bump.inputs['Height'])
        links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])


def assembly(objects):
    scene=bpy.context.scene
    bpy.context.preferences.filepaths.save_version=0
    scene.render.engine='CYCLES'
    scene.cycles.samples=36
    scene.render.resolution_x=1920
    scene.render.resolution_y=1080
    scene.render.resolution_percentage=100
    scene['Project']='TITAN   •   Playa Sol, 1989   •   South Pier'
    scene['Datum']='Game location: X -360 / Y 3.15 / Z 861 m. Y up, Z seaward.'
    scene['Edition']='Linked master castings. The display collection is excluded from GLB.'
    def group(name):
        c=bpy.data.collections.new(name)
        scene.collection.children.link(c)
        return c
    library=group('01  •  Masters and distance models')
    deck=group('02  •  Boardwalk')
    edge=group('03  •  Fenders and ladders')
    lights=group('04  •  Festoon lights and overlooks')
    gate=group('05  •  Arrival')
    stores=[group(f'{6+i:02d}  •  {name.title()}') for i,name in enumerate(STALLS)]
    display=group('12  •  Staging, cameras and lights   /   workfile only')
    items={o.name:o for o in objects}
    for obj in objects:
        obj.select_set(False)
        obj['Instance family']=obj.name
        for c in obj.users_collection:c.objects.unlink(obj)
        library.objects.link(obj)
    library.hide_viewport=True;library.hide_render=True
    linked=0
    def link(key,where,p,turn=0,tint=None):
        nonlocal linked
        obj=items[key].copy()
        where.objects.link(obj)
        obj.location=vec(p)
        obj.rotation_euler.z=turn
        if tint:
            for slot in obj.material_slots:
                if slot.material.name.startswith('T12-'):
                    slot.link='OBJECT'
                    slot.material=finish(tint,ACCENT)
        linked+=1
        return obj
    for i in range(26):
        z=-75+i*6
        for j in range(5):
            p=((j-2)*WIDTH,0,z)
            reverse=(i+i%3)%2
            key=str(4-j if reverse else j)
            link('pierTeak'+key,deck,p,reverse*pi)
            link('pierCalk'+key,deck,p,reverse*pi)
        for s in SIDES:link('pierFascia',edge,(s*20,0,z),s*pi*.5)
    for i in range(34):
        link('pierApron',deck,(0,.018,-116.25+i*1.5))
    for s in SIDES:
        yaw=s*pi*.5
        for z in (851.72,872.88,897.48,921.46):
            link('pierFender',edge,(s*20,0,z-861),yaw)
        link('pierSteps',edge,(s*20.03,0,22 if s>0 else -1),yaw)
        for i in range(5):
            link('pierLamps',lights,(s*19.6,0,-58+26*i),pi*.5)
        z=59 if s>0 else 7
        link('pierLookout',lights,(s*19.6,0,z),-yaw,'1b8c90' if s>0 else 'c55350')
        link('pierCompass',lights,(s*16.93,0,z))
        link('pierShell',gate,(s*9.456,5.827,-61.439),pi)
    link('pierGate',gate,(0,0,-61.365),pi)
    for i,name in enumerate(STALLS):
        s=-1 if i<3 else 1
        p=(s*14,0,-60+(i%3)*20)
        yaw=-s*pi*.5
        for k in ('stallCabin','stallJoinery','stallCashier',f'stallSign{i}',f'stallStock{i}'):
            obj=link(k,stores[i],p,yaw,COLOURS[i])
            obj['Shop']=name
        for q in SIDES:
            link(f'stallEave{i}',stores[i],(p[0],0,p[2]+s*q*2.104),yaw+q*pi*.5)
        if i==5:link('stallToken',stores[i],(p[0]-.999,4.197,p[2]),yaw)
    # Display geometry marks the original pier, posts and water level.
    m=Piece('Workshop • pier datum')
    m.box((0,-.296,0),(40,.589,156),WALNUT)
    m.box((0,-.136,-97.5),(5.281,.267,39),CEDAR)
    m.box((0,-3.21,0),(427,.12,427),'237484',GLOSS)
    for s in SIDES:
        x=19.6*s
        m.box((x,-.036,0),(.66,.142,156),OAK)
        for i in range(6):
            z=-71+26*i
            vertical(m,x,z,.024,2.528,.093,IRON,METAL)
            m.lathe((x,2.812,z),[(-.398,.158),(-.249,.272),(.184,.272),(.373,.173)],
                    AQUA,STRIP,10,UP)
        for j in range(14):vertical(m,x,-77.5+155*j/13,-3.6,.299,.297,CEDAR,0,9)
    obj=m.commit()
    for c in obj.users_collection:c.objects.unlink(obj)
    display.objects.link(obj)
    preview_surfaces()
    world=bpy.data.worlds.new('Playa Sol  •  Marine sky')
    scene.world=world
    world.color=(.254,.341,.418)
    for name,p,t,kind,col,strength in [
      ('Gold hour',(-24,43,-88),(1,0,-54),'SUN',(1,.847,.618),2.16),
      ('Marine fill',(3,8,-51),(-14,1.61,-60),'AREA',(.796,.886,1),2839),
      ('The walk',(-4.99,14.265,-75.478),(1,1.706,-71),'AREA',(1,.891,.759),2521)]:
        data=bpy.data.lights.new(name,kind);data.color=col
        data.energy=strength
        if kind=='AREA':data.shape='DISK';data.size=9.7
        obj=bpy.data.objects.new(name,data)
        display.objects.link(obj)
        obj.location=vec(p)
        obj.rotation_euler=(vec(t)-obj.location).to_track_quat('-Z','Y').to_euler()
    for name,p,t,f in [
      ('The market',(3.7,5.97,-79),(-3.17,3.257,-58),22),
      ('Jo   /   Citrus',(-8.98,1.684,-61.65),(-14,2.39,-60),24),
      ('Card and stamp',(-11.374,1.681,-60.087),(-12.988,1.154,-60),39),
      ('Sal   /   Tickets',(8.714,1.86,-17.29),(14,2.341,-20),24),
      ('Overlook',(-10.488,2.133,3.16),(-16.64,2.326,7),27),
      ('Swim ladder',(-24.991,-2.253,-4.712),(-19.817,-1.141,-1.011),32)]:
        camera=bpy.data.cameras.new(name);camera.lens=f
        obj=bpy.data.objects.new(name,camera)
        display.objects.link(obj)
        obj.location=vec(p)
        obj.rotation_euler=(vec(t)-obj.location).to_track_quat('-Z','Y').to_euler()
        if 'Citrus' in name:scene.camera=obj
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.region_3d.view_perspective='CAMERA'
                view.shading.color_type='MATERIAL'
                view.overlay.show_overlays=False
    dest=ROOT/'.cache'/'blender'/'pier.blend'
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
    print(f'ASSEMBLY: {len(objects)} masters, {linked} linked parts, {dest.stat().st_size} bytes')


if __name__=='__main__':
    reset()
    deck=deck_models()
    export('pier.glb',deck,uv=True)
    market=market_models()
    export('market.glb',market,uv=True)
    assembly(deck+market)
