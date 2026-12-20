"""F88 chrome bumpers, automotive optics, grille, mirrors and street kit."""
from math import sin,cos,pi,tau
from form import steps,door,mat,contour
from trim import sign

def bumper(c,end):
    p=c.proxy
    y=.378 if end<0 else .413
    x=c.w-.013
    color=c.seal if c.police else c.pale if c.sport else c.silver
    def band(name,at,outer,w,h,r,col,n=2):
        z=end*(c.L-.172)
        profile=[(0,y+at+a,z,w+b,outer+b,r)
          for a,b in [(-h*.5,-.012),(-h*.5+.011,0),(h*.5-.011,0),(h*.5,-.009)]]
        return c.loft(name,profile,col,n=n)
    if p:
        c.box('Bumper',(0,y,end*(c.L-.144)),(x*2,.169,.288),color)
        return
    band('Five-mile bumper',0,.161,x-.007,.175,.1,color,4)
    band('Bumper rub strip',-.008,.171,x,.078,.099,c.seal,4)
    band('Inset fillet',.011,.172,x+.001,.026,.097,c.cast,4)
    for s in (-1,1):
        if not c.sport:
            c.box('Vertical bumper guard',(s*.441,y-.003,end*(c.L-.023)),
                (.068,.198,.069),c.seal,.017,steps=2)
        c.box('Wing reflector',(s*(x+.004),y,end*(c.L-.218)),
            (.014,.044,.094),mat(0xc7350f if end>0 else 0xd8691f,13),.005)
    c.box('Lower spoiler',(0,y-.136,end*(c.a-.084)),
       (x*1.86,.137,.222),c.pale,.031,steps=2)
    if end<0:
        c.box('Air dam',(0,y-.124,-c.a-.03),(1.051,.095,.023),c.void,.01)
        for i in (-1,1):
            c.box('Air vane',(0,y-.124+.018*i,-c.a-.042),(1.021,.009,.013),c.seal)
        for s in (-1,1):
            c.box('Driving lamp shroud',(s*.671,y-.132,-c.a-.027),(.216,.104,.042),c.seal,.013)
            c.lens('Driving lamp',4,[[(s*x,y-.132+h,-c.a-.049)for x in (.58,.76)]
                for h in (-.036,.036)],0xdac285,(0,0,-1))
    else:
        for i in range(2 if c.police else 1):
            x=-.653+.086*i
            rows=[[(x+.037*cos(a),.206+.037*sin(a),z)for a in steps(0,tau,14)]
              for z in (c.a-.157,c.a+.058)]
            c.meshgrid('Tailpipe','body',rows,c.silver)
            c.line('Rolled exhaust lip',rows[-1][:-1],.004,c.chromium,loop=True)
            c.mesh('Exhaust core','body',[(x+.037*cos(a),.206+.037*sin(a),c.a+.056)
              for a in steps(0,tau,14)[:-1]],[list(range(14))],c.void,False)

def plate(c,end,y,z):
    p=c.proxy
    c.box('Plate recess',(0,y,z),(.498,.147,.027),c.seal,.01)
    c.lens('Plate enamel',9,[[(end*x,y+h,z+end*.015)for x in (-.227,.227)]
      for h in (-.057,.057)],0xf2e5bf if c.cab else 0xe7e1d7,(0,0,end))
    if p:return
    registration={'cab':'BR-087','patrol':'SSP-07','saloon':'LX-28'}[c.key]
    sign(c,'Registration',registration,lambda u,v:(end*u,y+v,z+end*.0175),
      .311,.071,c.void,weight=.138)
    for s in (-1,1):
        c.box('Plate screw',(s*.205,y,z+end*.017),(.007,.009,.005),c.cast)

