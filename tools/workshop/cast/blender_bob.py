"""Hand-shaped 1989 side part with layered waves, cut in Blender.

Each native guide owns one shaded lock and a collection of finer ribbons.
Changing a control point or its radius edits that group on the next export.
Geometry is never tessellated by the web client.
"""
import math
import bpy,bmesh
import numpy as np
from mathutils import Vector
from blender_look import start
from blender_export import game
from cast_profiles import ACTORS,rgb8

def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),.000001)

def sat(x):
    return np.clip(x,0.,1.)

def smooth(a,b,t):
    v=sat((t-a)/(b-a))
    return v*v*(3.-2.*v)

def trim(points):
    """Clear the turned-up headset behind the nape, preserving loose tips."""
    x,y,z=np.moveaxis(points,-1,0)
    angle=np.degrees(np.arctan2(np.abs(x),z))
    radius=np.hypot(x,z)
    sectors=[0,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180]
    small=np.interp(angle,sectors,[-4.7,-4.7,-5.3,-7.6,-10.3,-12.9,-17.5,-21.6,-22.3,-19.8,-14.5,-10.25,-8.4,-7.35,-7.3,-7.4,-9.6,-18.5])
    large=np.interp(angle,sectors,[7.8,7.9,7.4,6.1,2.7,-2.5,-8.3,-14.1,-18.7,-14.3,-10.3,-5.3,-4.1,-4.2,-4.3,-5.3,-13.7,-17.8])
    floor=small+(large-small)*smooth(87.,101.,radius)
    floor=-23.3+(floor+23.3)*smooth(61.,73.,radius)
    lift=.55*(floor+23.3)*smooth(56.,-9.,y)
    out=points.copy()
    out[...,1]=floor+4.41*np.logaddexp(0.,(y+lift-floor)/4.41)
    return out

