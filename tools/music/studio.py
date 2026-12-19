"""Small stereo sequencer, mix console and loop-aware mastering chain."""
from dataclasses import dataclass
import json
import math
from pathlib import Path
import random
import subprocess

import numpy as np
from scipy import ndimage, signal

from synth import DRUMS, SR, F, make, band, lp

DB = math.log(10)/20
NOTES = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def midi(n):
    if isinstance(n, (int,float)):
        return n
    return 12*(1+int(n[-1])) + NOTES[n[0]] + n.count('#') - n.count('b')


def notes(s):
    return [midi(n) for n in s.split()]


@dataclass(frozen=True)
class Harmony:
    bass: int
    chord: tuple
    fifth: int

    def __init__(self, names, fifth=None):
        root,*voicing = notes(names)
        object.__setattr__(self, 'bass', root)
        object.__setattr__(self, 'chord', tuple(voicing))
        object.__setattr__(self, 'fifth', midi(fifth) if fifth else root+7)

    def arp(self, i):
        j,k = divmod(i, len(self.chord))
        return self.chord[k] + j*12


def circle(buf, i, x, gain=1):
    """Add an event, including any pre-roll or tail, to a periodic buffer."""
    i %= len(buf)
    while len(x):
        k = min(len(x), len(buf) - i)
        buf[i:i+k] += x[:k] * gain
        x = x[k:]
        i = 0


def loop_filter(x, f):
    # Pre-roll periodic signal before applying causal IIR filters.
    block = min(len(x), SR)
    return f(np.concatenate((x[-block:],x)))[block:]


def room(x, side, dec):
    """Decorrelated early reflections & multiband diffuse tail via convolution."""
    rng = np.random.default_rng(1284 + side*1387)
    t = np.arange(round(SR*dec*1.27), dtype=F) / SR
    white = rng.standard_normal(len(t)).astype(F)
    y = .79*band(white,224,1840)*np.exp(-7*t/dec)
    y += .72*band(white,1450,5200)*np.exp(-11.1*t/dec)
    y += .61*band(white,5200,11000)*np.exp(-17.2*t/dec)
    y *= np.clip((t-.019)/.056,0,1)
    y *= .48 / np.sqrt(np.dot(y,y))
    for delay, gain in ((.015,.171), (.028,-.149), (.036,.102), (.043,-.102), (.063,.096), (.073,.068)):
        y[round(SR*(delay+rng.uniform(-.0029,.0029)))] += gain
    z = signal.oaconvolve(x,y)
    # Fold all convolution tails back into the circular loop.
    out = z[:len(x)]
    circle(out, 0, z[len(x):])
    return out


def chorus(x, side):
    n = len(x)
    out = np.empty(n, dtype=F)
    for i in range(0,n,SR*5):
        u = np.arange(i,min(n,i+SR*5), dtype=np.float64)
        # Exact integer LFO period count over the loop length.
        a = u * ((2*np.pi/n) * max(1, round(n/SR*(.31+.083*side))))
        b = u * ((2*np.pi/n) * max(1, round(n/SR*(.61+.126*side))))
        d = u - SR*(.0168 + side*.003 + .0021*np.sin(a+side*2.7) + .00075*np.sin(b))
        j = np.floor(d).astype(np.int32)
        f = (d-j).astype(F)
        out[i:i+len(u)] = x[j % n]*(1-f)+x[(j+1) % n]*f
    return out


def eq(x, hz, db, q):
    a = 10**(db/40)
    w = np.pi*2*hz/SR
    k = np.sin(w)/(2*q)
    b = [1+k*a,-2*np.cos(w),1-k*a]
    d = [1+k/a,b[1],1-k/a]
    return signal.lfilter(b, d, x).astype(F)


def tone_control(x):
    y = signal.sosfilt(signal.butter(2, 24, fs=SR, btype='high', output='sos'), x)
    y = eq(y, 305,-1.15,.85)
    y = eq(y, 1150,-.55,.88)
    return eq(y, 7400,.68,.88)


def k_weight(x):
    """K weighting at 44.1 kHz from the two BS.1770 bilinear sections."""
    f = 1681.974450955533
    q = 0.7071752369554196
    k = np.tan(np.pi*f/SR)
    vh = 10**(3.999843853973347/20)
    vb = vh**0.4996667741545416
    y = signal.lfilter([vh+vb*k/q+k*k,2*(k*k-vh),vh-vb*k/q+k*k],
                       [1+k/q+k*k,2*(k*k-1),1-k/q+k*k], x)
    k = np.tan(np.pi*38.13547087602444/SR)
    q = 0.5003270373238773
    return signal.lfilter(np.array([1.,-2.,1.])*(1+k/q+k*k),
                          [1+k/q+k*k,2*(k*k-1),1-k/q+k*k], y).astype(F)


