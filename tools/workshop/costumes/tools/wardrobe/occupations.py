"""Tools carried by the people of Solara, modelled in millimetres."""
from math import atan2, cos, pi, sin
import bpy
import bmesh
from mathutils import Matrix, Vector
from atelier import oval, rounded, mm

BLACK = 0x24252A
STEEL = 0x919392
NICKEL = 0xC5BBAA
BRASS = 0xB6864B
GOLD = 0xDFBC80
CREAM = 0xE0D3AE
JADE = 0x285A55
OXIDE = 0xA7493F
NAVY = 0x243546
RUBBER = 10
METAL = 2
LENS = 3
CLOTH = 11


def swivel(pivot, angle, axis='Z'):
    """An assembly can turn against a lapel or rest on an angled seam."""
    move = Matrix.Translation(Vector(mm(*pivot)))
    transform = move @ Matrix.Rotation(angle, 4, axis) @ move.inverted()
    def apply(obj):
        obj.data.transform(transform)
        return obj
    return apply


def sew(fit, x, y, *materials):
    if not materials:
        materials = ('Outer shell', 'Facing and plackets', 'Ribbed undershirt')
    return fit.depth(x, y, *materials)


def tangent(fit, x, y, span=11., *surfaces):
    depth = sew(fit, x, y, *surfaces)
    level = sew(fit, x+span, y, *surfaces) - sew(fit, x-span, y, *surfaces)
    return depth, swivel((x, y, depth), atan2(level, 2*span))


def hanging(fit, start, sink, left, right, radius, colour, alloy=True):
    """Fit the two sides of a worn chain or lanyard to the moving chest."""
    surfaces = ['Clavicles and throat', 'Ribbed undershirt', 'Outer shell']
    for side, profile in ((-1, left), (1, right)):
        pts = [(0., start, sink)]
        for x, height in profile:
            x *= side
            d = fit.depth(x, height, *surfaces)
            t = max(0., min(1., (height-548.)/31.))
            d += radius*(1.12-.6*t) - 13.*t*t
            # Cross the rounded, three-millimetre rib between contact
            # samples without burying the necklace in the folded border.
            d += 3.4*max(0., 1.-abs(height-522.)/23.)
            # Smooth the first fall directly under the knot.
            if height-start < 21.:
                d = max(d, sink - .25*(height-start))
            pts.append((x, height, d))
        fit.wire('Rope • fold over shoulder', pts, radius, colour,
                 sides=6, resolution=3, kind=METAL if alloy else CLOTH)
        if alloy:
            for index in (2, 4, 6):
                x, y, d = pts[index]
                p, q = pts[index-1], pts[index+1]
                pitch = atan2(q[1]-p[1], q[0]-p[0])
                fit.plate('Rope • barrel', (x, y, d), oval(4.3, 2.9, 8),
                          2.4, BRASS if index == 4 else GOLD, angle=pitch, bevel=.36)