def brush_paths():
    # Nominal outline of the cut. The left ear is exposed and tucked behind.
    rng=np.random.default_rng(13397)
    for i,angle in enumerate([54,65,78,92,107,123,140,159,177,194,212,228,244,258]):
        theta=math.radians(angle)
        rear=max(0.,-math.cos(theta))
        behind=smooth(203.,251.,angle)
        bias=math.sin(theta*4.-1.)*3.1
        dx=float(rng.uniform(-3.,3.))
        def p(r,y,d,off=0,shift=0):
            a=theta+math.radians(off)
            return [r*math.sin(a)+shift,y,-d*math.cos(a)]
        y0=float(rng.uniform(-7.,3.))+2.*rear
        tuck=-max(0.,angle-231)*.62
        seed=[
          p(34,181,39,-7,-24),
          p(52,195.2+bias-15.6*behind,57,-4,-15),
          p(82,170+dx-12.1*behind,94,0,-6),
          p(94+dx,128+dx,105+rear*8,2),
          p(101+bias,84+dx,110+rear*11,3.8+tuck*.7),
          p(104+dx,44+bias,113+rear*8,1.9+tuck),
          p(96+bias,13+2*bias+dx,100+rear*7,-2.1+tuck),
          p(62+dx,y0,65,-10.9+tuck)]
        yield 'Lower wave %02d'%(i+1),seed,[.16,.65,.95,1.19,1.19,1.213,1.098,.088],21.4+rear*3.9,11.8+.84*dx,-4.
    # A shorter overcut keeps the silhouette airy and interrupts straight edges.
    for i,angle in enumerate([61,84,108,135,166,200,234,254]):
        theta=math.radians(angle)
        phase=math.cos(theta*3.4)
        behind=smooth(203.,251.,angle)
        tuck=-max(0,angle-227)*.653
        def p(r,y,d,off=0,shift=0):
            a=theta+math.radians(off)
            return [r*math.sin(a)+shift,y,-d*math.cos(a)]
        seed=[
            p(25,184,22,-7,-13),
            p(54,197+3*phase-14.4*behind,55,-7,-12),
            p(86,166-10.4*behind,97,-4,-6),
            p(102,131+3*phase,114,1),
            p(110,89+9*phase,120,7+tuck*.52),
            p(110+phase*2,49,121,8+tuck),
            p(99,16+12*phase,112,3+tuck)]
        yield 'Feather %02d'%(i+1),seed,[.13,.77,1.14,1.05,.94,.71,.036],17.3,6.52,10.6
    waves=[
        ('Roll',[
            [-28,142,-92],[-15,154,-105],[5,158,-111],[30,153,-110],
            [54,141,-96],[73,123,-79],[81,101,-65],[84,71,-54],[81,41,-52],[72,27,-54]],
            [.13,.64,.97,1.,1.16,1.11,.91,.7,.42,.023],17.5,8.5,17.4),
        ('Fringe',[
            [-36,162,-84],[-26,183,-99],[-8,193,-99],[28,192,-91],[61,169,-78],
            [82,141,-63],[94,105,-58],[95,63,-55],[87,23,-59],[66,-5,-58]],
            [.16,.72,1.04,1.13,1.12,1.09,1,.95,.81,.049],18.86,11.23,7.3),
        ('Sweep',[
            [-36,168,-79],[-30,191,-86],[-4,206,-74],[33,204,-68],[66,182,-65],
            [89,146,-57],[102,103,-51],[102,51,-45],[94,20,-42],[82,3,-49]],
            [.11,.72,.95,1.07,1.08,1.06,1.2,1.11,.79,.153],16.2,9.1,14.4),
        ('Crown',[
            [-42,163,-67],[-28,193,-66],[-4,209,-50],[35,206,-39],
            [70,188,-25],[91,150,-23],[100,111,-26],[104,88,-18]],
            [.08,.66,.97,1.,1.13,.93,.84,.024],19.1,9.44,10.8),
        ('Pin',[
            [-30,151,-84],[-51,166,-87],[-65,149,-75],[-76,129,-55],
            [-81,111,-32],[-86,104,-4],[-87,91,23],[-88,63,38],[-85,28,44]],
            [.16,.86,.98,.93,.88,.84,.63,.61,.038],13.8,7.24,8.4),
        ('Tuck',[
            [-31,154,-84],[-49,178,-76],[-63,173,-63],[-81,151,-44],
            [-88,129,-27],[-93,109,2],[-95,83,24],[-95,54,38],[-90,13,44],[-76,-8,39]],
            [.09,.76,.98,.93,.92,.91,.94,.99,.7,.035],17.1,9.15,12.4),
        ('Ridge',[
            [-27,181,-53],[-47,191,-58],[-74,177,-54],[-93,148,-33],[-102,120,-8],
            [-101,96,23],[-96,67,48],[-99,37,56],[-92,14,50]],
            [.16,.61,.97,1.04,1.12,.87,.79,.46,.02],13.95,6.9,12.2),
        ('Wisp',[
            [-34,151,-89],[-48,158,-92],[-63,142,-77],[-72,118,-56],
            [-76,92,-42],[-74,72,-41],[-70,58,-43]],
            [.13,.53,.9,.98,.74,.34,.018],5.8,2.7,7.1),
        ('Breeze',[
            [-32,148,-91],[-26,171,-106],[-4,179,-111],[17,175,-114],
            [39,159,-108],[57,135,-92],[62,122,-81]],
            [.11,.67,.95,.86,.7,.39,.021],11.6,4.8,12.3),
        ('Crosswind',[
            [-37,161,-67],[-41,179,-62],[-62,181,-43],[-82,167,-24],
            [-94,132,5],[-95,100,35],[-88,78,50]],
            [.11,.56,.93,1.04,.89,.53,.026],17.51,7.23,4.8),
        ('Undercut',[
            [-72,91,16],[-75,61,31],[-76,39,43],[-73,25,55],
            [-63,13,51],[-49,9,47],[-42,12,31]],
            [.09,.56,.99,1.14,1.12,.87,.148],21.4,11.86,-31.2),
    ]
    yield from waves


def guide_data(guide):
    spline=guide.data.splines[0]
    knots=spline.bezier_points
    control=np.array([[*k.co,*k.handle_left,*k.handle_right,k.radius,k.tilt] for k in knots],dtype=np.float64)
    if len(control)<2:raise ValueError('Keep two or more points on '+guide.name)
    return control

def evaluate(guide,control):
    # Evaluate Blender's authored handles, including manual radius and tilt.
    from mathutils.geometry import interpolate_bezier
    steps=max(2,min(6,guide.data.resolution_u))
    positions=[];radii=[];tilts=[]
    nominal=steps
    for k,(a,b) in enumerate(zip(control,control[1:])):
        steps=nominal+(2 if k in (0,len(control)-2) else 0)
        p=interpolate_bezier(Vector(a[:3]),Vector(a[6:9]),Vector(b[3:6]),Vector(b[:3]),steps+1)
        positions.extend(tuple(q) for q in p[:-1])
        v=np.arange(steps)/steps
        radii.extend(a[9]*(1-v)+b[9]*v)
        tilts.extend(a[10]*(1-v)+b[10]*v)
    positions.append(control[-1,:3])
    radii.append(control[-1,9])
    tilts.append(control[-1,10])
    return game(np.array(positions),1000.),np.array(radii),np.array(tilts)

