"""TITAN portrait workshop. Run with Blender 5.3.1 in background mode."""
from pathlib import Path
import sys,math,os,argparse,time
import bpy,bmesh
import numpy as np
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from blender_look import palette,lighting,rgb,start
from blender_export import export_head
from blender_verify import verify_performance,accessory_fit
from blender_neck import sculpt as neck_sculpt

CHANNELS=(
 ('blink','01 • Blink','Eyelid closure. A weight of 1 fully covers the cornea.'),
 ('mouth','02 • Voice','Jaw opening. In the game this follows the voice envelope.'),
 ('round','03 • Rounded vowels','Lip rounding for rounded vowels.'),
 ('smile','04 • Smile','Lift both corners with a slight asymmetry.'),
 ('brow','05 • Brow lift','Inner and outer brow elevation.'),
 ('focus','06 • Concentration','Lower and draw the brows inward.'))
from cast_profiles import ACTORS,ROLES as ROLE_NAMES
def coords(a,unit=.001):
    a=np.asarray(a)
    return np.ascontiguousarray(a[..., [0,2,1]]*[-unit,unit,unit],dtype=np.float32)
def f32(a):
    return np.ascontiguousarray(a,dtype=np.float32)
def smooth(a,b,t):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3.-2.*v)
def bell(x):
    return np.exp(-x*x)
def editable(collection,name,mesh,parent):
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    obj.parent=parent
    return obj

