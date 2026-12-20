"""Directional cast-centre C12 wheels and stationary brake assemblies.
All circular operations stay live as Blender Screw or radial Array modifiers.
"""
import bpy
import math
from math import sin,cos,pi,tau
from coach import empty,bevel,vec
from materials import material

def point(x,r,a):
    return (x,r*cos(a),r*sin(a))

def lathe(car,name,key,profile,mat,n=40):
    data=bpy.data.meshes.new(name)
    data.from_pydata([vec((x,r,0)) for x,r in profile],
        [(i,i+1) for i in range(len(profile)-1)],[])
    data.materials.append(mat);data.update()
    obj=car.attach(bpy.data.objects.new(name,data),key)
    screw=obj.modifiers.new('Turned profile','SCREW')
    screw.axis='X';screw.screw_offset=0
    screw.angle=tau;screw.steps=n;screw.render_steps=max(96,n)
    screw.use_merge_vertices=True;screw.merge_threshold=.00001
    screw.use_smooth_shade=True
    return obj

def radial(car,obj,count,degrees=360):
    key=obj['c12_part']
    pivot=empty('Index • '+obj.name,car.rig,(0,0,0),car.nodes[key])
    pivot.rotation_euler.x=math.radians(degrees/count)
    pivot.empty_display_size=.032
    array=obj.modifiers.new('Circular machining pattern','ARRAY')
    array.use_relative_offset=False;array.use_constant_offset=False
    array.use_object_offset=True;array.offset_object=pivot
    array.count=count;array.use_merge_vertices=False
    return obj

def prism(car,key,name,outline,x0,x1,mat,rad=0,segs=1):
    pts=[(x,y,z) for x in (x0,x1) for y,z in outline]
    n=len(outline)
    faces=[list(range(n)),list(range(n,2*n))]
    faces.extend((i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n))
    obj=car.mesh(name,key,pts,faces,mat,False,True)
    if rad:bevel(obj,rad,segs,.51)
    return obj

def pin(car,key,name,y,z,x0,x1,r,mat,n=8):
    profile=[(y+r*cos(tau*i/n),z+r*sin(tau*i/n))for i in range(n)]
    return prism(car,key,name,profile,x0,x1,mat)