def axes(p,twist):
    tangent=unit(np.gradient(p,axis=0))
    radial=unit((p-[0.,106.,0.])/[95.,108.,102.])
    ideal=unit(radial-tangent*np.sum(tangent*radial,axis=1,keepdims=True))
    normals=[]
    previous=ideal[0]
    for normal,t in zip(ideal,tangent):
        parallel=previous-t*np.dot(previous,t)
        parallel/=max(.00001,np.linalg.norm(parallel))
        if np.dot(parallel,normal)<0:normal=-normal
        previous=parallel*.51+normal*.49
        previous/=max(.00001,np.linalg.norm(previous))
        normals.append(previous)
    N=unit(np.array(normals))
    side=unit(np.cross(N,tangent))
    c=np.cos(twist[:,None]);s=np.sin(twist[:,None])
    return unit(side*c+N*s),unit(N*c-side*s),tangent

def volume(guide,control):
    seed=int(guide['cut_id'])
    actor=ACTORS.get(guide.get('hair_style','9'))
    rng=np.random.default_rng(seed+123109)
    p,r,tilt=evaluate(guide,control)
    count=len(p)
    u=np.linspace(0,1,count)
    width=float(guide['width_mm'])
    height=float(guide['depth_mm'])
    tone=float(guide['tone'])
    twist=tilt+.221*np.sin(u*math.pi*1.63+seed*.412)
    side,N,T=axes(p,twist)
    phase=seed*.732
    r=r*(1.+.043*np.sin(phase+u*13.8))
    def pigment(intensity):
        if actor:
            dye=np.array(rgb8(actor.hair),float)
            if actor.cut=='ash':
                dye=dye*(.964+.078*math.sin(1.71*seed))
                if seed in (2,7,14,17,21,24,27,29):dye=dye*.62+np.array((212.,193.,173.))*.38
            return np.clip(intensity[...,None]*dye/136.,0.,254.)
        return np.clip(np.stack((intensity*1.04,intensity*.733-4.,intensity*.475-1.),axis=-1),0.,254.)
    shadow=.52+.36*smooth(0,.29,u)+.082*smooth(.25,.91,u)
    if seed<14:shadow-=.297*smooth(.797,.993,u)
    value=(97.+tone+42.*smooth(.036,.409,u)+18.*smooth(.61,.96,u))
    value*=.889+(.077*np.cos(u*6.37+phase))
    # Smooth core. The tangents, ambient term and pigment travel with the lock.
    sides=11
    angle=np.arange(sides)*2*math.pi/sides
    s=np.sin(angle)[None,:,None];c=np.cos(angle)[None,:,None]
    normal=unit(side[:,None,:]*c*height+N[:,None,:]*s*width)
    outer=p[:,None,:]+r[:,None,None]*(side[:,None,:]*c*width+N[:,None,:]*s*height)
    variation=rng.uniform(-7.,6.5,(1,sides))+4.6*np.cos(5*angle)
    colour=pigment((value[:,None]+variation)*(.818+.163*s[:,:,0]))
    ao=shadow[:,None]*(.854+.116*s[:,:,0])
    ao*=1.-.357*smooth(.19,-.86,s[:,:,0])
    outer=trim(outer)
    tangent=unit(np.gradient(outer,axis=0))
    width_axis=np.roll(outer,-1,axis=1)-np.roll(outer,1,axis=1)
    surface=unit(np.cross(width_axis,tangent))
    m=smooth(57.,11.,outer[:,:,1])[:,:,None]*.73
    normal=unit(normal*(1.-m)+surface*m)
    rows=np.arange(count*sides).reshape(count,sides)
    a=rows[:-1];b=np.roll(a,-1,axis=1)
    faces=np.stack((a,b,b+sides,b+sides,a+sides,a),axis=2).reshape(-1,3)
    body=(outer.reshape(-1,3),normal.reshape(-1,3),colour.reshape(-1,3),
          ao.reshape(-1),tangent.reshape(-1,3),faces)
    # A mix of overlapping broad flats, narrow glints and a few fine flyaways.
    lines=40 if width>=13 else 25
    if actor and actor.cut in ('fade','part','tail'):lines=25 if width>=13 else 16
    rand=rng.uniform(size=(11,lines,1))
    freq=(rand[0]-.5)*.51
    theta=(rand[1]*1.47-.241)*math.pi+freq*u[None,:]+.107*np.sin(u*6.31+rand[2]*6.24)
    theta+=.154*np.sin(u*8.74+rand[8]*37.1)+.044*np.sin(u*24.1+rand[0]*15.3)
    sin=np.sin(theta)[:,:,None];cos=np.cos(theta)[:,:,None]
    radial=unit(side[None,:,:]*cos*height+N[None,:,:]*sin*width)
    volume=(side[None,:,:]*cos*width+N[None,:,:]*sin*height)*r[None,:,None]
    fly=(rand[3]>.858).astype(float)
    rise=(.21+rand[4]*1.38+fly*(2.15+rand[8]*3.11))*np.sin(.12+math.pi*.866*u)[None,:]
    rise+=.325*np.cos(u*11.31+rand[2]*28.22)
    center=p[None,:,:]+volume+rise[:,:,None]*radial
    flutter=2.2*fly*np.sin(u[None,:]*10.1+rand[5]*5.8)
    center+=flutter[:,:,None]*side[None,:,:]
    ends=smooth(.618,.927,u)[None,:]
    length=(rand[5]*9.15+fly*3.1)*ends
    center[:,:,1]-=length
    center+=ends[:,:,None]*radial*(rand[1][:,:,None]*5.6+2.3*fly[:,:,None])
    center=trim(center)
    tangent=unit(np.gradient(center,axis=1))
    radial=unit(radial-tangent*np.sum(tangent*radial,axis=2,keepdims=True))
    across=unit(np.cross(tangent,radial))
    thickness=(.087+.667*rand[6]**1.48)*(.42+.58*r)*smooth(1.,.712,u)[None,:]
    thickness*=np.where(fly>.5,.294,1.)
    a=center-thickness[:,:,None]*across
    b=center+thickness[:,:,None]*across
    def strip(left,right):
        return np.stack((left,right),axis=2).reshape(lines,count*2,3)[:,:-1].reshape(-1,3)
    points=strip(a,b)
    norms=strip(unit(radial-.167*across),unit(radial+.167*across))
    direction=strip(tangent,tangent)
    light=(value[None,:]+18.+66.*(rand[7]-.5)+24.*(rand[8]>.862))
    light=light*(.922+.092*np.sin(u[None,:]*6.2+rand[9]*6.28))
    tint=pigment(light)
    colour=strip(tint*.984,tint*1.013)
    ao=(shadow[None,:]+.045+.063*(rand[10]-.5))*np.ones((lines,1))
    occ=np.repeat(ao,2,axis=1)[:,:-1].reshape(-1)
    k=count*2-1
    j=np.arange(k-2)
    tri=np.stack((j+j%2,j+1-j%2,j+2),axis=1)
    faces=(np.arange(lines)[:,None,None]*k+tri[None,:,:]).reshape(-1,3)
    return body,(points,norms,colour,np.clip(occ,0.,1.),direction,faces)


