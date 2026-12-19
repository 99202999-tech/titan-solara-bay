"""Tropic Tide — Luma Norte / Maré.

Major-key island funk with a two-bar clave, conga replies, anticipated bass,
alternating guitar strums and tuned steel pans.
"""
from studio import Studio
from arrange import chords,run,glint,stabs

META=dict(id='tropic',title='Tropic Tide',artist='Luma Norte',station='Maré',bpm=116,bars=56)

BEACH = chords(
    'Eb2 G3 Bb3 C4 F4','C2 G3 Bb3 D4 Eb4','F2 Ab3 C4 Eb4 G4','Bb1 Ab3 C4 D4 G4',
    'G1 Bb3 D4 F4 G4','C2 G3 Bb3 E4 G4','F2 Ab3 C4 Eb4 F4','Bb1 F3 Ab3 C4 D4'
)
WAVES = chords(
    'Ab1 G3 Bb3 C4 Eb4','G1 F3 Bb3 D4 F4','F2 Ab3 C4 Eb4 F4','Bb1 Ab3 C4 D4 F4',
    'C2 G3 Bb3 D4 Eb4','F2 A3 C4 Eb4 G4','F2 Ab3 C4 Eb4 G4','Bb1 Ab3 C4 D4 G4'
)
TIDE = chords(
    'C2 G3 Bb3 D4 Eb4','F2 Ab3 C4 Eb4 G4','Bb1 Ab3 C4 D4 G4','Eb2 G3 Bb3 D4 G4',
    'Ab1 G3 Bb3 C4 Eb4','D2 Ab3 C4 D4 F4|Ab2','G1 F3 G3 B3 D4','G1 F3 Ab3 B3 D4'
)

PAN = [
    [(0,'G4',1.31),(2,'Bb4',1.3,.81),(3,'C5',1.81),(6,'Eb5',2.92),
     (9,'F5',1.32,.82),(11,'Eb5',1.21,.91),(14,'C5',1.59,.77)],
    [(0,'Bb4',2.31,.91),(3,'G4',1.49,.87),(6,'Eb4',1.76),(8,'G4',1.73,.88),
     (11,'C5',2.37,1.),(14,'D5',1.41,.84)],
    [(0,'Eb5',2.56),(3,'C5',2.51,.91),(6,'Ab4',1.48),(8,'G4',1.42,.84),
     (10,'F4',1.82,.92),(14,'Ab4',1.62,.73)],
    [(0,'Bb4',2.39),(3,'C5',1.52,.83),(6,'D5',2.72),(10,'F5',2.19,.88),
     (13,'D5',2.61,.91)],
    [(0,'G5',1.77,.91),(2,'F5',1.17,.82),(3,'D5',2.33),(6,'Bb4',1.48),
     (8,'G4',1.42,.81),(10,'Bb4',1.71,.89),(14,'D5',1.5,.72)],
    [(0,'E5',1.35),(2,'G5',1.38,.81),(3,'E5',2.61,.92),(6,'C5',1.72,.91),
     (9,'Bb4',1.76,.81),(11,'G4',1.61,.73),(14,'E4',1.54,.73)],
    [(0,'F4',1.34,.83),(2,'Ab4',1.52,.91),(4,'C5',2.62),(7,'Eb5',1.43,.88),
     (10,'C5',1.48,.91),(12,'Ab4',1.29,.74),(14,'F4',1.73,.76)],
    [(0,'D4',1.41),(2,'F4',1.72,.82),(4,'Bb4',2.18),(7,'D5',2.59,.91),
     (10,'C5',1.39,.87),(12,'Bb4',1.66,.89)]
]
SOLO = [
    [(1,'C5',2.37,.96,-1),(4,'Eb5',2.71),(7,'C5',1.49,.89),(9,'Bb4',1.36,.74),
     (11,'Ab4',2.42),(14,'G4',1.46,.73)],
    [(0,'F4',2.55),(3,'D4',1.44,.81),(5,'F4',1.28),(7,'G4',2.76,.91,-2),(10,'Bb4',2.63)],
    [(0,'C5',2.48,.91),(3,'Ab4',1.31),(5,'G4',.83,.81),(6,'F4',1.62),(8,'C4',2.52),
     (11,'Eb4',1.57),(13,'F4',2.11,.86)],
    [(0,'D4',1.81),(2,'F4',.87,.78),(3,'Ab4',1.67),(6,'Bb4',1.54,.91),(9,'D5',2.31),
     (12,'C5',1.72),(14,'Bb4',1.61,.76)],
    [(0,'G4',2.84,.93),(3,'Bb4',1.57,.82),(6,'C5',2.42,.91,-1),(9,'D5',1.55),(11,'Eb5',3.13)],
    [(0,'F5',2.87,.91),(3,'Eb5',2.86),(6,'C5',1.49),(8,'A4',1.43),(11,'G4',1.73),(13,'F4',2.23)],
    [(0,'Ab4',2.43),(3,'C5',1.62),(6,'Eb5',2.76),(9,'C5',1.48),(11,'G4',2.58)],
    [(0,'F4',1.77),(2,'Ab4',1.55),(4,'D5',2.62,.93),(7,'C5',1.54),(9,'Bb4',3.63,.93)]
]
MINOR = [
    [(0,'C5',2.53),(3,'Eb5',2.55,.9),(6,'G5',1.61),(8,'Eb5',1.41),(10,'D5',2.62),(14,'C5',1.6)],
    [(0,'Ab4',2.71),(3,'C5',1.62),(6,'F5',2.73),(9,'Eb5',1.47),(11,'C5',2.28,.89)],
    [(0,'D5',1.73),(2,'Bb4',1.56),(4,'F4',1.75),(6,'Ab4',1.79),(9,'C5',2.61),(12,'D5',2.42)],
    [(0,'Eb5',2.57),(3,'G5',2.72),(6,'D5',1.74),(8,'Bb4',1.56),(11,'G4',3.23,.86)],
    [(0,'Ab4',1.72),(2,'C5',2.61),(5,'Eb5',2.64),(8,'G5',1.51),(10,'Eb5',2.51),(13,'C5',2.49)],
    [(0,'D5',2.58),(3,'F5',2.43),(6,'C5',1.56),(8,'Ab4',1.77),(11,'F4',2.34),(14,'D4',1.57)],
    [(0,'G4',1.66),(2,'B4',1.51),(4,'D5',1.65),(6,'F5',3.24),(10,'D5',1.43),(12,'B4',2.37)],
    [(0,'Ab4',2.66),(3,'G4',1.43),(5,'F4',1.73),(7,'D4',1.41),(9,'B3',3.87)]
]


