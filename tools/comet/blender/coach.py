"""Blender object hierarchy and shared mesh construction for the Comet."""
import bpy
import bmesh
import math
import struct
from mathutils import Vector
from materials import material

def vec(v):
    x,y,z=v
    return Vector((x,-z,y))

def game(v):
    return (v[0],v[2],-v[1])

def collection(name,parent):
    coll=bpy.data.collections.new(name)
    parent.children.link(coll)
    return coll

def empty(name,col,at=(0,0,0),parent=None):
    obj=bpy.data.objects.new(name,None)
    col.objects.link(obj)
    obj.location=vec(at)
    obj.empty_display_size=.078
    obj.empty_display_type='PLAIN_AXES'
    obj.hide_render=True
    if parent:obj.parent=parent
    return obj

def bevel(obj,width,segments=2,angle=.66,weight=True):
    mod=obj.modifiers.new('Rolled machining radius','BEVEL')
    mod.width=width;mod.segments=segments;mod.limit_method='ANGLE';mod.angle_limit=angle
    mod.use_clamp_overlap=True;mod.harden_normals=True
    if weight:
        mod=obj.modifiers.new('Area-weighted highlights','WEIGHTED_NORMAL')
        mod.keep_sharp=True
        mod.weight=61
    return obj

def oriented(mesh):
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()