def new_collection(scene,name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def attribute(mesh,name,vec):
    values=f32(vec)
    scalar=values.ndim==1
    attr=mesh.attributes.new(name,'FLOAT' if scalar else 'FLOAT_VECTOR','POINT')
    attr.data.foreach_set('value' if scalar else 'vector',values.ravel())

def pose_driver(target,path,rig,prop,index=None):
    f=target.driver_add(path) if index is None else target.driver_add(path,index)
    d=f.driver
    d.type='AVERAGE'
    var=d.variables.new()
    var.name=prop
    var.type='SINGLE_PROP'
    var.targets[0].id_type='OBJECT'
    var.targets[0].id=rig
    var.targets[0].data_path='["'+prop+'"]'

def controls(coll,style):
    obj=editable(coll,'PERFORMANCE • '+ROLE_NAMES[style],None,None)
    obj.empty_display_type='CIRCLE'
    obj.empty_display_size=.083
    obj.show_name=False
    obj['cast_id']=style
    for channel,name,help_text in CHANNELS:
        obj[channel]=0.
        obj.id_properties_ui(channel).update(description=help_text,default=0.,min=0.,max=1.,precision=3)
    for channel,help_text in [('horizontal','Head-local horizontal gaze in radians'),('vertical','Head-local vertical gaze in radians')]:
        obj[channel]=0.
        obj.id_properties_ui(channel).update(description=help_text,default=0.,min=-.29,max=.29,precision=3)
    return obj

def part_table(vertices):
    """Separate the fitting geometry into editable pieces, preserving roots."""
    count=len(vertices)
    material=vertices[:,11].astype(np.int32)
    groups=material.copy()
    groups[(material==1)&(vertices[:,15]<0)]=11
    groups[(material==7)&(vertices[:,0]<0)]=17
    lower=np.linalg.norm(vertices[:,19:22],axis=1)>.01
    groups[(material==3)&lower]=13
    groups[(material==4)&lower]=14
    first=np.flatnonzero(material==8)[0]
    ids=np.flatnonzero((material==2)&(np.arange(count)<first))
    assert len(ids)%5==0
    hairs=ids.reshape(-1,5)
    roots=vertices[hairs[:,0]]
    x,y,z=roots[:,:3].T
    lashes=(np.abs(roots[:,17])>.3)|((y<83)&(y>66)&(np.abs(x)<54)&(z<-73))
    brow=(y>73)&(np.abs(x)<62)&~lashes
    upper=(np.abs(x)<30)&(y>9)&(y<37)&(z<-78)&~lashes
    groups[hairs]=22
    groups[hairs[upper]]=23
    groups[hairs[brow]]=24
    groups[hairs[lashes]]=25
    return groups
PARTS={
    0:('Face • head, lips and neck','skin'),
    1:('Eye • right','eyes'),11:('Eye • left','eyes'),
    2:('Hair • combed strands','hair'),8:('Hair • crown and temples','hair'),
    22:('Groom • beard','groom'),23:('Groom • moustache','groom'),
    24:('Groom • eyebrows','groom'),25:('Groom • eyelashes','groom'),
    3:('Teeth • upper arcade','mouth'),13:('Teeth • lower arcade','mouth'),
    4:('Oral cavity • palate','mouth'),14:('Oral cavity • tongue','mouth'),
    6:('Fitting jersey • omitted from game','studio'),
    7:('Lens • right','optics'),17:('Lens • left','optics')}

def lip_sculpt(p,pose,key,style):
    """A small corrective on the actual Blender shape, preserving its endpoints."""
    x,y,z=p.T
    a=np.abs(x)
    if style=='9':y=y-8.82
    elif style in ACTORS:y=y+10.86-ACTORS[style].lip
    front=smooth(-86,-99,z)
    vermilion=front*bell((y-10.86)/8.27)*smooth(30,18,a)
    upper=smooth(9.75,11.44,y)
    q=pose.copy()
    if key=='mouth':
        # The upper lip rolls out as the jaw drops. Keep the throat stationary.
        q[:,1]+=.626*vermilion*upper
        q[:,2]-=vermilion*(.381+.143*upper)
    elif key=='round':
        q[:,0]-=.032*x*vermilion
        q[:,1]+=(.54-upper)*.957*vermilion
        q[:,2]-=1.04*vermilion*(1.-.28*upper)
    elif key=='smile':
        corner=bell((y-11.)/6.31)*bell((a-24.8)/6.7)*smooth(-75,-92,z)
        q[:,1]+=corner*(.537 if style=='12' else .819)*(.802+.198*np.sign(x))
        q[:,2]+=.40*corner
    elif key=='focus':
        brow=smooth(-63,-94,z)*bell((y-99)/11.5)*bell((a-17)/12.)
        q[:,1]-=.48*brow
    return q

def groom_sculpt(ob,key,src):
    """Comb the sideburn around the pinna and trim the wisps at the nape.

    Perform the edit on the actual Blender rest vertices, then transport the
    custom normals and the ribbon tangent field by the same deformation.
    """
    mesh=ob.data
    original=np.empty((len(mesh.vertices),3),np.float32)
    mesh.vertices.foreach_get('co',original.ravel())
    p=coords(original,1000.)
    def brush(p):
        x,y,z=p.T
        a=np.abs(x)
        if key==22:
            w=smooth(47,64,a)*smooth(9,-9,y)*smooth(-61,-26,z)
            shift=np.column_stack((-np.sign(x)*w,1.52*w,-1.85*w))
        else:
            ear=smooth(61,77,a)*smooth(110,84,y)*smooth(29,57,y)
            w=ear*smooth(-50,-18,z)*smooth(27,-4,z)
            nape=smooth(51,74,z)*smooth(41,16,y)
            gain=1. if key==2 else .384
            shift=gain*np.column_stack((-1.87*np.sign(x)*w,6.94*w+2.42*nape,-10.51*w-2.2*nape))
        return shift,w
    delta,w=brush(p)
    affected=np.flatnonzero(w>.106)
    if len(affected):
        group=ob.vertex_groups.new(name='Comb • '+('jaw' if key==22 else 'ear clearance'))
        group.add(affected.tolist(),1.,'REPLACE')
    q=p+delta
    mesh.vertices.foreach_set('co',coords(q).ravel())
    mesh.update()
    # Jacobian in millimetres. Compute only near the brush footprint.
    region=np.flatnonzero(np.max(np.abs(delta),axis=1)>.0001)
    if len(region):
        sample=p[region]
        D=np.eye(3,dtype=np.float32)
        J=np.stack([(brush(sample+axis*.05)[0]-brush(sample-axis*.05)[0])/.1 for axis in D],axis=2)+D
        assert np.min(np.linalg.det(J))>.28,'Comb folded the hair volume'
        def unit(v):
            return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),.000001)
        src[region,3:6]=unit(np.einsum('ni,nij->nj',src[region,3:6],np.linalg.inv(J)))
        src[region,13:16]=unit(np.einsum('nij,nj->ni',J,src[region,13:16]))
    print('BLENDER_COMB',key,'moved',len(region),'vertices',flush=True)
    return q