def fingerprint(guide,control):
    import hashlib
    values=np.asarray([guide[k] for k in ('cut_id','width_mm','depth_mm','tone')]+[guide.data.resolution_u])
    return hashlib.sha256(np.concatenate([control.ravel(),values]).astype('<f4').tobytes()).hexdigest()

def geometry(name,arrays,coords,attribute):
    p,n,c,ao,tangent,tri=arrays
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(coords(p).tolist(),[],tri.tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(tri),np.bool_))
    normal=coords(n,1.)
    mesh.normals_split_custom_set_from_vertices(normal.tolist())
    attribute(mesh,'Rest normal',normal)
    attribute(mesh,'Face channel',np.column_stack((ao,tangent[:,:2])))
    attribute(mesh,'Channel W',tangent[:,2])
    colors=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    rgba=np.column_stack(((np.clip(c,0.,255.)/255.)**2.2,np.ones(len(c))))
    colors.data.foreach_set('color',np.ascontiguousarray(rgba,dtype=np.float32).ravel())
    return mesh

def rebuild(scene,coords,attribute):
    """Update edited guides without discarding unrelated hand-sculpted locks."""
    changed=0
    for guide in [g for g in scene.objects if g.get('follow_curve',False)]:
        control=guide_data(guide)
        value=fingerprint(guide,control)
        if value==guide.get('cut_version'):continue
        parts=volume(guide,control)
        for obj in guide.children:
            kind=obj.get('titan_kind')
            if kind not in (2,8):continue
            old=obj.data
            name=old.name
            new=geometry(name,parts[int(kind==2)],coords,attribute)
            new.materials.append(old.materials[0])
            obj.data=new
            if old.users==0:bpy.data.meshes.remove(old)
            new.name=name
        guide['cut_version']=value
        changed+=1
    if changed:bpy.context.view_layer.update()
    print('BLENDER_COMBED_GUIDES',changed,flush=True)

