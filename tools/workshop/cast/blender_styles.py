"""TITAN • the cast's workshop, native editable Blender objects in head space.

The scalp supports swept or rolled guides. Every guide has a visible shaded
core and a layer of individual ribbons. Accessories and workwear are built
as separate pieces. Frame coordinates are millimetres, front towards -Z.
"""
import math
import bpy,bmesh
import numpy as np
from mathutils import Vector
from blender_look import start
from blender_bob import brush_paths,haircut,earrings,smooth
from cast_profiles import ACTORS
PI=math.pi
def wave(name,points,width,depth,light=0,weights=None):
    if weights is None:
        u=np.linspace(0.,1.,len(points))
        weights=np.interp(u,[0.,.19,.4,.7,.87,1.],[.16,.83,1.06,1.,.72,.035])
    return name,points,weights,width,depth,light

def feathered(ash=False):
    """Two hand-cut variations on the layered crown, with clean ear reveals."""
    for i,(name,points,w,width,height,tone) in enumerate(brush_paths()):
        if i>=22:break
        q=np.array(points,float)
        x,y,z=q.T
        low=smooth(137.,1.,y)
        back=smooth(-46.,54.,z)
        if ash:
            # Compact below the occipital bone, fan out over the left ear.
            y+=low*(23.+8.62*back+6.*math.cos(i*1.1))
            x*=1.-.094*low
            z*=1.-.123*low
            z+=low*(9.87+9.*smooth(111.,38.,y))*(1.-back)
            z+=7.24*smooth(0.,94.,y)*(1.-back)
            width*=.91
            height*=.883
        else:
            # Mirrored, graduated wedge. Longer front on the wearer's left.
            x*=-1.
            x*=.951+.057*low
            z*=.971
            y+=low*(8.+17.7*back+3.06*math.cos(i*1.42))
            z-=21.5*smooth(113.,21.,y)*(1.-back)*smooth(33.,-82.,x)
            z+=2.*math.sin(1.63*i+.7)*smooth(47.,130.,y)
            width*=.947
            height*=.889
        yield name,q,w,width,height,tone
    if ash:
        yield wave('Silver brow',[
          [-44,144,-86],[-31,165,-102],[-8,173,-108],[14,171,-106],[37,168,-99],
          [64,152,-82],[79,134,-60],[88,119,-26],[88,109,3],[88,91,30]],15.,8.76,24.)
        yield wave('Salt',[
          [-37,161,-77],[-26,183,-99],[2,190,-102],[32,183,-91],[61,166,-80],
          [84,152,-58],[95,128,-23],[100,91,-2],[96,67,15]],17.2,9.37,16.)
        yield wave('Shell',[
          [-45,160,-73],[-31,193,-77],[-4,211,-72],[28,210,-64],
          [69,193,-51],[94,161,-36],[104,132,-12],[101,108,11],[96,72,37]],18.8,11.3,18.)
        yield wave('Crown',[
          [-47,171,-51],[-31,193,-58],[-4,210,-40],[32,206,-23],
          [66,184,-5],[91,150,4],[101,125,23],[104,83,29]],19.,9.,8.)
        yield wave('Bright edge',[
          [-44,151,-86],[-34,152,-95],[-14,155,-102],[8,153,-105],[31,149,-102],
          [49,135,-92],[66,125,-75],[77,103,-51],[79,93,-40]],10.,5.8,26.)
        yield wave('Temple roll',[
          [-37,152,-86],[-54,159,-88],[-71,147,-72],[-78,131,-54],
          [-84,109,-41],[-88,95,-34],[-82,83,-31]],11.,6.2,17.)
        yield wave('Short side',[
          [-39,158,-74],[-55,177,-81],[-71,164,-73],[-87,143,-45],
          [-92,129,-26],[-99,103,7],[-99,78,32],[-94,46,46],[-84,25,48]],16.1,10.1,17.)
        yield wave('Crown ridge',[
          [-39,162,-75],[-49,178,-73],[-65,187,-49],[-87,166,-30],
          [-99,132,-4],[-101,94,23],[-97,68,31]],17.1,9.3,4.)
        yield wave('Silver lining',[
          [-27,171,-59],[-56,191,-51],[-77,178,-38],[-91,143,-26],[-98,113,-3],
          [-99,87,20],[-93,57,38]],12.,6.4,29.)
        yield wave('Behind the ear',[
          [-73,95,11],[-79,76,19],[-86,66,34],[-84,52,47],
          [-71,33,61],[-57,22,55],[-40,15,37]],16.8,11.,-23.)
        yield wave('Temple feather',[
          [46,166,-91],[69,157,-74],[86,137,-54],[97,119,-38],
          [103,97,-22],[100,72,-14],[97,47,-11],[85,32,1]],9.3,4.52,17.)
        yield wave('Turned edge',[
          [66,156,-65],[81,137,-54],[89,111,-46],[93,83,-41],
          [93,55,-36],[88,41,-29],[78,27,-22]],6.8,3.8,6.)
    else:
        yield wave('Swept fringe',[
            [32,148,-83],[16,158,-104],[-1,153,-112],[-25,140,-112],
            [-40,130,-105],[-60,116,-93],[-73,100,-77],[-82,76,-65],
            [-83,37,-68],[-76,8,-74]],15.4,7.23,21.)
        yield wave('Face frame',[
            [28,153,-88],[15,175,-106],[-8,183,-109],[-32,172,-104],
            [-58,150,-90],[-75,124,-72],[-89,89,-64],[-93,57,-60],
            [-92,22,-66],[-81,-6,-72]],17.1,11.4,16.)
        yield wave('High side',[
            [36,165,-76],[34,182,-90],[10,197,-89],[-21,196,-85],
            [-53,179,-79],[-77,151,-63],[-95,118,-46],[-96,72,-48],
            [-99,32,-53],[-87,1,-57]],17.,8.7,16.)
        yield wave('Crown sweep',[
            [41,171,-62],[26,191,-69],[-2,207,-55],[-34,206,-40],
            [-73,183,-36],[-89,153,-33],[-101,114,-22],[-104,68,-19]],18.6,8.66,11.)
        yield wave('Short temple',[
            [33,151,-86],[47,166,-86],[64,154,-76],[77,137,-53],
            [81,111,-32],[85,101,2],[86,85,21],[88,58,34],[86,30,44]],14.1,5.86,8.)
        yield wave('Short crown',[
            [38,152,-75],[51,181,-73],[65,174,-61],[82,151,-42],
            [90,127,-28],[94,109,-4],[97,79,23],[96,55,35],[90,28,44],[75,10,49]],17.1,9.1,12.)
        yield wave('Ridge',[
            [27,181,-54],[52,189,-53],[75,177,-52],[94,145,-31],[101,111,-2],
            [101,94,21],[97,66,48],[99,43,59],[94,25,52]],13.8,6.6,13.)
        yield wave('Pinned temple',[
            [39,151,-85],[53,158,-88],[65,142,-77],[74,118,-56],
            [77,96,-44],[75,74,-41],[71,66,-41]],6.,2.85,9.)
        yield wave('Overbrow strand',[
            [32,146,-91],[17,150,-105],[3,147,-111],[-14,136,-114],
            [-30,122,-111],[-45,115,-104],[-55,110,-94]],6.8,3.8,17.)
        yield wave('Gleam',[
            [37,168,-66],[42,179,-63],[62,181,-41],[82,167,-25],
            [94,132,5],[95,100,35],[88,78,50]],17.5,7.2,13.)
        yield wave('Undercut',[
            [72,91,16],[75,61,31],[76,39,43],[73,25,55],
            [63,22,52],[49,19,47],[42,16,31]],19.,11.,-31.)
        yield wave('Side feather',[
            [-43,176,-89],[-74,149,-81],[-93,118,-66],[-99,91,-63],
            [-100,57,-64],[-99,34,-66],[-88,10,-71],[-78,0,-71]],8.1,4.4,16.)
        yield wave('Face line',[
            [-38,144,-105],[-61,130,-94],[-76,107,-82],[-85,82,-76],
            [-87,54,-75],[-81,29,-78],[-75,13,-75]],6.4,3.69,13.)