def tread(car,key,w,r):
    rubber=material(0x28282d,10,finish='rubber')
    band=material(0x171719,10,finish='rubber')
    side=material(0x333338,10,finish='rubber')
    profile=[(-w*.859,.219),(-w*.959,.252),(-w,r-.059),(-w*.946,r-.019),
      (-w*.80,r-.004),(-w*.67,r-.0015),(-w*.44,r-.0008),(-w*.378,r-.0006),
      (0,r),(w*.378,r-.0006),(w*.44,r-.0008),(w*.67,r-.0015),(w*.80,r-.004),
      (w*.896,r-.011),(w*.954,r-.021),(w*.99,r-.035),(w,r-.054),
      (w*.986,.259),(w*.959,.239),(w*.884,.22)]
    lathe(car,'Carcass • '+key,key,profile,rubber,52)
    groove=[]
    for f in [-.408,0,.408]:
        x=f*w
        groove.append([(x-.0047,r-.0028*f*f+.00055),(x+.0047,r-.0028*f*f+.00055)])
    for i,strip in enumerate(groove):
        lathe(car,'Water channel '+str(i+1),key,strip,band,52)
    # Shoulder sipes follow the crowned tread and stop before the sidewall.
    rows=[]
    for s in [-1,1]:
        rows.append([point(s*w*q,r+d,a)for q,a,d in
          [(.42,-.01,-.00015),(.673,.046,-.00075),(.8,.067,-.0031),(.89,.076,-.0093)]])
    faces=[];pts=[]
    for strip in rows:
        k=len(pts)
        pts.extend(strip)
        for x,y,z in strip:
            pts.append((x,y*cos(.011)-z*sin(.011),z*cos(.011)+y*sin(.011)))
        for j in range(3):faces.append([j+k,j+k+1,j+k+5,j+k+4])
    radial(car,car.mesh('Siped shoulders',key,pts,faces,band),26)
    # Sidewall moulding is cut from the same meridian as the tyre.
    wall=profile[14:][::-1]
    def wallx(radius):
        for (xa,ya),(xb,yb) in zip(wall,wall[1:]):
            if radius<=yb:return xa+(xb-xa)*(radius-ya)/(yb-ya)
        return wall[-1][0]
    for h in (.248,r-.024):
        lathe(car,'Moulded sidewall bead',key,[(wallx(h-.002),h-.002),
           (wallx(h)+.0018,h),(wallx(h+.0019),h+.0019)],side,52)
    centre=.5*(.249+r-.024)
    glyphs={'A':['00395980','1464'],'S':['8869290706146482816001'],'O':['290702206082876929'],
        'L':['090080'],'R':['00096987866404','4480'],'C':['8869290702206081'],
        '1':['274940','2070'],'2':['072969878564120080'],'V':['094089'],
        '8':['290706246486876929','246483826020021324'],'X':['0980','0089']}
    pts=[];polys=[]
    for a0,word in [(0,'SOLARA'),(pi,'C12 VR18')]:
        for i,char in enumerate(word):
            for route in glyphs.get(char,[]):
                prev=None
                for j in range(0,len(route),2):
                    a=i*28+int(route[j])*2.42-14*len(word)+3
                    b=int(route[j+1])*2.25-10.125
                    if prev:
                        da=a-prev[0];db=b-prev[1];t=1.77/math.hypot(da,db)
                        k=len(pts)
                        for (x,y),s in [(prev,-1),((a,b),-1),((a,b),1),(prev,1)]:
                            h=centre+(y-s*t*da)*.001
                            angle=a0+(x+s*t*db)*.001/centre
                            pts.append(point(wallx(h)+.0015,h,angle))
                        polys.append((k,k+1,k+2,k+3))
                    prev=(a,b)
    car.mesh('SOLARA VR18 • sidewall emboss',key,pts,polys,material(0x48484c,10),True)

def brake_disc(car,key,w):
    x=w*.366
    iron=material(0x878583,2,finish='brushed')
    lathe(car,'Vented cast iron disc',key,[(x-.016,.077),(x-.016,.157),(x-.012,.166),
          (x-.002,.166),(x,.164),(x,.083),(x+.018,.078),(x+.018,0)],iron,34)
    for r in (.089,.159):
        lathe(car,'Friction track',key,[(x+.00094,r-.00091),(x+.00094,r+.00091)],
          material(0x454342,13),24)
    pts=[];faces=[]
    for a,r in [(0,.106),(.052,.126),(.095,.145)]:
        k=len(pts)
        for q in range(5):
            phi=tau*q/5
            pts.append(point(x+.0005,r+.0034*cos(phi),a+.0034*sin(phi)/r))
        faces.append(list(range(k,k+5)))
    radial(car,car.mesh('Cross-drilling',key,pts,faces,material(0x1b1b1a,10),False),14)