def loudness(samples):
    energies = np.zeros(samples.shape[1], dtype=F)
    for channel in samples:
        y = k_weight(channel)
        energies += y*y
    window = SR//10
    if len(energies)<window*4:
        return -.691 + 10*np.log10(energies.mean()+1e-14)
    energy = np.mean(energies[:len(energies)//window*window].reshape(-1,window),axis=1)
    energy = np.convolve(energy,np.ones(4)*.25,'valid')
    l = -.691 + 10*np.log10(energy+1e-14)
    mask = l > -70
    if not mask.any():
        return -140.
    gate = -.691 + 10*np.log10(energy[mask].mean()) - 10
    return -.691+10*np.log10(energy[mask & (l>gate)].mean()+1e-14)


def gain_curve(gains, n):
    """Linear interpolation of slow, stereo-linked control signals."""
    y = np.empty(n, dtype=F)
    points = np.arange(-1,len(gains)+1)
    gains = np.pad(gains,1,mode='wrap')
    for i in range(0,n,SR*10):
        idx = np.arange(i,min(i+SR*10,n))*(len(gains)/n)-.5
        y[i:i+len(idx)] = np.interp(idx,points,gains)
    return y


def signal_blocks(x, ms, peak=False):
    n = len(x[0])
    count = round(n/(SR*ms*.001))
    start = np.floor(np.arange(count)*n/count).astype(int)
    if peak:
        return np.maximum.reduceat(np.max(abs(x), axis=0),start)
    return np.sqrt(np.add.reduceat(np.mean(x*x,axis=0),start)*(count/n)+1e-10)


def compressor(x):
    # Mild glue, less than 2 dB on most downbeats. Preserve the transients.
    env = signal_blocks(x, 5)
    env = ndimage.gaussian_filter1d(env, 5, mode='wrap')
    over = np.maximum(0,20*np.log10(env)+17)
    env = ndimage.gaussian_filter1d(over, 8, mode='wrap')
    x *= gain_curve(np.exp(-DB*.38*env), x.shape[1])
    return x


def limiter(x, peak=.75):
    peak_by_ms = signal_blocks(x, 1, peak=True)
    env = np.minimum(1, peak/np.maximum(peak_by_ms,1e-9))
    # Anticipate isolated peaks by 6 ms. Extend the release for loud notes.
    fast = ndimage.minimum_filter1d(env, 13, mode='wrap')
    slow = ndimage.minimum_filter1d(env, 65, origin=27, mode='wrap')
    fast = ndimage.uniform_filter1d(fast, 7, mode='wrap')
    slow = ndimage.gaussian_filter1d(slow, 17, mode='wrap')
    gain = np.minimum(fast,slow)
    x *= gain_curve(gain,x.shape[1])
    return 20*np.log10(np.minimum(1., gain.min()))


def master(x, target=-15.3):
    for i in range(2):
        x[i] = loop_filter(x[i], tone_control)
    compressor(x)
    x[:] = np.tanh(.78*x)/.78
    x *= np.exp(DB*(target-loudness(x)))
    reduction = limiter(x)
    residual = target-loudness(x)
    if residual > .08:
        x *= min(1.11,np.exp(DB*residual))
        reduction += limiter(x)
    x *= min(1., .77/np.max(np.abs(x)))
    return { 'limiterDb': float(reduction), 'lufsBeforeEncoding': float(loudness(x)) }


# (stereo spread from chorus send, reverb, ping-pong delay).
SENDS = {
    'glide':(.21,.41,.32), 'vowel':(.31,.28,.19), 'clav':(.24,.18,.11),
    'rubber':(0,.026,0), 'thump':(0,0,0), 'zap':(0,.15,0),
    'scratch':(.27,.12,.19), 'chip':(.08,.27,.15),
    'relay':(.26,.17,.13), 'chug':(.08,.11,.015), 'amp':(.09,.26,.09),
    'air':(.56,.51,.01), 'pad':(.56,.37,.025), 'brass':(.25,.33,.18),
    'halo':(.19,.42,.33), 'blade':(.14,.36,.25), 'reed':(.19,.42,.29),
    'flash':(.16,.29,.26), 'bell':(.24,.51,.32), 'arp':(.12,.25,.36),
    'pluck':(.17,.24,.31), 'punch':(.21,.17,.14), 'tine':(.49,.29,.13),
    'pan':(.09,.31,.22), 'mute':(.22,.19,.09), 'strat':(.34,.26,.17),
    'nylon':(.21,.19,.12), 'snare':(0,.29,0), 'clap':(0,.27,0),
    'timbale':(0,.24,.13), 'tom':(0,.29,.09), 'stick':(0,.18,.18),
    'crash':(0,.29,0), 'rise':(0,.30,0), 'down':(0,.36,0),
    'kick':(0,0,0), 'puff':(0,0,0), 'boom':(0,0,0),
    'grit':(0,.025,0), 'finger':(0,.024,0), 'low':(0,0,0)
}


class Studio:
    """One bar is 16 sequencer steps. Negative positions are pickup notes."""
    def __init__(self, bpm,bars, seed=201, swing=0., duck=.21, echo=3., room_time=2.2):
        self.bpm, self.bars = bpm, bars
        self.step = 60/bpm/4
        self.n = round(bars*16*self.step*SR)
        self.rng = random.Random(seed)
        self.swing = swing
        self.duck, self.echo, self.decay = duck, echo, room_time
        self.a = np.zeros((3,2,self.n),dtype=F)
        self.sends = np.zeros((3,self.n),dtype=F)
        self.side = np.zeros(self.n,dtype=F)
        self.events = 0
        self.cnt = {}
        self.bar = 0
        self.volume = 1.
        self.mix = {}

    def put(self, name, pos, note=60, length=1, gain=1., pan=0., bend=0., *, jitter=.0, var=0, fx=1., offset=0.):
        if gain <= 0:
            return
        i = 16*self.bar+pos
        if int(math.floor(i+.01)) % 2:
            i += self.swing
        at = round(SR*(i*self.step + offset + self.rng.uniform(-jitter,jitter)))
        bass = name in ('finger','low','grit','rubber')
        drum = name in DRUMS
        ms = round(1000*length*self.step) if not drum or name=='rise' else 0
        sound = make(name,midi(note),ms,bend,var)
        g = gain * self.volume * self.mix.get(name,1.)
        bus = 0 if drum else 1 if bass else 2
        circle(self.a[bus,0],at,sound,g*math.sqrt(1-pan))
        circle(self.a[bus,1],at,sound,g*math.sqrt(1+pan))
        for dest, vol in zip(self.sends, SENDS.get(name,(0,.13,0))):
            if vol*fx > 0:
                circle(dest,at,sound,g*vol*fx)
        if name in ('kick','puff','boom','thump'):
            t = np.arange(round(.29*SR),dtype=F)/SR
            sc = np.exp(-16*np.maximum(0,t-.039))*np.clip(t/.005,0,1)
            circle(self.side,at-147,sc,min(1,gain))
        self.cnt[name] = self.cnt.get(name,0)+1
        self.events += 1

    def drum(self,name,at,g=1.,pan=0.,tone=60,*,var=None,offset=0.,jitter=None):
        if jitter is None:
            jitter = 0 if name in ('kick','boom','puff') else .0033
        if var is None:
            var = 1 if name in ('kick','boom') else self.rng.randrange(3)
        self.put(name,at,tone,1,g,pan,jitter=jitter,var=var,offset=offset)

    def pattern(self,name,seq,g=1.,pan=0.,tone=60,offset=0.):
        """One hex velocity digit per sixteenth. Periods and spaces are rests."""
        for i,k in enumerate(seq):
            if k not in ' .-0':
                self.drum(name,i,g*int(k,16)/15,pan,tone,offset=offset)

    def chord(self, name, at, seq, length, g, pan=0., *, spread=.16, strum=0., var=0, bend=0, fx=1.):
        if isinstance(seq, Harmony):
            seq = seq.chord
        if isinstance(seq,str):
            seq = notes(seq)
        for k,n in enumerate(seq):
            a = (k/(len(seq)-1)-.5)*2 if len(seq)>1 else 0.
            p = min(.91,max(-.91,pan+a*spread))
            self.put(name, at, n, length, g*self.rng.uniform(.91,1.04), p, bend,
                     jitter=.0023,var=var,offset=strum*k,fx=fx)

    def riff(self, name, seq, scale=1., pan=0., *, var=0, fx=1., jitter=.0026):
        """Score events as (position, pitch, length, [velocity, slide in semitones])."""
        for pos,n,length,*extra in seq:
            g = extra[0] if extra else 1.
            b = extra[1] if len(extra)>1 else 0.
            self.put(name,pos,n,length,g*scale,pan,b,jitter=jitter,var=var,fx=fx)

    def finish(self,target=-15.3):
        ch,verb,echo = self.sends
        # The returns are intentionally independent of the dry signal panning.
        ch = loop_filter(ch,lambda x: band(x,175,5680))
        echo = loop_filter(echo,lambda x: band(x,319,4380))
        shot = round(SR*self.step*self.echo)
        for k,g in enumerate((.76,.46,.31,.186,.121,.064,.038),1):
            tap = np.roll(echo,shot*k)
            side = (k+1)%2
            self.a[2,side] += g*tap
            self.a[2,1-side] += .28*g*tap
            verb += .24*g*tap
        verb = loop_filter(verb,lambda x: band(x,179,9000))
        for i in range(2):
            self.a[2,i] += room(verb,i,self.decay)
            self.a[2,i] += .64*chorus(ch,i)
        self.side[:] = np.clip(self.side,0,1)
        self.a[1] *= 1 - min(.56,self.duck*1.68)*self.side
        self.a[2] *= 1 - self.duck*self.side
        mix = self.a.sum(axis=0)
        data = {
            'events':self.events, 'instruments':self.cnt,
            'busRmsDb':{name: float(10*np.log10(np.mean(sig*sig)+1e-14))
                        for name,sig in zip(['kit','bass','harmony'],self.a)}
        }
        data.update(master(mix,target))
        return mix,data


def encode(dest, x, tags=None, quality=4.15):
    cmd = ['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
           '-map_metadata','-1','-c:a','libvorbis','-q:a',str(quality),'-fflags','+bitexact']
    for k,v in (tags or {}).items():
        cmd.extend(['-metadata', f'{k}={v}'])
    cmd.append(str(dest))
    subprocess.run(cmd, input=x.T.astype('<f4').tobytes(),check=True)
