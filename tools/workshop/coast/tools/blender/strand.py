"""Objects left by the tide on Playa Sol. Blender 5.3.1, Y-up metres.

Run from the TITAN project tree with --factory-startup -t 1 -b -P
tools/blender/strand.py. The glTF parts share a local contact plane,
with a small concealed skirt below each root. The .blend also contains
a non-exported inspection collection showing one specimen of each type.
"""
from pathlib import Path
import math
import random
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from mathutils import Vector
from atelier import Part, reset, export, finish, vec, pi, tau, sin, cos

DRIFT=(0xc6ac86,51)
GRAIN=(0xab8b67,51)
SAP=(0xe0caa5,51)
CUT=(0x9e7756,51)
HEART=(0x896046,51)
SMOKE=(0x716050,51)
SALT=(0xf5dbc1,13)
PINK=(0xd48069,13)
RUST=(0x9d4f40,13)
APRICOT=(0xe8a97e,13)
NACRE=(0xf8e9d8,13)
INDIGO=(0x3c4656,13)
IVORY=(0xf0dda9,13)
SAND=(0xd2b689,0)
WHEAT=(0xe2c472,31)
HUSK=(0xbc9954,31)
STALK=(0xb6b26d,31)
BLADE=[(0x899048,31),(0xa3ab5c,31),(0x7d8f56,31),(0xceaa5a,31),
       (0xb9b96d,31),(0x919251,31),(0xb6a658,31),(0xa7a069,31)]
GREEN=[(0x698659,0),(0x729856,0),(0x7a9a62,0),(0x91a656,0)]
MAUVE=(0xc64b73,0)
ROSE=(0xeb7999,0)
STAMEN=(0xe9b339,0)
BLADDER=(0xa67831,13)
LEATHER=(0x644e29,13)
KELP=[(0x998539,13),(0x7b6f31,13),(0x6a6127,13),(0x8c5f2d,13)]


def sat(v):
    return min(1,max(0,v))


def fabric(p,sections,coating,closed=True,caps=False):
    """Sweep a strip or a tube with shared normals and individual fibres."""
    rings=[[p.mesh.verts.new(vec(q)) for q in row] for row in sections]
    count=len(rings[0])
    assert len(rings)>1 and all(len(row)==count for row in rings)
    def face(points,i,k):
        colour=coating(i,k) if callable(coating) else coating
        mat=finish(*colour)
        if mat not in p.mats:p.mats.append(mat)
        f=p.mesh.faces.new(points)
        f.material_index=p.mats.index(mat)
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(count if closed else count-1):
            nxt=(j+1)%count
            face((a[j],a[nxt],b[nxt],b[j]),i,j)
    if caps:
        face(list(reversed(rings[0])),0,0)
        face(rings[-1],len(rings)-2,0)


def stepped_ball(p,x,y,z,rx,ry,rz,dye,n=7,a=0):
    c,s=cos(a),sin(a)
    def point(dx,dy,dz):
        return (x+dx*c+dz*s,y+dy,z-dx*s+dz*c)
    rows=[]
    for h,w in ((-.86,.32),(-.21,.96),(.42,.91),(.86,.442)):
        rows.append([point(rx*w*cos(tau*j/n),ry*h,-rz*w*sin(tau*j/n)) for j in range(n)])
    fabric(p,rows,dye,caps=True)


def finish_part(p):
    # The existing flutter material uses the first UV component as wind
    # amplitude. Y=0 therefore stays rooted in both the depth and colour pass.
    obj=p.commit(False)
    mesh=obj.data
    oats=obj.name.startswith('oats')
    wood=obj.name.startswith('drift')
    if oats or wood:
        chart=mesh.uv_layers.new(name='Local metres' if wood else 'Root stiffness')
        for q,loop in zip(chart.data,mesh.loops,strict=True):
            x,ny,h=mesh.vertices[loop.vertex_index].co
            if wood:
                q.uv=(x*1.1+h*.188,1+ny-h*.41)
            else:
                q.uv=(.182*sat(h/.93)**1.39,1)
    tint=mesh.color_attributes.new(name='Salt and contact',type='BYTE_COLOR',domain='POINT')
    span=.51 if oats else .12 if wood else .044
    for v,ch in zip(mesh.vertices,tint.data,strict=True):
        x,ny,h=v.co
        tone=sat((h+.005)/span)
        age=.934+.046*sin(30.9*x+81.4*ny)+.02*sin(145*x-243*ny+36*h)
        shade=(.53+.47*math.sqrt(tone))*age
        ao=.43+.57*sat(tone*1.84)
        ch.color=(shade,shade,shade*.969,ao)
    return obj