def alba(fit):
    """35 mm camera, bellows, raised dials and curved leather strap."""
    camera_body(fit)
    P, W = fit.plate, fit.wire
    # Stack separate filter rings around the convex front glass.
    for name, diameter, aperture, depth, width, colour, kind in [
            ('Filter seat', 50.8, 39., 258.8, 3.84, BLACK, RUBBER),
            ('Filter • edge', 49.9, 41.8, 260.5, 1.73, STEEL, METAL),
            ('Filter • anodised', 47.9, 41.6, 262.1, 2.67, BLACK, RUBBER),
            ('Filter • brass key', 46.5, 43.9, 263.76, 1.21, BRASS, METAL)]:
        P(name, (0., 365., depth), oval(diameter, diameter, 28), width,
          colour, hole=oval(aperture, aperture, 28), bevel=.18, kind=kind)
    # A lens cap cord, with an eye at the base of the barrel.
    W('Filter leash', [(-21.7, 345., 256.), (-26., 332., 245.),
                       (-42., 319., 213.), (-62., 334., 194.),
                       (-72., 384., 192.), (-65., 396., 187.)], .94, BLACK, kind=RUBBER)
    W('Leash eye', [(-18., 343., 252.), (-20., 341., 257.),
                    (-23., 344., 258.), (-22., 348., 253.)], 1.12, STEEL)
    # Engraved stops and the orange registration mark sit outside the glass.
    for j in range(9):
        a = (j-4)*.117
        r = 24.7
        P('Stop • mark', (r*sin(a), 365.+r*cos(a), 259.9),
          rounded(.86 if j else 1.42, 2.43 if j % 2 == 0 else 1.35, .29, 1),
          .53, OXIDE if j == 4 else CREAM, bevel=.08, kind=RUBBER, angle=-a)
    # Recessed flash socket, winding lever and release at the top.
    P('Pentaprism • face', (0., 409.1, 199.), rounded(32., 13., 2.1),
      3.8, BLACK, kind=RUBBER, bevel=.83)
    for j in (-1, 0, 1):
        P('Prism • enamel', (j*5., 409.2, 201.15), rounded(2.42, 7.3, .61, 2),
          .81, BRASS if j == 0 else NICKEL, bevel=.17, angle=.48)
    flip = swivel((0., 421., 178.), pi*.5, 'X')
    flip(P('Flash shoe • floor', (0., 421., 178.), rounded(20.3, 20., 1.9),
           2.76, STEEL, bevel=.42))
    for sign in (-1, 1):
        flip(P('Flash shoe • jaw', (sign*9., 421., 180.9), rounded(3.8, 19.5, .82),
               3.8, NICKEL, bevel=.45))
    flip(P('Flash • contact', (0., 421., 179.85), oval(4.1, 4.1, 9), 1.43, GOLD, bevel=.26))
    W('Film advance', [(49., 411., 183.), (54., 417., 182.),
                       (69., 416., 179.), (77., 415., 170.)], 2.25, STEEL)
    W('Advance grip', [(67., 416., 180.), (73., 416., 176.),
                       (77., 415., 170.)], 3.21, BLACK, kind=RUBBER)


def ines(fit):
    """Family locket in rolled, partially oxidised brass on a fine chain."""
    P, W = fit.plate, fit.wire
    d = sew(fit, 0., 464., 'Ribbed undershirt', 'Clavicles and throat') + 4.6
    centre = (0., 464., d)
    P('Locket • back', centre, oval(27., 34., 24), 6.6, BRASS, bevel=1.27, tilt=-.128)
    P('Locket • bezel', (0., 464., d+3.), oval(26., 33.2, 24), 2.52,
      GOLD, hole=oval(21.9, 28.8, 24), bevel=.5, tilt=-.128)
    P('Locket • enamel', (0., 464., d+3.), oval(22., 29., 22), 2.22, JADE,
      bevel=.68, kind=LENS, tilt=-.128)
    # A pair of flying gulls is engraved as separate closed raised strokes.
    for scale, cx, cy in ((1., -1.6, 464.4), (.57, 2.7, 469.9)):
        outline = [(-8., .4), (-6., 1.35), (-4., 1.71), (-1.9, 1.12),
                   (0., -.13), (2., .77), (4.38, 1.01), (6.6, .32),
                   (8., -1.06), (5.8, -.41), (3.3, -.29), (1., -1.14),
                   (.15, -2.82), (-1.42, -1.11), (-3.47, -.08), (-5.85, .24)]
        P('Locket • gull', (cx, cy, d+4.57-(cy-464.)*.128),
          [(x*scale, y*scale) for x, y in outline], .82,
          GOLD, bevel=.0, angle=.21, tilt=-.128)
    W('Locket • hinge pin', [(-12.98, 458., d+.5), (-13.4, 464., d),
                             (-12.98, 470., d-.56)], 1.28, GOLD)
    for y in (459.8, 464., 468.2):
        P('Hinge', (-12.44, y, d-.128*(y-464)), rounded(4.9, 3.5, 1.07),
          3.7, BRASS, bevel=.6)
    P('Locket • clasp', (13.5, 464., d+1.1), rounded(3., 6., .94), 2.9,
      GOLD, bevel=.42)
    P('Locket • bail', (0., 481.9, d-2.7), oval(7.7, 10.1, 16), 2.41, GOLD,
      hole=oval(4.5, 6.9, 16), bevel=.45)
    profile = [(9., 488.), (18., 493.), (26., 500.), (32., 507.), (37., 515.),
               (43., 528.), (48., 540.), (53., 549.), (58., 559.), (60., 570.)]
    hanging(fit, 484.1, d-2.72, profile, profile, 1., GOLD)


