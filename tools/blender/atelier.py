"""TITAN • studio geometry for Blender 5.3.1. All dimensions in metres.

Design and material names use the game axes, X right, Y up, Z towards the
viewer. The native glTF exporter performs the inverse axis change on export.
An object is a rigid moving part, a material name records its shader family.
"""
import bpy
import bmesh
import math
from math import cos, sin, tau, pi
from mathutils import Vector, Matrix
from pathlib import Path
from collections import defaultdict

ROOT=Path(__file__).resolve().parents[2]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.unit_settings.length_unit='METERS'
    surfaces.clear()

def vec(v):
    x,y,z=v
    return Vector((x,-z,y))

def linear(s):
    f=s/255.0
    return f/12.92 if f<=.04045 else ((f+.055)/1.055)**2.4

def paint(code):
    return int(code.lstrip('#'),16) if isinstance(code,str) else code

surfaces={}
def finish(color,shader=0):
    color=paint(color)
    name=f'T{shader:02d}-{color:06x}'
    if name not in surfaces:
        m=bpy.data.materials.new(name)
        m.diffuse_color=tuple(linear(color>>k&255) for k in (16,8,0))+(1,)
        m.metallic={1:.45,2:.83,3:.22,13:.19}.get(shader,0)
        m.roughness={1:.21,2:.27,3:.13,10:.92,11:.78,13:.24}.get(shader,.55)
        if not m.node_tree:m.use_nodes=True
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            bsdf.inputs['Base Color'].default_value=m.diffuse_color
            bsdf.inputs['Metallic'].default_value=m.metallic
            bsdf.inputs['Roughness'].default_value=m.roughness
            if shader==4:
                bsdf.inputs['Emission Color'].default_value=m.diffuse_color
                bsdf.inputs['Emission Strength'].default_value=1.1
        surfaces[name]=m
    return surfaces[name]

def clean_mesh(mesh,angle=.91):
    mesh.validate()
    for f in mesh.polygons:
        f.use_smooth=True
    mesh.update()
    mesh.set_sharp_from_angle(angle=angle)