class Details:
    """Small artist-editable construction helpers for individual accessories."""
    def __init__(self,group,rig,name,curve_object,editable,coords,fabric=False):
        self.group=group
        self.curve=curve_object
        self.editable=editable
        self.coords=coords
        self.pivot=editable(group,name,None,rig)
        self.pivot.empty_display_type='SPHERE'
        self.pivot.empty_display_size=.006
        self.materials={}
        self.fabric=float(fabric)
    def ink(self,name,rgb,metal=.6,rough=.37,coat=.11,kind=5):
        mat,t,bs=start('Finish • '+name,rgb,rough,metal)
        bs.inputs['Coat Weight'].default_value=coat
        bs.inputs['Coat Roughness'].default_value=rough*.641
        self.materials[name]=(mat,rgb,kind,(rough,metal,coat,self.fabric))
        return name
    def mark(self,ob,key):
        mat,rgb,kind,surface=self.materials[key]
        ob.data.materials.append(mat)
        ob['titan_kind']=kind
        ob['titan_section']=self.pivot.name
        ob['titan_srgb']=[k/255. for k in rgb]
        if kind==9:ob['titan_surface']=list(surface)
        return ob
    def bulb(self,name,center,radii,finish,yaw=0.,pitch=0.):
        mesh=bpy.data.meshes.new(name)
        bm=bmesh.new()
        bmesh.ops.create_uvsphere(bm,u_segments=18,v_segments=12,radius=1.)
        bmesh.ops.scale(bm,vec=Vector((.001*radii[0],.001*radii[2],.001*radii[1])),verts=list(bm.verts))
        for face in bm.faces:face.smooth=True
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        ob=self.editable(self.group,name,mesh,self.pivot)
        ob.location=self.coords(center)
        ob.rotation_euler[2]=yaw
        ob.rotation_euler[0]=pitch
        return self.mark(ob,finish)
    def wire(self,name,points,radius,finish,weights=None,closed=False,res=3,bevel=0):
        ob=self.curve(self.group,self.pivot,name,points,radius,weights,closed,res,bevel)
        return self.mark(ob,finish)
    def mesh(self,name,points,faces,finish):
        # Blender receives quad control cages. Artists can edit any ring and
        # freely change the Catmull-Clark level before exporting the shot.
        obj=bpy.data.meshes.new(name)
        obj.from_pydata(self.coords(points).tolist(),[],faces)
        obj.update()
        obj.polygons.foreach_set('use_smooth',np.ones(len(faces),np.bool_))
        ob=self.editable(self.group,name,obj,self.pivot)
        return self.mark(ob,finish)