def tumbao(s,hs,j,part):
    r,f=hs[j].bass,hs[j].fifth
    n=hs[(j+1)%8].bass
    if r>=40:
        r-=12
        if f-r>12:
            f-=12
    if n>=40:
        n-=12
    if part in (1,4,5):
        seq=[(0,r,2.51),(3,f,1.56,.91),(6,r+12,1.41,.81,-1),(8,f,1.49,.85),
             (10,r,3.54,.94),(14,n,1.37,.77)]
    elif part==3:
        seq=[(0,r,3.12,.91),(6,f,2.16,.83),(10,r,3.37,.94),(14,r+12,1.31,.72)]
    elif j%2==0:
        seq=[(0,r,1.67),(3,r+12,1.49,.78),(6,f,2.84,.89),(10,r,1.41,.85),
             (11.5,r+12,1.57,.73),(14,r,1.32,.91)]
    else:
        seq=[(0,r,2.74),(3,f,1.34,.82),(6,r,2.49,.91),(9,r+12,1.47,.85),
             (11,f,1.67,.76),(14,n-1,1.39,.72)]
    s.riff('finger',seq,1.08,var=j%3,jitter=.005)


def percussion(s,part,j):
    light = part==3 or part==0 and j<4 or part==6 and j>=6
    s.pattern('wood','....d...b.......' if j%2==0 else 'd.....b.....c...',.43,.34,offset=.0038)
    s.pattern('conga','6..8..a.5...c.b.' if j%2==0 else '7..6..a.7..9.bc.',.65,-.31,50)
    s.pattern('bongo','..a..6.9..9..5.9',.61,.22,57,offset=.006)
    s.pattern('shaker','9a7b5c8a9b687a8b' if j%2==0 else '698a5b789b687a8a',.56,-.39)
    s.pattern('puff','f...8...e..6a...' if not light else 'e.....8...b.....',.94)
    if light:
        s.pattern('stick','....a.......c...',.53,.32,offset=.011)
    else:
        s.pattern('clap','....c.......e...',.79,-.08,offset=.009)
        s.pattern('snare','....b.......d...',.79,offset=.008)
        s.pattern('open','..9...b...9...b.',.68,.37)
        s.pattern('tam','..b...9...c..59.',.57,.32)
        s.pattern('pedal','..9..7..8..6..b.',.67,-.23)
    if j in (0,4) and not light:
        s.drum('crash',0,.57,.23)
    if j==3:
        for i,k in enumerate([55,52,55,50]):
            s.drum('timbale',12+i,.63,(i-1.5)*.24,k)
    if j==7:
        for i,(p,k) in enumerate([(10,55),(11,55),(11.5,55),(12,53),(13,48),(14,52),(15,48)]):
            s.drum('timbale',p,.77 if i%2 else .59,.33-i*.11,k,offset=.008)


