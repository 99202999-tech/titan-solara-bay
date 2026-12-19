"""Redline Ritual — Axon Six / Overdrive.

An E minor chase with an eight-bar lift into F sharp minor. The section marked
'tunnel' cuts the four-on-the-floor groove in half before a snare build.
"""
from studio import Studio, midi
from arrange import chords,run,fill,glint,stabs

META=dict(id='redline', title='Redline Ritual',artist='Axon Six',station='Overdrive',
          bpm=144,bars=72)
SPRINT=chords(
    'E2 G3 B3 E4 F#4', 'E2 G3 B3 D4 E4', 'C2 G3 B3 C4 E4', 'D2 A3 D4 E4 F#4',
    'E2 B3 E4 F#4 G4', 'C2 G3 C4 E4 G4', 'A1 A3 C4 E4 G4', 'B1 A3 B3 D#4 F#4'
)
WIDE=chords(
    'C2 G3 B3 C4 E4', 'D2 A3 D4 E4 F#4', 'E2 B3 E4 F#4 G4', 'B1 G3 B3 D4 G4|G2',
    'A1 A3 B3 C4 E4', 'C2 G3 B3 C4 E4', 'D2 A3 C4 D4 F#4', 'B1 F#3 A3 B3 D#4'
)
CUT=chords(
    'E2 G3 B3 E4 F#4', 'E2 G3 B3 D4 E4', 'F2 A3 C4 E4 F4', 'D2 A3 B3 D4 F#4',
    'E2 G3 B3 E4 G4', 'B1 F#3 A3 B3 D4', 'C2 G3 B3 C4 E4', 'B1 F#3 A3 B3 D#4'
)
SHIFT=chords(
    'F#1 A3 C#4 F#4 G#4','F#1 A3 C#4 E4 F#4','D2 A3 C#4 D4 F#4','E2 B3 E4 F#4 G#4',
    'F#1 A3 C#4 E4 F#4','D2 A3 C#4 F#4 A4','C2 G3 C4 E4 G4','B1 A3 B3 D#4 F#4'
)

RIFF = [
    [(0,'E4',2.4,.98,-3),(3,'B4',1.64,.88),(6,'D5',1.46),(8,'E5',2.89,1.,-2),
     (11,'B4',1.41,.84),(14,'G4',1.71)],
    [(0,'F#4',1.84,.89),(2,'G4',1.53,.81),(4,'B4',5.32,1.,-2),(10,'E4',1.73,.69),
     (12,'G4',2.42,.77,1)],
    [(0,'C5',2.7,.96,-1),(3,'B4',1.74,.91),(6,'G4',1.51),(8,'E4',4.68,.78),(14,'G4',1.72,.79)],
    [(0,'A4',1.95),(2,'D5',2.41,.87,-2),(5,'A4',1.8),(8,'F#4',4.69,.86),(13,'D4',2.5,.75)],
    [(0,'E4',2.53,.93,-3),(3,'B4',2.31,.86),(6,'D5',1.53),(8,'E5',1.71,1.,-2),
     (10,'F#5',1.64,.9),(12,'G5',3.24,.94,-1)],
    [(0,'E5',4.3,.98,2),(5,'C5',2.92,.8),(8,'B4',2.41,.89),(11,'G4',3.46,.88,-2)],
    [(0,'A4',2.6,.94),(3,'E5',2.69,.91,-2),(6,'C5',2.66,.86),(9,'B4',1.3,.9),
     (11,'C5',2.57,.96,-1),(14,'A4',1.44,.69)],
    [(0,'B4',3.59,1.,-2),(4,'F#4',2.78,.78),(7,'D#4',4.1,.94,-1)]
]
RISE = [
    [(0,'E5',6.82,1.,-4),(7,'G5',1.87,.83),(9,'E5',2.24,.84),(12,'C5',3.18,.88)],
    [(0,'D5',3.67,1.,-2),(4,'A4',1.56,.74),(6,'F#4',3.51),(10,'A4',1.71),(12,'D5',3.64)],
    [(0,'B4',2.76,.87),(3,'D5',2.99),(6,'E5',8.67,1.,-2)],
    [(0,'D5',1.63),(2,'B4',5.03,.96,-1),(8,'G4',4.96,.89),(13,'B4',2.44,.7)],
    [(0,'C5',6.71,.96,-1),(7,'B4',1.72,.8),(9,'A4',3.56),(13,'E5',2.74,.9,-2)],
    [(0,'G5',3.58,.89,-3),(4,'E5',2.25),(7,'C5',4.67,.88),(12,'B4',3.25,.84)],
    [(0,'A4',2.9),(3,'D5',2.62),(6,'F#5',2.1),(8,'A5',2.5,.79,-3),
     (11,'F#5',1.58,.81),(13,'D5',2.51,.91)],
    [(0,'D#5',5.23,1.,-1),(6,'F#5',1.94,.85),(8,'B4',4.16,.94)]
]

