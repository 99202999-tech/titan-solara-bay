"""Small score idioms used by more than one station."""
from studio import Harmony, midi


def chords(*descriptions):
    return [Harmony(*(s.split('|'))) for s in descriptions]


def run(s, name, h, pattern, gain=.63, pan=.32, *, gate=1.08, octave=0, spacing=1, start=0, variant=0, fx=1.):
    for i,degree in enumerate(pattern):
        if degree is None:
            continue
        v = (1.,.63,.88,.69)[i%4] * s.rng.uniform(.92,1.05)
        s.put(name,start+i*spacing,h.arp(degree)+octave,gate,gain*v,pan*(-1 if i%4==1 else 1),
              jitter=.0017,var=variant,fx=fx)


def fill(s, start=12, kind=0, volume=1., offset=0):
    # Three tuned descending drum gestures, alternating hands.
    patterns = [
        [(0,49,.97),(.85,49,.63),(1.6,46,.86),(2.6,42,.93),(3,39,.82)],
        [(-1,53,.81),(0,51,.93),(1,47,.75),(1.51,47,.51),(2,42,.85),(3,39,1.)],
        [(-2,48,.94),(-1,48,.67),(0,44,.91),(1.5,41,.93),(2,41,.59),(3,37,.89)],
    ]
    for i,(p,n,g) in enumerate(patterns[kind%3]):
        s.drum('tom',start+p,g*volume,(i-2)*.22,n+offset)


def glint(s, h, at=11, vol=.59, pan=.37, rise=True):
    seq=[2,4,5,6] if rise else [6,5,4,2]
    for i,k in enumerate(seq):
        s.put('bell',at+i*.75,h.arp(k),1.85,vol*(1-.09*i),pan*(1-i*.52),jitter=.008)


def stabs(s,name,h,pattern,vol=.81,pan=.19, length=.85, count=3, strum=.006, **kw):
    for i,v in enumerate(pattern):
        if v in ' -0.':
            continue
        seq = h.chord[-count:]
        if i%4==3:
            seq=seq[::-1]
        s.chord(name,i,seq,length,vol*int(v,16)/15,pan,strum=strum,**kw)
