"""Shared cast sheet for the Blender character workshop.

All positions in millimetres. Each row owns an anatomy recipe, an individual
palette, costume interface, oral landmarks, hairstyle and accessory.
"""
from dataclasses import dataclass

@dataclass(frozen=True)
class Actor:
    name:str
    age:int
    female:bool
    skin:int
    hair:int
    iris:int
    dye:int
    trim:int
    cut:str
    accessory:str
    pigment:float
    # Eye globe pivot, closed-lid scale. Lip seam, front depth, resting seal.
    eye_y:float=82.7
    blink:float=.94
    lip:float=15.25
    depth:float=-109.
    seal:float=.129
    jaw:float=.418
    stubble:float=0.

ACTORS={
 '11':Actor('Alba',45,True,0x904c40,0x251e22,0x71442b,0x9c3e62,0xfae8c6,'layered','pearl',.853,
            eye_y=82.7,blink=.946,lip=20.25,depth=-116.7,seal=.14),
 '14':Actor('Inés',55,True,0xbe785e,0xb38b65,0x507774,0x316c77,0xffe6c6,'ash','turquoise',.316,
            eye_y=82.35,blink=.897,lip=20.31,depth=-113.8,seal=.13),
 '8': Actor('Teo',39,False,0x804d3f,0x251e1d,0x66442d,0xe97623,0xffcd6e,'short','hardhat',.94,
            eye_y=82.4,blink=.873,lip=10.6,depth=-112.4,seal=.092,stubble=.67),
 '10':Actor('Luz',28,True,0x9b6246,0x281e21,0x83532e,0xf3da54,0x3f4355,'fade','stud',.726,
            eye_y=82.9,blink=.966,lip=20.1,depth=-116.2,seal=.171),
 '7': Actor('Nico',38,False,0xd78e61,0x241d24,0x4a7263,0x477091,0xf7ebd2,'part','pilot',.183,
            eye_y=82.4,blink=.881,lip=11.6,depth=-110.2,seal=.093,stubble=.32),
 '6': Actor('Isa',32,True,0x7d4638,0x201c24,0x67452e,0x40b8a4,0xeee7d4,'tail','band',.962,
            eye_y=82.8,blink=.961,lip=20.3,depth=-119.1,seal=.17),
 '5': Actor('Hal',58,False,0xe0a47c,0x79594c,0x51736b,0xff9767,0x237172,'grey','cap',.117,
            eye_y=81.6,blink=.834,lip=10.9,depth=-106.7,seal=.078,stubble=.52)
}

ROLES={'0':'Alex','9':'Mira','12':'Rafa',**{k:a.name for k,a in ACTORS.items()}}
FEMALE={'9'}|{k for k,a in ACTORS.items() if a.female}

def rgb8(p):
    return p>>16,(p>>8)&255,p&255

def macro(female,young,old):
    group='female' if female else 'male'
    d={}
    for age,mix in [('young',young),('old',old)]:
        for ancestry,w in zip(['caucasian','african','asian'],mix):
            if w:d['macrodetails/'+ancestry+'-'+group+'-'+age]=w
    assert abs(sum(d.values())-1.)<.0001
    return d

def character(mix,features):
    # Abbreviated asset-family names are expanded into the verified manifest.
    reg={'eyebrows':'eyebrows','eyes':'eyes','chin':'chin','head':'head','mouth':'mouth','nose':'nose'}
    for key,value in features.items():
        name=key.split('-')[0]
        if name=='express':
            mix['expression/units/caucasian/'+key[8:]]=value
        elif key.startswith('eye-'):
            for side,w in zip('lr',value):
                mix['eyes/'+side+'-'+key]=w
        elif key=='cheek':
            for side,w in zip('lr',value):mix['cheek/'+side+'-cheek-bones-incr']=w
        elif name=='asym':mix['asym/'+key]=value
        elif value:
            mix[reg[name]+'/'+key]=value
    return mix