class Part:
    def __init__(self,name):
        self.name=name
        self.mesh=bmesh.new()
        self.mats=[]
    def include(self,b,center,color,shader=0,turn=0,axis=(0,0,1),rotation=None):
        mat=finish(color,shader)
        if mat not in self.mats:self.mats.append(mat)
        index=self.mats.index(mat)
        basis=rotation or (Matrix.Rotation(turn,3,vec(axis)) if turn else Matrix.Identity(3))
        offset=vec(center)
        target=self.mesh
        b.verts.index_update()
        vs=[target.verts.new(offset+basis@p.co) for p in b.verts]
        for poly in b.faces:
            face=target.faces.new([vs[v.index] for v in poly.verts])
            face.material_index=index
        b.free()

    def box(self,p,size,color,shader=0,r=.0,segments=3,turn=0,axis=(0,0,1)):
        w,h,d=size
        mesh=bmesh.new()
        bmesh.ops.create_cube(mesh,size=1)
        bmesh.ops.scale(mesh,vec=Vector((w,d,h)),verts=list(mesh.verts))
        if r:
            bmesh.ops.bevel(mesh,geom=list(mesh.edges),offset=min(r,.498*min(size)),
                        segments=segments,affect='EDGES',profile=.5,clamp_overlap=True)
        self.include(mesh,p,color,shader,turn,axis)

    def lathe(self,center,profile,color,shader=0,n=28,axis=(0,0,1),caps=True):
        # Contour entries are (height along axis, radius). Blend chamfers,
        # turned shoulders and fine knurling while keeping a shared topology.
        mesh=bmesh.new()
        rings=[[mesh.verts.new((cos(tau*i/n)*r,sin(tau*i/n)*r,h)) for i in range(n)] for h,r in profile]
        for a,b in zip(rings,rings[1:]):
            for i in range(n):
                j=(i+1)%n
                mesh.faces.new((a[i],a[j],b[j],b[i]))
        if caps:
            mesh.faces.new(list(reversed(rings[0])))
            mesh.faces.new(rings[-1])
        self.include(mesh,center,color,shader,rotation=Vector((0,0,1)).rotation_difference(vec(axis).normalized()).to_matrix())

    def pin(self,p,r,depth,color,shader=0,n=16,axis=(0,0,1),chamfer=0):
        k=depth*.5
        a=min(chamfer,k*.92,r*.92)
        profile=[(-k,r-a),(-k+a,r),(k-a,r),(k,r-a)] if a else [(-k,r),(k,r)]
        self.lathe(p,profile,color,shader,n,axis)

    def line(self,a,b,r,color,shader=0,n=8):
        u=Vector(a);v=Vector(b)
        if (v-u).length<1e-8:return
        self.pin((u+v)*.5,r,(u-v).length,color,shader,n,v-u)

    def pipe(self,pts,r,color,shader=0,n=10):
        # Project the previous ring onto each tangent plane for a clean bend.
        b=bmesh.new()
        points=[vec(p) for p in pts]
        ex=None
        rings=[]
        for i,p in enumerate(points):
            tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
            if ex is None:ex=tangent.orthogonal()
            ex=(ex-tangent.dot(ex)*tangent).normalized()
            ey=tangent.cross(ex).normalized()
            rings.append([b.verts.new(p+r*(cos(tau*k/n)*ex+sin(tau*k/n)*ey)) for k in range(n)])
        for a,c in zip(rings,rings[1:]):
            for i in range(n):
                j=(i+1)%n
                b.faces.new((a[i],a[j],c[j],c[i]))
        b.faces.new(list(reversed(rings[0])))
        b.faces.new(rings[-1])
        self.include(b,(0,0,0),color,shader)

    def text(self,msg,p,height,color,shader=0,depth=.00008,spacing=1.09,turn=0):
        data=bpy.data.curves.new(type='FONT',name='type')
        data.body=msg
        data.align_x='CENTER'
        data.align_y='CENTER'
        data.size=height/.72
        data.resolution_u=3
        data.extrude=depth
        data.space_character=spacing
        obj=bpy.data.objects.new('lettering',data)
        bpy.context.collection.objects.link(obj)
        dg=bpy.context.evaluated_depsgraph_get()
        b=bmesh.new()
        mesh=obj.evaluated_get(dg).to_mesh()
        b.from_mesh(mesh)
        obj.evaluated_get(dg).to_mesh_clear()
        bmesh.ops.remove_doubles(b,verts=list(b.verts),dist=.000002)
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.curves.remove(data)
        rot=Matrix.Rotation(turn,3,vec((0,0,1)))@Matrix.Rotation(pi*.5,3,'X')
        self.include(b,p,color,shader,rotation=rot)

    def commit(self,weighted=True):
        data=bpy.data.meshes.new(self.name)
        for mat in self.mats:data.materials.append(mat)
        self.mesh.normal_update()
        self.mesh.to_mesh(data)
        self.mesh.free()
        clean_mesh(data)
        obj=bpy.data.objects.new(self.name,data)
        bpy.context.collection.objects.link(obj)
        if weighted:
            mod=obj.modifiers.new('Studio • contact normals','WEIGHTED_NORMAL')
            mod.keep_sharp=True
            mod.weight=69
            mod.thresh=.001
        return obj

def export(filename,objects,blend=False,uv=False):
    for ob in bpy.context.selected_objects:ob.select_set(False)
    for obj in objects:obj.select_set(True)
    dest=ROOT/'public'/'models'/filename
    dest.parent.mkdir(exist_ok=True,parents=True)
    if blend:
        f=ROOT/'.cache'/'blender'/dest.with_suffix('.blend').name
        f.parent.mkdir(exist_ok=True,parents=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(f),compress=True)
    bpy.ops.export_scene.gltf(
       filepath=str(dest),export_format='GLB',use_selection=True,
       export_apply=True,export_yup=True,export_materials='EXPORT',
       export_animations=False,export_texcoords=uv,export_normals=True,
       export_vertex_color='ACTIVE',export_cameras=False,export_lights=False,
       export_extras=False,export_skins=False,export_morph=False)
    print(f'TITAN export • {len(objects)} parts • {dest} • {dest.stat().st_size} bytes')

