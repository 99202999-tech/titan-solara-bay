"""TITAN • grow evergreen sprays from branching paths and individual fascicles.

Offline texture source. No photographs, external files or procedural plug-ins.
A single shoot runs horizontally from the base to the terminal bud.
"""
from math import sin, cos, pi, atan2
from random import Random

from PIL import Image, ImageDraw

W, H, SS = 1024, 512, 3


def polar(a):
    return complex(cos(a),sin(a))


def hue(rgb,k):
    return tuple(round(min(255,max(0,c*k))) for c in rgb)+(255,)


def shoot():
    rnd = Random(83191)
    r = rnd.uniform
    image = Image.new('RGBA',(W*SS,H*SS),(0,0,0,0))
    draw = ImageDraw.Draw(image)
    work = []
    center = complex(0,H*.5)
    green = (101,143,80)
    new = (139,174,94)
    old = (139,118,63)

    def xy(p):
        return round(p.real*SS),round(p.imag*SS)

    def strip(p,q,w,v,col):
        d = q-p
        if abs(d)<1.e-6:
            return
        n = complex(-d.imag,d.real)/abs(d)
        draw.polygon([xy(p-n*w),xy(p+n*w),xy(q+n*v),xy(q-n*v)],fill=col)

    def curve(p,q,bend,t):
        axis = q-p
        arc = 1j*axis*(bend/max(.01,abs(axis)))
        return p+axis*t+arc*sin(pi*t)

    def twig(z,p,q,bend,width,order,bright):
        work.append((z,p,q,bend,width,order,bright))

    # A slender bole with offshoots on alternating sides. The lateral forks
    # reach different heights, leaving irregular slots of sky between sprays.
    start,apex = center+14,center+946+1j*r(-8,8)
    ridge = r(2,12)
    twig(-.34,start,apex,ridge,7.37,0,.808)
    count = 12
    for i in range(count):
        for sign in (-1,1):
            t = .058 + (i + (.42 if sign>0 else 0)+r(-.18,.19))*(.817/count)
            p = curve(start,apex,ridge,t)
            wave = sin((t+.039)*pi)**.671
            unfurl = (.674+.446*wave)*(1.-.747*t*t)
            span = 166.*unfurl*r(.72,1.067)
            reach = r(94.,177.)*unfurl
            q = p+complex(reach,sign*span)
            bend = sign*r(-5.,20.)
            layer = r(-.769,.862)
            k = r(.842,1.116)+layer*.145
            twig(layer,p,q,bend,r(1.81,3.54),1,k)
            forks = 6
            for j in range(forks):
                f = (j+.736+r(-.217,.25))/forks
                b = curve(p,q,bend,f)
                direction = curve(p,q,bend,min(1.,f+.026))-curve(p,q,bend,max(0.,f-.026))
                angle = atan2(direction.imag,direction.real)
                angle += (1 if j%2 else -1)*r(.426,1.019)
                length = r(43.,84.)*unfurl*(1.134-.392*f)
                end = b+polar(angle)*length
                end = complex(min(949.,end.real),min(461.,max(51.,end.imag)))
                depth = layer+r(-.127,.123)
                twig(depth,b,end,r(-7.3,9.3),r(.797,1.431),2,k*r(.832,1.209))
                if j%5==0:
                    root = b+(end-b)*r(.46,.79)
                    angle += (1 if j%2 else -1)*r(.413,.796)
                    tip = root+polar(angle)*r(23.,47.)*unfurl
                    tip = complex(min(959.,tip.real),min(466.,max(46.,tip.imag)))
                    twig(depth+.061,root,tip,r(-4.3,3.1),.736,3,k*r(.891,1.193))

    for i in range(13):
        t = r(.136,.931)
        b = curve(start,apex,ridge,t)
        sign = -1 if i%2 else 1
        q = b+complex(r(47.,124.),sign*r(17.,62.))
        twig(r(.3,1.1),b,q,r(-9.,9.),1.093,2,r(.872,1.184))

    for z,p,q,bend,width,order,k in sorted(work,key=lambda a:a[0]):
        length = abs(q-p)
        if length<2.:
            continue
        steps = max(3,round(length/9.3))
        trunk = (161,109,66) if order<2 else (139,137,69)
        for i in range(steps):
            t = i/steps
            a = curve(p,q,bend,t)
            b = curve(p,q,bend,(i+1)/steps)
            w = width*(1.-.829*t)
            strip(a,b,w,max(w-.231,.316),hue(trunk,k*r(.774,1.032)))
            if w>1.17:
                strip(a-1j*w*.427,b-1j*w*.391,w*.177,w*.137,hue(trunk,k*1.229))
        buds = max(4,round(length/(2.576 if order else 4.9)))
        for i in range(buds):
            t = (i+r(.023,.982))/buds
            base = curve(p,q,bend,t)
            a = min(1.,t+.027)
            b = max(0.,t-.027)
            d = curve(p,q,bend,a)-curve(p,q,bend,b)
            angle = atan2(d.imag,d.real)
            if not order and t<.131:
                continue
            length0 = r(13.71,28.76)
            length0 *= (.88+.211*sin(pi*t))*(.95 if order>=3 else 1.)
            colour = new if t>.79 and rnd.random()>.43 else old if rnd.random()<.028 else green
            seed = k*r(.76,1.189)*(1.-.18*max(0.,-z))*(.91+.133*t)
            for sign in (-1,1):
                tilt = r(.448,1.241)
                tilt *= 1.09-.727*t**7
                phase = angle+sign*tilt
                w = r(.574,1.087)
                for j in range(2 if i%3 else 3):
                    a = phase+sign*(.134*j+r(-.122,.132))
                    l = length0*r(.644,1.165)
                    tip = base+polar(a)*l
                    stem = base+polar(a+r(-.157,.159))*l*.467
                    value = seed*r(.729,1.149)
                    strip(base,stem,w*.393,w,hue(colour,value*.846))
                    strip(stem,tip,w,.069,hue(colour,value*1.129))
                    if j==0 and order>=2 and i%2==0:
                        draw.line([xy(stem),xy(tip)],fill=hue(colour,value*1.37),width=1)
    return image.resize((W,H),Image.Resampling.LANCZOS)