DRIVE = [
    [(0,'B3',1.69),(3,'E4',1.43),(5,'G4',1.76),(8,'B4',3.5,.96,-3)],
    [(0,'B4',1.43),(3,'G4',1.64),(6,'E4',2.89),(11,'B3',1.52),(14,'D4',1.54)],
    [(0,'F4',1.56),(3,'A4',1.43),(6,'C5',1.25),(8,'E5',4.31,1.,-3)],
    [(0,'D5',1.61),(3,'A4',1.52),(6,'F#4',3.2),(11,'D4',3.45)],
    [(0,'G4',1.67),(3,'B4',1.59),(6,'E5',1.48),(8,'G5',4.49,.89,-3)],
    [(0,'F#5',1.72),(3,'D5',1.59),(6,'B4',3.12),(11,'A4',3.1)],
    [(0,'G4',1.88),(2,'C5',3.48),(6,'B4',1.59),(8,'G4',1.72),(10,'E4',2.51),(13,'G4',2.63)],
    [(0,'F#4',3.55),(4,'D#4',3.48),(8,'B3',4.1)]
]


def drums(s,part,j):
    if part==4:
        s.pattern('puff','e.........8.....' if j<4 else 'f.......f...d...',.82)
        s.pattern('stick','........d.......',.78,.16)
        s.pattern('hat','..b...9...b...8.',.64,-.25)
        if j==0:
            s.drum('down',0,.91,-.21)
        if j in (3,5):
            s.pattern('snare','........e.....6.',.81)
        if j>=6:
            for i in range(0,16,2 if j==6 else 1):
                if j==7 and i>13:
                    break
                g=.26+(.33 if j==7 else 0)+i*.019
                s.drum('snare',i,g,(i%3-1)*.14,tone=52+j)
            if j==6:
                s.put('rise',2,45,29.3,.99,.14)
        return
    breakbeat = part in (3,8)
    if breakbeat:
        s.pattern('kick','f..a..c.f..d..6.' if j%2==0 else 'f....ca...d..7c.')
        s.pattern('snare','....f..3....e..5',1.02,offset=.0038)
        s.pattern('pedal','..9..9..64..9..6',.81,-.43)
    else:
        s.pattern('kick','f...d...e...d.a.' if j%2 else 'f...d.5.e...d...',1.03)
        s.pattern('snare','....f.......e...',.99,offset=.003)
        s.pattern('clap','....b.......d...',.71,.17,offset=.011)
    s.pattern('hat','9656976699679756' if j%2==0 else '8674987686578778',.78,-.31)
    s.pattern('open','..f...d...e...d.',.85,.22)
    if part in (1,2,5,6,7):
        s.pattern('ride','..b...a...c...a.',.51,-.47)
        s.pattern('shaker','4a7b3b684a7a4b67',.53,.44)
    if j in (0,4):
        s.drum('crash',0,.91,.39 if j==0 else -.39)
    if j in (3,7):
        if j==7:
            s.pattern('snare','..........8d.5a8',.74)
            s.put('rise',1,41,15,.71,.22)
        fill(s,kind=part+j,volume=.72 if j==3 else .92,offset=-3)
    if j==7 and part in (1,3,7):
        s.drum('boom',12,.84,tone=35)


def low(s,h,part,j):
    r = h.bass
    if r>=40:
        r-=12
    f = h.fifth
    if f-r>12:
        f-=12
    # Some downbeats stay in the middle octave to be audible on smaller radios.
    if part==4:
        seq=[(0,r,4.35),(6,f,1.19,.62),(8,r,3.8,.82),(14,r+12,1.3,.65)]
        s.riff('low',seq,.91 if j<4 else 1.)
        if j>=4:
            for i in (2,3,6,7,10,11,14,15):
                s.put('grit',i,r+12,.77,.34+.04*(j-4))
        return
    if part in (3,8):
        seq=[(0,r,2.46),(3,r+12,1.44,.76),(5,r,.79,.78),(6,f,1.58,.82),(8,r,1.72),
             (10,r+12,.8,.69),(11,f,1.67,.84),(13,r,.86,.75),(14,r+12,1.44,.75)]
        s.riff('grit',seq,1.08,var=j%3)
        return
    if part in (2,6):
        seq=[(0,r,1.54),(2,r+12,1.59,.78),(4,r,1.67,.94),(6,f,1.43,.88),(8,r,1.45),
             (10,r+12,1.41,.87),(12,r,1.68,.94),(14,f,1.64,.86)]
        s.riff('grit',seq,1.09,var=1)
        return
    for i in range(16):
        if j==7 and i>=13:
            break
        k = i%4
        pitch = r + (12 if k==2 and i%8==2 else 0)
        if i%8==6:
            pitch=f
        accent = (1.,.72,.84,.68)[k]
        s.put('grit',i,pitch,.85 if k==0 else .78,accent*1.08,var=(i+j)%3,jitter=.0014)


