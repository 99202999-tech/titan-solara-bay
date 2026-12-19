"""Small optional, non-looping game and menu cues using the radio's instruments."""
import argparse
import json
from pathlib import Path

import numpy as np

from studio import Studio, SR, F, DB, encode, limiter, loudness
from check import decode, info, db
from render import BASE


def complete(s):
    # First five notes of the main theme.
    s.riff('halo',[(0,'F#4',1.22),(1.41,'A4',1.21,.86),(2.81,'C#5',1.29),
                   (4.22,'E5',1.19,.85),(5.61,'F#5',5.31,1.,-2)],1.1,.035)
    s.chord('brass',0,'D3 A3 C#4',2.42,.77,-.18)
    s.chord('brass',5.61,'D3 A3 C#4 E4',4.41,.84,.16)
    s.chord('pad',4.6,'A3 C#4 E4 F#4',6.73,.72,-.09,spread=.48)
    s.riff('low',[(0,'D2',2.29),(3,'A2',1.62,.76),(5.61,'D2',5.92)])
    s.riff('bell',[(5.61,'F#5',3.24),(6.31,'A5',2.29,.87),(7.02,'C#6',2.51,.83)],.74,-.24)
    s.drum('puff',0,.76)
    s.drum('snare',4.2,.64)
    s.drum('puff',5.61,.92)
    s.drum('crash',5.61,.58,.28)


def record(s):
    s.riff('flash',[(0,'A4',1.27),(1.49,'D5',1.36),(3,'E5',1.29),(4.5,'A5',4.86,1.,-3)],1.06)
    s.chord('punch',0,'A3 C#4 E4',1.3,.91,-.21)
    s.chord('punch',3,'B3 D4 E4',1.25,.84,.18)
    s.chord('brass',4.5,'A3 C#4 E4 F#4',4.77,.91,.05,spread=.44)
    s.put('low',4.5,'A1',4.43)
    s.put('bell',5.6,'C#6',2.49,.89,.26)
    s.put('bell',6.72,'E6',1.86,.66,-.32)
    s.drum('puff',0,.87)
    s.drum('clap',3,.84,.16)
    s.drum('puff',4.5,.87)
    s.drum('down',4.5,.47,-.15)


def discover(s):
    s.riff('bell',[(0,'F#4',1.93),(.8,'C#5',1.87),(1.6,'E5',2.33),(2.4,'A5',3.74)],.89,.16)
    s.chord('tine',0,'A3 C#4 E4',4.1,.73,-.17,strum=.04)
    s.chord('air',.8,'C#4 E4 A4',3.2,.58,.12)
    s.drum('down',0,.26,-.34)


def fail(s):
    s.chord('punch',0,'F#3 A3 C#4',1.38,.67,-.23)
    s.chord('pad',2,'D3 F#3 A3 C#4',4.79,.67,.16)
    s.riff('vowel',[(0,'C#4',1.33),(1.51,'A3',1.46,.92),(3.1,'F#3',3.37,.91,3)],.83)
    s.put('low',0,'F#2',1.53,.84)
    s.put('low',3.1,'D2',3.65,.91,bend=3)
    s.drum('tom',0,.74,-.21,43)
    s.drum('tom',1.51,.58,.18,40)
    s.drum('tom',3.1,.65,.23,38)


def cash(s):
    s.put('arp',0,'A5',.44,.74,-.07,fx=.23)
    s.put('bell',.56,'C#6',.79,.81,.11,fx=.36)
    s.put('bell',1.14,'E6',.97,.78,.08,fx=.38)
    s.drum('pedal',0,.24,.14,jitter=0)


def checkpoint(s):
    s.put('tine',0,'F#5',.43,.93,-.09,fx=.31)
    s.put('arp',.41,'C#6',.73,.81,.09,fx=.29)


def confirm(s):
    s.put('tine',0,'C#5',.42,.81,-.08,fx=.21)
    s.put('tine',.51,'F#5',.73,.78,.08,fx=.26)
    s.drum('wood',0,.19,jitter=0)


def back(s):
    s.put('tine',0,'F#4',.43,.84,.1,fx=.25)
    s.put('tine',.53,'C#4',.56,.74,-.1,fx=.29)
    s.drum('wood',0,.18,jitter=0)


def tick(s):
    s.put('tine',0,'A4',.17,.73,fx=.13)
    s.drum('wood',0,.25,jitter=0)


SCORE=[
    (complete,2.25,-16.3), (record,1.94,-16.6), (discover,1.34,-19.),
    (fail,1.43,-18.4), (cash,.49,-21.), (checkpoint,.34,-22.),
    (confirm,.338,-23.), (back,.304,-23.4), (tick,.14,-26.)
]


def build(output, reports):
    rows=[]
    for event,length,aim in SCORE:
        s=Studio(138,6,seed=521,duck=.09,echo=2.2,room_time=1.16)
        s.bar=2
        event(s)
        audio,_=s.finish(target=-18.7)
        off=round((s.bar*16*s.step-.004)*SR)
        count=round(length*SR)
        x=audio[:,off:off+count].copy()
        fade=round(min(.29,length*.44)*SR)
        x[:,:110]*=np.linspace(0,1,110,dtype=F)
        x[:,-fade:]*=np.linspace(1,0,fade,dtype=F)**1.85
        x*=np.exp(DB*(aim-loudness(x)))
        limiter(x,.63)
        path=output/f'{event.__name__}.ogg'
        encode(path,x,{'title':event.__name__,'album':'TITAN • Solara Bay'},quality=4.)
        y=decode(path)
        fields=info(path)
        assert fields['duration_ts']==count
        assert np.isfinite(y).all() and np.max(np.abs(y))<.84
        active=np.flatnonzero(np.max(np.abs(y),axis=0)>.002)
        assert len(active)>SR*.026 and active[0]<SR*.019
        assert np.max(np.abs(y[:,-95:]))<.01
        row=dict(file=path.name,bytes=path.stat().st_size,duration=length,
                 onsetMs=round(float(active[0]/SR*1000),2),frames=len(y[0]),
                 pcmPeakDb=db(np.max(y*y)),lufs=round(float(loudness(y)),2))
        rows.append(row)
        print(row)
    (reports/'cues.json').write_text(json.dumps(rows,indent=2)+'\n')
    print(len(rows),'cues,',sum(row['bytes'] for row in rows),'bytes')


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--output',type=Path,default=BASE/'cues')
    cli.add_argument('--reports',type=Path,default=BASE/'work')
    opt=cli.parse_args()
    opt.output.mkdir(parents=True,exist_ok=True)
    opt.reports.mkdir(parents=True,exist_ok=True)
    build(opt.output,opt.reports)