def rim(car,key,w,rear):
    lip=w*.941
    hub=w*.77-(.013 if rear else 0)
    alloy=material(0xccc8c0,2,finish='lathe')
    casting=material(0xb9b4a9,2,finish='brushed')
    dark=material(0x2a292c,13)
    lathe(car,'Inner barrel',key,[(-w*.828,.227),(-w*.804,.206),
        (hub-.027,.205),(hub+.006,.204)],material(0x383836,13),36)
    lathe(car,'Rolled aluminium rim',key,[(hub,.203),(hub+.006,.208),
        (lip-.011,.214),(lip-.006,.218),(lip-.004,.224),(lip+.002,.227),
        (lip+.001,.232),(lip-.006,.234),(w*.94-.022,.234)],alloy,48)
    lathe(car,'Centre forging',key,[(hub-.038,.051),(hub-.011,.084),
        (hub+.003,.078),(hub+.006,.067),(hub+.006,.038)],casting,30)
    # A swept, boxed paddle. The concave centre, forged shoulder and trailing
    # edge are shaped before an array indexes it on the hub at 72 degrees.
    rows=[]
    for radius,width,depth,angle in [(.062,.035,hub+.004,0),(.096,.028,hub+.013,.018),
        (.144,.023,hub+.014,.099),(.179,.032,hub+.008,.169),(.198,.045,hub+.007,.193),
        (.211,.053,hub+.012,.196)]:
        rows.append([point(depth+d,radius,angle+q*width/radius)
          for q,d in [(-1,-.027),(-1,-.005),(-.77,0),(.38,.002),(.832,0),(1,-.006),(1,-.027)]])
    paddle=car.meshgrid('C12 • directional paddle',key,rows,casting,True,True)
    bevel(paddle,.00167,1,.914)
    radial(car,paddle,5)
    inset=[]
    for i in range(1,len(rows)-1):
        a,b=rows[i][3:5]
        inset.append([(a[0]+.001,a[1],a[2]),(b[0]+.001,b[1],b[2])])
    radial(car,car.meshgrid('Diamond-cut spoke ribbon',key,inset,alloy),5)
    lathe(car,'Centre cap lip',key,[(hub+.004,.042),(hub+.01,.041),
        (hub+.013,.038),(hub+.013,.031)],alloy,24)
    lathe(car,'Enamel medallion',key,[(hub+.012,.033),(hub+.014,.026),(hub+.015,0)],
        material(0x161b23,13),20)
    pts=[(hub+.016,-.025,-.009),(hub+.016,-.003,.004),(hub+.016,.024,.009),(hub+.016,.004,-.003),
        (hub+.016,-.004,-.024),(hub+.016,.002,-.004),(hub+.016,.006,.024),(hub+.016,-.002,.004)]
    car.mesh('Comet • centre badge',key,pts,[(0,1,2,3),(4,5,6,7)],material(0xc69b53,2),False)
    y=.056*cos(.61);z=.056*sin(.61)
    for name,r,h0,h1,mat,n in [('Counterbore',.0145,.004,.008,dark,10),
        ('Six-flat fastener',.0097,.007,.015,alloy,6)]:
        radial(car,pin(car,key,name,y,z,hub+h0,hub+h1,r,mat,n),5)
    pin(car,key,'Valve stem',.142,-.131,hub+.008,lip+.007,.0051,dark)
    pin(car,key,'Valve cap',.142,-.131,lip+.004,lip+.011,.0056,alloy)

def caliper(car):
    key='caliper'
    red=material(0x9b2b1d,13)
    slot=material(0x301c1b,10)
    iron=material(0xa6a09a,2,finish='brushed')
    outline=[(.063,.119),(.057,.15),(.039,.165),(.011,.172),(-.036,.168),
        (-.061,.144),(-.056,.116),(-.038,.106),(.042,.106)]
    prism(car,key,'Twin-piston caliper',outline,-.028,.021,red,.0041,1)
    prism(car,key,'Pad retainer',[(-.036,.118),(.036,.118),(.028,.138),(-.029,.138)],.021,.024,slot)
    for s in (-1,1):
        pin(car,key,'Hydraulic boss',s*.037,.144,.02,.025,.014,red,9)
        pin(car,key,'Bleed screw',s*.037,.144,.025,.029,.007,iron,6)
    car.tube('Retaining spring',key,[(.025,-.048,.13),(.029,-.021,.125),
        (.031,0,.131),(.029,.021,.125),(.025,.048,.13)],.0018,iron)

def undercarriage(car):
    for i,key in enumerate(('frontRim','rearRim')):
        _,_,_,r,w,_=car.info['wheels'][i*2+1]
        tread(car,key,w*.5,r)
        brake_disc(car,key,w*.5)
        rim(car,key,w*.5,i==1)
    caliper(car)