def build_piece(style,key,src,faces,rig,collections,materials):
    name,region=PARTS[key]
    kind=int(src[0,11])
    geom=bpy.data.meshes.new(name)
    ob=editable(collections[region],name,geom,rig)
    ob['titan_kind']=kind
    ob['titan_section']=key
    ob['titan_source']=True
    positions=src[:,:3]
    origin=positions.mean(0) if kind==1 else np.zeros(3)
    ob.location=coords(origin)
    points=coords(positions-origin)
    geom.from_pydata(points.tolist(),[],faces.tolist())
    geom.update()
    assert len(geom.vertices)==len(src) and len(geom.polygons)==len(faces)
    if key in (2,8,22):positions=groom_sculpt(ob,key,src)
    if key in (0,2,8,22,23):
        positions=neck_sculpt(style,positions,src,key)
        geom.vertices.foreach_set('co',coords(positions).ravel())
        geom.update()
        if key==0:
            group=ob.vertex_groups.new(name='Throat • blend to body')
            levels=np.rint(src[:,13]*24).astype(int)
            for level in range(1,25):
                ids=np.flatnonzero(levels==level)
                if len(ids):group.add(ids.tolist(),level/24.,'REPLACE')
    geom.polygons.foreach_set('use_smooth',np.ones(len(faces),np.bool_))
    normal=coords(src[:,3:6],1.)
    geom.normals_split_custom_set_from_vertices(normal.tolist())
    attribute(geom,'Rest normal',normal)
    if kind==0:
        uv=geom.uv_layers.new(name='Face atlas')
        loopcoords=src[faces.reshape(-1),6:8].copy()
        loopcoords[:,1]=1.-loopcoords[:,1]
        uv.data.foreach_set('uv',f32(loopcoords).ravel())
        attribute(geom,'Lid normal',coords(src[:,34:37],1.))
        attribute(geom,'Voice normal',coords(src[:,37:40],1.))
        x,y,z=positions.T
        for label,mask in {
            'Orbital rim • left':(x<0)&(np.abs(y-82)<20)&(z<-68),
            'Orbital rim • right':(x>0)&(np.abs(y-82)<20)&(z<-68),
            'Jaw and chin':(y<20)&(z<-34),
            'Lip line':(np.abs(x)<35)&(np.abs(y-(ACTORS[style].lip if style in ACTORS else 19.82 if style=='9' else 11))<14)&(z<-75),
            'Collar seam':(y<-32)&(z>-48)
        }.items():
            vg=ob.vertex_groups.new(name=label)
            vg.add(np.flatnonzero(mask).tolist(),1.,'REPLACE')
    if kind in (0,1,2,3,8):
        attribute(geom,'Face channel',src[:,12:15])
        attribute(geom,'Channel W',src[:,15])
    colors=geom.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    pigment=np.column_stack((np.maximum(src[:,8:11],0.)**2.2,np.ones(len(src))))
    colors.data.foreach_set('color',f32(pigment).ravel())
    geom.materials.append(materials[kind])
    if kind==1:
        ob.rotation_mode='XYZ'
        pose_driver(ob,'rotation_euler',rig,'horizontal',2)
        pose_driver(ob,'rotation_euler',rig,'vertical',0)
    if np.max(np.abs(src[:,16:34]))>.0001:
        rest=ob.shape_key_add(name='Rest',from_mix=False)
        geom.shape_keys.use_relative=True
        for j,(prop,label,_) in enumerate(CHANNELS):
            delta=src[:,16+j*3:19+j*3]
            if np.max(np.abs(delta))<.0001:continue
            shape=ob.shape_key_add(name=label,from_mix=False)
            pose=positions+delta
            if kind==0:pose=lip_sculpt(positions,pose,prop,style)
            shape.data.foreach_set('co',coords(pose-origin).ravel())
            shape.relative_key=rest
            pose_driver(shape,'value',rig,prop)
    geom.update()
    return ob