def ear_points(collection,coords):
    """Seat the jewellery on the actual ear lobes of this particular mesh."""
    face=next(obj for obj in collection.objects if obj.get('titan_section')==0)
    points=np.empty((len(face.data.vertices),3),np.float32)
    face.data.vertices.foreach_get('co',points.ravel())
    x,y,z=coords(points,1000.).T
    result={}
    for sign in (-1,1):
        area=(x*sign>73.)&(y>37.)&(y<49.)&(z<-2.)&(z>-24.)
        if not area.any():raise ValueError('No ear attachment point')
        # Favour the pinna over the adjacent cheek. The small inset and the
        # back of the post keep the stud in contact in oblique shots.
        score=(x*sign-87.7)**2+(y-42.46)**2*1.52+(z+11.64)**2*1.19
        i=np.argmin(np.where(area,score,np.inf))
        p=np.array([x[i],y[i],z[i]])
        result[sign]=p+np.array([.518*sign,.14,-.673])
    return result

def seat_hairpins(a,groups):
    """Follow the outside of an asymmetric cut at each pin knot."""
    from mathutils.bvhtree import BVHTree
    # Work in the actor's neutral frame and inspect only crown geometry.
    points=[];triangles=[]
    for collection in (groups['hair'],groups['locks']):
        for ob in collection.objects:
            if ob.get('titan_kind')!=8:continue
            mesh=ob.data
            ids=np.empty((len(mesh.vertices),3),np.float32)
            mesh.vertices.foreach_get('co',ids.ravel())
            positions=a.coords(ids,1000.)
            x,y,z=positions.T
            if x.max()<72 or y.max()<102 or z.min()>-16:continue
            faces=np.empty((len(mesh.polygons),3),np.int32)
            mesh.loops.foreach_get('vertex_index',faces.ravel())
            keep=((x>60.)&(y<142.)&(y>84.)&(z<-9.)&(z>-77.))[faces].any(axis=1)
            if not keep.any():continue
            take,mapping=np.unique(faces[keep],return_inverse=True)
            triangles.extend((len(points)+mapping.reshape(-1,3)).tolist())
            points.extend(positions[take].tolist())
    if not triangles:raise ValueError('No hairpin support surface')
    tree=BVHTree.FromPolygons(points,triangles,all_triangles=True)
    def adjust(pos,depth):
        x,y,z=a.coords(pos,1000.)
        hit=tree.ray_cast(Vector((140.,float(y),float(z))),Vector((-1.,0.,0.)),74.)[0]
        if hit is None:return pos
        return a.coords([hit.x+depth,y,z])
    for ob in a.pivot.children:
        if ob.name.startswith('Copper hairpin'):
            for knot in ob.data.splines[0].bezier_points:
                knot.co=adjust(knot.co,.621)
        if ob.name.startswith('Pin • shell'):
            ob.location=adjust(ob.location,1.52)

def studs(a,pearl,ears):
    gold=a.ink('Sand gold',(201,139,61),.81,.222,.31)
    light=a.ink('Gold highlight',(224,178,101),.72,.24,.25)
    pearl_coat=a.ink('Mother of pearl',(218,204,182),.213,.17,.591)
    onyx=a.ink('Black enamel',(41,35,39),.37,.204,.381)
    for s in (-1,1):
        label='L' if s<0 else 'R'
        origin=ears[s]
        step=np.array([.592*s,0.,-.806])
        angle=-s*.58
        a.bulb(label+' • setting',origin,[4.11,4.27,2.7],gold,angle)
        a.bulb(label+' • post',origin-1.6*step,[1.22,1.01,5.3],gold,angle)
        if pearl:
            a.bulb(label+' • pearl',origin+2.7*step,[4.4,4.31,4.46],pearl_coat)
        else:
            a.bulb(label+' • dome',origin+1.66*step,[3.94,4.13,2.33],light,angle)
            a.bulb(label+' • enamel inset',origin+3.61*step,[2.42,2.65,.733],onyx,angle)
            bolt=origin+[1.31*s,6.18,2.77]
            a.bulb(label+' • small post',bolt,[1.91,2.23,1.88],light)
    if pearl:
        for i in [0,1]:
            path=[[82.+i*.93,119.-i*4.8,-60.],[89.+i*.74,116.-i*4.8,-46.],
                  [92.8+i*.38,115.-i*4.8,-33.5],[94.7,116.-i*4.8,-24.]]
            a.wire('Copper hairpin %d'%(i+1),path,1.13,gold if i==0 else light,[.43,1.,1.,.17],res=4,bevel=1)
        a.bulb('Pin • shell',[86.,115.,-53.],[2.12,3.2,4.41],pearl_coat,-.34)