def timber(p,knots,n,seed):
    # Build transverse frames around the crooked heartwood. Split ends
    # step down in several irregular, concentric growth rings.
    rng=random.Random(seed)
    axis=Vector((0,1,0))
    bark=[rng.choice([GRAIN,DRIFT,DRIFT,SAP,DRIFT,DRIFT,GRAIN]) for _ in range(n)]
    grooves=[rng.uniform(.72,1.1) for _ in range(n)]
    points=[Vector(q[:3]) for q in knots]
    rows=[]
    for k,(centre,q) in enumerate(zip(points,knots)):
        direction=(points[min(k+1,len(points)-1)]-points[max(0,k-1)]).normalized()
        axis=(axis-direction.dot(axis)*direction).normalized()
        side=direction.cross(axis)
        r=q[3]
        end=k==0 or k==len(knots)-1
        if n>7 and end:
            steps=[(.15,-.039),(.38,-.041),(.44,-.047),(.69,-.02),(.73,-.025),(.88,-.017),(1,0)]
            if k:steps=list(reversed(steps))
        else:
            steps=[(1,0)]
        for width,axial in steps:
            row=[]
            for j in range(n):
                theta=tau*j/n+.146*sin(.81*k)
                weather=grooves[j]+.066*sin(j*4.9+k*.77)
                taper=weather*width
                fracture=.36*cos(j*4.4)*width if end else 0
                radial=axis*(.89*cos(theta))+side*sin(theta)
                v=centre+radial*(r*taper)+direction*(r*(axial+fracture)*(-1 if k else 1))
                row.append(tuple(v))
            rows.append(row)
    def pigment(i,j):
        if n>7:
            ring=min(i,len(rows)-2-i)
            if ring<6:return [HEART,GRAIN,CUT,HEART,CUT,SAP][ring]
        if n>7 and j==4:return SMOKE
        return bark[j]
    fabric(p,rows,pigment,caps=True)