def load_body(style,stage,rig,collections,materials):
    with (stage/'head.bin').open('rb') as f:
        nv,nt=np.fromfile(f,'<u4',2)
        vertices=np.fromfile(f,'<f4',int(nv)*40).reshape(-1,40)
        tri=np.fromfile(f,'<u4',int(nt)*3).reshape(-1,3)
    groups=part_table(vertices)
    assert np.all(groups[tri]==groups[tri[:,0],None])
    optics={}
    for key in PARTS:
        ids,order=np.unique(tri[groups[tri[:,0]]==key],return_inverse=True)
        if not len(ids):continue
        src=vertices[ids]
        ob=build_piece(style,key,src,order.reshape(-1,3),rig,collections,materials)
        if key in (7,17):
            optics[1 if key==7 else -1]=src[-52:,:3].copy()
    print('Imported',len(PARTS),'sections from',stage,flush=True)
    return optics
def optics_workshop(style,rings,rig,collections):
    """Model the frames in Blender. Every rim is an editable cyclic spline."""
    young=style=='0'
    coll=collections['optics']
    pivot=editable(coll,'Eyewear • fitting control',None,rig)
    pivot.empty_display_type='SPHERE'
    pivot.empty_display_size=.005
    palette={
        'Bridge':(198,150,90) if young else (172,126,82),
        'Rim':(29,55,72) if young else (138,90,54),
        'Brow':(39,70,89) if young else (102,61,41),
        'Wire':(114,136,155) if young else (161,111,63),
        'Cellulose':(20,41,57) if young else (62,35,27),
        'Nose pad':(163,134,99) if young else (184,138,90),
        'Rivet':(201,200,180) if young else (214,176,112)}
    mats={}
    for role,c in palette.items():
        m,t,bs=start('Eyewear • '+role,c,.236 if role!='Cellulose' else .349,.79 if role not in ('Cellulose','Nose pad') else .21)
        bs.inputs['Coat Weight'].default_value=.232
        bs.inputs['Coat Roughness'].default_value=.176
        mats[role]=m
    def brush(ob,role):
        ob['titan_kind']=5
        ob['titan_section']='Optics'
        ob['titan_srgb']=[a/255. for a in palette[role]]
        ob.data.materials.append(mats[role])
        return ob
    def rim(name,points,width,role,weights=None,closed=False,res=4):
        ob=curve_object(coll,pivot,name,points,width,weights,closed,res,1)
        return brush(ob,role)
    def fitting(name,p,r,role,roundness=.214,ball=False):
        geom=bpy.data.meshes.new(name)
        bm=bmesh.new()
        if ball:
            bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=1.)
        else:bmesh.ops.create_cube(bm,size=2.)
        bmesh.ops.scale(bm,vec=Vector((r[0]*.001,r[2]*.001,r[1]*.001)),verts=list(bm.verts))
        if not ball:
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=roundness*.001,segments=3,profile=.5,affect='EDGES',clamp_overlap=True)
        for f in bm.faces:f.smooth=True
        bm.to_mesh(geom)
        bm.free()
        geom.update()
        ob=editable(coll,name,geom,pivot)
        ob.location=coords(p)
        return brush(ob,role)
    for sign,ring in rings.items():
        side='R' if sign==1 else 'L'
        points=ring[::2].copy()
        t=np.arange(len(points))*2*math.pi/len(points)
        width=(1.03 if young else .731)
        weights=.825+.38*(.5+.5*np.sin(t))
        rim(side+' • lens perimeter',points,width,'Rim',weights,True,3)
        accent=ring[1:25:2]+np.array([0,.27,-.78 if young else -.44])
        rim(side+' • enamel upper rim',accent,.646 if young else .451,'Brow',
               np.linspace(.54,1.,len(accent))*(1.-np.linspace(-.9,.9,len(accent))**4))
        # A separate fine wire catches the key above each lens.
        edge=ring[3:24:2]+np.array([0,.397,-1.053 if young else -.73])
        rim(side+' • polished rim wire',edge,.192 if young else .174,'Bridge',.21+.8*np.sin(np.linspace(0,math.pi,len(edge))))
        tip=ring[2]
        hinge=tip+[2.4*sign,.44,.78]
        fitting(side+' • bevelled hinge',hinge,[3.32,1.56,1.35],'Rim',.571)
        for i in (-1,1):
            fitting(side+' • hinge pin '+str(i),hinge+[1.35*i*sign,.06,-1.38],[.514,.505,.297],'Rivet',ball=True)
        post=hinge+[3.18*sign,.007,.32]
        height=post[1]
        arm=np.array([post,[sign*(72.1 if young else 67.16),height+1.89,-86.34],
                      [sign*(76.4 if young else 74.4),93.9 if young else 91.4,-66.63],
                      [sign*79.65,95.83 if young else 94.96,-37.4],
                      [sign*82.41,97.843,-13.7],[sign*83.84,98.15,-3.3],
                      [sign*84.26,96.736,8.35],[sign*84.76,90.415,16.2],
                      [sign*85.02,79.7,23.04],[sign*84.718,70.8,27.56]])
        rim(side+' • bent temple',arm,1.087 if young else .983,'Cellulose',
            [1.32,1.21,1.06,1.036,1.06,1.21,1.51,1.71,1.785,1.5],res=4)
        inlay=arm[:4].copy()
        inlay[:,0]+=sign*.62
        inlay[:,1]+=.31
        rim(side+' • brushed temple inlay',inlay,.616,'Wire',[1.21,1.08,.82,.16],res=4)
        hollow=ring[26]
        pad=[sign*13.09,75.61,-100.92]
        rim(side+' • nose pad stem',[hollow+[0,1.37,0],[sign*13.87,80.113,-107.78],pad],.551,'Bridge',[1.18,.97,1.16])
        ob=fitting(side+' • adjustable pad',pad,[1.15,3.546,2.1],'Nose pad',ball=True)
        ob.rotation_euler[1]=sign*.162
        fitting(side+' • tip',arm[-1],[1.61,1.412,1.59],'Cellulose',ball=True)
    mid=rings[1][26]
    half=mid[0]+.214
    z=mid[2]-.431
    y=mid[1]+4.07
    bridge=[[-half,y,z],[-half*.61,y+2.55,z-1.42],[0,y+3.62,z-1.74],[half*.61,y+2.55,z-1.42],[half,y,z]]
    rim('Saddle bridge',bridge,1.088 if young else .953,'Bridge',[1.16,.94,.885,.94,1.16],res=6)
    if young:
        high=rings[1][18].copy()
        a=high[0]
        rim('Double bridge',[[i*a,high[1]+.391*(1-i*i),high[2]-1.816*(1-i*i)] for i in (-1,-.58,0,.58,1)],
            1.036,'Rim',[1.159,.982,.949,.982,1.159],res=5)
    print('Blender frames',len(coll.objects),'editable components',flush=True)

