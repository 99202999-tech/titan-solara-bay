"""Fifteen-inch fleet steels, touring alloys and dished wheel covers."""
from math import sin,cos,pi,tau
from form import steps,mat
from trim import sign
from wheels import point,lathe,radial,pin,prism

def roadwheel(c,key,axle,rear):
    _,_,_,r,w,_=axle
    w*=.5
    rubber=mat(0x28272a,10,finish='rubber')
    cast=mat(0x99938c,2,finish='brushed') if not c.police else c.ebony
    bead=.2 if c.sport else .192
    # Soft radial section with two circumferential channels and a rolled
    # shoulder. VR15 fleet stock has a taller sidewall than the sports car.
    lathe(c,'Touring radial',key,[(-w*.8,bead),(-w*.968,bead+.037),(-w,r-.056),
      (-w*.879,r-.014),(-w*.689,r-.002),(-w*.48,r-.001),(0,r),(w*.48,r-.001),
      (w*.689,r-.002),(w*.879,r-.014),(w*.961,r-.031),(w,r-.056),
      (w,bead+.071),(w*.986,bead+.04),(w*.934,bead+.021),(w*.86,bead)],rubber,32)
    for s in (-1,1):
        lathe(c,'Drainage channel',key,[(w*s*.27-.005,r+.00023),
           (w*s*.27+.005,r+.00023)],c.void,32)
    lathe(c,'Tyre bead',key,[(w-.001,r-.053),(w+.0018,r-.056),(w,r-.059)],
       mat(0x38383c,10),32)
    pattern=[]
    for a,d,t in ((-.019,.015,.0004),(.02,.457,-.00059),(.052,.674,-.00156),
       (.081,.864,-.012)):
        pattern.append([point(w*tread,r+t,a+u)for u,tread in ((0,d),(.012,d))])
    radial(c,c.meshgrid('Shoulder sipes',key,pattern,c.void),23)
    for a,word in ((0,'COSTA'),(pi,'R15')):
        sign(c,'Radial emboss',word,lambda u,v:point(w+.0012,bead+.054+v,a-u/(bead+.054)),
          .118 if not a else .073,.021,mat(0x45464a,10),key,.13)
    lip=w*.941
    hub=w-.031-(.003 if rear else 0)
    lathe(c,'Steel barrel',key,[(-w*.803,bead+.005),(-w*.781,bead-.018),
       (hub-.02,bead-.018),(hub,bead)],c.cast,24)
    lathe(c,'Polished flange',key,[(hub-.015,bead-.023),(lip-.006,bead-.018),
       (lip,bead-.005),(lip+.003,bead+.003),(lip-.005,bead+.011),
       (lip-.013,bead+.01)],c.chromium,32)
    lathe(c,'Brake drum' if rear else 'Disc brake',key,[(w*.27,0),(w*.27,.148),
      (w*.461,.156),(w*.49,.14),(w*.49,.071),(w*.607,.06),(w*.607,0)],c.cast,20)
    # A true gap between the centre pressing and the rim, crossed by a
    # circular array of dished ribs. The caliper stays fixed behind it.
    lathe(c,'Pressed dish',key,[(hub-.019,.076),(hub-.008,.127),(hub,.135),
      (hub+.006,.122),(hub+.011,.102),(hub+.009,.064),(hub+.014,.049),
      (hub+.012,.022)],cast,32)
    count=9 if c.sport else 12
    ribs=[]
    for d,phi,depth in [(.118,.237,hub+.004),(.136,.172,hub+.003),
      (bead-.028,.143,lip-.012),(bead-.014,.206,lip-.01)]:
        row=[]
        for k,b in [(-1,-.011),(-.895,0),(0,.003),(.895,0),(1,-.011)]:
            row.append(point(depth+b,d,k*phi+(.143*(d-.118)/.06 if c.sport else 0)))
        ribs.append(row)
    radial(c,c.meshgrid('Pressed ventilation rib',key,ribs,cast,True),count)
    if c.cab or c.sport:
        lathe(c,'Hubcap',key,[(hub+.007,.102),(hub+.015,.088),(hub+.025,.064),
          (hub+.027,.047),(hub+.024,.036)],c.chromium,28)
    else:
        radial(c,pin(c,key,'Wheel nut',.076,0,hub+.007,hub+.018,.011,c.silver,6),5)
    lathe(c,'Hub emblem',key,[(hub+.016,.041),(hub+.029,.04),(hub+.031,.024),
        (hub+.032,0)],c.royal,20)
    badge=[(hub+.033,y,z)for y,z in [(-.017,-.015),(.018,-.015),(.018,.014),
      (.009,.019),(.001,.012),(-.006,.019),(-.017,.014)]]
    c.mesh('Hub insignia',key,badge,[list(range(len(badge)))],c.chromium,False)
    pin(c,key,'Valve',bead-.019,0,lip-.017,lip+.007,.005,c.seal,6)

def running(c):
    if c.proxy:
        for x,y,z,r,w,_ in c.info['wheels']:
            s=1 if x>0 else -1
            rows=[[(x+s*d,y+a*cos(t),z+a*sin(t))for t in steps(0,tau,12)[:-1]]
              for d,a in ((-w*.47,r),(w*.36,r),(w*.49,r*.788),(w*.44,r*.592))]
            c.rings('Traffic tyres',rows,c.seal,'traffic')
            cap=[(x+s*w*.452,y+r*.607*cos(t),z+r*.607*sin(t))for t in steps(0,tau,10)[:-1]]
            c.mesh('Traffic wheel cover','traffic',cap,[list(range(len(cap)))],
              c.cast if c.police else c.silver,False)
        return
    for axle,key in zip(c.axles,('frontRim','rearRim')):
        roadwheel(c,key,axle,key=='rearRim')
    prism(c,'caliper','Brake caliper',[(-.045,.111),(-.052,.137),(-.029,.155),
      (.036,.156),(.048,.123),(.03,.109)],-.023,.019,mat(0x514f4c,2),.003,1)
    prism(c,'caliper','Retainer',[(-.028,.116),(-.028,.135),(.029,.135),
      (.029,.116)],.018,.021,c.silver)