class Car:
    def __init__(self,info):
        self.info=info
        self.scene=bpy.context.scene
        self.root=collection('01 • Comet C12',self.scene.collection)
        self.rig=collection('00 • Hinges and axles',self.root)
        self.car=empty('C12 • 1989',self.rig)
        self.nodes={}
        self.collections={}
        self.objects=[]
        self.preview=[]
        self.origin={}
        wheel=info['wheels']
        for k,name in enumerate(info['parts']):
            coll=collection(f'{k+1:02d} • {name}',self.root)
            self.collections[name]=coll
            follow={'leftGlass':'left','rightGlass':'right','rallyLeft':'left','rallyRight':'right'}.get(name)
            if follow:
                self.nodes[name]=self.nodes[follow]
                self.origin[name]=self.origin[follow]
                continue
            origin=(0,0,0)
            if name in ('left','right'):origin=info[name]['pivot']
            if name=='lamps':origin=info['headPivot']
            if name=='frontRim':origin=wheel[1][:3]
            if name=='rearRim':origin=wheel[3][:3]
            if name=='caliper':
                x,y,z,_,width,_=wheel[1]
                origin=(x+width*.183,y,z)
            self.nodes[name]=empty('Axis • '+name,self.rig,origin,self.car)
            self.origin[name]=vec(origin)
        self.canon={'frontRim','rearRim','caliper'}

    def attach(self,obj,part):
        self.collections[part].objects.link(obj)
        obj.parent=self.nodes[part]
        obj['c12_part']=part
        obj['c12_order']=len(self.objects)
        obj['c12_space']='axle' if part in self.canon else 'body'
        if part not in self.canon:
            obj.location=-self.origin[part]
        if part.startswith('rally') or part=='street':
            obj.hide_render=True
        self.objects.append(obj)
        return obj

    def mesh(self,name,part,points,faces,mat=None,smooth=True,closed=False):
        data=bpy.data.meshes.new(name)
        data.from_pydata([vec(p) for p in points],[],faces)
        data.update()
        if closed:oriented(data)
        if smooth:
            for poly in data.polygons:poly.use_smooth=True
        if mat:data.materials.append(mat)
        return self.attach(bpy.data.objects.new(name,data),part)

    def meshgrid(self,name,part,rows,mat,loop=False,smooth=True):
        w=len(rows[0]);f=[]
        for i in range(len(rows)-1):
            for j in range(w if loop else w-1):
                a=w*i+j;b=w*i+(j+1)%w
                f.append([a,b,b+w,a+w])
        return self.mesh(name,part,[p for row in rows for p in row],f,mat,smooth)

    def tube(self,name,part,path,r,mat,sides=4,loop=False):
        # Blender-native poly curves stay easy to restyle in the project.
        data=bpy.data.curves.new(name,'CURVE')
        data.dimensions='3D';data.bevel_depth=r
        data.bevel_resolution=max(0,(sides-4)//2)
        data.use_fill_caps=not loop
        data.resolution_u=1
        data.materials.append(mat)
        curve=data.splines.new('POLY')
        curve.points.add(len(path)-1)
        for p,q in zip(curve.points,path):p.co=(*vec(q),1)
        curve.use_cyclic_u=loop
        return self.attach(bpy.data.objects.new(name,data),part)

    def import_panels(self,source):
        data=source.read_bytes()
        offset=0
        record=struct.Struct('<fffbbbbBBBBff')
        for piece in self.info['pieces']:
            part,name=piece['part'],piece['name']
            nv,ni=piece['nv'],piece['ni']
            values=list(record.iter_unpack(data[offset:offset+nv*28]))
            offset+=nv*28
            idx=struct.unpack_from(f'<{ni}I',data,offset)
            offset+=ni*4
            points=[row[:3] for row in values]
            positions=[vec(p) for p in points]
            normals=[vec(row[3:6]).normalized() for row in values]
            faces=[]
            i=0
            while i<ni:
                a,b,c=idx[i:i+3];i+=3
                if len({a,b,c})<3:continue
                q=None
                if i+2<ni and idx[i]==a and idx[i+1]==c and idx[i+2] not in (a,b,c):
                    q=idx[i+2]
                n=(positions[b]-positions[a]).cross(positions[c]-positions[a])
                if n.length_squared<1e-16:continue
                if q is not None:
                    nn=(positions[c]-positions[a]).cross(positions[q]-positions[a])
                    if nn.dot(n)>0 and nn.normalized().dot(n.normalized())>.93:
                        facet=[a,b,c,q];i+=3
                    else:facet=[a,b,c]
                else:facet=[a,b,c]
                if n.dot(normals[a]+normals[b]+normals[c])<0:facet.reverse()
                faces.append(facet)
            obj=self.mesh(name,part,points,faces)
            mesh=obj.data
            uv=mesh.uv_layers.new(name='C12 optical mapping')
            ao=mesh.attributes.new('c12_ao','FLOAT','POINT')
            for n,row in enumerate(values):ao.data[n].value=row[6]/127
            slots={}
            for polygon in mesh.polygons:
                row=values[polygon.vertices[0]]
                shader=row[10];color=(row[7]<<16)|(row[8]<<8)|row[9]
                role=int((row[11]+.5)//2) if shader==36 else -1
                key=(color,shader,role)
                if key not in slots:
                    slots[key]=len(slots)
                    mesh.materials.append(material(*key))
                polygon.material_index=slots[key]
                for ln in polygon.loop_indices:
                    uv.data[ln].uv=values[mesh.loops[ln].vertex_index][11:13]
            mesh.normals_split_custom_set_from_vertices(normals)
            # Finish only the prominent shut edges. A blanket subdivision
            # would soften the seals and move the thin glass off its mounts.
            if name in ('Door','Outer shell','Front apron','Rear valance'):
                bevel(obj,.00145,1,.96,False)
            if name.startswith('Mirror '):
                bevel(obj,.0012,1,1.14,False)
        if offset!=len(data):raise RuntimeError('Panel stream length mismatch')

    def complete(self):
        # A Mirror modifier displays the opposite wheels in Blender. Export
        # only one canonical side. Gameplay already mirrors each axle.
        x,y,z,_,width,_=self.info['wheels'][3]
        rear=empty('Axis • rear caliper',self.rig,(x+width*.183,y,z),self.car)
        for obj in self.objects:
            part=obj['c12_part']
            if part not in self.canon:continue
            mirror=obj.modifiers.new('Opposite wheel • studio','MIRROR')
            mirror.mirror_object=self.car
            mirror.use_axis[0]=True
            mirror.use_mirror_merge=False
            if part=='caliper':
                copy=obj.copy()
                copy.name='Rear • '+obj.name
                self.collections[part].objects.link(copy)
                copy.parent=rear
                copy['c12_reference']=True
                self.preview.append(copy)
        self.scene.frame_start=1;self.scene.frame_end=120
        self.scene.render.fps=30
        for key in ('left','right','lamps'):
            node=self.nodes[key];axis=0 if key=='lamps' else 2
            angle=.433 if key=='lamps' else self.info[key]['angle']
            points=([(1,0),(15,0),(25,1),(102,1),(115,0)] if key=='lamps' else
                    [(1,0),(30,0),(53,1),(75,1),(98,0)] if key=='left' else
                    [(1,0),(34,0),(58,1),(70,1),(93,0)])
            for frame,value in points:
                node.rotation_euler[axis]=angle*value
                node.keyframe_insert(data_path='rotation_euler',index=axis,frame=frame)
        for name,f in [('Hero',1),('Lights',25),('Open doors',58),('Closed',120)]:
            self.scene.timeline_markers.new(name,frame=f)
        self.scene.frame_set(1)
        bpy.context.view_layer.update()

