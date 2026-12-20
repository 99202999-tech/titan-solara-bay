"""TITAN • Lucero observation wheel, Solara Bay. Blender 5.3.1.
Use Blender -b -t 1 --factory-startup --python tools/blender/lucero.py
The game instances one radial sector twenty times. The editable .blend
includes the assembled ride and the same rotation on its animation clock.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from atelier import Part, reset, export, vec, ROOT, bpy, finish
from math import sin,cos,tau,pi

reset()
ivory=0xf2e5ce
ink=0x203741
navy=0x10232f
copper=0xc5763d
brass=0xffce84
aqua=0x237476
red=0x932e27
iron=0x485561
polish=0x929e9f
cyan=0x6adcd7
warm=0xffc679
paint=0xffffff
o=[]
parts={}
def store(p):
    ob=p.commit()
    parts[p.name]=ob
    o.append(ob)
    return ob
up=(0,1,0)
front=(0,0,1)
def vertical(p,pos,prof,c,shader=0,n=24,caps=True):
    p.lathe(pos,prof,c,shader,n,axis=up,caps=caps)
def loop(p,origin,r,y,rim,col,shader=0,n=32,sub=6):
    x,h,z=origin
    p.pipe([(x+r*cos(a*tau/n),h+y,z+r*sin(a*tau/n)) for a in range(n+1)],rim,col,shader,sub)
def arc(p,r,z,d,colour,shader=0,segments=5):
    p.pipe([(r*cos(i*step/segments),r*sin(i*step/segments),z) for i in range(segments+1)],d,colour,shader,n=6)
def rosette(k,r,z):
    return r*cos(k),r*sin(k),z
step=tau/20

def sector():
    # Paired lattice wheel, lean tension rods and two arched chase lamps.
    p=Part('meridian')
    for s in (-1,1):
        z=s*1.485
        for r,d,c,mat in [(22.99,.136,ivory,0),(21.38,.123,ivory,0),(18.2,.068,aqua,0),(5.14,.135,copper,2)]:
            arc(p,r,z,d,c,mat,3)
        p.line((1.24,0,z),(22.99,0,z),.107,ivory,0,8)
        p.line(rosette(0,5.14,z),rosette(step*1.5,21.38,z),.046,polish,2,6)
        p.line(rosette(0,5.14,z),rosette(-step*1.5,21.38,z),.046,polish,2,6)
        for t in (0,step):
            p.line(rosette(t,22.99,z),rosette(step*.5,21.38,z),.082,copper,0,6)
            p.line(rosette(t,21.38,z),rosette(step*.5,18.2,z),.052,ivory,0,6)
        p.line((5.19,.04,z+s*.095),(18.05,.04,z+s*.095),.051,cyan,5,5)
        arc(p,23.04,z+s*.129,.082,warm,5,5)
        arc(p,21.36,z+s*.104,.047,cyan,5,4)
        for i in range(5):
            phi=(i+.5)*step/5
            p.pin(rosette(phi,23.04,z+s*.219),.108,.122,0xffdb9f if i%2 else 0xff8238,5,6)
        p.pin((23,0,z+s*.075),.342,.19,navy,0,12)
        p.pin((23,0,z+s*.205),.238,.085,brass,2,8)
    for r in (23,18.2,5.14):
        p.line((r,0,-1.62),(r,0,1.62),.146 if r==23 else .085,iron,2,8)
    p.line(rosette(0,18.2,1.485),rosette(step,18.2,-1.485),.056,polish,2,5)
    store(p)

def hub():
    p=Part('sunDial')
    p.pin((0,27,0),1.24,7.99,ink,2,n=36,chamfer=.09)
    for s in (-1,1):
        def disc(z,r,d,col,shader=0):
            p.pin((0,27,s*z),r,d,col,shader,n=48,chamfer=min(.05,d*.3))
        disc(3.43,3.98,.62,ivory)
        disc(3.774,3.87,.14,copper,2)
        disc(3.89,3.78,.115,warm,5)
        disc(3.98,3.63,.151,navy)
        disc(4.09,2.967,.084,aqua)
        disc(4.156,2.85,.068,ink)
        disc(4.21,1.84,.104,copper,2)
        disc(4.289,1.696,.084,0xffaf63,5)
        for i in range(24):
            a=tau*i/24
            p.pin((3.331*cos(a),27+3.331*sin(a),s*4.095),.086,.092,brass,5,n=8)
            p.line((1.96*cos(a),27+1.96*sin(a),s*4.196),
                   (2.67*cos(a),27+2.67*sin(a),s*4.196),.072,brass,2,6)
        for y in range(5):
            # Eight-point nautical compass in silhouette above a tide line.
            k=pi/2+y*pi/4
            if y>=3:continue
            p.line((0,27,s*4.362),(1.389*cos(k),27+1.389*sin(k),s*4.362),.075,navy,0,6)
        for k in (-1,0,1):
            p.box((0,26.34+k*.32,s*4.379),(2.77-.44*(1-k),.103,.056),ink,0,.026,1)
    store(p)

def chassis():
    p=Part('seaGate')
    p.box((0,.477,0),(22.98,.994,9.24),0x6c6562,26,.17,2)
    p.box((0,.995,0),(22.95,.104,9.26),ivory,0,.052,2)
    for s in (-1,1):
        z=s*3.48
        p.box((0,.57,s*4.605),(21.83,.43,.115),navy,0,.042,2)
        p.box((0,.78,s*4.667),(21.8,.052,.04),copper,2)
        for side in (-1,1):
            x=side*9.174
            p.box((x,1.382,z),(2.315,.792,1.967),0x686b67,26,.105,2)
            p.box((x,1.847,z),(2.086,.183,1.783),ink,0,.053,2)
            for dx in (-.768,.768):
                for dz in (-.69,.69):
                    p.pin((x+dx,1.988,z+dz),.115,.159,polish,2,n=6,axis=up)
            p.line((x,1.8,z),(0,27,s*3.14),.582,ivory,0,16)
            p.line((x,1.9,z+s*.597),(0,27,s*3.735),.104,aqua,0,8)
            p.line((x,1.94,z+s*.686),(0,27,s*3.831),.057,cyan,5,6)
            for y in (2.53,3.42,6.52,10.629,14.738,18.847,22.956):
                centre=x*(27-y)/25.2
                t=(y-1.8)/25.2
                p.pin((centre,y,z-.34*s*t),.628,.221,copper,2,12,axis=(-x,25.2,-s*.34))
            p.line((x,2.09,z),(side*3.55,9.28,z),.111,ink,0,8)
            p.line((x*.675,9.11,z),(side*1.85,13.62,z),.108,ink,0,8)
            p.line((x*.492,13.54,z),(side*1.83,13.62,z),.113,ink,0,8)
        p.line((-6.681,8.678,z),(6.681,8.678,z),.34,ink,0,12)
        p.box((0,8.69,s*3.907),(10.315,2.407,.55),copper,2,.271,3)
        p.box((0,8.69,s*4.129),(10.095,2.178,.322),0x154346,0,.152,3)
        p.box((0,7.903,s*4.309),(9.483,.052,.055),warm,5)
        p.box((0,9.48,s*4.309),(9.483,.052,.055),warm,5)
        # Reversed sign is rotated around the wheel's vertical axis at runtime.
        for side in (-1,1):
            for i in range(4):
                p.pin((4.689*side,8.278+i*.265,s*4.299),.061,.079,warm,5,n=8)
        p.box((0,3.706,s*3.91),(11,.28,1.34),ink,0,.106,2)
        p.box((0,3.82,s*3.91),(11.07,.145,1.37),copper,2,.07,2)
        for side in (-1,1):
            x=4.94*side
            p.line((x,1.084,s*4.07),(x,3.704,s*4.07),.098,ink,0,8)
        for i in range(-5,6):
            p.box((i*.894,3.535,s*4.51),(.905,.267,.133),0xdb6541 if i%2 else ivory,0,.062,2)
        p.box((0,3.456,s*4.432),(9.634,.065,.09),warm,5)
    store(p)

def booth():
    p=Part('turnstiles')
    p.text('LUCERO',(0,8.684,4.312),1.138,0xffe6b2,5,.021,1.354)
    for side in (-1,1):
        x=3.639*side
        p.box((x,1.626,3.86),(2.035,1.118,1.363),aqua,0,.123,3)
        p.box((x,2.184,3.89),(2.239,.091,1.516),brass,2,.041,2)
        p.box((x,2.817,3.86),(1.853,1.201,1.102),0x244654,3,.097,3)
        for dx in (-.889,0,.889):
            p.pin((x+dx,2.792,4.406),.038,1.19,copper,2,8,up)
        p.box((x,1.579,4.552),(1.879,.083,.05),brass,2)
        p.pin((x,1.668,4.612),.356,.09,navy,0,24,chamfer=.024)
        p.pin((x,1.668,4.673),.282,.074,0xfeb970,5,24)
        p.text('TICKETS',(x,3.212,4.452),.179,0xffe7be,5,.012,1.205)
        for i in range(5):
            x0=side*(.29+i*.487)
            p.pin((x0,1.551,3.87),.042,.992,polish,2,8,up)
        p.line((side*.29,2.043,3.87),(side*2.299,2.043,3.87),.038,copper,2,8)
        p.line((side*.29,1.402,3.87),(side*2.299,1.402,3.87),.029,iron,2,6)
    store(p)


def pod(near):
    # The axle sits 4 m above the pier at the low point. The suspended cabin
    # floor therefore misses the lower platform by .42 metres.
    p=Part('cab' if near else 'cabFar')
    n=20 if near else 10
    p.pin((0,0,0),.24,2.053,ink,0,n=12)
    p.line((0,0,0),(0,-.331,0),.159,iron,2,8)
    vertical(p,(0,0,0),[(-.515,1.235),(-.443,1.239),(-.346,.954),(-.286,.445)],paint,1,n)
    vertical(p,(0,0,0),[(-.598,1.196),(-.567,1.24),(-.514,1.24)],ivory,0,n)
    vertical(p,(0,0,0),[(-2.526,.78),(-2.47,1.012),(-2.288,1.146),(-1.921,1.181),(-1.887,1.171),(-1.887,1.094),(-2.034,.877)],paint,1,n)
    p.pin((0,-1.882,0),1.179,.055,navy,n=n,axis=up)
    if near:
        loop(p,(0,0,0),1.19,-.555,.041,warm,5,n,5)
        loop(p,(0,0,0),1.15,-2.253,.034,copper,2,n,5)
        loop(p,(0,0,0),1.192,-1.832,.036,brass,2,n,5)
        for s in (-1,1):
            # Two upholstered benches and open windows above the safety rail.
            p.box((s*.745,-1.88,0),(.532,.172,1.494),0x743b31,0,.082,3)
            p.box((s*.945,-1.588,0),(.117,.497,1.282),0x673c32,0,.041,2,turn=s*.13)
            for i in (-1,0,1):
                p.box((s*.952,-1.548,i*.291),(.137,.275,.023),copper,0,.009,1,turn=s*.13)
            p.box((0,-1.75,1.093*s),(.631,.213,.071),navy,0,.034,2)
            p.pin((0,-2.141,1.162*s),.153,.076,brass,2,n=12)
        loop(p,(0,0,0),1.175,-1.521,.037,polish,2,n,6)
    else:
        vertical(p,(0,0,0),[(-1.878,1.143),(-1.11,1.176),(-.562,1.14)],0x294552,3,n,False)
    for i in range(8 if near else 4):
        a=(i+.5)*tau/(8 if near else 4)
        p.line((1.142*cos(a),-1.936,1.142*sin(a)),(1.142*cos(a),-.54,1.142*sin(a)),.044 if near else .06,ivory,0,6 if near else 5)
    store(p)

def assemble():
    # Keep exported object transforms clean. Assemble copies of the bind-local
    # solids in a second pass for artists using the editable Blender file.
    scene=bpy.context.scene
    scene.render.fps=24
    scene.frame_start=1;scene.frame_end=1290
    coll=bpy.data.collections.new('LUCERO • wheel assembly')
    scene.collection.children.link(coll)
    raw=bpy.data.collections.new('Bind-local game masters')
    scene.collection.children.link(raw)
    for ob in o:
        for owner in list(ob.users_collection):owner.objects.unlink(ob)
        raw.objects.link(ob)
    raw.hide_viewport=True;raw.hide_render=True
    def dup(which,name,loc=(0,0,0)):
        ob=parts[which].copy()
        ob.name=name
        coll.objects.link(ob)
        ob.location=vec(loc)
        return ob
    dup('seaGate','Breakwater and trestle')
    dup('sunDial','Sun compass')
    for s in (-1,1):
        desk=dup('turnstiles','Ticket counter '+str(s))
        desk.rotation_euler.z=pi if s<0 else 0
    spin=bpy.data.objects.new('Ride clock • 53.70 seconds',None)
    coll.objects.link(spin)
    spin.location=vec((0,27,0))
    driver=spin.driver_add('rotation_euler',1).driver
    driver.expression='-(frame-1)*0.117/24'
    for i in range(20):
        seg=dup('meridian','Rim %02d'%(i+1))
        seg.parent=spin
        seg.rotation_euler.y=-step*i
        cab=dup('cab','Gondola %02d'%(i+1),rosette(i*step,23,0))
        cab.parent=spin
        drv=cab.driver_add('rotation_euler',1).driver
        drv.expression='(frame-1)*0.117/24'
        for slot in cab.material_slots:
            if slot.material.name=='T01-ffffff':
                slot.link='OBJECT'
                slot.material=finish([0xa94631,0xebb553,0x247674,0x266186,0x92394e][i%5],1)
    scene.frame_set(460)
    for view in bpy.context.screen.areas if bpy.context.screen else []:
        if view.type=='VIEW_3D':
            view.spaces.active.region_3d.view_distance=76
            view.spaces.active.region_3d.view_location=vec((0,25,0))
            view.spaces.active.shading.color_type='MATERIAL'
    dest=ROOT/'.cache'/'blender'/'lucero.blend'
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)

sector()
hub()
chassis()
booth()
pod(True)
pod(False)
for name,ob in parts.items():
    ob.data.calc_loop_triangles()
    print(name,len(ob.data.vertices),len(ob.data.loop_triangles),'triangles')
export('lucero.glb',o)
assemble()

