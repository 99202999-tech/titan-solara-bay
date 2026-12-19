"""Small sample-free synthesizer for TITAN / Solara Bay.

Oscillator phases are measured in cycles. All notes start at t=0. The sequencer
uses a circular mixer, so release tails naturally pass the end of a loop.
"""
from functools import lru_cache

import numpy as np
from scipy import signal

SR = 44100
TAU = 2*np.pi
F = np.float32
sin = np.sin
exp = np.exp


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def sine(p):
    return sin(TAU*p)


def blep(p, dt):
    """Polynomial integrated step correction for a wrap in the current sample."""
    return np.maximum(1 - p/dt, 0)**2 - np.maximum(1 - (1-p)/dt, 0)**2


def saw(phase, f):
    p = phase % 1
    return 2*p - 1 + blep(p, f/SR)


def pulse(phase, f, duty=.46):
    return saw(phase, f) - saw(phase+duty, f)


def tri(phase):
    return 4*np.abs(phase % 1 - .5) - 1


def lp(x, freq, order=2):
    return signal.sosfilt(signal.butter(order, freq, 'low', fs=SR, output='sos'), x).astype(F)


def hp(x, freq, order=2):
    return signal.sosfilt(signal.butter(order, freq, 'high', fs=SR, output='sos'), x).astype(F)


def band(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x).astype(F)


def peak(x, mid, q):
    b, a = signal.iirpeak(mid, q, fs=SR)
    return signal.lfilter(b, a, x).astype(F)


def env(t, key, attack=.006, decay=.18, sustain=.6, release=.10):
    gate = (1 - exp(-t * (4/attack)))
    gate *= sustain + (1-sustain) * exp(-t/decay)
    return gate * exp(-np.maximum(t-key, 0) * (6/release))


def phase(t, f, bend=0, slide=.04, depth=0, rate=5, lag=.18, start=0):
    """Exponential portamento in Hz. A soft onset to vibrato keeps attacks stable."""
    p = f*t + start + f*slide*(2**(bend/12)-1) * (1-exp(-t/slide))
    if depth:
        p = p + f*(depth/1731)/(TAU*rate) * sine(rate*t) * (1-exp(-t/lag))**2
    return p