def render():
    s=Studio(META['bpm'],META['bars'],seed=684,duck=.315,room_time=1.79)
    s.mix.update(snare=.95,blade=1.08,open=.82,hat=.81,clap=1.12,chug=1.08,grit=1.06)
    for bar in range(s.bars):
        s.bar=bar
        part,j=divmod(bar,8)
        s.volume=[1.,1.035,.94,.79,.69,1.08,.96,1.075,.84][part]
        if part==4 and j>4:
            s.volume+=(j-4)*.078
        h=[SPRINT,SPRINT,WIDE,CUT,CUT,SPRINT,WIDE,SHIFT,SPRINT][part][j]
        if bar==55:
            h=chords('C#2 G#3 B3 C#4 F4')[0]
        drums(s,part,j)
        low(s,h,part,j)
        if part==4:
            s.chord('air',-.13,h,15.77,.76,-.07,spread=.55)
            run(s,'arp',h,[0,3,1,2,0,3,1,4],.66,.36,gate=1.4,spacing=2,fx=1.27)
            if j<4:
                s.riff('bell',DRIVE[j],.84,.08,fx=1.5)
            else:
                s.riff('blade',DRIVE[j],.71,.06,fx=1.38)
                stabs(s,'punch',h,'..e...b...e...b.',.49,.24)
            continue
        r=h.bass+12 if h.bass<38 else h.bass
        s.chord('pad',0,h,15.64,.71 if part in (2,6) else .58,-.06,spread=.54)
        if part in (0,1,5,7):
            shift=2 if part==7 and j<6 else 0
            phrase=[(p, midi(n)+shift, *v) for p,n,*v in RIFF[j]]
            if part==7 and j==6:
                phrase=RIFF[2]
            s.riff('blade',phrase,.99,.01,var=j%3)
            if part in (1,5):
                s.riff('flash',[(p,n-12,k) for p,n,k,*_ in phrase if p==0 or k>2.],.6,.24)
            if part in (5,7):
                run(s,'pluck',h,[1,3,2,3,1,4,0,3,1,3,2,3,1,4,0,3],.53,.35,gate=.76)
            for i in (0,3,6,8,11,14):
                s.put('chug',i,r,1.23,.86 if i%8==0 else .69,-.45,jitter=.0027)
            stabs(s,'punch',h,'..b...8...e...9.',.65,.43,length=1.44)
            for i in (0,3,7,10,14):
                s.put('relay',i,r+12 if i in (3,10) else r,.94,.65 if part==0 else .78,.58,var=j%3)
            if part in (1,5,7):
                s.put('amp',0,r,4.27,.85,-.63)
                s.put('amp',8,r,3.25,.78,-.63)
                s.put('amp',0,r+.12,4.18,.59,.63,offset=.013)
                s.put('amp',8,r+.12,3.38,.54,.63,offset=.013)
        elif part in (2,6):
            phrase=RISE[j]
            if bar==55:
                phrase=[(0,'F5',4.54,.89,-1),(5,'G#5',2.79),(8,'C#5',3.68)]
            s.riff('halo' if part==2 else 'blade',phrase,1.,.015,var=j%3)
            s.put('amp',0,r,6.46,.89,-.48)
            s.put('amp',8,r,5.74,.79,-.48)
            s.chord('brass',0,h.chord[-3:],5.43,.69,.32)
            s.chord('brass',8,h.chord[-3:],4.93,.59,.32)
            run(s,'arp',h,[1,3,4,2,3,5,4,2],.59,.39,gate=1.45,spacing=2)
            if part==6 and j%2==0:
                glint(s,h,11,.59,-.34)
        else:
            phrase=DRIVE[j] if part==3 else RIFF[j]
            s.riff('flash',phrase,.94,.06,var=j%3)
            run(s,'pluck',h,[1,None,0,1,None,2,1,None,1,2,3,None,4,3,1,3],.68,.41,gate=.84)
            for i in (0,3,6,8,11):
                s.put('chug',i,r,1.54,.81,-.39,jitter=.0029)
            if j%2:
                s.chord('punch',8,h,3.46,.68,.21)
        if j==0:
            s.drum('down',0,.67,-.29)
    return s
