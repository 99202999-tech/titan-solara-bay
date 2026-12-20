"""Original 1969 field recorder and coastal radio equipment.
Run with blender -b --factory-startup --python-exit-code 1 -P tools/blender/horizonte.py
"""
from pathlib import Path
import math,sys
sys.path.insert(0,str(Path(__file__).parent))
from atelier import *

reset()
ink='141825'; ebony='272833'; steel='b7bdc1'; bright='efead0'; navy='194155'
gold='e2ad55';led='ff5b38';cyan='51ebd1'; rubber='212331'; walnut='763d2d'
up=(0,1,0);across=(1,0,0)
parts=[]

def screw(m,x,y,z,dir=0):
    m.pin((x,y,z),.00305,.0019,steel,2,10,chamfer=.00042)
    m.box((x,y,z+.00104),(.0045,.00079,.00026),ink,turn=dir)

def case():
    m=Part('recorder')
    box=m.box
    for s in (-1,1):
        for z in (-.055,.052):
            m.pin((s*.193,.008,z),.015,.016,rubber,10,14,up,.003)
    box((0,.176,0),(.476,.328,.162),ebony,10,.019,5)
    box((0,.18,.012),(.479,.307,.141),'386068',0,.013,4)
    for s in (-1,1):
        box((s*.238,.174,.0),(.022,.32,.172),walnut,0,.008,4)
        for k in range(5):
            box((s*(.23+.0035*k),.173,.0861),(.00074,.292,.00072),['995c41','64372a','b77850'][k%3])
        for h in (.040,.303):
            box((s*.237,h,0),(.027,.018,.178),steel,2,.0038)
            screw(m,s*.238,h,.089,s*h*12)
        # Strap pivots and folding leather-wrapped handle.
        m.pin((s*.25,.26,-.013),.018,.017,'9b9b94',2,20,across,.002)
        m.pin((s*.261,.26,-.013),.009,.008,ink,10,16,across,.002)
        m.pipe([(s*.254,.26,-.013),(s*.254,.358,-.013)]+[
           (s*(.217+.037*cos(k*pi/16)),.358+.037*sin(k*pi/16),-.013) for k in range(1,9)]+[
           (s*.088,.395,-.013)],.0067,steel,2,12)
    box((0,.395,-.013),(.243,.024,.021),ink,10,.0095,4)
    for i in range(-10,11):
        box((i*.0107,.395,-.013),(.0018,.0243,.0214),'353a3d',10,.00088,1)
    box((0,.181,.081),(.452,.298,.012),steel,2,.0052,3)
    box((0,.181,.087),(.444,.289,.004),navy,0,.00197,3)
    # Thin inset gasket separating the transport from the control strip.
    box((0,.083,.090),(.438,.004,.002),ink)
    box((0,.081,.0905),(.436,.0015,.0017),steel,2)
    for x in (-.214,.214):
        for h in (.045,.318):screw(m,x,h,.09,x*h*21)
    # Reel wells with a felt liner. Reels are separate, moving meshes.
    for s in (-1,1):
        x=s*.112
        m.pin((x,.217,.089),.098,.0048,ebony,10,52,chamfer=.0011)
        m.pin((x,.217,.093),.094,.005,'989da0',2,48,chamfer=.0018)
        m.pin((x,.217,.096),.092,.003,'191927',10,48)
        # Clear path for a taut tape with a light oxide sheen.
        for x0,y0,r0 in [(.178,.115,.0088),(.126,.102,.0081),(.076,.112,.0068)]:
            m.pin((s*x0,y0,.100),r0,.02,ink,10,18,chamfer=.0011)
            m.pin((s*x0,y0,.111),r0*.74,.0037,steel,2,18,chamfer=.0009)
            m.pin((s*x0,y0,.113),r0*.38,.0024,ink,0,12)
        m.pipe([(s*.173,.196,.103),(s*.187,.116,.103),(s*.182,.109,.103),(s*.129,.094,.103),
                (s*.084,.103,.103),(s*.054,.118,.103)],.00125,'77442b',0,6)
    box((0,.124,.103),(.126,.06,.03),'212933',10,.007,4)
    box((0,.124,.118),(.116,.050,.003),steel,2,.0014)
    box((0,.124,.12),(.109,.044,.002),ink,0,.00095)
    m.text('F A R O',(0,.129,.1213),.0118,bright)
    m.text('HR   /   9',(0,.1137,.1214),.0062,gold)
    for s in (-1,1):screw(m,s*.046,.122,.1215,s*.51)
    # Early VU display with two scales and physically separate needles.
    for s in (-1,1):
        x=-.145+s*.031
        box((x,.058,.094),(.058,.034,.01),ebony,0,.0036)
        box((x,.058,.099),(.052,.028,.002),'fcd98a',4,.0009)
        for i in range(13):
            turn=(6-i)*.112
            box((x-.027*sin(turn),.040+.027*cos(turn),.1002),
                (.0011,.005 if i%3==0 else .0027,.00022),ink if i<9 else 'c12119',0,turn=turn)
        m.text('VU',(x,.050,.10028),.0042,ebony)
        m.pin((x,.041,.101),.0032,.0023,steel,2,12)
    # Piano keys and a pulsing record lamp.
    for i,col in enumerate((steel,steel,'79d2c8',steel,bright,led)):
        x=-.064+i*.024
        box((x,.054,.096),(.022,.03,.013),ink,10,.0025)
        box((x,.054,.104),(.020,.028,.006),col,0,.002,2)
        box((x,.046,.1071),(.011,.0015,.00048),ink)
    m.text('STOP     RWD     PLAY      FWD      II       REC',(-.004,.074,.0903),.00445,bright)
    for x,r in ((.098,.015),(.14,.014),(.181,.019)):
        m.pin((x,.057,.0912),r+.004,.0046,steel,2,22,chamfer=.001)
        m.pin((x,.057,.105),r,.022,ink,10,24,chamfer=.0015)
        m.pin((x,.057,.116),r*.78,.0029,steel,2,20,chamfer=.0008)
        box((x,.057+r*.58,.11762),(.0017,r*.55,.00045),ink)
    m.pin((.205,.097,.092),.0056,.0048,ink,10,12)
    m.pin((.205,.097,.095),.0038,.0022,led,4,12)
    # Marked tape from the night of the ferry incident.
    box((0,.286,.0901),(.058,.032,.002),'f3deb4',turn=-.08)
    m.text('17 JUL',(0,.292,.09145),.006,ink,turn=-.08)
    m.text('1969',(0,.28,.09147),.0093,'922f27',turn=-.08)
    parts.append(m.commit())