def haircut(collection,rig,materials,curve_object,editable,coords,attribute,paths=None,style='9'):
    root=editable(collection,'CUT • '+(ACTORS[style].cut if style in ACTORS else 'asymmetrical bob'),None,rig)
    root.empty_display_size=.008
    root.empty_display_type='CIRCLE'
    guides=[]
    for i,(name,points,weights,width,depth,tone) in enumerate(brush_paths() if paths is None else paths):
        ob=curve_object(collection,root,'Guide • '+name,points,0.,weights,False,3,0)
        ob.display_type='WIRE'
        ob['cut_id']=i
        ob['hair_style']=style
        ob['follow_curve']=True
        for key,value,low,high in [('width_mm',width,1.,35.),('depth_mm',depth,.16,25.),('tone',tone,-50.,61.)]:
            ob[key]=float(value)
            ob.id_properties_ui(key).update(min=low,max=high,precision=2,default=float(value))
        guides.append((ob,name))
    bpy.context.view_layer.update()
    total=0
    for ob,name in guides:
        data=guide_data(ob)
        pieces=volume(ob,data)
        for desc,kind,arrays in [('Crown',8,pieces[0]),('Strands',2,pieces[1])]:
            title=desc+' • '+name
            geom=geometry(title,arrays,coords,attribute)
            obj=editable(collection,title,geom,ob)
            obj['titan_kind']=kind
            obj['titan_source']=True
            obj['titan_section']='Bob'
            geom.materials.append(materials[kind])
            total+=len(geom.vertices)
        ob['cut_version']=fingerprint(ob,data)
    print('BLENDER_HAIRCUT',len(guides),'guides',total,'vertices',flush=True)

def earrings(collection,rig,curve_object,editable,coords,ears=None):
    # A hand-set turquoise stone and a thin gold bezel. Shared by the family.
    parent=editable(collection,'Jewellery • inherited drops',None,rig)
    parent.empty_display_size=.005
    parent.empty_display_type='SPHERE'
    inks={'gold':(205,145,65),'bright':(233,189,103),'turquoise':(55,179,161),'pearl':(239,208,167)}
    materials={}
    for role,c in inks.items():
        metallic=role in ('gold','bright')
        mat,tree,bs=start('Drop • '+role,c,.236 if metallic else .184,.749 if metallic else .218)
        bs.inputs['Coat Weight'].default_value=.445
        bs.inputs['Coat Roughness'].default_value=.116
        materials[role]=mat
    def mark(ob,key):
        ob['titan_kind']=5
        ob['titan_section']='Drop'
        ob['titan_srgb']=[k/255. for k in inks[key]]
        ob.data.materials.append(materials[key])
        return ob
    def oval(name,pos,radii,key,turn):
        mesh=bpy.data.meshes.new(name)
        bm=bmesh.new()
        bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=9,radius=1.)
        bmesh.ops.scale(bm,vec=Vector((.001*radii[0],.001*radii[2],.001*radii[1])),verts=list(bm.verts))
        for face in bm.faces:face.smooth=True
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        ob=editable(collection,name,mesh,parent)
        ob.location=coords(pos)
        ob.rotation_euler[2]=turn
        return mark(ob,key)
    for sign in (-1,1):
        turn=-sign*.614
        side='L' if sign<0 else 'R'
        origin=np.array([sign*87.93,42.71,-11.24])
        lens=np.array([sign*91.28,27.56,-14.17])
        if ears is not None:
            lens+=ears[sign]-origin
            origin=ears[sign]
        forward=np.array([.59*sign,0.,-.81])
        across=np.array([.81,0.,.59*sign])
        oval(side+' • stud',origin,[3.2,3.2,2.4],'gold',turn)
        if ears is not None:
            oval(side+' • post',origin-2.67*forward,[.91,1.08,4.36],'gold',turn)
        oval(side+' • stud face',origin+2.*forward,[2.19,2.34,1.48],'pearl',turn)
        oval(side+' • back',lens,[5.08,7.32,1.83],'gold',turn)
        oval(side+' • turquoise',lens+1.66*forward,[4.27,6.51,1.97],'turquoise',turn)
        chain=[origin,origin+forward*1.94+[0,-4,0],lens+forward+[0,7.2,0]]
        mark(curve_object(collection,parent,side+' • hook',chain,.886,[1.,.73,1.],False,4,0),'gold')
        rim=[lens+1.91*forward+4.63*math.cos(a)*across+[0.,6.91*math.sin(a),0.] for a in np.arange(12)*math.pi/6]
        mark(curve_object(collection,parent,side+' • fine bezel',rim,.427,None,True,3,0),'bright')