def anatomy():
    return {
     '11':character(macro(True,[.237,.198,.085],[.137,.343]),{
       'head-diamond':.141,'head-age-incr':.081,'chin-bones-incr':.129,'chin-prominent-incr':.049,
       'chin-width-incr':.084,'nose-width3-incr':.152,'nose-nostrils-width-incr':.111,
       'nose-curve-convex':.12,'eye-bag-incr':(.138,.153),'eye-corner2-up':(.071,.064),
       'cheek':(.227,.219),'mouth-scale-horiz-incr':.078,'mouth-laugh-lines-in':.116,
       'mouth-upperlip-volume-incr':.086,'mouth-lowerlip-volume-incr':.11,
       'eyebrows-angle-up':.087,'asym-nose-1-l':.22,'asym-mouth-2-r':.125,'asym-jaw-1-l':.081,
       'express-mouth-corner-puller':.024,'express-eyebrows-right-up':.112}),
     '14':character(macro(True,[.214,.062,.071],[.536,.117]),{
       'head-oval':.18,'head-age-incr':.156,'chin-width-decr':.079,'chin-prominent-incr':.133,
       'nose-curve-concave':.102,'nose-width3-decr':.067,'nose-hump-incr':.111,
       'eye-height2-incr':(.076,.082),'eye-bag-incr':(.197,.216),
       'eyebrows-angle-up':.109,'cheek':(.166,.144),'mouth-cupidsbow-incr':.094,
       'mouth-laugh-lines-in':.167,'mouth-scale-horiz-incr':.062,
       'mouth-lowerlip-volume-incr':.065,'mouth-upperlip-volume-incr':.088,
       'asym-jaw-1-l':.059,'asym-nose-1-l':.122,'asym-mouth-2-r':.116,
       'express-mouth-corner-puller':.046,'express-eyebrows-right-up':.054}),
     '8':character(macro(False,[.203,.401,.076],[.084,.236]),{
       'head-square':.234,'chin-width-incr':.29,'chin-height-incr':.125,
       'chin-bones-incr':.234,'nose-nostrils-width-incr':.228,'nose-nostrils-angle-down':.156,
       'nose-width3-incr':.248,'nose-curve-convex':.187,'eyebrows-angle-down':.078,
       'eye-bag-incr':(.097,.109),'cheek':(.177,.199),'mouth-scale-horiz-incr':.156,
       'mouth-lowerlip-volume-incr':.112,'mouth-angles-down':.081,
       'asym-jaw-1-l':.091,'asym-nose-1-l':.127,'asym-mouth-2-r':.109,
       'express-eyebrows-right-up':.048}),
     '10':character(macro(True,[.329,.46,.211],[]),{
       'head-invertedtriangular':.119,'chin-prominent-incr':.117,'chin-triangle':.151,
       'nose-curve-concave':.073,'nose-width3-incr':.076,'nose-nostrils-angle-up':.077,
       'eye-corner2-up':(.183,.159),'eye-height2-incr':(.136,.129),
       'eyebrows-angle-up':.168,'cheek':(.213,.225),'mouth-cupidsbow-incr':.068,
       'mouth-scale-horiz-incr':.113,'mouth-angles-up':.077,
       'mouth-lowerlip-volume-incr':.173,'mouth-upperlip-volume-incr':.143,
       'asym-jaw-1-l':.097,'asym-nose-1-l':.136,'asym-mouth-2-r':.191,
       'express-mouth-corner-puller':.067,'express-eyebrows-right-up':.12}),
     '7':character(macro(False,[.61,.086,.093],[.186,.025]),{
       'head-rectangular':.213,'chin-cleft-incr':.293,'chin-height-incr':.173,
       'chin-width-incr':.116,'chin-prominent-incr':.132,'nose-curve-convex':.274,
       'nose-nostrils-width-decr':.087,'nose-hump-incr':.187,
       'eye-bag-incr':(.112,.09),'eyebrows-angle-up':.144,
       'cheek':(.167,.112),'mouth-scale-horiz-decr':.081,'mouth-laugh-lines-in':.069,
       'asym-jaw-1-l':.078,'asym-nose-1-l':.117,'asym-mouth-2-r':.15,
       'express-mouth-corner-puller':.035,'express-eyebrows-right-up':.075}),
     '6':character(macro(True,[.151,.683,.123],[.017,.026]),{
       'head-oval':.092,'chin-bones-incr':.114,'chin-width-incr':.093,
       'nose-width3-incr':.136,'nose-nostrils-width-incr':.119,'nose-curve-concave':.084,
       'eye-height2-incr':(.089,.103),'eye-corner2-up':(.091,.087),
       'eyebrows-angle-up':.056,'cheek':(.152,.136),'mouth-cupidsbow-incr':.121,
       'mouth-upperlip-volume-incr':.168,'mouth-lowerlip-volume-incr':.191,
       'mouth-angles-up':.056,'asym-jaw-1-l':.068,'asym-nose-1-l':.178,
       'asym-mouth-2-r':.093,'express-mouth-corner-puller':.056}),
     '5':character(macro(False,[.268,.021,.022],[.655,.034]),{
       'head-round':.166,'head-age-incr':.196,'chin-width-incr':.137,
       'chin-prominent-incr':.057,'nose-curve-convex':.068,'nose-nostrils-angle-up':.119,
       'nose-width3-incr':.142,'nose-nostrils-width-incr':.183,
       'eye-bag-incr':(.267,.24),'eyebrows-angle-down':.084,
       'cheek':(.063,.103),'mouth-laugh-lines-in':.191,'mouth-scale-horiz-incr':.138,
       'mouth-angles-up':.117,'asym-jaw-1-l':.076,'asym-nose-1-l':.165,
       'asym-mouth-2-r':.147,'express-mouth-corner-puller':.096,'express-eyebrows-right-up':.041})
    }