def style_workshop(style,rig,groups,mats,curve,editable,coords,attribute):
    actor=ACTORS[style]
    box=Details(groups['optics'],rig,'ACCESSORY • '+actor.accessory,curve,editable,coords,
                fabric=actor.accessory in ('cap','band'))
    paths=None
    if actor.cut=='layered':
        paths=feathered()
        studs(box,True,ear_points(groups['skin'],coords))
    elif actor.cut=='ash':
        paths=feathered(True)
        earrings(groups['optics'],rig,curve,editable,coords,ear_points(groups['skin'],coords))
    elif actor.cut=='fade':
        paths=coiled()
        studs(box,False,ear_points(groups['skin'],coords))
    elif actor.cut=='part':paths=parted()
    elif actor.cut=='tail':
        paths=tied()
        hairband(box)
    elif actor.accessory=='hardhat':hardhat(box)
    elif actor.accessory=='cap':baseball(box)
    if paths is not None:
        haircut(groups['locks'],rig,mats,curve,editable,coords,attribute,paths,style)
    if actor.cut=='layered':seat_hairpins(box,groups)
    print('BLENDER_CAST',style,actor.name,actor.cut,actor.accessory,flush=True)


def hull(a,name,profiles,finish,width=84,curve=None,cap=True,closed=False):
    """Sweep a sequence of elliptical sections. The cage stays editable."""
    vertices=[]
    for i,(y,rx,rz,offset) in enumerate(profiles):
        for j in range(width):
            angle=2*PI*j/width
            x=rx*math.sin(angle)
            z=offset-rz*math.cos(angle)
            pos=[x,y,z]
            if curve is not None:pos=curve(i,angle,*pos)
            vertices.append(pos)
    faces=[]
    length=len(profiles)
    for i in range(length if closed else length-1):
        next_row=(i+1)%length
        for j in range(width):
            neighbor=(j+1)%width
            faces.append((i*width+j,next_row*width+j,next_row*width+neighbor,i*width+neighbor))
    if cap and not closed:
        faces.append(tuple((length-1)*width+i for i in range(width-1,-1,-1)))
    return a.mesh(name,vertices,faces,finish)

def embroidery(a,shell):
    """Conform a curve to the outer face of the shell in model space."""
    from mathutils.bvhtree import BVHTree
    mesh=shell.data
    bvh=BVHTree.FromPolygons([v.co.copy() for v in mesh.vertices],
        [list(f.vertices) for f in mesh.polygons],all_triangles=False)
    def trace(name,points,radius,finish,**kw):
        centres=[]
        for x,y,z in points:
            origin=Vector(a.coords([x,y,-235.]))
            hit=bvh.ray_cast(origin,Vector((0.,1.,0.)),.24)[0]
            depth=1000.*hit[1]-.486*radius if hit is not None else z
            centres.append([x,y,depth])
        a.wire(name,centres,radius,finish,**kw)
    return trace

def pressed_rib(a,name,path,weights,width,height,finish):
    """A low moulded crest with a flattened top and compound fillets."""
    def unit(v):
        return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),.00001)
    points=np.array(path)
    tangent=unit(np.gradient(points,axis=0))
    outward=(points-[0.,111.,-3.])/[94.,107.,112.]
    across=unit(np.cross(outward,tangent))
    normal=unit(np.cross(tangent,across))
    half=[(.29,1.),(.47,.981),(.58,.924),(.675,.77),(.786,.321),
          (.877,.167),(.995,.096),(1.132,-.099),(1.164,-.626)]
    profile=[(-x,y) for x,y in reversed(half)]+half
    size=len(profile)
    verts=[]
    for j,p in enumerate(points):
        for x,y in profile:
            verts.append(p+(across[j]*x*width+normal[j]*y*height)*weights[j])
    faces=[]
    for j in range(len(points)-1):
        for k in range(size-1):
            i=j*size+k
            faces.append((i,i+size,i+size+1,i+1))
    a.mesh(name,verts,faces,finish)