def teo(fit):
    """Late-eighties marine VHF, clip, ribbed speaker and emergency channel."""
    P, W = fit.plate, fit.wire
    x, y = -109., 442.
    z, mount = tangent(fit, x, y, 15.)
    z += 13.
    def block(name, xoff, yoff, depth, width, height, thickness, colour=BLACK,
              radius=1.2, edge=.27, kind=RUBBER):
        return mount(P('VHF • '+name, (x+xoff, y+yoff, z+depth),
                       rounded(width, height, radius, 2), thickness,
                       colour, bevel=edge, kind=kind))
    def loop(name, path, r, colour=BLACK, kind=RUBBER):
        return mount(W('VHF • '+name, [(x+a,y+b,z+d) for a,b,d in path],
                       r, colour, kind=kind))
    block('alligator clip', 0., 4., -12., 26., 48., 11., BRASS, 2.1, 1.2, METAL)
    block('chassis', 0., 0., 0., 50., 84., 29., 0x292731, 6., 3.1)
    block('bezel', 0., 1., 13.8, 48., 78., 5.2, 0x34353B, 4.9, 1.1)
    block('speaker', 0., -11., 16.8, 39., 34., 1.9, 0x19191E, 2.6, .38)
    for k in range(6):
        block('rib', 0., -23.5+5.*k, 18.1, 35., 2.2, 1.66, 0x454947, .97, .44)
    block('channel • trim', -.2, 22., 17., 40., 20., 2.27, STEEL, 2.4, .45, METAL)
    block('channel • polariser', -.2, 22., 18.58, 36., 16., 1.26,
          0x4F685D, 1.51, .28, LENS)
    # Seven-segment readout physically recessed under the top lip.
    for index,(dx,dy) in enumerate([(-9.,3.),(-9.,-3.),(-2.,3.),(-2.,-3.),(5.,-3.),
                                   (1.5,6.),(1.5,0.),(1.5,-6.)]):
        w,h=(1.34,4.7) if index<5 else (5.4,1.3)
        block('channel 16', -dx, 22.+dy, 19.27, w, h, .34, 0x263230, .46, .06)
    block('transmit key', -25., 11.6, -.2, 5.2, 24., 13., OXIDE, 2.28, .9)
    block('seal', 26., 18., 2., 4.42, 18., 11., 0x262525, 1.9, .85)
    block('squelch', 13., 44., 0., 11.7, 11., 13., STEEL, 1.7, .74, METAL)
    block('volume', -2., 46., 0., 13., 14., 15., 0x24252A, 2.2, 1.13)
    for i in range(-1,2):
        block('knurl', -2.+i*3.4, 47., 7.4, 1.1, 9.7, 1.02, 0x4D4F4F, .34, .15)
    loop('aerial • socket', [(-17., 39., 0.), (-17., 49., 0.)], 5.7, STEEL, METAL)
    loop('aerial • boot', [(-17., 47., 0.), (-17.4, 55., 0.),
                          (-18., 61., -.5)], 4.82)
    loop('aerial • whip', [(-17., 52., 0.), (-19., 78., -1.),
                          (-22., 108., -6.)], 2.98)
    loop('aerial • cap', [(-21.7, 105., -5.6), (-22., 109., -6.)], 3.57)
    loop('retaining loop', [(13., -40., -7.), (23., -55., -4.),
                            (28., -67., -11.), (15., -73., -22.)], 1.32, 0x393735)
    for sign in (-1, 1):
        for h in (-31., 31.):
            mount(P('Cover bolt', (x+sign*20.8, y+h, z+16.8), oval(2.42, 2.42, 8),
                    1.61, NICKEL, bevel=.33))


