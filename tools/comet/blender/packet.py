"""Evaluate the Blender modifiers and emit native C12-v1 mesh buffers."""
import bpy
import struct
import gzip
import json
import math
from mathutils import Matrix

RECORD=struct.Struct('<fffbbbbBBBBff')
FORMAT=0x01323143

def pack(parts,meshes,folder):
    fields=[FORMAT,len(parts),0,RECORD.size]
    payload=bytearray()
    stats={}
    for name in parts:
        vertices,indices=meshes[name]
        nv,ni=len(vertices),len(indices)
        if nv>65535 or nv<3 or ni<3:raise ValueError((name,nv,ni))
        stats[name]={'vertices':nv,'triangles':ni//3,'bytes':nv*RECORD.size+ni*2}
        fields.extend((nv,ni))
        raw=b''.join(vertices)
        for k in range(RECORD.size):payload.extend(raw[k::RECORD.size])
        previous=0
        delta=bytearray(ni*2)
        for i,k in enumerate(indices):
            d=(k-previous)&0xffff
            delta[i]=d&255;delta[i+ni]=d>>8;previous=k
        payload.extend(delta)
        if len(payload)%4:payload.extend(bytes(4-len(payload)%4))
    fields[2]=len(payload)+len(fields)*4
    src=struct.pack('<%dI'%len(fields),*fields)+payload
    data=gzip.compress(src,compresslevel=9,mtime=0)
    folder.mkdir(parents=True,exist_ok=True)
    (folder/'comet-v1.bin').write_bytes(data)
    return dict(compressed=len(data),decoded=len(src),buffers=len(payload),parts=stats)

def export(car,folder):
    bpy.context.scene.frame_set(1)
    hidden=[]
    for obj in car.objects:
        for mod in obj.modifiers:
            if mod.name.startswith('Opposite wheel'):
                hidden.append(mod);mod.show_viewport=False
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    parts=car.info['parts']
    streams={k:({},[]) for k in parts}
    for obj in car.objects:
        key=obj['c12_part']
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh(preserve_all_data_layers=True,depsgraph=deps)
        mesh.calc_loop_triangles()
        xform=evaluated.matrix_world.copy()
        if key in car.canon:
            xform=car.nodes[key].matrix_world.inverted()@xform
        normal_matrix=xform.to_3x3().inverted().transposed()
        vertices,index=streams[key]
        mats=[(int(m['titan_id']),int(m['titan_color']),int(m['titan_role']))for m in mesh.materials]
        positions=[xform@v.co for v in mesh.vertices]
        uv=mesh.uv_layers.get('C12 optical mapping')
        grades=mesh.attributes.get('c12_ao')
        normals=mesh.corner_normals
        cache={}
        for tri in mesh.loop_triangles:
            if tri.area<=5.2e-9:continue
            kind,col,role=mats[tri.material_index]
            tint=(col>>16,(col>>8)&255,col&255)
            for loop in tri.loops:
                cached=cache.get(loop)
                if cached is not None:
                    index.append(cached);continue
                k=mesh.loops[loop].vertex_index
                x,y,z=positions[k]
                n=normal_matrix@normals[loop].vector
                if n.length_squared<.01:n=normal_matrix@tri.normal
                n.normalize()
                # Points are Z-up in the editor and Y-up in the game.
                shade=grades.data[k].value if grades else 1
                u,v=uv.data[loop].uv if uv else (0.,0.)
                if kind==36:
                    u=min(2*role+1,max(2*role,u));v=min(1.,max(0.,v))
                if not all(map(math.isfinite,(x,y,z,n.x,n.y,n.z,shade,u,v))):
                    raise ValueError('Non-finite vertex in '+obj.name)
                normal=(round(127*n.x),round(127*n.z),-round(127*n.y))
                vert=RECORD.pack(x,z,-y,*normal,round(max(.05,min(1,shade))*127),*tint,kind,u,v)
                pos=vertices.setdefault(vert,len(vertices))
                cache[loop]=pos;index.append(pos)
        evaluated.to_mesh_clear()
    for mod in hidden:mod.show_viewport=True
    bpy.context.view_layer.update()
    return pack(parts,streams,folder)