def hardhat(a):
    amber=a.ink('Ochre ABS',(228,128,22),.0,.38,.28,9)
    light=a.ink('Amber highlight',(238,149,36),.0,.327,.326,9)
    mid=a.ink('Edge',(199,87,11),.009,.44,.173,9)
    black=a.ink('Suspension',(39,43,47),.034,.51,.08,9)
    white=a.ink('Reflector',(232,222,174),.118,.316,.231,9)
    metal=a.ink('Stainless steel',(166,163,151),.838,.273,.13)
    # The lip of the shell flares outside the webbing. The front sits higher
    # to leave clearance for the brim, brow lift and protective glasses.
    def lift(i,angle,x,y,z):
        f=math.cos(angle)
        d=1.-float(smooth(129.,210.,y))
        return [x,y+(6.5*f-1.42*f*f)*d,z]
    crown=[
       (107.5,85.,103.,-3.),(108.,92.,111.,-3.),(111.,95.,112.,-3.),
       (118.,96.,112.,-3.),(130.,95.4,111.7,-3.),(146.,93.1,109.9,-3.),
       (158.,90.,106.,-3.),(172.,84.3,100.,-3.),(184.,77.6,92.,-3.),
       (195.,68.4,81.,-3.),(203.,58.7,69.,-3.),(210.,47.,52.,-3.),
       (215.,35.,38.,-3.),(218.1,23.,25.,-3.),(219.8,11.,12.,-3.),(220.3,3.,3.,-3.)]
    shell=hull(a,'Shell • impact dome',crown,amber,curve=lift)
    emblem=embroidery(a,shell)
    # Broad brim with a rolled edge extends forward beyond the nose.
    def rolled(row,t,x,y,z):
        x,y,z=lift(row,t,x,y,z)
        front=max(0.,math.cos(t))**3.48
        edge=[0.,.31,.91,1.,1.,.945,.84,.29,.04][row]
        return [x+math.sin(2*t)*10.7*front*edge,
                y-(7.4*front+1.91)*edge,
                z-(38.7*front+2.7)*edge]
    brim=[(110.,85.,103.,-3.),(108.5,96.,113.,-3.),(109.,106.,122.,-3.),
          (109.7,108.,124.,-3.),(112.6,108.,124.,-3.),(113.6,106.,123.,-3.),
          (113.6,105.,122.,-3.),(113.3,96.,113.,-3.),(117.,88.,107.,-3.)]
    hull(a,'Brim • rolled edge',brim,light,96,rolled,False,True)
    rim=[rolled(3,q,107.95*math.sin(q),110.4,-3.-124.*math.cos(q))
         for q in np.arange(36)*2*PI/36]
    a.wire('Brim • lower seam',rim,.866,mid,closed=True,res=3)
    hull(a,'Liner • padded sweatband',[(104.,75.,92.,-3.),(103.2,81.,99.,-3.),
         (103.6,84.,102.9,-3.),(105.4,86.,105.2,-3.),(114.,88.,107.,-3.)],
         black,72,lift,False)
    # Shallow longitudinal reinforcing ribs merge into the shell on both
    # sides. Each ridge follows the measured outer dome, not a flat stencil.
    for sign in (-1,0,1):
        def cross(offset,begin,end,step):
            out=[]
            for h,rx,rz,z in crown[begin:end:step]:
                if abs(offset)>=rx:continue
                q=math.asin(offset/rx)
                if step<0:q=PI-q
                x,y,p=lift(0,q,offset,h,z-rz*math.cos(q))
                out.append([x,y,p])
            return out
        x=sign*38.
        front=cross(x,6 if sign==0 else 4,14,1)
        back=cross(x,13,3,-1)
        path=front+[[x,220.3-7.9*abs(sign),-3.]]+back
        weights=np.interp(np.linspace(0,1,len(path)),[0,.13,.5,.89,1.],[.08,.87,1.,.89,.1])
        pressed_rib(a,'Shell • reinforcement '+str(sign),path,weights,
                    12.52 if sign==0 else 7.64,6.21 if sign==0 else 3.92,
                    amber if sign==0 else light)
    # A segmented reflective tape and three vents at either temple.
    for sign in (-1,1):
        label='Port' if sign==-1 else 'Starboard'
        for i in range(3):
            start=math.radians(49.+i*28.)
            end=start+math.radians(24.4)
            points=[]
            for angle in np.linspace(start,end,10):
                for h,r,d in [(126.6,96.27,112.5),(133.,95.9,112.72)]:
                    points.append(lift(0,angle,r*math.sin(angle)*sign,h,-3.-d*math.cos(angle)))
            order=1 if sign==1 else -1
            faces=[tuple([2*j,2*j+1,2*j+3,2*j+2][::order]) for j in range(9)]
            a.mesh(label+' • protective tape '+str(i+1),points,faces,white)
        for i in range(3):
            angle=math.radians(81.+i*10.)
            p=lift(0,angle,92.9*math.sin(angle)*sign,146.,-3.-109.8*math.cos(angle))
            p[0]+=sign*.29
            a.bulb(label+' • recess '+str(i),p,[1.34,3.54,8.35],mid,sign*(angle-PI*.5))
            p[0]+=sign*1.14
            a.bulb(label+' • intake '+str(i),p,[.61,1.97,6.69],black,sign*(angle-PI*.5))
        pos=[95.77*sign,118.,-5.]
        a.bulb(label+' • washer',pos,[2.12,3.91,3.91],mid)
        pos[0]+=sign*1.71
        a.bulb(label+' • rivet',pos,[1.12,2.77,2.77],metal)
    # A two-colour embossed dock symbol (breakwater and rising sun).
    for i in (0,1):
        q=np.linspace(-17.,17.,11)
        path=[[v,132.+4.7*i+1.56*math.sin(.23*v),-115.71+.0052*v*v] for v in q]
        emblem('Harbour • waterline '+str(i+1),path,1.17,black,res=2,bevel=1)
    path=[[8.47*math.cos(q),141.+8.44*math.sin(q),-114.43+.88*math.sin(q)]
          for q in np.linspace(0.,PI,9)]
    emblem('Harbour • sunrise',path,1.59,white,res=3,bevel=1)