def lights(c,end):
    p=c.proxy
    front=end<0
    z=end*c.a
    lower=.528 if front else .59
    hi=min(c.belt(z)-.056,.783 if front else .823)
    y=(hi+lower)*.5
    scale=c.w/.955
    if front:
        c.box('Radiator frame',(0,y,z-.013),(.826*scale,hi-lower+.043,.042),
          c.chromium if c.cab else c.cast,.014)
        c.box('Grille mesh',(0,y,z-.035),(.788*scale,hi-lower+.008,.017),c.void,.006)
        if not p:
            if c.cab:
                for i in range(-9,10):
                    c.box('Upright grille slat',(.039*i*scale,y,z-.044),
                      (.007,hi-lower-.008,.015),c.silver)
            for h in steps(lower+.021,hi-.021,3 if c.cab else 6):
                c.box('Grille rail',(0,h,z-.051),(.776*scale,.005,.006),c.cast if c.police else c.silver)
            c.box('Medallion frame',(0,y,z-.059),(.124,.091,.012),c.silver,.005)
            c.box('Medallion enamel',(0,y,z-.065),(.108,.077,.009),c.royal,.004)
            sign(c,'Grille monogram','B' if c.cab else 'V' if c.police else 'L',
              lambda a,b:(-a,y+b,z-.071),.046,.048,c.chromium,weight=.188,slant=.173)
            plate(c,-1,.371,-c.L-.003)
    else:
        c.box('Lamp surround',(0,y,z+.014),(1.699*scale,hi-lower+.036,.038),
          c.ebony,.013)
        plate(c,1,y-.003,z+.044)
        if not p:
            c.box('Boot release',(0,hi+.057,z+.013),(.269,.031,.038),c.silver,.012)
            c.box('Barrel',(0,hi+.02,z+.014),(.027,.027,.014),c.cast,.004)
            c.line('Boot lip brightwork',[(-.729,hi+.018,z+.007),(-.17,hi+.018,z+.007),
               (.17,hi+.018,z+.007),(.729,hi+.018,z+.007)],.004,c.chromium)
            make={'cab':'BRISA','saloon':'ALTO','patrol':'SSP'}[c.key]
            sign(c,'Script',make,lambda a,b:(a-.549,hi+.048+b,z+.006),
              .247,.037,c.chromium,weight=.143,slant=.12)
            c.line('Boot seam',[(-.344,.491,z+.001),(-.344,.559,z+.001),
              (-.308,.573,z+.001),(.308,.573,z+.001),(.344,.559,z+.001),
              (.344,.491,z+.001)],.003,c.void)
    for s in (-1,1):
        turn=1 if s<0 else 2
        if front:
            c.box('Headlamp frame',(s*.626*scale,y,z-.014),(.421*scale,hi-lower+.037,.044),
              c.ebony,.012)
            if c.sport:
                banks=[(.429,.758,lower,hi,6,0xcacdd0),(.769,.823,lower,hi,turn,0xdb792d)]
            else:
                banks=[(.431,.593,lower,hi,6,0xe2dfcc),(.606,.757,lower,hi,6,0xd7d5c9),
                  (.769,.823,lower,hi,turn,0xc8671f)]
        else:
            c.box('Taillight plinth',(s*.555*scale,y,z+.034),(.58*scale,hi-lower+.024,.022),
               c.seal,.008)
            banks=[(.281,.40,lower,y-.004,3,0xe1deda),(.281,.40,y+.004,hi,0,0xc92311),
               (.409,.688,lower,hi,0,0xb81512),(.697,.829,lower,y-.004,0,0xca2514),
               (.697,.829,y+.004,hi,turn,0xe87513)]
        for a,b,lo,top,role,col in banks:
            # Rounded, pressed optical lenses. Keep the lamp coordinates
            # local to each reflector for the runtime glass-fluting shader.
            def lens(x,h):
                bulge=sin(pi*(x-a)/(b-a))*.006+sin(pi*(h-lo)/(top-lo))*.004
                return (s*x*scale,h,z+end*((.04 if front else .049)+bulge))
            if p:rows=[[lens(x,h)for x in (a,b)]for h in (lo,top)]
            else:
                r=min(.011,(b-a)*.16)
                rows=[[lens(x,h)for x in (a+d,a+r,(a+b)*.5,b-r,b-d)]
                  for h,d in ((lo,r*.664),(lo+r,0),((lo+top)*.5,0),(top-r,0),(top,r*.664))]
            c.lens('Reflector cell',role,rows,col,(0,0,end))
            if not p and role==0 and b-a>.21:
                for h in (lo+(top-lo)*.319,lo+(top-lo)*.681):
                    c.line('Ruby glass ridge',[lens(x,h)for x in steps(a+.004,b-.004,6)],
                      .0027,mat(0x75100c,13))
        if p:continue
        for h in (lower-.007,hi+.007):
            c.line('Optic bead',[(s*scale*x,h,z+end*(.04 if front else .049))
               for x in ((.422 if front else .275),.834)],.004,c.chromium if c.cab else c.cast)
        # Corner markers are laid along the curved fender rather than floating
        # on the flat tail panel.
        h=y-.012
        stations=[end*(c.a-u)for u in (.028,.081,.128)]
        rows=[[c.side(s,t,h+v,.005)for t in stations]for v in (-.034,.034)]
        c.lens('Corner indicator',turn if front else 0,rows,
           0xe17920 if front else 0xbb180d,(s,0,0))