def drift(name,low):
    p=Part(name)
    trunk=[(-.856,.038,-.049,.101),(-.741,.054,-.032,.128),
           (-.54,.063,.029,.121),(-.366,.091,.042,.125),
           (-.251,.108,.018,.116),(-.061,.12,-.017,.099),
           (.143,.096,-.039,.091),(.315,.074,-.028,.085),
           (.481,.051,.023,.074),(.612,.032,.036,.068),
           (.749,.034,.027,.049),(.872,.051,.017,.041)]
    fork=[(-.445,.061,.041,.09),(-.296,.108,.107,.079),
          (-.166,.134,.161,.064),(-.05,.138,.26,.055),
          (.041,.153,.317,.046),(.105,.191,.392,.04),(.129,.213,.447,.031)]
    arm=[(.143,.094,-.046,.058),(.246,.125,-.132,.047),
         (.329,.142,-.175,.044),(.419,.186,-.234,.032),
         (.458,.244,-.289,.025)]
    if low:
        for i,path in enumerate((trunk,fork,arm)):
            timber(p,[path[0],path[len(path)//2],path[-1]],5,i+691)
    else:
        timber(p,trunk,17,691)
        timber(p,fork,11,692)
        timber(p,arm,10,693)
        timber(p,[(.284,.116,-.14,.033),(.37,.121,-.158,.027),(.499,.083,-.151,.016)],7,694)
        timber(p,[(-.687,.084,-.064,.051),(-.732,.16,-.092,.043),
                  (-.733,.196,-.113,.029)],9,695)
        # Fine bark splits lie along the fibres, running out at each end.
        for points,r in [
          ([(-.649,.13,.042),(-.528,.163,.024),(-.383,.19,.038),(-.223,.188,.025)],.006),
          ([(-.604,.113,.087),(-.551,.123,.114),(-.462,.148,.113)],.0045),
          ([(.37,.126,.024),(.473,.103,.057),(.596,.085,.044)],.004)]:
            p.pipe(points,r,*HEART,n=5)
    return finish_part(p)


def local(x,z,a):
    c,s=cos(a),sin(a)
    return lambda u,h,v:(x+u*c+v*s,h,z-u*s+v*c)


def scallop(p,x,z,a,r,low):
    # Raised radial ribs, alternating salmon growth bands, and the two
    # auricles at the hinge of a fan shell, partly buried in the sand.
    at=local(x,z,a)
    n=9 if low else 52
    def shell(u,j):
        angle=-1.145+j*2.29/n
        rib=0 if low else cos((j-.18)*pi*.5)
        width=(.114+.003*math.sin(5.43*j)+.002*math.cos(1.37*j))*r
        along=width*u*(1+rib*.029)
        h=r*(-.006+.033*sin(.18+u*2.84)*(.63+.37*cos(angle*1.82))+.0027*rib*u)
        return at(sin(angle)*along,h,cos(angle)*along-.046*r)
    rows=[[shell(u,j) for j in range(n+1)] for u in ([.05,.53,1] if low else [.025,.19,.38,.55,.72,.825,.858,.952,1])]
    def hue(i,j):
        if low:return APRICOT
        if i==5:return PINK
        if i==7:return SALT
        return (RUST if i<2 else PINK) if (j//4)%4==2 else (SALT if j%4 in [0,3] else APRICOT)
    fabric(p,rows,hue,closed=False)
    if not low:
        for side in (-1,1):
            fabric(p,[[at(side*r*.008,-.006,-r*.058),at(side*r*.044,-.005,-r*.046)],
                      [at(side*r*.007,.013,-r*.024),at(side*r*.041,.0001,-r*.024)]],PINK,closed=False)


def whelk(p,x,z,a,r,low):
    # The whorls narrow along X. Each revolution turns through the
    # preceding suture. A pearly inner return lines the flared opening.
    at=local(x,z,a)
    n=7 if low else 17
    steps=5 if low else 33
    rows=[]
    def shell(t,j,gain=1,flare=0):
        angle=tau*j/n
        groove=t*4.15+angle/tau
        rib=.78+.21*abs(sin(pi*groove))**.35
        lobes=1+.075*cos(7*angle+t*1.52)
        size=.051*(1.025-t)**.81*r*gain*rib*lobes
        dx=(t-.39)*r*.177+flare*r+.009*r*sin(angle)*max(0,1-7*t)
        h=r*(.025-.016*t)+size*.858*cos(angle)
        return at(dx,h,size*sin(angle))
    if not low:
        for width,depth in [(.22,.024),(.74,.017),(.83,-.002),(.98,-.004)]:
            rows.append([shell(0,j,width,depth) for j in range(n)])
    for i in range(steps+1):
        rows.append([shell(i/steps,j) for j in range(n)])
    def pearl(i,j):
        if low:return IVORY
        if i<2:return PINK if i==0 else APRICOT
        if i<=4:return NACRE
        band=(i-4)*4.15/steps+j/n
        if band%1<.154:return PINK
        return SALT if j%5<3 else IVORY
    fabric(p,rows,pearl,caps=True)


def shells(name,curl,low):
    p=Part(name)
    if curl:
        whelk(p,-.026,.018,-.53,1.08,low)
        if not low:scallop(p,.143,-.052,1.35,.64,False)
    else:
        scallop(p,-.03,.024,-.316,1.045,low)
        if not low:
            scallop(p,.173,-.019,1.981,.61,True)
            stepped_ball(p,.059,.009,-.092,.033,.016,.06,INDIGO,9,.78)
    if not low:
        rng=random.Random(614 if curl else 616)
        for k in range(10):
            a=tau*(k+.064*rng.random())/10
            d=rng.uniform(.169,.294)
            x,z=d*cos(a),d*.76*sin(a)
            radius=rng.uniform(.005,.021)
            dye=rng.choice([SALT,SAND,APRICOT,GRAIN,INDIGO,IVORY])
            if dye==GRAIN:dye=SAND
            stepped_ball(p,x,radius*.14,z,radius,.52*radius,.62*radius,dye,n=4,a=a)
    return finish_part(p)


def leaf(p,at,dye,rise,reach,width,fall,twist,low=False,succulent=False):
    sections=[]
    for t in ((0,.58,1) if low else (0,.26,.56,.817,1)):
        z=reach*(.45*t+.55*t*t)
        h=rise*(1-(1-t)**1.92)-fall*t*t-.051*(1-t)**3
        w=width*(.63+.57*sin(pi*t)-.598*t*t)
        x=twist*sin(3.12*t)
        spine=h+w*(.59 if succulent else .31)
        row=[at(x-w,h-w*.16,z),at(x+w,h+w*.16,z)]
        if not low:row.insert(1,at(x,spine,z))
        sections.append(row)
    fabric(p,sections,dye,closed=False)


def tassel(p,x,z,a,h,reach,rng,low):
    at=local(x,z,a)
    def bend(t,side=0):
        return at(side,-.045+(h+.045)*t,(.14*t+.86*t*t)*reach)
    if low:
        rows=[[bend(t,-w),bend(t,w)] for t,w in ((0,.008),(.79,.005),(.9,.026),(1,.006))]
        fabric(p,rows,lambda i,j:STALK if not i else WHEAT,closed=False)
        return
    p.pipe([bend(i/5) for i in range(6)],.0046,*STALK,n=4)
    for i in range(9):
        sign=1 if i%2 else -1
        start=.753+i*.024
        length=rng.uniform(.034,.063)
        width=.016*sin(.38+pi*i/10)
        dr=sign*length*.72
        rows=[]
        for t,w in ((0,.12),(.45,1),(.82,.56),(1,.019)):
            v=start+t*length/h*.68
            u=dr*t
            rows.append([bend(v,u-w*width),bend(v,u+w*width)])
        fabric(p,rows,lambda k,j:WHEAT if k else HUSK,closed=False)


def oats(name,low):
    p=Part(name)
    rng=random.Random(606)
    roots=[(-.213,-.104,.728),(.041,.045,1.05),(.263,-.104,.804)]
    for k,(x,z,size) in enumerate(roots):
        for j in range(15):
            a=2.39996*j+k+rng.random()*.397
            reach=size*rng.uniform(.241,.531)
            rise=size*rng.uniform(.231,.718)
            width=rng.uniform(.009,.026)*size
            droop=rise*rng.uniform(.08,.81)
            sway=rng.uniform(-.041,.051)
            dye=rng.choice(BLADE)
            if low and j%3!=1:continue
            u=x+.048*cos(a)
            v=z-.048*sin(a)
            leaf(p,local(u,v,a),dye,rise,reach,width*(1.56 if low else 1),droop,sway,low)
    for i in range(5):
        h=[.727,.916,.631,.807,.843][i]
        x,z,_=roots[i%3]
        reach=[.311,.282,.235,.195,.228][i]
        if low and i==4:continue
        tassel(p,x,z,-.784+i*.681,h,reach,rng,low)
    return finish_part(p)


def iceplant(name,low):
    # Fleshy shore creeper nestled in a shallow bowl of sand.
    p=Part(name)
    rng=random.Random(971)
    for i,(x,z) in enumerate([(-.194,-.105),(.081,.036),(.236,-.116),(-.082,.139),(-.344,.121)]):
        for j in range(10):
            a=j*2.39996+rng.uniform(-.138,.138)
            length=rng.uniform(.125,.251)
            rise=rng.uniform(.08,.205)
            dye=rng.choice(GREEN)
            if low and j%3:continue
            leaf(p,local(x,z,a),dye,rise,length,.041 if low else .029,
                 rise*.24,.015,low,True)
        if i not in (0,1,3):continue
        h=.148+rng.uniform(.01,.055)
        if low:
            fabric(p,[[(x-.065,h-.021,z-.026),(x+.065,h-.021,z-.026)],
                      [(x-.04,h+.009,z+.036),(x+.04,h+.009,z+.036)]],
                   MAUVE,closed=False)
            continue
        p.line((x,-.026,z),(x,h,z),.006,*GREEN[i],n=5)
        for j in range(16):
            pnt=local(x,z,j*tau/16)
            d=rng.uniform(.044,.067)
            y=h+rng.uniform(.014,.032)
            rows=[]
            for t,w in ((0,.001),(.73,.009),(1,.003)):
                level=h+(y-h)*t*t
                rows.append([pnt(-w,level,d*t),pnt(w,level,d*t)])
            fabric(p,rows,ROSE if j%2 else MAUVE,closed=False)
        stepped_ball(p,x,h+.004,z,.021,.014,.021,STAMEN)
    return finish_part(p)


def seaweed(name,low):
    p=Part(name)
    rng=random.Random(418)
    for j in range(2):
        sx=-.321+j*.113
        sz=-.054+j*.102
        length=.582+j*.071
        def stem(t):
            return (sx+t*length,.005+.008*sin(12*t+j*2.6),sz+.047*sin(4*t+4.4*j))
        if not low:p.pipe([stem(i/11) for i in range(12)],.0078,*LEATHER,n=5)
        for i in range(11):
            a=-(1 if i%2 else -1)*rng.uniform(.32,.865)-.82
            x,h,z=stem(i*.089)
            d=rng.uniform(.122,.196)
            dy=rng.uniform(.021,.055)
            curl=rng.uniform(-.029,.038)
            dye=rng.choice(KELP)
            at=local(x,z,a)
            if low and i%2:continue
            rows=[]
            width=.024 if low else .014
            for t,w in ([(0,.22),(.47,1),(1,.06)] if low else
                        [(0,.2),(.26,.86),(.52,1),(.74,.65),(1,.101)]):
                height=h*(1-t)+dy*sin(t*3.23)-.006
                dx=curl*sin(t*5)
                rows.append([at(dx-width*w,height+.009*t,d*t),
                             at(dx+width*w,height-.008*t,d*t)])
            fabric(p,rows,dye,closed=False)
            if i%3==0 and not low:
                stepped_ball(p,x,h+.009,z,.012,.014,.01,BLADDER,n=5)
    return finish_part(p)


def specimen_scene(pairs):
    """Studio arrangement for opening the .blend. Exported nodes are local."""
    scene=bpy.context.scene
    hero=bpy.data.collections.new('01 • Shore specimens')
    lod=bpy.data.collections.new('02 • Distant silhouettes')
    scene.collection.children.link(hero)
    scene.collection.children.link(lod)
    points=[(-.47,.66),(-.963,-.476),(.281,-.537),(.937,.639),(.883,.224),(.997,-.4)]
    for k,(high,low) in enumerate(pairs):
        for obj,target in [(high,hero),(low,lod)]:
            for old in list(obj.users_collection):old.objects.unlink(obj)
            target.objects.link(obj)
            x,z=points[k]
            obj.location=vec((x,0,z))
    lod.hide_viewport=True
    lod.hide_render=True
    bpy.ops.mesh.primitive_plane_add(size=84,location=(0,0,-.002))
    support=bpy.context.object
    support.name='Inspection sand'
    support.data.materials.append(finish(0xdfc79e))
    cam=bpy.data.cameras.new('Coast inspection')
    body=bpy.data.objects.new('Coast inspection',cam)
    scene.collection.objects.link(body)
    body.location=vec((1.3,2.38,4.21))
    body.rotation_euler=(vec((-.081,.21,0))-body.location).to_track_quat('-Z','Y').to_euler()
    cam.type='ORTHO'
    cam.ortho_scale=3.46
    scene.camera=body
    for name,p,k,energy,colour in [
       ('Late afternoon',(-3,4,2.3),2.3,288,(1,.85,.66)),
       ('Blue bounce',(3.7,2.4,-3.3),3.7,206,(.62,.73,1))]:
        lamp=bpy.data.lights.new(name,'AREA')
        lamp.shape='DISK'
        lamp.size=k
        lamp.energy=energy
        lamp.color=colour
        obj=bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(obj)
        obj.location=vec(p)
        obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Marine haze')
    scene.world.color=(.315,.331,.392)
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=6
    scene.cycles.max_bounces=2
    scene.render.resolution_x=960
    scene.render.resolution_y=546
    scene.render.resolution_percentage=100
    scene.render.threads_mode='FIXED'
    scene.render.threads=1
    scene.render.image_settings.file_format='PNG'
    for ob in bpy.context.selected_objects:ob.select_set(False)
    dest=Path(__file__).resolve().parents[2]/'.cache'/'blender'/'strand.blend'
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)


if __name__=='__main__':
    reset()
    pairs=[]
    for label,make in [
      ('drift',drift),('oats',oats),('iceplant',iceplant),
      ('whelk',lambda n,q:shells(n,True,q)),
      ('scallop',lambda n,q:shells(n,False,q)),('wrack',seaweed)]:
        pair=[make(label+suffix,low) for suffix,low in (('',False),('Low',True))]
        pairs.append(pair)
    meshes=[part for pair in pairs for part in pair]
    for obj in meshes:
        obj.data.calc_loop_triangles()
        print(obj.name,len(obj.data.loop_triangles),'triangles')
    export('strand.glb',meshes,uv=True)
    specimen_scene(pairs)
