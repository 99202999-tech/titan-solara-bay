"""Read the edited Blender geometry, preserving the TFC1 attribute contract."""
import bpy,numpy as np,struct,shutil
from pathlib import Path
ROOT=Path(__file__).parent.resolve()
def game(x,scale=1.):
    return x[:,[0,2,1]]*np.array([-scale,scale,scale])
def normalize(x):
    return x/np.maximum(np.linalg.norm(x,axis=1,keepdims=True),1.e-9)
def floats(data,field,dims):
    a=np.empty((len(data),dims),np.float32)
    data.foreach_get(field,a.ravel())
    return a
def read_attr(mesh,name):
    attr=mesh.attributes.get(name)
    if attr is None:raise ValueError('Missing '+name+' on '+mesh.name)
    return floats(attr.data,'value',1) if attr.data_type=='FLOAT' else floats(attr.data,'vector',3)
def read_part(ob,rig,deps,channels):
    kind=int(ob['titan_kind'])
    old=ob.get('titan_source',False)
    ev=ob.evaluated_get(deps)
    mesh=ob.data if old else ev.to_mesh()
    if mesh is None:raise ValueError('Cannot evaluate '+ob.name)
    try:
        mesh.calc_loop_triangles()
        tri=np.empty((len(mesh.loop_triangles),3),dtype=np.int32)
        mesh.loop_triangles.foreach_get('vertices',tri.ravel())
        matrix=np.array(rig.matrix_world.inverted() @ ob.matrix_world)
        R=matrix[:3,:3]
        # Blender may retain a non-basis active edit shape when the artist saves.
        # Always export positions from the rest key for a rigged mesh.
        basis=mesh.shape_keys.key_blocks[0].data if old and mesh.shape_keys else mesh.vertices
        p=floats(basis,'co',3)
        v=np.zeros((len(p),40),np.float32)
        v[:,:3]=game(p@R.T+matrix[:3,3],1000.)
        v[:,11]=kind
        if old:
            normals=read_attr(mesh,'Rest normal')
            tint=floats(mesh.color_attributes['Pigment'].data,'color',4)[:,:3]
            v[:,8:11]=np.maximum(tint,0.)**(1/2.2)
            if kind in (0,1,2,3,8):
                v[:,12:15]=read_attr(mesh,'Face channel')
                v[:,15]=read_attr(mesh,'Channel W').ravel()
            if kind==0:
                uvs=floats(mesh.uv_layers['Face atlas'].data,'uv',2)
                loopIndex=np.empty(len(mesh.loops),dtype=np.int32)
                mesh.loops.foreach_get('vertex_index',loopIndex)
                uvs[:,1]=1-uvs[:,1]
                v[loopIndex,6:8]=uvs
                if np.max(np.abs(v[loopIndex,6:8]-uvs))>.001:
                    raise ValueError('A UV seam was introduced without splitting its vertices on '+ob.name)
                v[:,34:37]=game(read_attr(mesh,'Lid normal')@R.T)
                v[:,37:40]=game(read_attr(mesh,'Voice normal')@R.T)
            keys=mesh.shape_keys
            if keys is not None:
                rest=floats(keys.key_blocks[0].data,'co',3)
                for i,(_,label,_) in enumerate(channels):
                    key=keys.key_blocks.get(label)
                    if key is not None:
                        moved=floats(key.data,'co',3)
                        v[:,16+3*i:19+3*i]=game((moved-rest)@R.T,1000.)
        else:
            normals=floats(mesh.vertices,'normal',3)
            v[:,8:11]=ob.get('titan_srgb',[1.,1.,1.])
            if kind==9:
                # The fourth channel is an artist-controlled fabric mask.
                # Unlinked Principled sliders remain editable in the studio.
                surface=list(ob.get('titan_surface',[0.,0.,0.,0.]))
                mat=ob.active_material
                if mat and mat.node_tree and 'titan_surface' in ob:
                    bs=mat.node_tree.nodes.get('Principled BSDF')
                    if bs:
                        for k,name in enumerate(('Roughness','Metallic','Coat Weight')):
                            if not bs.inputs[name].is_linked:
                                surface[k]=float(bs.inputs[name].default_value)
                        if not bs.inputs['Base Color'].is_linked:
                            c=list(bs.inputs['Base Color'].default_value)[:3]
                            v[:,8:11]=np.clip(c,0.,1.)**(1/2.2)
                v[:,12:16]=np.clip(surface,0.,1.)
            if kind==2:
                # The light streak follows the nearest edited spline segment.
                path=ob.data.splines[0].bezier_points
                pts=np.array([p.co for p in path])
                center=(pts[1:]+pts[:-1])*.5
                direction=normalize(pts[1:]-pts[:-1])
                ids=np.argmin(np.sum((p[:,None,:]-center[None,:,:])**2,axis=2),axis=1)
                v[:,12]=ob.get('titan_ao',.85)
                v[:,13:16]=game(normalize(direction[ids]@R.T))
        n=normalize(normals@np.linalg.inv(R))
        v[:,3:6]=game(n)
        if np.linalg.det(R)<0:tri=tri[:,::-1]
        q=v[tri,:3]
        full=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)>1.e-10
        tri=tri[full]
        assert np.all(np.isfinite(v)) and len(tri)>0,ob.name
        return v,tri.astype(np.uint32)
    finally:
        if not old:ev.to_mesh_clear()
def export_head(scene,rig,target,channels):
    previous={k:rig[k] for k in [*(c[0] for c in channels),'horizontal','vertical']}
    try:
        for k in previous:rig[k]=0.
        rig.update_tag()
        bpy.context.view_layer.update()
        deps=bpy.context.evaluated_depsgraph_get()
        selectable=[o for o in scene.objects if 'titan_kind' in o and not o.hide_render]
        ordered=sorted(selectable,key=lambda o:(int(o['titan_kind'])==7,int(o['titan_kind']),o.name))
        output=[];tris=[];base=0
        for ob in ordered:
            values,tri=read_part(ob,rig,deps,channels)
            output.append(values)
            tris.append(tri+base)
            base+=len(values)
        vertices=np.vstack(output).astype('<f4')
        indices=np.vstack(tris).astype('<u4')
        assert len(indices) and indices.max()<len(vertices)
        assert np.all(np.isfinite(vertices))
        if np.max(np.abs(vertices[vertices[:,11]!=6,:3]))>255.99:
            raise ValueError('Face exceeds the millimetre bounds')
        tmp=target/'head.bin.tmp'
        with tmp.open('wb') as stream:
            stream.write(struct.pack('<II',len(vertices),len(indices)))
            stream.write(vertices.tobytes())
            stream.write(indices.tobytes())
        tmp.replace(target/'head.bin')
        for src in bpy.data.images:
            filename=Path(src.filepath).name
            if filename in ('skin.png','detail.png') and src.packed_file:
                (target/filename).write_bytes(src.packed_file.data)
        print('BLENDER_EXPORT',rig['cast_id'],len(vertices),'vertices',len(indices),'triangles',len(ordered),'objects',flush=True)
    finally:
        for key,value in previous.items():rig[key]=value
        rig.update_tag()
        bpy.context.view_layer.update()