def nico(fit):
    """Port rescue pilot's enamel wings and embroidered shoulder ranks."""
    P, W = fit.plate, fit.wire
    for side in (-1, 1):
        x, y = side*133., 543.
        d, sit = tangent(fit, x, y, 12., 'Outer shell')
        sit(P('Rank • broadcloth', (x, y, d+3.), rounded(37., 39., 4.2),
              8.31, NAVY, angle=-.23*side, tilt=-.36, bevel=1.51, kind=CLOTH))
        for index in (-1, 0, 1):
            delta = index*7.8
            sit(P('Rank • braid', (x+.23*side*delta, y+delta, d+7.61-.36*delta),
                  rounded(32., 4.3, .92), 1.96, GOLD, angle=-.23*side,
                  tilt=-.36, bevel=.39, kind=CLOTH))
        sit(P('Rank • rivet', (x+side*2., y+15., d+2.6),
              oval(5., 5., 10), 2.7, BRASS, bevel=.54, tilt=-.36))
    x, y = -95., 449.
    d, mount = tangent(fit, x, y, 21.)
    d += 5.4
    for side in (-1, 1):
        for i in range(3):
            length=35.-6.*i
            root, tip=5., length
            y0, y1=5.1-5.15*i, 11.9-6.85*i
            feather=[(root,y0-4.),(tip-7.,y1-5.3),(tip,y1-.64),(tip-.35,y1+.58),
                     (tip-9.,y1-.6),(root,y0+1.5)]
            mount(P('Wings • feather', (x, y, d), [(side*a,b) for a,b in feather],
                    3.34, GOLD if i<2 else BRASS, bevel=.31, tilt=-.14))
            mount(W('Wings • vane', [(x+side*6.2,y+y0-1.42,d+2.-.14*y0),
                                      (x+side*(tip-7.),y+y1-2.8,d+2.11-.14*y1),
                                      (x+side*(tip-3.3),y+y1-1.5,d+1.94-.14*y1)],
                    .48, BRASS if i<2 else GOLD))
    mount(P('Wings • centre', (x,y,d+1.), oval(18.9,19.5,17), 3.1,
            BRASS, bevel=.62, tilt=-.14))
    mount(P('Wings • rim', (x,y,d+2.6), oval(18.1,18.5,17), 1.82,
            GOLD, bevel=.29, hole=oval(14.1,14.6,17), tilt=-.14))
    mount(P('Wings • blue enamel', (x,y,d+2.61), oval(14.1,14.6,17), 1.38,
            NAVY, bevel=.39, kind=LENS, tilt=-.14))
    mount(P('Wings • rotor', (x,y,d+3.45), rounded(11.9,1.94,.76), 1.16,
            NICKEL, bevel=.23, angle=.58, tilt=-.14))
    mount(P('Wings • axle', (x,y,d+4.1), oval(2.84,2.84,9), 1.25, GOLD, bevel=.29))


