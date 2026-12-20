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

def verify_curve_edit(scene,coords,attribute):
    """Move one guide in memory and verify the volume and fibres follow it."""
    from blender_bob import rebuild
    guides=[g for g in scene.objects if g.get('follow_curve',False)]
    if not guides:raise ValueError('The scene has no editable hair guide')
    guide=max(guides,key=lambda ob:ob['cut_id'])
    knot=guide.data.splines[0].bezier_points[2]
    base=knot.co.copy()
    children=sorted((child for child in guide.children if child.get('titan_section')=='Bob'),key=lambda ob:ob['titan_kind'])
    assert len(children)==2
    def vertices():
        return [floats(child.data.vertices,'co',3) for child in children]
    def distance(a,b):
        return [round(1000.*float(np.max(np.linalg.norm(x-y,axis=1))),6) for x,y in zip(a,b)]
    before=vertices()
    try:
        knot.co.x+=.00325
        bpy.context.view_layer.update()
        rebuild(scene,coords,attribute)
        displacement=distance(before,vertices())
        assert min(displacement)>.5,displacement
    finally:
        knot.co=base
        bpy.context.view_layer.update()
        rebuild(scene,coords,attribute)
    residual=distance(before,vertices())
    assert max(residual)<.001,residual
    print('BLENDER_CURVE_EDIT',guide.name,'motion mm',displacement,'restored mm',residual,flush=True)