def baseball(a):
    navy=a.ink('Salt-washed twill',(39,86,137),0.,.793,.018,9)
    shade=a.ink('Bound edge',(26,60,101),0.,.826,.027,9)
    thread=a.ink('Twill topstitch',(86,128,176),0.,.767,.025,9)
    warm=a.ink('Cream thread',(241,212,163),0.,.707,.023,9)
    sun=a.ink('Orange thread',(226,102,46),0.,.734,.024,9)
    eyelet=a.ink('Eyelet',(95,94,83),.73,.421,.081)
    shell=[(108.,85.,103.,-3.),(108.3,89.,108.,-4.),(110.2,91.,110.,-4.1),
           (118.,91.3,110.8,-4.4),(133.,91.1,110.9,-4.7),(148.,89.,109.9,-5.3),
           (162.,85.2,106.,-6.6),(176.,79.,99.,-8.),(187.,71.,89.,-9.),
           (196.,60.,75.,-9.),(203.,47.,61.,-9.),(207.,35.,47.,-9.),
           (209.5,23.,33.,-9.),(210.8,11.,15.,-9.),(211.4,3.,4.,-9.)]
    def cloth(i,t,x,y,z):
        front=math.cos(t)
        fade=1.-float(smooth(128.,196.,y))
        seam=.5+.5*math.cos(6.*t)
        form=(1.-seam)**.33*1.63
        form*=(1.-float(smooth(178.,210.,y)))
        form+=.422*math.cos(2.34*i+16.*t)*fade
        return [x+form*math.sin(t),y+(11.46*front-1.61*front*front)*fade,z-form*math.cos(t)]
    fabric=hull(a,'Cap • six panels',shell,navy,96,cloth)
    emblem=embroidery(a,fabric)
    hull(a,'Cap • fitted band',[(104.,83.,102.,-4.),(104.7,88.,108.,-4.),
         (111.,90.,109.7,-4.)],shade,84,cloth,False)
    for i in range(6):
        angle=i*PI/3
        for j in (-1,1):
            t=angle+j*.024
            path=[cloth(k,t,(rx+1.17)*math.sin(t),y+.41,z-(rz+1.17)*math.cos(t)) for k,(y,rx,rz,z) in enumerate(shell) if k>=2]
            a.wire('Panel %d • seam %d'%(i+1,j),path,.52,thread,res=2)
        theta=angle+.524
        # Vent eyelet around each of the six panels.
        x,y,z=cloth(8,theta,72.7*math.sin(theta),187.,-9.-90.7*math.cos(theta))
        m=np.array([math.cos(theta),0.,math.sin(theta)])
        n=np.array([math.sin(theta),.73,-math.cos(theta)])
        v=np.cross(n,m);v/=np.linalg.norm(v)
        rim=[np.array([x,y,z])+3.17*(m*math.cos(u)+v*math.sin(u)) for u in np.linspace(0,2*PI,9)[:-1]]
        a.wire('Panel %d • eyelet'%(i+1),rim,.796,eyelet,closed=True,res=2)
    a.bulb('Fabric button',[0.,211.55,-9.],[8.49,4.14,8.49],navy)
    def brim(u,q,h):
        # The bill bends around the face. The hand-rolled tip dips gently.
        # Fold the side corners into the band. The drop vanishes as each
        # corner approaches the temple, leaving a continuous curved hem.
        blend=math.sqrt(max(.0,1.-u*u))
        x=(81.4+3.72*blend-1.26*q)*u
        z=-41.8-(69.1+72.57*q)*blend
        y=119.6-u*u*10.64-(8.71+9.31*u*u-.38*math.cos(5.5*u))*q*blend+h
        return [x,y,z]
    steps=np.sin(np.linspace(-PI*.5,PI*.5,55))
    sections=[(.0,-1.7),(.17,-2.36),(.92,-2.36),(.99,-1.81),(1.,-.74),
        (1.,.74),(.99,1.81),(.92,2.36),(.17,2.36),(.0,1.7)]
    rows=[brim(u,q,h) for q,h in sections for u in steps]
    faces=[]
    count=len(steps)
    for i in range(len(sections)):
        upper=(i+1)%len(sections)
        for j in range(count-1):
            k=i*count+j
            n=upper*count+j
            faces.append((k,k+1,n+1,n))
    faces.append(tuple(k*count for k in range(len(sections))))
    faces.append(tuple(k*count+count-1 for k in reversed(range(len(sections)))))
    a.mesh('Cap • curved peak',rows,faces,navy)
    for i in (0,1,2,3):
        points=[brim(u,.893-i*.083,2.74) for u in np.sin(np.linspace(-1.43,1.43,26))]
        a.wire('Peak • stitching %d'%(i+1),points,.451,thread if i in (0,3) else shade,res=2)
    a.wire('Peak • piping',[brim(u,1.006,0.) for u in steps],1.28,shade,res=2)
    # Custom embroidered pennant. No writing means it reads on both sides.
    def label(p):
        return [[x,y,-118.4+.0048*x*x+.163*(y-139.)] for x,y in p]
    emblem('Pennant • mast',label([[-1.,133.],[-1.,146.],[-1.,162.]]),1.43,warm,bevel=1)
    emblem('Pennant • sail',label([[3.,157.],[8.,150.],[13.,142.],[14.,139.],
            [10.,138.],[4.,138.]]),2.02,sun,bevel=1)
    emblem('Pennant • opposite',label([[-6.,153.],[-12.,146.],[-15.,139.],[-7.,139.]]),1.36,warm,bevel=1)
    emblem('Pennant • hull',label([[-18.,134.],[-9.,131.],[7.,131.],[18.,134.]]),1.77,warm,bevel=1)