def curve_object(coll,pivot,name,points,width,weights=None,closed=False,res=4,bevel=1):
    points=np.array(points,dtype=np.float32)
    data=bpy.data.curves.new(name,type='CURVE')
    data.dimensions='3D'
    data.resolution_u=res
    data.render_resolution_u=res
    data.twist_mode='MINIMUM'
    data.bevel_depth=width*.001
    data.bevel_resolution=bevel
    data.use_fill_caps=not closed
    spline=data.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    if weights is None:weights=np.ones(len(points))
    for node,p,radius in zip(spline.bezier_points,coords(points),weights):
        node.co=p
        node.handle_left_type='AUTO'
        node.handle_right_type='AUTO'
        node.radius=max(.012,float(radius))
    spline.use_cyclic_u=closed
    return editable(coll,name,data,pivot)

def hair_workshop(style,rig,collections):
    """Art-direct the part and the forelock with a second layer of real splines."""
    young=style=='0'
    c=collections['locks']
    root=editable(c,'Hair • quiff controls',None,rig)
    root.empty_display_size=.012
    root.empty_display_type='CIRCLE'
    low=(49,31,33) if young else (163,151,143)
    high=(76,54,49) if young else (198,187,172)
    inks=[]
    for tint in (low,high):
        m,t,bs=start('Quiff • '+('light' if tint==high else 'base'),tint,.528)
        bs.inputs['Anisotropic'].default_value=.396
        inks.append(m)
    rng=np.random.default_rng(977+int(style))
    guides=[
      [(-28,151,-94),(-14,174,-103),(12,181,-100),(38,181,-87),(53,161,-70)],
      [(-32,154,-92),(-24,178,-97),(-1,187,-95),(27,194,-75),(38,193,-51)],
      [(-34,154,-91),(-24,184,-90),(-12,199,-68),(6,206,-43),(19,210,-21)],
      [(-36,158,-89),(-49,166,-88),(-64,157,-79),(-74,131,-49),(-79,114,-33)],
      [(16,149,-95),(31,166,-102),(51,170,-83),(67,149,-61),(75,127,-42)]]
    if young:
        guides.append([(-30,163,-91),(-21,163,-104),(-9,155,-111),(-7,139,-111),(-15,126,-106)])
    for index,seed in enumerate(guides):
        for j in range(5):
            p=np.array(seed,dtype=np.float32)
            p+=rng.normal(0,.614,p.shape)
            p[:,0]+=(j-2)*1.13
            p[:,1]+=rng.uniform(-1.73,1.49)
            if young:p[:,1]-=2.2
            color=1 if (index*3+j)%5==0 else 0
            name='Part %02d • strand %02d'%(index+1,j+1)
            ob=curve_object(c,root,name,p,.158 if color else .234,[.23,1,.846,.492,.025],False,4,0)
            ob.data.materials.append(inks[color])
            ob['titan_kind']=2
            ob['titan_section']='Hairstyle'
            ob['titan_srgb']=[k/255. for k in (high if color else low)]
            ob['titan_ao']=.926