def render():
    s=Studio(META['bpm'],META['bars'],seed=731,swing=.039,duck=.18,echo=3,room_time=1.77)
    s.mix.update(pan=1.1,tine=.95,mute=.96,wood=.73,stick=.79,finger=1.06,nylon=1.09)
    for bar in range(s.bars):
        s.bar=bar
        part,j=divmod(bar,8)
        hs=[BEACH,WAVES,BEACH,TIDE,TIDE,WAVES,BEACH][part]
        h=hs[j]
        s.volume=[.94,.97,1.03,.79,1.,1.02,1.03][part]
        if part==6 and j>=6:
            s.volume=.82
        tumbao(s,hs,j,part)
        percussion(s,part,j)
        # Repeated high strings and open syncopated piano answers.
        stabs(s,'nylon',h,'..e...9...f..7b.' if j%2==0 else '..e..6.b..d...b.',
              .71,-.42,length=1.31,strum=.009,spread=.18)
        if part not in (0,3):
            stabs(s,'mute',h,'...7.a.6.8.8.a.7',.51,.39,length=.52,count=2,strum=.005)
        if part in (2,4,6):
            s.chord('air',-.2,h.chord[-3:],15.72,.47,.12,spread=.43)
        if part==3:
            s.chord('tine',0,h,6.1,.74,.18,strum=.01,spread=.29)
            s.chord('tine',8,h.chord[1:],5.43,.62,.18,strum=.012)
            s.riff('nylon',MINOR[j],1.22,-.04,fx=1.19)
            if j%2:
                s.chord('brass',8,h.chord[-3:],2.41,.79,.34,bend=-1)
                s.chord('brass',11,h.chord[-3:],1.72,.69,.36)
            continue
        stabs(s,'tine',h,'d.....c..9..b...' if j%2==0 else 'f..9..b....a..7.',
              .62,.19,length=2.26,strum=.007,count=4,spread=.26)
        if part in (0,2,6):
            s.riff('pan',PAN[j],.99,.034,var=j%3,jitter=.004)
            if part==2 or part==6 and j<6:
                s.riff('brass',[(p,n,k*.76) for p,n,k,*_ in PAN[j] if p<4 or k>2.4],
                       .76,-.22,var=j%3)
                for k,at in enumerate([6,14] if j%2==0 else [3,11]):
                    s.chord('brass',at,h.chord[-3:],1.42,.57,.29,bend=-.51 if k==0 else 0.)
            if j in (2,5):
                glint(s,h,11,.39,.39)
        elif part in (1,5):
            s.riff('nylon',SOLO[j],1.35,.034,var=j%3,jitter=.0041,fx=1.29)
            if part==5:
                s.riff('brass',[(p,n,k*.89) for p,n,k,*_ in SOLO[j] if p>=7],
                       .84,.19,var=j%3)
            if j%2==0:
                run(s,'pan',h,[1,3,4],.48,.33,gate=1.39,spacing=1.53,start=11)
        else:
            s.riff('pan',MINOR[j],.91,.083,var=j%3)
            s.riff('brass',[(p,n,k*.94) for p,n,k,*_ in MINOR[j] if p>5],.72,-.16)
            stabs(s,'brass',h,'...b..8..c......',.61,.31,length=1.53,bend=-.47)
        if part in (2,4,6) and j==0:
            s.drum('down',0,.48,-.1)
    return s
