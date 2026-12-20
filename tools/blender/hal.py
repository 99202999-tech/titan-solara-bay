"""TITAN • Hal's folding survey tripod, sandbag and shutter cable.

Rigid pieces in metres. The ALBA 35 body uses the standard quick release
at y=.990. Forward is +Z. This prop is placed under the lens on the beach.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from atelier import *

reset()
UP=(0,1,0)
WOOD=0xb9672e
DARK=0x613720
CHROME=0xbbbdb3
BROWN=0x723e2a
ENAMEL=0x244747
BRASS=0xb28b44
RUBBER=0x222020
BLUE=0x173953
PAPER=0xf6e2ae
RED=0xee4835

def stand():
    p=Part('stand')
    def leg(turn,height,r=.423,displace=0):
        q=(.058*height+.422*(.836-height))/.836
        return (q*sin(turn)+displace*cos(turn),height,q*cos(turn)-displace*sin(turn))
    for k in range(3):
        angle=tau*k/3
        def at(h,s=0):
            return leg(angle,h,displace=s)
        # Wooden split rails and telescoping inner tube.
        for j in [-1,1]:
            p.line(at(.835,j*.016),at(.334,j*.016),.012,WOOD,11,8)
            p.line(at(.782,j*.021),at(.406,j*.021),.008,BROWN,11,6)
            p.line(at(.84,j*.016),at(.804,j*.016),.013,BRASS,2,8)
        p.line(at(.459),at(.012),.013,CHROME,2,12)
        p.line(at(.114),at(.021),.018,ENAMEL,13,10)
        p.line(at(.025),at(-.048),.022,RUBBER,10,9)
        for h in [.352,.482,.806]:
            p.box(at(h),(.068,.032,.04),ENAMEL,2,r=.004,segments=1,turn=angle,axis=UP)
            p.line(at(h,-.038),at(h,.038),.008,BRASS,2,10)
        p.line(at(.833,-.041),at(.833,.041),.009,CHROME,2,10)
        p.line((0,.641,0),at(.382),.006,BRASS,2,6)
    p.pin((0,.743,0),.018,.374,CHROME,2,14,UP)
    p.pin((0,.631,0),.026,.041,ENAMEL,2,14,UP)
    p.pin((0,.838,0),.082,.041,ENAMEL,2,18,UP,.004)
    p.pin((0,.865,0),.045,.019,BRASS,2,20,UP,.002)
    p.pin((0,.896,0),.032,.048,RUBBER,10,16,UP)
    p.pin((0,.912,0),.039,.016,CHROME,2,22,UP,.002)
    p.pin((0,.924,0),.041,.014,ENAMEL,2,22,UP,.002)
    p.box((0,.939,0),(.103,.018,.062),CHROME,2,r=.004,segments=2)
    p.box((0,.95,0),(.098,.007,.056),RUBBER,10)
    p.line((.021,.92,-.003),(.16,.748,-.224),.006,CHROME,2,9)
    p.line((.123,.797,-.161),(.175,.73,-.248),.014,ENAMEL,13,12)
    # Darkroom tag. The letters have actual thickness and cast shadows.
    p.box((0,.555,-.135),(.344,.119,.016),BLUE,13,.006,2)
    p.box((0,.501,-.145),(.328,.008,.003),RED,13)
    for x in [-.15,.15]:
        p.line((x,.597,-.135),(x*.4,.839,0),.0025,BROWN,0,6)
        p.pin((x,.6,-.145),.006,.004,BRASS,2,8)
    # Back side visible to the photographer.
    tag=Part('lettering')
    tag.text('HAL', (0,.566,.144),.064,PAPER,0,depth=.001)
    lettering=tag.commit()
    lettering.rotation_euler.z=pi
    bpy.ops.object.select_all(action='DESELECT')
    lettering.select_set(True)
    bpy.context.view_layer.objects.active=lettering
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
    m=bmesh.new()
    m.from_mesh(lettering.data)
    p.include(m,(0,0,0),PAPER)
    bpy.data.objects.remove(lettering,do_unlink=True)
    # Bulb release with a soft hanging loop.
    p.pipe([(-.047,1.017,.006),(-.082,1.024,.012),(-.103,.973,.024),(-.13,.77,.038),
            (-.157,.454,.037),(-.176,.372,.03),(-.216,.362,.024),
            (-.246,.396,.014),(-.227,.514,.006),(-.16,.65,.005),(-.11,.689,.008)],.0026,RUBBER,10,6)
    p.line((-.113,.687,.008),(-.085,.716,.008),.013,RED,13,12)
    return p.commit()

def case():
    p=Part('leather')
    p.box((0,.086,0),(.322,.197,.173),BROWN,11,.029,3)
    p.box((0,.167,0),(.337,.086,.181),DARK,11,.023,3)
    p.box((0,.156,-.091),(.32,.058,.019),WOOD,11,.009,3)
    for x in [-.095,.095]:
        p.box((x,.129,-.103),(.029,.103,.015),BROWN,11,.005,2)
        p.box((x,.122,-.114),(.032,.024,.009),BRASS,2,.003,2)
        p.box((x,.124,-.119),(.019,.011,.003),RUBBER,10)
    p.pipe([(-.072,.207,0),(-.065,.233,0),(-.051,.246,0),(.054,.246,0),(.068,.233,0),(.073,.207,0)],.008,BROWN,11,8)
    for x in [-.149,.149]:
        p.box((x,.019,0),(.02,.027,.161),DARK,11,.006,2)
    return p.commit()
export('hal.glb',[stand(),case()],blend=True)