def parted():
    """A low pilot's side part. The crown sweeps across both temples."""
    # A compact rolled edge over the forehead with subtle protruding wisps.
    for i in range(7):
        d=i/6.
        row=[
          [-36.-8.*d,144.+33.*d,-89.+38.*d],
          [-27.-9.*d,157.+32.*d,-101.+41.*d],
          [1.-11.*d,164.+40.*d,-105.+55.*d],
          [30.-8.*d,161.+46.*d,-103.+62.*d],
          [59.-2.*d,151.+40.*d,-86.+56.*d],
          [73.+8.*d,144.+22.*d,-62.+48.*d],
          [77.+14.*d,140.-9.*d,-32.+52.2*d],
          [74.+11.*d,131.-21.*d,-6.+44.*d]]
        yield wave('Pompadour %02d'%(i+1),row,8.52+1.77*d,5.88+1.61*d,
                   11.6+7.61*math.cos(i*1.72),[.04,.69,.97,1.07,1.,.89,.59,.044])
    for i in range(5):
        d=i/4.
        row=[
          [-35.,148.+30.*d,-86.+30.*d],
          [-50.+2.*d,160.+19.*d,-87.+30.*d],
          [-63.-3.*d,153.+24.*d,-73.+32.*d],
          [-71.-11.*d,141.+11.*d,-62.+45.*d],
          [-76.-12.*d,127.+16.*d,-41.+49.*d],
          [-78.-8.*d,118.+13.*d,-24.+61.*d],
          [-77.+4.*d,103.-12.*d,14.+56.*d]]
        yield wave('Short side %02d'%(i+1),row,8.63,4.76,6.*math.cos(i*1.14))
    for sign in (-1,1):
        for i in range(3):
            u=i/2.
            row=[
              [sign*(62.+4.*u),146.+19.*u,-60.+28.*u],
              [sign*(75.+4.*u),134.+21.*u,-56.+24.*u],
              [sign*(78.+7.*u),124.+24.*u,-42.+24.*u],
              [sign*(81.+6.*u),111.+21.*u,-25.+18.*u],
              [sign*(84.+1.*u),102.+19.*u,-4.+27.*u],
              [sign*(82.-7.*u),90.+14.*u,24.+22.*u],
              [sign*(76.-9.*u),72.+9.*u,37.+28.*u]]
            yield wave(('L' if sign<0 else 'R')+' • Temple %d'%(i+1),row,6.42,3.8,4.7+u*7.6)
    yield wave('Overhanging strand',[
       [-28,147,-94],[-17,154,-104],[4,156,-109],[19,154,-109],
       [39,150,-101],[59,142,-87],[68,129,-71]],5.06,2.77,17.)

def coiled():
    """Compact curls, deliberately asymmetric, on a cropped graduated undercut.

    The guide bends around an elliptical scalp. Moving or rolling a guide in
    the .blend reshapes a single curl, including its fine outer strands.
    """
    rng=np.random.default_rng(907)
    # Rows march from the first line above the temple to the crown.
    for row,(latitude,number) in enumerate([(31.,14),(48.,11),(65.,8),(81.,4)]):
        for i in range(number):
            theta=2*PI*(i/number)+row*.612
            if row==0:theta+=.113
            q=math.radians(latitude+float(rng.uniform(-2.2,2.2)))
            x=88.*math.cos(q)*math.sin(theta)
            y=102.+103.*math.sin(q)
            z=-11.-103.*math.cos(q)*math.cos(theta)
            normal=np.array([.93*math.cos(q)*math.sin(theta),math.sin(q),-.88*math.cos(q)*math.cos(theta)])
            normal/=np.linalg.norm(normal)
            sweep=np.array([.871,.32,.346])
            sweep-=normal*np.dot(normal,sweep)
            sweep/=np.linalg.norm(sweep)
            across=np.cross(normal,sweep)
            center=np.array([x,y,z])
            # The forelock curls forward. The finer rows are cut shorter.
            leading=max(0.,math.cos(theta))*math.cos(q)
            if row==0:center+=normal*leading*5.58
            length=25.3+leading*13.72+float(rng.uniform(-2.,3.))
            flare=15.3+leading*4.8+float(rng.uniform(-2.,2.))
            arc=(1.87+rng.random()*.391)*PI
            twist=rng.uniform(-PI,PI)
            u=np.linspace(.0,1.,9)
            radius=np.sin(PI*(.02+.947*u))**.61
            rows=[]
            for j,d in enumerate(u):
                lift=flare*radius[j]-4.75+5.73*d
                reach=length*(d-.45)+5.65*math.cos(d*arc+twist)
                bend=10.14*math.sin(1.34*d*arc+twist)+4.41*math.cos(d*PI)
                outward=normal*(lift+5.9*math.sin(.31+d*arc))
                rows.append(center+outward+sweep*reach+across*bend)
            width=11.4+.84*row+rng.uniform(-1.3,1.29)
            depth=8.09+rng.uniform(-.45,2.)
            yield wave('Curl %d.%02d'%(row+1,i+1),rows,width,depth,rng.uniform(6.,33.),
                       [.16,.71,.892,1.,1.16,1.07,.842,.592,.063])
    # Loosened short coils above the brow, curled to one side.
    for i in range(4):
        x=-38.+21.3*i
        row=[
            [x-7.,163.+.144*x,-72.],[x-11.,177.,-86.],[x-3.,183.,-98.],
            [x+12.,176.,-106.],[x+19.,157.,-104.],[x+12.,144.-.217*x,-107.],
            [x+6.,141.-.147*x,-105.],[x+1.,149.-.047*x,-98.]]
        if i==3:
            for j,p in enumerate(row):p[2]+=12.+.31*j
        yield wave('Front coil %d'%(i+1),row,10.8,8.2,29.3-7.*i)