def isa(fit):
    """A chrome pea whistle with a braided lanyard and rescue patch."""
    P, W = fit.plate, fit.wire
    z = fit.depth(0., 410., 'Ribbed undershirt', 'Facing and plackets')+14.7
    profile = [(9., 431.), (17., 443.), (25., 464.), (34., 486.),
               (43., 512.), (49., 535.), (55., 550.), (61., 565.), (61., 570.)]
    hanging(fit, 424.6, z-6.1, profile, profile, 2.98, 0xC75C43, False)
    P('Whistle • knot', (0., 425., z-6.), rounded(11.9, 9.1, 2.6),
      8.73, NAVY, bevel=1.6, kind=RUBBER)
    P('Whistle • ring', (0., 418., z-2.8), oval(10.3, 11., 16), 2.82,
      NICKEL, hole=oval(7., 7.7, 16), bevel=.47)
    body = swivel((0., 420., z), -.13, 'Y')
    body(P('Whistle • drum', (0., 402.1, z), oval(25.1, 25.1, 21), 19., STEEL,
           bevel=1.61))
    body(P('Whistle • rim', (0., 402.1, z+9.4), oval(24.4, 24.4, 21), 2.78,
           NICKEL, hole=oval(18.9, 18.9, 21), bevel=.48))
    body(P('Whistle • press mark', (0., 402.1, z+9.3), oval(18.4, 18.4, 19), 1.24,
           STEEL, bevel=.34))
    body(P('Whistle • star', (0., 402.1, z+10.2), oval(5.1, 5.1, 10), 1.53,
           BRASS, bevel=.33))
    body(P('Whistle • air chamber', (5., 386.8, z),
           [(-6., 6.), (4., 13.6), (7.4, 10.), (4.8, -14.), (-4.2, -14.)],
           17.12, STEEL, bevel=1.07))
    body(P('Whistle • window', (6., 391., z+8.8), rounded(7.21, 3.08, .74), 1.05,
           BLACK, angle=.23, bevel=.18, kind=RUBBER))
    body(P('Whistle • bite', (5., 375., z), rounded(11.3, 8.16, 1.24), 18.37,
           OXIDE, bevel=1.39, kind=RUBBER))
    body(W('Whistle • attachment', [(-4., 412., z), (-5., 416., z+1.),
                                  (-3., 419., z+.3), (0., 418., z-2.),
                                  (2., 414., z-1.6)], 1.22, NICKEL))
    x, y = 100., 449.
    d, mount = tangent(fit,x,y,15.)
    mount(P('Rescue • patch', (x, y, d+4.4), oval(43., 43., 24),
            4.7, NAVY, bevel=.87, kind=CLOTH, tilt=-.21))
    mount(P('Rescue • buoy', (x, y, d+6.78), oval(36., 36., 24),
            2.34, CREAM, bevel=.42, kind=CLOTH, tilt=-.21,
            hole=oval(25.5, 25.5, 24)))
    for i in range(4):
        a = i*pi/2.
        offset = 15.46*sin(a)
        mount(P('Buoy • band', (x+15.46*cos(a), y+offset, d+7.86-offset*.21),
                rounded(6.7, 7.86, 1.28), 1.17, OXIDE,
                angle=a, bevel=.39, kind=CLOTH, tilt=-.21))