def mirrors(c,s):
    if c.proxy:return
    part=door(s)
    h=c.belt(c.f)+.04;z=c.f+.167
    c.line('Mirror stalk',[(s*.869,h-.074,z-.014),(s*.957,h-.005,z-.005),
       (s*1.004,h+.005,z)],.021,c.seal,part)
    cx=s*(c.w+.094)
    rows=[]
    for q,r in [(-.074,.44),(-.05,.86),(-.022,1),(.025,1),(.035,.958)]:
        rows.append([(cx+s*x,h+.033+v,z+q+x*.142)
          for x,v in contour(0,0,.118*r,.069*r,.034*r,2)])
    c.rings('Mirror shell',rows,c.paint if c.sport else c.ebony,part)
    border=[(cx+s*x,h+.033+v,z+.039+x*.142)
      for x,v in contour(0,0,.107,.058,.031,3)]
    c.mesh('Silvered side glass',part,border,[list(range(len(border)))],c.mirror,False)
    c.line('Mirror glass seal',border,.005,c.gasket,part,True)

def quarter_details(c):
    # A telescopic aerial on the deck, and the filler flap set into the
    # opposite rear quarter. The boot hinge remains inside the clear area.
    y=c.belt(1.919)+.018
    x=.687
    h=.317 if c.sport else .544
    c.box('Aerial ferrule',(x,y,1.919),(.044,.045,.045),c.chromium,.011)
    path=[(x,y+.012,1.919),(x,y+.115,1.932),(x-.006,y+h,2.033)]
    c.line('Aerial mast',path,.0038,c.cast)
    c.box('Aerial cap',path[-1],(.013,.025,.013),c.seal,.005)
    z0=c.axles[-1][2]+c.axles[-1][3]+.197
    rim=[c.side(-1,z0+z,.682+u,.0017)for z,u in contour(0,0,.089,.071,.021,3)]
    c.line('Filler door seam',rim,.003,c.void,loop=True)
    c.line('Filler release',[c.side(-1,z0+.074,h,.003)for h in (.663,.699)],.004,c.seal)

def spoiler(c):
    z=c.a-.169;y=c.belt(z)+.017
    for part in ('street','rally'):
        h=.075 if part=='street' else .121
        for s in (-1,1):
            c.box('Boot pedestal',(s*.528,y+h*.45,z),(.041,h+.042,.095),c.seal,.009,part,.274)
        c.box('Airfoil',(0,y+h,z), (c.w*1.73,.038,.145),c.paint,.016,part,-.126,2)

def fascia(c):
    for end in (-1,1):
        lights(c,end)
        bumper(c,end)
        mirrors(c,end)
    if not c.proxy:
        spoiler(c)
        quarter_details(c)
