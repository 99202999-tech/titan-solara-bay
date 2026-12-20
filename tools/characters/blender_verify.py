"""Verify the stored Blender controllers and shape-key deltas after reopening."""
import bpy,numpy as np
from blender_export import floats
def verify_performance(scene,rig,channels):
    props=[c[0] for c in channels]+['horizontal','vertical']
    previous=[rig[k] for k in props]
    sample=[.814,.518,.143,.286,.36,.25,-.086,.034]
    try:
        for i,k in enumerate(props):
            rig[k]=sample[i]
        rig.update_tag()
        bpy.context.view_layer.update()
        deps=bpy.context.evaluated_depsgraph_get()
        seen=np.zeros(len(channels),np.int32)
        maximum=0.
        eyes=0
        packed=[im.name for im in bpy.data.images if im.packed_file]
        assert len(packed)>=2,packed
        for ob in scene.objects:
            if ob.get('titan_kind')==1:
                eyes+=1
                rot=ob.evaluated_get(deps).rotation_euler
                assert abs(rot[2]-sample[6])<1.e-5 and abs(rot[0]-sample[7])<1.e-5,(ob.name,tuple(rot))
            if not ob.get('titan_source') or ob.data.shape_keys is None:continue
            keys=ob.data.shape_keys.key_blocks
            base=floats(keys[0].data,'co',3)
            reference=base.copy()
            for i,(_,name,_) in enumerate(channels):
                shape=keys.get(name)
                if shape is None:continue
                seen[i]+=1
                reference+=(floats(shape.data,'co',3)-base)*sample[i]
            actual=floats(ob.evaluated_get(deps).data.vertices,'co',3)
            diff=np.max(np.linalg.norm(reference-actual,axis=1))
            maximum=max(maximum,float(diff))
            assert diff<.000021,(ob.name,'residual mm',1000.*diff)
        assert np.all(seen>0) and eyes==2,(seen,eyes)
        print('BLENDER_DRIVER_TEST',rig['cast_id'],'objects by key',seen.tolist(),
              'maximum residual mm',round(maximum*1000.,7),'packed images',packed,flush=True)
    finally:
        for k,value in zip(props,previous):rig[k]=value
        rig.update_tag()
        bpy.context.view_layer.update()