def luz(fit):
    """The racing jacket keeps a flat, glove-friendly pull and an enamel pin."""
    P, W = fit.plate, fit.wire
    z = max(fit.depth(u, 373., 'Facing and plackets') for u in (-3.,3.))
    P('Slider • seat', (0., 373., z+2.7), rounded(15.7, 20.8, 4.2), 8.1,
      0x756D65, bevel=1.43)
    P('Slider • upper race', (0., 374., z+6.7), rounded(11.1, 14., 2.3),
      3.4, STEEL, bevel=.72)
    W('Slider • pivot', [(0., 380., z+6.3), (0., 378., z+11.8),
                         (-.53, 373., z+13.5), (-1., 369., z+7.8)],
      1.83, NICKEL, sides=8)
    P('Slider • handle', (-2.82, 357., z+11.), rounded(14.8, 35., 3.62),
      3.14, NICKEL, bevel=.47, angle=-.116,
      hole=[(x, y+5.) for x,y in rounded(8.81, 19.7, 2.7)])
    P('Slider • rubber stamp', (-4., 346., z+12.61), rounded(14.22, 10., 2.64),
      3.37, OXIDE, bevel=.74, angle=-.116, kind=RUBBER)
    for i in (-1,0,1):
        P('Grip • rib', (-4.+i*3.13, 346.-i*.36, z+14.47),
          rounded(1.47, 6., .61), 1.15, 0xCE7252, bevel=.26, kind=RUBBER, angle=-.116)
    x, y = 96., 439.
    d, sit = tangent(fit, x, y, 15.)
    sit(P('Flag • back', (x, y, d+5.), rounded(36., 22., 3.7),
          5.71, BRASS, bevel=.93, angle=.12, tilt=-.21))
    sit(P('Flag • enamel', (x, y, d+7.9), rounded(33.3, 19.35, 2.68),
          1.7, BLACK, bevel=.39, angle=.12, tilt=-.21, kind=RUBBER))
    for j in range(3):
        for i in range(6):
            if (i+j)%2:
                continue
            u, v = (i-2.5)*5.1, (j-1.)*5.12
            sit(P('Flag • square', (x+u-.12*v, y+v+.12*u, d+8.72-.21*(v+.12*u)),
                  rounded(4.95, 4.93, .49, 1), .92,
                  OXIDE if (j,i)==(0,0) else CREAM, angle=.12,
                  bevel=.14, kind=LENS, tilt=-.21))
    for side in (-1,1):
        sit(W('Flag • pin', [(x+side*9., y-4., d+2.8), (x+side*9., y, d-1.8),
                             (x+side*6., y+3., d-.7)], .93, BRASS))


def hal(fit):
    """Smoke-brown sunglasses, one folded temple hooked over a placket."""
    P, W = fit.plate, fit.wire
    x0, y0 = 38., 401.
    z0 = fit.depth(x0, y0, 'Outer shell', 'Facing and plackets')+15.
    pivot = swivel((x0, y0, z0), -.136, 'Y')
    tortoise, lens, brass = 0x513E35, 0x4B4941, 0xB69463
    for side in (-1,1):
        y = y0+side*34.7
        centre = (x0, y, z0)
        # Flatten the top edge of each otherwise round frame.
        def rim(w, h):
            return [(x*(.96+.06*cos(2*t*pi/24.)), u*.97+.024*x*side)
                    for t,(x,u) in enumerate(oval(w,h,24))]
        pivot(P('Sunglasses • acetate', centre, rim(44.6, 55.8),
                5.46, tortoise, hole=rim(38.1, 49.4), kind=RUBBER, bevel=.93))
        pivot(P('Sunglasses • lens', centre, rim(38.31, 49.7), 2.43,
                lens, kind=LENS, bevel=.73))
        pivot(P('Sunglasses • hinge', (x0-12., y+22.1*side, z0),
                rounded(8.3, 9.5, 2.34), 7.3, tortoise, kind=RUBBER,
                angle=.61*side, bevel=1.31))
        for n in (-1, 1):
            pivot(P('Sunglasses • stud', (x0-12.+n*1.6, y+(22.1+n*1.1)*side, z0+3.85),
                    oval(1.95, 1.95, 8), 1.11, brass, bevel=.23))
        pivot(W('Sunglasses • nose pad', [(x0+7., y-24.*side, z0),
                                         (x0+8., y-26.*side, z0-2.8),
                                         (x0+8.5, y-27.*side, z0-5.3)], 2.36,
                0x806758, kind=RUBBER))
    for j in (0., -8.7):
        pivot(W('Sunglasses • bridge', [(x0+j, y0-9., z0),
                                        (x0+j-1.7, y0, z0+1.34),
                                        (x0+j, y0+9., z0)], 2.08, tortoise, kind=RUBBER))
    pivot(W('Sunglasses • temple', [(x0-12.5, y0-56., z0-2.1),
                                    (x0-15., y0-29., z0-5.9),
                                    (x0-14., y0+40., z0-7.9),
                                    (x0-6., y0+56., z0-13.)], 2.65, tortoise, kind=RUBBER))
    pivot(W('Sunglasses • hooked arm', [(x0-12., y0+56., z0-2.5),
                                        (x0-13., y0+54., z0-12.3),
                                        (x0-22., y0+45., z0-24.),
                                        (x0-29., y0+19., z0-36.)], 3.16, tortoise, kind=RUBBER))