def level(x, window=.04):
    """Normalize the loudest short time window, not individual samples."""
    x = x.astype(F)
    n = min(len(x), max(1, int(SR*window*.5)))
    if len(x) < 2*n:
        p = np.mean(x*x)
    else:
        s = np.mean((x[:len(x)//n*n]**2).reshape(-1, n), axis=1)
        p = np.max((s[1:]+s[:-1])*.5)
    x *= 1/np.sqrt(max(p, 1e-12))
    # Even rapid releases or very quiet noise tails should end at zero.
    x[-110:] *= np.linspace(1., 0., min(len(x), 110), dtype=F)
    x[:8] *= np.linspace(0., 1., min(len(x), 8), dtype=F)
    x.flags.writeable = False
    return x


def bass(name, t, f, d, bend, v, rng):
    p = phase(t, f, bend, .028, 4 if name == 'finger' else 0)
    if name == 'finger':
        # Stopped electric bass, pickup comb and a brief string/fret transient.
        x = .95*sine(p + .035) + .36*sine(2*p+.01)
        for h in range(3, 17):
            a = (.82/h) * sine((.205 + .006*v)*h)
            x += a*sine(h*p*(1+.000018*h*h))*exp(-(.65*h+.1*h*h)*t)
        x += .085*band(rng.standard_normal(len(t)), 550, 5400) * exp(-60*t)
        x = np.tanh(1.75*x) * env(t, d, .004, .29, .45, .082)
        return lp(x, 2650)
    if name == 'low':
        # Sub, low saw and a plucky, swept upper octave.
        x = .69*sine(p+.04) + .46*tri(p-.25) - .16*saw(p+.03, f)
        b = -saw(2*p+.06, 2*f) + .56*pulse(p*1.004-.2, f, .35)
        x += .27*lp(b, 430) + .31*lp(b, 1700)*exp(-t*14)
        return np.tanh(x*1.5) * env(t, d, .004, .135, .76, .083)
    if name == 'rubber':
        # Two-pole formant sweep over a sine sub and an octave bass transient.
        a = phase(t,f,bend,.044,5.1,4.7,.21)
        x = -.74*saw(a, f) + .43*pulse(2.004*a-.11,2*f,.34)
        uv = exp(-t*(10.3+v))
        z = lp(x,310)+.89*peak(x,484,2.1)*(1-uv)
        z += 1.14*peak(x,1014,3.8)*4*uv*(1-uv) + .93*peak(x,1720,4)*uv
        y = .69*sine(a+.025) + .57*np.tanh(1.63*z)
        return lp(y,3460)*env(t,d,.003,.198,.64,.104)
    if name == 'grit':
        # Resonant, overdriven pulse bass. Velocity variations move the harmonics.
        z = saw(p+.46, f) - .68*saw(2.005*p+.21, 2*f) + .63*pulse(p-.088, f, .32)
        y = lp(z, 275+v*80) + 1.15*peak(z, 540+130*v, 2.45)
        y += (lp(z, 2800)+peak(z, 1490, 3.5))*exp(-18*t)
        x = .76*sine(p-.09) + .63*np.tanh(2.28*y)
        rasp = saw(2*p+.086, f*2)+.55*saw(4.01*p+.17,f*4)
        x += .43*band(np.tanh(2.9*rasp),240,2850)*(exp(-17*t)+.43)
        return hp(x, 29) * env(t, d, .002, .078, .64, .053)
    raise ValueError(name)


def strings(name, t, f, d, bend, v, rng):
    # Modal string model. Pluck position, pickup and dispersion color individual
    # harmonics. The staggered high-frequency losses are audible on the release.
    muted, nylon = (name == 'mute'), (name == 'nylon')
    p = phase(t, f, bend, .036, 4 if nylon else 6, 5.3, .15)
    x = np.zeros_like(t)
    hardness = .8 if nylon else .44
    for h in range(1, min(34, int(15000/f)+1)):
        a = (sine((.074 + v*.005)*h)*sine(.121*h)) / (h**(1.08+hardness*.26))
        z = h*p*(1+(.000012 if nylon else .000027)*h*h)
        loss = .95 + h*.56 + .015*h*h + (18 if muted else 0)
        x += a*sine(z+.03*h)*exp(-loss*t)
    noise = band(rng.standard_normal(len(t)), 490, 6100)
    if nylon:
        x = .7*x + .45*peak(x, 236, 2) + .44*peak(x, 465, 2) + .40*peak(x, 1033, 2.8)
        x += .056*noise*exp(-99*t)
    else:
        x += (.25 if muted else .068)*noise*exp(-64*t)
        x = np.tanh(3.2*(x+.47*peak(x, 1790, 2.5)+.22*peak(x, 3140, 2.9)))
    return band(x, 93, 6150)*env(t, d, .002, .22, .89, .055 if muted else .155)


def keys(name, t, f, d, bend, v, rng):
    p = phase(t, f, bend, .031, 3.4, 5.9)
    if name == 'tine':
        # Electric piano. A fading high ratio oscillator makes the attack chime.
        strike = exp(-t*15.3)
        w = sine(3.001*p + .06*strike*sine(p*6.002)) * (.13 + .46*strike)
        x = sine(p+.4*w) + .18*sine(p*2.002-.04) + .08*sine(p*7.016)*exp(-t*6.5)
        x += .108*strike*band(rng.standard_normal(len(t)), 900, 6000)
        return np.tanh(.94*x)*env(t, d, .004, .33, .38, .36)
    if name == 'clav':
        a = phase(t,f,bend,.017,4.7)
        x = saw(a+.04, f) - .59*pulse(2.002*a+.25,2*f,.37)
        y = .73*peak(x,1140,3.55) + peak(x,1810+v*176,3.58)
        x = .75*band(x,226,3780) + 1.86*y
        x += .13*band(rng.standard_normal(len(t)),1620,5310)*exp(-63*t)
        return np.tanh(.94*x)*env(t,d,.0035,.091,.17,.12)
    if name == 'pan':
        # Inharmonic ringing steel-pan modes, struck by a soft rubber tip.
        x = .86*sine(p+.05*sine(2*p)*exp(-t*15))
        x += .42*sine(2.005*p)*exp(-5*t) + .19*sine(2.991*p+.125)*exp(-12*t)
        x += .17*sine(4.086*p+.006*sine(6.7*p))*exp(-14.6*t)
        x += .10*sine(5.34*p+.1)*exp(-23*t) + .07*sine(8.15*p)*exp(-35*t)
        x += .035*band(rng.standard_normal(len(t)), 600, 5100)*exp(-66*t)
        return lp(x, 6750)*env(t, d, .0025, .15, .12, .44)
    if name == 'bell':
        m = 1.008 if v % 2 else .996
        x = sine(p+.13*sine(p*3.505*m)*exp(-5*t)) + .30*sine(2*p*m)
        x += .21*sine(p*2.740)*exp(-t*4) + .12*sine(p*5.397)*exp(-t*6)
        return x*env(t, d, .005, .205, .195, .65)
    if name == 'arp':
        # Plucked glass. Keep the root clearly present at high registers.
        x = sine(p-.28*exp(-13*t)*sine(2*p))
        x += .29*tri(2.001*p+.22) + .13*saw(p, f)
        return lp(x, 4830)*env(t, d, .002, .075, .085, .185)
    if name == 'pluck':
        x = pulse(p-.16, f, .28+.1*sine(t*.95)) - .58*saw(2.01*p, f*2)
        x = lp(x, 1320) + lp(x, 4200)*exp(-22*t)
        return x*env(t, d, .004, .083, .16, .15)
    raise ValueError(name)


def cab(name, t, f, d, bend, v, rng):
    # A two-string power chord through an asymmetrical soft clipper, with
    # a high-pass before distortion and a small resonant speaker afterward.
    p = phase(t,f,bend,.022,6.6,5.46,.17)
    m = np.zeros_like(t)
    for k in (1,1.498 if v!=3 else 2.003):
        for h in range(1,11):
            a=sine(h*.076)*sine(h*.241)/h
            z=(k*h)*p*(1+.000036*h*h)
            m += a*sine(z+.03*h)*exp(-t*(.84+.3*h+h*h*.022))
    m += .059*band(rng.standard_normal(len(t)),700,6200)*exp(-72*t)
    y = hp(m,106)
    y = np.tanh(5.2*y+.18)-np.tanh(.18)
    y = band(y,121,4770,3)
    y = y+.81*peak(y,880,2.1)+.72*peak(y,2270,2.3)+.49*peak(y,3380,3)
    if name=='chug':
        y = .53*lp(y,1950)+.64*y*exp(-19*t)
        return y*env(t,d,.003,.121,.19,.078)
    return y*env(t,d,.005,.162,.72,.127)


def poly(name, t, f, d, bend, v, rng):
    p = phase(t, f, bend, .04, 4.5, 1.67)
    if name == 'air':
        # Slowly changing upper harmonics and free-running phases.
        x = .42*saw(p*1.0037+.05, f) + .54*saw(p*.9965+.23, f)
        x += .48*pulse(p+.09, f, .45+.14*sine(.39*t+.3*v))
        x += .17*saw(2.0069*p+.45, f*2)
        x = .72*lp(x, 1320) + .35*lp(x, 3480)*(1-exp(-4.3*t))
        return hp(x, 145)*env(t, d, .46, .71, .78, .96)
    if name == 'pad':
        x = saw(p, f) + saw(.995*p+.083, f) + .45*saw(1.0065*p+.44, f)
        x += .59*pulse(2.005*p+.13, f*2, .37+.11*sine(.44*t))
        x = hp(lp(x, 1310+v*165), 125) + .21*band(x, 1290, 3280)*exp(-4.2*t)
        return x*env(t, d, .091, .63, .75, .53)
    if name == 'relay':
        x = .77*pulse(p-.1,f,.39)+.63*saw(p*1.013,f)+.66*saw(p*.983,f)
        x += .56*saw(p*2.016+.08,2*f) + .38*pulse(.501*p,f*.5,.34)
        x = np.tanh(1.46*x)
        x = lp(x, 2100)+.72*band(x,2100,6600)*exp(-21*t)
        x += .69*peak(x,1470+v*113,3.8)
        return hp(x,183)*env(t,d,.003,.084,.33,.109)
    if name == 'punch':
        x = saw(p, f) + .55*saw(1.013*p+.09, f) + .66*saw(.991*p+.14, f)
        x += .52*pulse(2.008*p+.12, f*2, .41)
        x = .72*lp(x, 1900) + .56*lp(x, 6300)*exp(-12*t)
        x = x + .59*peak(x, 1285+v*80, 2.7)
        return hp(np.tanh(.88*x), 155)*env(t, d, .012, .105, .52, .17)
    if name == 'brass':
        x = saw(p, f) + .55*saw(1.0087*p+.27, f) + .36*pulse(p+.24, f)
        # A brassy swell that outlasts the initial pitch scoop.
        x = lp(x, 1080) + band(x, 1090, 4800)*(1-exp(-33*t))*(.55+exp(-5*t))
        return np.tanh(.78*x)*env(t, d, .038, .17, .58, .205)
    raise ValueError(name)


def solo(name, t, f, d, bend, v, rng):
    amount = {'glide':27,'vowel':11,'halo': 21, 'blade': 26, 'reed': 30, 'flash': 15}[name]
    slide = .033 if name == 'halo' else .023
    p = phase(t, f, bend, slide, amount, 5.22 + .13*v, .157)
    if name == 'halo':
        # Rounded, wide singing pulse, with a second low octave oscillator.
        z = .8*pulse(p-.152, f, .43+.084*sine(1.4*t))
        z -= .64*saw(1.0028*p+.026, f) + .51*saw(.9968*p+.07, f)
        z += .25*sine(.5*p+.13)
        x = lp(z, 2310)+.34*band(z, 2170, 4450)*exp(-t*6.5)
        x = .8*np.tanh(x*.83) + .31*sine(p+.104)
        return x*env(t, d, .019, .19, .74, .168)
    if name == 'blade':
        # Bright front and a growling tuned octave below it.
        x = pulse(p-.11, f, .44) - saw(1.006*p+.05, f) - .62*saw(.991*p, f)
        x += .58*pulse(p*.5, f*.5, .36) + .6*sine(p+.08)
        x += .54*saw(2.019*p+.13,f*2) + .61*saw(1.973*p+.08,f*2)
        x = band(np.tanh(1.12*x), 97, 5150, 3)
        return (x+.51*peak(x, 1510, 3)+.21*peak(x,2860,2))*env(t,d,.008,.22,.71,.127)
    if name == 'flash':
        x = .72*pulse(p-.174, f) - .52*saw(1.004*p, f)
        x = lp(x, 2430) + band(x, 1430, 5790)*exp(-7*t)
        return x*env(t, d, .009, .15, .49, .151)
    if name == 'glide':
        # Ribbon-controlled monophonic lead, portamento into a vibrato.
        p = phase(t,f,bend,.048,amount,5.52+v*.11,.156)
        x = .83*tri(p+.245) - .36*saw(p*.999,f) + .23*sine(p+.02)
        x += .148*pulse(2*p+.11,2*f,.39)
        return lp(x,3980)*env(t,d,.019,.16,.68,.166)
    if name == 'vowel':
        # Cross-faded formant banks make a wordless, talkbox-like articulation.
        x = saw(p,f)+.66*saw(p*1.0043+.073,f)+.54*pulse(p-.11,f,.413)
        y = peak(x,710,4.6)+.76*peak(x,1180,5.7)+.33*peak(x,2270,7.3)
        z = peak(x,389,3.14)+.51*peak(x,2060,4.6)+.28*peak(x,2820,6.1)
        w = np.clip((t-.027)*15,0,1)*(.56+.36*sine(t*1.8+.027))
        if v%2==1:
            w = 1-w
        return np.tanh(1.38*(y*(1-w)+z*w)+.16*x)*env(t,d,.027,.142,.69,.19)
    if name == 'reed':
        # Breathy formant-filtered reed with a small pitch push in the tongue.
        n = rng.standard_normal(len(t))
        q = p + .014*lp(n, 60) + f*.00051*exp(-38*t)
        x = .61*pulse(q-.11, f, .37+.05*sine(.21*t)) - .91*saw(q+.04, f)
        x += (.2*exp(-43*t)+.06)*band(n, 580, 4730)
        x = lp(x, 4860) + 1.7*peak(x, 789, 3) + .94*peak(x, 1570, 4)
        x += .93*peak(x, 2610, 3.5) + .19*peak(x, 3470, 3.5)
        return np.tanh(.54*x) * env(t, d, .043, .15, .68, .189)
    raise ValueError(name)


KITS = {
    'chip':.24, 'thump':.53, 'zap':.32, 'scratch':.354, 'kick': .48, 'boom': .91, 'puff': .34, 'snare': .53, 'clap': .34,
    'stick': .18, 'snap': .23, 'hat': .115, 'open': .36, 'pedal': .165,
    'ride': .82, 'shaker': .154, 'crash': 2.67, 'down': 2.6, 'tom': .69,
    'conga': .44, 'bongo': .32, 'timbale': .47, 'tam': .36, 'wood': .16,
}


def drum(name, t, f, d, v, rng):
    n = rng.standard_normal(len(t)).astype(F)
    r = 1+.007*(v-1)
    if name == 'thump':
        p = t*49.7 + .021*123*(1-exp(-t/.021)) + .66*(1-exp(-t/.0025))
        x = np.tanh(1.51*(sine(p)+.16*sine(2*p+.056)))
        x = x*exp(-t*10.4)+.52*band(n,1230,9580)*exp(-t*248)
        return lp(x,6970)
    if name == 'zap':
        p = t*169*r + 1.31*(1-exp(-t/.015))
        x = (.86*sine(p)+.27*sine(2.197*p))*exp(-t*31)
        y = (.82*band(n,2040,10600)+.76*peak(n,1610,2.2))*exp(-t*29)
        return hp(np.tanh(x*1.34+y*1.85),104)
    if name == 'chip':
        x = .74*sine(t*496*r)+.52*sine(t*725)+.31*sine(t*1004)
        return (np.tanh(2.5*x)+.24*peak(n,1060,2.1))*exp(-t*41)
    if name == 'scratch':
        # A pair of deliberately synthetic forward/reverse stabs.
        a = np.clip(t/.314,0,1)
        p = f*(t+.047*sine(a*1.21-.25))
        x = saw(p,f*2)+.86*saw(p*2.014+.14,f*4)+.36*band(n,1210,5460)
        x = band(x,673,6780)+.58*peak(x,1850,3.4)
        y = np.clip(1-abs(a-.26)*4.1,0,1)+.72*np.clip(1-abs(a-.76)*4.3,0,1)
        return np.tanh(x*1.18)*y
    if name in ('kick', 'boom', 'puff'):
        lo = f if name == 'boom' else 49 if name == 'kick' else 58
        fc = (108 if name == 'puff' else 171)*r
        p = t*lo + .015*fc*(1-exp(-t/.015)) + 1.2*(1-exp(-t/.0026))
        body = sine(p) + .14*sine(2*p+.12)*exp(-t*13)
        y = np.tanh(body*1.78)*exp(-(7.4 if name == 'boom' else 14.8)*t)
        y += .18*band(n, 800, 7120)*exp(-235*t) + .21*sine(t*1780)*exp(-284*t)
        return lp(y, 3400 if name == 'puff' else 7170)
    if name == 'snare':
        p = t*181*r + .65*(1-exp(-t/.013))
        body = .64*sine(p)*exp(-t*24) + .28*sine(p*1.82)*exp(-t*28)
        head = band(n, 514, 8170)
        wires = band(n, 3740, 13600)
        ring = peak(n, 1110, 2.3)+peak(n, 2085, 4)
        y = .56*head*exp(-t*20)+.19*wires*exp(-t*18)+.48*ring*exp(-18*t)
        # Gated plate, made from a rapidly thickening cloud of noisy resonances.
        gate = np.clip((.207-t)*63, 0, 1)*(1-exp(-65*t))
        y += .169*gate*(band(n, 1030, 6640)+.36*peak(n, 420, 2.9))*exp(-t*4.8)
        return hp(np.tanh(1.43*(y+body)), 112)
    if name in ('clap','snap'):
        x = band(n, 759, 9560) + .82*peak(n, 1280*r, 2)
        a = sum((t>a)*exp(-np.maximum(t-a,0)*244) for a in [0,.0083,.0165,.0268])
        x = x*a*.86 + (.60 if name == 'clap' else .34)*band(n, 838, 9060)*exp(-t*21)
        return np.tanh(x*1.88)
    if name in ('stick', 'wood'):
        f = (560 if name == 'stick' else 797)*r
        x = sine(t*f)*exp(-91*t) + .77*sine(t*f*1.668)*exp(-t*82)
        x += .49*sine(t*f*3.82)*exp(-t*99) + .2*sine(t*f*5.66)*exp(-t*43)
        return x+.36*band(n, 950, 7280)*exp(-t*73)
    if name in ('tom','conga','bongo','timbale'):
        a = f*r*t + f*.0031*(1-exp(-t/.024))
        bright = name == 'timbale'
        k = {'tom':10.2,'conga':17,'bongo':23, 'timbale':13.5}[name]
        body = sine(a)*exp(-k*t) + .45*sine(a*1.561)*exp(-1.6*k*t)
        body += .36*sine(a*2.113)*exp(-2.2*k*t)+.22*sine(a*2.613)*exp(-3.74*k*t)
        tip = .28*band(n, 638, 4320)*exp(-k*3.8*t)
        if bright:
            tip += .37*band(n, 789, 8800)*exp(-26*t) + .4*sine(a*3.519)*exp(-17*t)
        return np.tanh((body+tip)*1.25)
    if name == 'shaker':
        return band(n, 5430, 15400)*(1-exp(-172*t))*exp(-44*t)
    if name in ('hat','open','pedal','tam','ride','crash'):
        # Metallic partials plus diffuse high-frequency noise.
        x = np.zeros_like(t)
        for f0 in (211,307,491,767,1013,1297):
            x += np.sign(sine(t*f0*r+.05*v))*np.sign(sine(t*f0*3.712+.14))
        y = .21*band(x, 6450, 14500, 3)+.64*band(n, 6840, 15600, 3)
        y += .117*band(n, 3710, 12700)
        k = {'hat':78,'open':16,'pedal':45,'tam':20,'ride':7.5,'crash':2.7}[name]
        if name == 'ride':
            y += .31*sine(2973*t*r)*exp(-36*t) + .29*band(n, 2800, 8050)
        if name == 'crash':
            y += .53*band(n, 2360, 11900) + .18*band(n, 950, 3750)*exp(-t*2)
            y += .26*peak(n, 3503, 8)+.39*peak(n, 5580, 11)
        if name == 'tam':
            y += .56*band(n, 3510, 7050)+.25*sine(t*6452*r)*exp(-38*t)
        return y*exp(-k*t)
    if name == 'down':
        return (band(n, 360, 8230)*exp(-4*t)+.61*band(n, 260, 1940)*exp(-2.5*t))*(1-exp(-83*t))
    if name == 'rise':
        u = np.minimum(1,t/d)
        y = (band(n, 250, 1120)+.58*band(n, 1190, 3400)*u+band(n, 3400, 11200)*u**3)
        y += .074*sine((1.1 + .97*u**2)*t*f)
        return y * u**2.12 * np.clip((d-t)/.015, 0, 1)
    raise ValueError(name)


PATCHES = {
    cab: {'chug':.057, 'amp':.053},
    bass: {'rubber':.11, 'finger':.109, 'low':.105, 'grit':.106},
    strings: {'strat':.045, 'nylon':.048, 'mute':.044},
    keys: {'clav':.046, 'arp':.048, 'bell':.047, 'tine':.044, 'pan':.072, 'pluck':.049},
    poly: {'relay':.059, 'pad':.033, 'air':.034, 'punch':.041, 'brass':.047},
    solo: {'glide':.072, 'vowel':.072, 'halo':.081, 'blade':.073, 'flash':.071, 'reed':.077},
}
SYNTH = {name:(fn,gain) for fn, voices in PATCHES.items() for name,gain in voices.items()}
DRUMS = {
    'thump':.309, 'zap':.155, 'chip':.062, 'scratch':.051, 'kick':.313, 'boom':.25, 'puff':.285, 'snare':.176, 'clap':.103,
    'stick':.105, 'snap':.09, 'wood':.096, 'hat':.052, 'open':.053, 'pedal':.038,
    'shaker':.049, 'tam':.052, 'ride':.064, 'crash':.079, 'down':.069,
    'tom':.141, 'conga':.103, 'bongo':.091, 'timbale':.103, 'rise':.087,
}


@lru_cache(maxsize=680)
def make(name, note, ms, bend=0, v=0):
    """The patch seed is stable across processes and independent of note order."""
    seed = int(note*97) + 283*v + sum((i+1)*ord(s) for i,s in enumerate(name))
    rng = np.random.default_rng(seed)
    f = hz(note)
    d = ms/1000
    if name in DRUMS:
        t = np.arange(round(SR*KITS.get(name,d)), dtype=F) / SR
        y = drum(name, t, f, d, v, rng)
        return level(y, .013)*DRUMS[name]
    release = {
        'air':1.32,'pad':.87,'bell':.85,'tine':.58,'pan':.57,'brass':.31,
        'low':.13,'grit':.10,'mute':.10,'finger':.14,
    }.get(name, .28)
    t = np.arange(round(SR*(d+release)), dtype=F) / SR
    fn, gain = SYNTH[name]
    y = fn(name, t, f, d, bend, v, rng)
    return level(y)*gain