def reels():
    m=Part('spool')
    m.pin((0,0,-.003),.070,.011,'3c231c',0,48,chamfer=.0008)
    for r in [.031,.041,.05,.058,.063,.068]:
        m.lathe((0,0,0),[(.00245,r),(.00262,r+.0008)],'573428',0,44,caps=False)
    m.lathe((0,0,0),[(.0016,.081),(.0027,.088),(.005,.089),(.0061,.088),(.0061,.078),
                     (.005,.077),(.003,.077)],steel,2,48,caps=False)
    m.pin((0,0,.0044),.038,.0039,'cccac0',2,36,chamfer=.0011)
    for i in range(3):
        q=tau*i/3
        m.box((-.056*sin(q),.056*cos(q),.004),(.03,.055,.0039),steel,2,.0019,3,turn=q)
        m.box((-.056*sin(q),.056*cos(q),.0061),(.017,.004,.00039),navy if i else led,turn=q)
    m.pin((0,0,.006),.028,.0029,ink,10,24,chamfer=.0008)
    m.pin((0,0,.008),.021,.003,gold,2,24,chamfer=.0008)
    m.pin((0,0,.012),.013,.008,steel,2,24,chamfer=.0018)
    m.pin((0,0,.016),.005,.002,ink,0,16)
    parts.append(m.commit())
    m=Part('vu')
    m.box((0,.012,0),(.001,.024,.00039),'a61917')
    parts.append(m.commit())

def microphone():
    m=Part('mic')
    m.lathe((0,0,0),[(0,.068),(.006,.069),(.011,.065),(.014,.053),(.018,.021),(.023,.017)],ink,10,36,up)
    m.pin((0,.025,0),.014,.016,gold,2,22,up,.002)
    m.pin((0,.103,0),.008,.144,steel,2,14,up,.001)
    m.pin((0,.167,0),.015,.029,ink,10,16,up,.002)
    m.pin((0,.184,0),.016,.01,steel,2,16,up,.001)
    m.pipe([(-.062,.271,0),(-.062,.215,0),(-.058,.201,0),(-.052,.194,0),(-.038,.188,0),
            (0,.187,0),(.038,.188,0),(.052,.194,0),(.058,.201,0),(.062,.215,0),(.062,.271,0)],.0055,steel,2,10)
    m.pin((0,.269,0),.009,.144,ink,10,14,across,.0021)
    for d in (-1,1):m.pin((d*.066,.269,0),.012,.013,gold,2,14,across,.003)
    m.box((0,.279,0),(.096,.146,.088),steel,2,.042,6)
    m.box((0,.28,.003),(.091,.141,.09),ebony,10,.042,6)
    # Swept polished bands leave the grille visible between slats.
    for i in range(-6,7):
        y=.278+i*.0094
        radius=.0475-.0064*(abs(i)/6)**3
        m.pipe([(radius*sin(q*pi/14),y,.001+radius*cos(q*pi/14)) for q in range(-7,8)],.00253,steel,2,7)
    m.box((0,.279,.049),(.014,.11,.006),steel,2,.0028)
    m.pin((0,.26,.055),.016,.008,ink,10,22,chamfer=.0016)
    m.pin((0,.26,.0595),.012,.0029,gold,2,20,chamfer=.0011)
    m.text('H',(0,.26,.0613),.012,ink)
    m.pipe([(0,.225,-.021),(.008,.20,-.041),(.018,.16,-.069),(.029,.086,-.073),
            (.034,.031,-.084),(.049,.006,-.089),(.071,.004,-.092),(.107,.004,-.077)],.0029,ink,10,8)
    parts.append(m.commit())

case()
reels()
microphone()
export('horizonte.glb',parts,blend=True)