def finish_costume(fit):
    {5: hal, 6: isa, 7: nico, 8: teo, 10: luz, 11: alba, 14: ines}[fit.style](fit)


def camera_strap(fit, side):
    """Sweep a stitched, rounded leather ribbon around the neck and lapel."""
    W, P = fit.wire, fit.plate
    guide = [(68., 397., 183., 12.), (70., 406., 174., 13.),
             (78., 421., 159., 18.), (88., 445., 139., 19.),
             (102., 486., 120., 19.), (112., 518., 104., 19.),
             (116., 539., 77., 19.), (114., 553., 67., 19.),
             (109., 567., 50., 19.), (105., 579., 28., 19.),
             (100., 585., 7., 19.), (94., 586., -20., 19.),
             (83., 584., -48., 19.), (60., 581., -72., 19.),
             (32., 577., -83., 19.), (0., 575., -85., 19.)]
    knots=[]
    lapel='Left lapel' if side<0 else 'Right lapel'
    for x,y,d,w in guide:
        if 421. <= y <= 544.:
            # Fitted support across the width of the strap. It lies over
            # both layers when the lapel turns back towards the shoulder.
            edge = max(fit.depth((x+b*w)*side, y, 'Outer shell', lapel)
                       for b in (-.43, 0., .43))
            d=max(d,edge+3.1)
        knots.append(Vector((x*side,y,d,w)))
    # Cardinal cubic creates a continuous centreline with no corners.
    samples=[]
    for i in range(len(knots)-1):
        p,q=knots[i],knots[i+1]
        a=(q-knots[max(i-1,0)])*.5
        b=(knots[min(i+2,len(knots)-1)]-p)*.5
        for j in range(3):
            u=j/3
            samples.append(p+(q-p)*(u*u*(3.-2.*u))+a*(u*(1.-u)**2)-b*(u*u*(1.-u)))
    samples.append(knots[-1])
    path=[Vector(mm(*value[:3])) for value in samples]
    seams=[[],[]]
    coords, faces = [],[]
    ring = 8
    for i,centre in enumerate(path):
        direction = (path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
        if i==0:
            along=Vector((side,0.,0.))
            along=(along-direction*along.dot(direction)).normalized()
        else:
            along=previous.rotation_difference(direction) @ along
        previous=direction
        out=direction.cross(along).normalized()*side
        width=samples[i][3]
        for x,y in rounded(width,2.52,.79,1):
            coords.append(centre+along*(x*.001)+out*(y*.001))
        if i:
            for j in range(ring):
                a=(i-1)*ring+j
                b=(i-1)*ring+(j+1)%ring
                faces.append((a,b,b+ring,a+ring))
        for index,edge in enumerate((-1,1)):
            a=centre+along*((width*.5-1.6)*edge*.001)+out*.00125
            if i%2==0 or i+1==len(path):
                seams[index].append((a.x*1000,a.z*1000,a.y*1000))
    faces.append(tuple(range(ring)))
    faces.append(tuple(range(len(coords)-ring,len(coords))))
    strap=bpy.data.meshes.new('Padded strap')
    strap.from_pydata(coords,[],faces)
    work=bmesh.new()
    work.from_mesh(strap)
    bmesh.ops.recalc_face_normals(work,faces=list(work.faces))
    for f in work.faces:
        f.smooth=True
    work.to_mesh(strap)
    work.free()
    strap.update()
    fit.attach('Camera • bridle leather',strap,0x292639,RUBBER)
    for points in seams:
        W('Camera • linen thread',points,.53,0xB89871,resolution=2,kind=CLOTH)
    x,y,d,_=knots[2]
    P('Strap • nickel keeper',(x,y,d+1.6),rounded(23.6,15.2,2.28),3.,
      NICKEL,hole=rounded(19.2,10.6,1.63),angle=-side*.43,tilt=-.67,bevel=.36)
    W('Camera • D-ring',[(63.*side,393.,184.),(68.*side,402.,185.),
                          (79.*side,401.,184.),(78.*side,389.,184.),
                          (68.*side,388.,183.),(63.*side,393.,184.)],
      1.83,STEEL,sides=8)
    P('Camera • eye',(70.*side,391.,182.4),rounded(15.8,9.3,3.8),
      6.8,STEEL,hole=rounded(10.2,4.6,1.83),bevel=.54)


def camera_body(fit):
    P, W = fit.plate, fit.wire
    for side in (-1,1):
        camera_strap(fit,side)
    P('Camera • die-cast body',(0.,365.,181.5),rounded(142.,81.,8.4),
      48.8,STEEL,bevel=2.14)
    P('Camera • leatherette',(0.,357.,181.5),rounded(143.,52.8,4.54),
      51.8,0x353643,kind=RUBBER,bevel=2.24)
    P('Camera • shoulder',(0.,394.,181.5),rounded(143.,20.81,4.23),
      49.5,NICKEL,bevel=2.17)
    P('Camera • shoe',(0.,327.5,181.5),rounded(136.,6.,2.34),46.7,
      STEEL,bevel=1.04)
    P('Camera • prism',(0.,410.,179.5),
      [(-28.,-7.),(-16.,10.),(16.,10.),(28.,-7.)],37.2,NICKEL,bevel=1.45)
    P('Camera • trim',(46.,394.,207.),rounded(19.,7.,1.24),
      2.48,BRASS,bevel=.31)
    P('Camera • badge',(-46.,394.,207.),rounded(24.,7.,1.24),
      2.26,BLACK,kind=RUBBER,bevel=.33)
    for side in (-1,1):
        for y in (338.,376.):
            P('Camera • cap',(side*58.,y,207.6),oval(4.,4.,8),
              2.37,STEEL,bevel=.46)
        x=side*48.
        flip=swivel((x,408.,180.),pi/2,'X')
        for d,w,t,colour in ((179.,27.,6.,BLACK),(184.,23.5,5.1,STEEL),
                             (188.,19.4,2.,BLACK),(189.4,9.7,2.11,BRASS if side<0 else NICKEL)):
            flip(P('Camera • dial',(x,408.,d),oval(w,w,18),t,
                   colour,bevel=.38,kind=RUBBER if colour==BLACK else METAL))
    # Light-tight stack around the front element.
    for depth,w,t,c,kind in [(211.,68.,16.,BLACK,RUBBER),
                              (215.,68.4,4.2,NICKEL,METAL),
                              (232.,61.,34.,0x252731,RUBBER),
                              (247.,62.6,6.,BLACK,RUBBER),
                              (251.,57.7,3.1,STEEL,METAL),
                              (255.,54.3,6.6,BLACK,RUBBER),
                              (258.,39.5,4.,0x25383F,LENS),
                              (260.,31.3,1.23,0x202C39,LENS),
                              (260.7,21.2,.9,0x15222B,LENS)]:
        P('Lens • turned barrel',(0.,365.,depth),oval(w,w,27),t,
          c,kind=kind,bevel=.4 if t>2 else .21)
    for j in range(24):
        t=j*pi/12
        x,y=30.37*cos(t),365.+30.37*sin(t)
        W('Focus ring • fluting',[(x,y,221.),(x,y,243.)],1.28,0x424450,
          sides=4,resolution=1,kind=RUBBER)