def tied():
    """Directional hair flow into a high ponytail and wind-lifted lengths."""
    rng=np.random.default_rng(63001)
    # Preserve the hairline, with a pulled curve over either ear.
    for s in (-1,1):
        for j in range(5):
            u=j/4.
            row=[
             [s*(62.-51.*u),133.+14.*u,-68.-21.*u],
             [s*(71.-51.*u),145.+20.*u,-59.-29.*u],
             [s*(78.-51.*u),154.+29.*u,-47.-25.*u],
             [s*(82.-45.*u),158.+39.*u,-18.-23.*u],
             [s*(81.-47.*u),159.+42.*u,14.-16.*u],
             [s*(71.-39.*u),163.+34.*u,44.-11.*u],
             [s*(51.-32.*u),168.+19.*u,67.-3.*u],
             [s*(27.-21.*u),170.+11.*u,86.],
             [s*7.,166.,89.]]
            yield wave(('L' if s<0 else 'R')+' • pulled %d'%(j+1),row,8.2,4.62,13.+10.*math.sin(j*.93))
        for j in range(3):
            u=j/2.
            row=[
             [s*(69.+3.*u),85.+16.*u,-38.-8.*u],
             [s*(77.+4.*u),101.+12.*u,-25.-7.*u],
             [s*(84.+1.*u),106.+24.*u,-11.-4.*u],
             [s*(85.-3.*u),119.+24.*u,14.+4.*u],
             [s*(77.-5.*u),131.+24.*u,41.],
             [s*(58.-3.*u),149.+18.*u,67.],
             [s*23.,166.+7.*u,84.],
             [s*4.,167.,91.]]
            yield wave(('L' if s<0 else 'R')+' • side %d'%(j+1),row,8.77,4.42,11.+8.1*math.sin(j))
        yield wave(('L' if s<0 else 'R')+' • loose wisp',[
             [s*65.,133.,-61.],[s*76.,123.,-57.],[s*80.,112.,-49.],
             [s*79.,94.,-43.],[s*75.,78.,-45.],[s*79.,68.,-39.]],4.29,1.97,21.7)
    for i in range(12):
        angle=i*2.*PI/12.
        x,z=math.sin(angle),math.cos(angle)
        d=float(rng.uniform(-4.,11.))
        rows=[
          [4.*x,163.+4.*z,77.],[9.*x,173.+8.5*z,95.],
          [22.*x,186.+22.*z,114.],[31.*x+3.,179.+29.*z,138.],
          [37.*x+11.,152.+17.*z,148.+21.*z],
          [39.*x+19.,124.+11.*z,149.+25.*z],
          [33.*x+21.,96.+13.*z,139.+29.*z],
          [26.*x+17.,69.+11.*z,132.+24.*z],
          [21.*x+19.,46.+7.*z+d,127.+19.*z],
          [16.*x+25.,29.+4.*z+d,124.+13.*z]]
        yield wave('Pony • lock %02d'%(i+1),rows,12.41+rng.uniform(-1.,1.61),8.09+rng.uniform(-1.2,2.41),
                   rng.uniform(8.,31.),[.15,.59,.792,1.,1.13,1.16,1.06,1.,.59,.05])

def hairband(a):
    # A gathered fabric ring oriented along the tail axis.
    teal=a.ink('Seafoam fabric',(41,174,157),0.,.77,.061,9)
    edge=a.ink('Seafoam highlight',(83,201,181),0.,.748,.043,9)
    center=np.array([0.,169.4,87.7])
    left=np.array([1.,0.,0.])
    up=np.array([0.,.836,-.549])
    axis=np.array([0.,.549,.836])
    def point(q,u):
        direction=left*math.cos(q)+up*math.sin(q)
        r=21.5+2.01*math.sin(13.*q)+.711*math.sin(7.*q)
        h=6.9+1.23*math.sin(9.*q+u*2.)
        return center+direction*(r+h*math.cos(u))+axis*(8.01*math.sin(u)+1.62*math.cos(10.*q))
    rows,cols=110,13
    verts=[point(i*2*PI/rows,j*2*PI/cols) for i in range(rows) for j in range(cols)]
    faces=[]
    for i in range(rows):
        for j in range(cols):
            k=(i+1)%rows
            n=(j+1)%cols
            faces.append((i*cols+j,k*cols+j,k*cols+n,i*cols+n))
    a.mesh('Scrunchie • gathers',verts,faces,teal)
    a.wire('Scrunchie • piping',[point(q,.56) for q in np.arange(60)*PI/30.],.713,edge,closed=True,res=2)