def scene_setup(style,stage,target):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    bpy.context.preferences.filepaths.save_version=0
    scene.name='TITAN • '+ROLE_NAMES[style]
    groups={key:new_collection(scene,title) for key,title in [
        ('rig','01   PERFORMANCE'),
        ('skin','02   Head and neck'),
        ('eyes','03   Eyes and gaze'),
        ('mouth','04   Oral anatomy'),
        ('hair','05   Hair and scalp'),
        ('groom','06   Facial hair'),
        ('locks','07   Editable locks'),
        ('optics','08   Accessories' if style in ACTORS or style=='9' else '08   Optical workshop'),
        ('studio','09   Fitting studio')]}
    rig=controls(groups['rig'],style)
    mats=palette(stage,style)
    rings=load_body(style,stage,rig,groups,mats)
    if style=='9':
        from blender_bob import haircut,earrings
        haircut(groups['locks'],rig,mats,curve_object,editable,coords,attribute)
        earrings(groups['optics'],rig,curve_object,editable,coords)
    elif style in ACTORS:
        from blender_styles import style_workshop
        style_workshop(style,rig,groups,mats,curve_object,editable,coords,attribute)
    else:
        optics_workshop(style,rings,rig,groups)
        hair_workshop(style,rig,groups)
    lighting(scene,groups['studio'],style,target)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    viewpoint=scene.camera.rotation_euler.to_quaternion()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.region_3d.view_distance=.409
                view.region_3d.view_location=(0,0,.077)
                view.region_3d.view_rotation=viewpoint
                view.clip_start=.001
                view.clip_end=8.
                view.overlay.show_extras=False
                view.overlay.show_relationship_lines=False
                view.shading.type='SOLID'
                view.shading.color_type='MATERIAL'
            elif area.type=='PROPERTIES':
                area.spaces.active.context='OBJECT'
    manual=bpy.data.texts.new('START HERE • controls')
    manual.write('TITAN    '+ROLE_NAMES[style]+'\n\nSelect PERFORMANCE and open Object Properties > Custom Properties.\n\n'+
      '\n'.join(name+'   '+description for _,name,description in CHANNELS)+
      '\n\nThe controls are shared across the visible face, facial hair and mouth. Adjust the gaze controls in radians. '+
      'Edit the optical curves or locks using their Bézier handles. The face shape keys can be sculpted in Edit Mode. Keep the existing vertex correspondence. '+
      'Both face textures are packed in this scene. Camera, lights and the fitting jersey are not written to the game mesh.\n')
    if any(o.get('follow_curve',False) for o in scene.objects):
        manual.write('\nThe hairstyle is built from editable Guide objects. Change a radius, handle or width and export again to rebuild that lock. Disable follow_curve to keep manual mesh edits.\n')
    bpy.context.view_layer.update()
    return scene,rig

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('style',choices=ROLE_NAMES)
    parser.add_argument('--open',type=Path)
    parser.add_argument('--render',action='store_true')
    parser.add_argument('--preview-size',type=int,default=76)
    parser.add_argument('--samples',type=int,default=4)
    parser.add_argument('--skip-export',action='store_true')
    parser.add_argument('--test-edit',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    style=args.style
    stage=ROOT/'out' if style=='12' else ROOT/'out'/style
    target=ROOT/'studio'/style
    target.mkdir(exist_ok=True,parents=True)
    if args.open:
        path=args.open.resolve()
        assert path.is_relative_to(ROOT/'studio') and path.suffix=='.blend'
        bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
        scene=bpy.context.scene
        rig=next(o for o in scene.objects if o.get('cast_id')==style)
        if any(o.get('follow_curve',False) for o in scene.objects):
            from blender_bob import rebuild
            rebuild(scene,coords,attribute)
    else:
        scene,rig=scene_setup(style,stage,target)
        bpy.ops.wm.save_as_mainfile(filepath=str(target/(ROLE_NAMES[style]+'.blend')),compress=True)
    verify_performance(scene,rig,CHANNELS)
    accessory_fit(scene,rig)
    if args.test_edit and any(o.get('follow_curve',False) for o in scene.objects):
        from blender_verify import verify_curve_edit
        verify_curve_edit(scene,coords,attribute)
    if not args.skip_export:
        export_head(scene,rig,target,CHANNELS)
    if args.render:
        scene.render.resolution_percentage=args.preview_size
        scene.cycles.samples=args.samples
        scene.render.threads_mode='FIXED'
        scene.render.threads=1
        scene.render.filepath=str(target/'portrait.png')
        bpy.ops.render.render(write_still=True)
    print('Studio ready',style,len(scene.objects),'objects',flush=True)
if __name__=='__main__':main()
