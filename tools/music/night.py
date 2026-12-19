"""Night Courier — Lio Maris / Nocturne.

An after-hours, lightly swung D minor tune. Walking pickups are written against
the next harmony. The electric key part alternates comping and solo phrases.
"""
from studio import Studio
from arrange import chords,run,glint,fill

META=dict(id='night',title='Night Courier',artist='Lio Maris',station='Nocturne',
          bpm=90,bars=48)

RAIN = chords(
    'D2 F3 A3 C4 E4', 'C2 E3 A3 Bb3 D4', 'Bb1 D3 F3 A3 C4', 'A1 E3 G3 Bb3 C#4',
    'F2 A3 C4 D4 E4|A2','G1 F3 A3 B3 E4','E2 G3 Bb3 D4 F4|Bb2', 'A1 G3 Bb3 C#4 F4'
)
LIGHT = chords(
    'G1 Bb3 D4 F4 A4','C2 Bb3 D4 E4 A4','F2 A3 C4 E4 G4','Bb1 A3 C4 D4 F4',
    'E2 G3 Bb3 D4 F4|Bb2','A1 G3 Bb3 C#4 F4','D2 A3 C4 E4 F4','D2 F#3 A3 C4 Eb4'
)
HARBOR = chords(
    'G1 F3 A3 Bb3 D4','A1 E3 G3 A3 C#4','D2 F3 A3 C4 E4','C2 G3 A3 C4 F4|F2',
    'Bb1 A3 C4 D4 F4','C2 Bb3 D4 E4 A4','E2 G3 Bb3 D4 F4|Bb2','A1 G3 Bb3 C#4 E4'
)
HOME = chords(
    'D2 F3 A3 C4 E4','G1 F3 A3 B3 E4','C2 E3 G3 B3 D4','F2 E3 G3 A3 C4',
    'Bb1 F3 A3 C4 D4','G1 F3 A3 Bb3 D4','E2 G3 Bb3 D4 F4|Bb2','A1 G3 Bb3 C#4 E4'
)

SAX = [
    [(0,'A4',3.24,.91,-2),(4,'C5',1.72,.79),(6,'D5',6.25,1.,-2)],
    [(1,'E5',1.77),(3,'D5',.97,.83),(4,'C5',4.84,1.,-2),(10,'G4',2.52,.83)],
    [(0,'A4',1.51),(2,'F4',5.49,.89,-1),(10,'D4',2.91,.73)],
    [(0,'E4',4.72,1.,-3),(5,'G4',2.12,.82),(8,'A4',2.89,.81),(12,'C#5',2.55,.81,-1)],
    [(0,'D5',5.74,.96,-1),(7,'C5',1.21,.69),(8.5,'A4',3.29,.87),(12,'F4',2.33,.79)],
    [(1,'G4',2.87,.88,-2),(4,'B4',2.61,.91),(7,'A4',3.54,.81),(12,'E4',1.93,.7)],
    [(0,'F4',3.75,.97,-1),(4,'Bb4',1.65,.81),(6,'A4',1.88,.75),(8,'G4',3.4,.89),
     (13,'D4',2.41,.63)],
    [(0,'C#4',2.55,.87),(3,'E4',2.4,.71),(6,'A4',4.63,.93,-3)]
]
SOLO = [
    [(1,'Bb4',1.54,.91),(3,'A4',1.63,.71),(5,'F4',2.37),(8,'D4',.71),
     (9,'F4',1.8,.89),(11,'A4',.96,.81),(12,'Bb4',3.26,.94,-1)],
    [(0,'D5',2.57),(3,'C5',1.68),(5,'Bb4',1.01,.71),(6,'G4',1.92),(8,'E4',3.64,.81)],
    [(0,'F4',1.82),(2,'G4',.87,.72),(3,'A4',2.21),(6,'C5',2.42),(9,'E5',2.73,.78),(12,'C5',1.53)],
    [(0,'D5',3.71,.86,-2),(4,'A4',3.63),(8,'F4',1.39),(10,'D4',1.88),(12,'C4',3.61)],
    [(1,'Bb3',2.53),(4,'D4',1.36),(6,'F4',2.81,.93),(9,'G4',.86),(10,'A4',1.31),
     (12,'Bb4',1.31),(14,'D5',1.95)],
    [(0,'C#5',2.71,1.,1),(3,'A4',1.11),(5,'F4',1.61),(7,'E4',2.12),(10,'C#4',3.1)],
    [(0,'D4',3.71),(4,'A4',1.32),(6,'C5',2.73,.9),(10,'D5',4.62,.92,-2)],
    [(1,'Eb5',1.52),(3,'C5',2.7),(6,'A4',1.69),(8,'F#4',4.12),(13,'A4',1.87,.69)]
]
HUSH = [
    [(0,'D5',4.91,.91,-3),(6,'Bb4',1.51,.71),(8,'G4',4.2,.88)],
    [(1,'E4',1.8),(3,'G4',1.56),(5,'A4',5.35,.92,-2),(12,'C#5',2.77,.76)],
    [(0,'D5',4.23,.9,-1),(5,'A4',2.42,.84),(9,'C5',4.27,.9,-1)],
    [(0,'A4',3.24),(4,'G4',1.79),(6,'F4',4.7,.91),(12,'C4',1.52,.68)],
    [(0,'D4',1.64),(2,'F4',4.32,.82),(7,'A4',1.71,.89),(9,'C5',2.66,.92),(12,'D5',3.61,.95)],
    [(0,'E5',5.1,.94,-1),(6,'D5',1.25),(8,'Bb4',3.76),(13,'G4',1.86,.75)],
    [(0,'Bb4',2.81),(3,'A4',1.56),(5,'G4',4.71),(10,'F4',2.63),(13,'D4',2.79)],
    [(0,'E4',2.54,.94,-2),(3,'G4',2.35,.81),(6,'A4',5.6,.92,-1)]
]
SIGN = [
    [(1,'A4',2.53,.81),(4,'C5',2.74,.74),(7,'D5',4.8,.91,-2),(13,'C5',1.73,.68)],
    [(0,'B4',3.92,.91,-1),(6,'A4',2.38,.8),(9,'G4',3.55,.87)],
    [(1,'E4',1.61),(3,'G4',1.65,.71),(5,'B4',2.54,.91),(8,'D5',5.41,.88,-2)],
    [(1,'C5',3.62,.95),(6,'A4',1.58,.78),(8,'G4',3.41,.84),(12,'E4',2.19,.7)],
    [(0,'F4',4.72,.9,-1),(6,'A4',1.23,.71),(8,'Bb4',3.25,.84,-1)],
    [(2,'D5',3.1,.87),(6,'Bb4',1.31,.74),(8,'G4',4.17,.92)],
    [(0,'F4',1.62),(2,'D4',3.47,.76),(6,'Bb3',4.24,.93)],
    [(1,'C#4',2.3,.77),(4,'E4',4.87,.79,-2)]
]


def drums(s,part,j):
    soft = part==0 and j<4 or part==3 and j<4 or part==5 and j>=4
    if soft:
        s.pattern('puff','d.........9.....' if j%2==0 else 'd......6..9...7.',.86)
        s.pattern('shaker','69c458a56ab79ab5',.48,-.32)
        s.pattern('stick','....a.......c...',.62,.24,offset=.016)
        s.pattern('pedal','..9...8...a...7.',.56,-.11)
        if j==3:
            s.drum('tom',10,.44,-.15,45)
            s.drum('tom',11,.64,.19,43)
            s.drum('tom',14,.74,.36,40)
        return
    s.pattern('puff','f.....8...b....7' if j%2==0 else 'e..7...a..c..8..',.96)
    s.pattern('stick','....a.......b...',.63,.24,offset=.012)
    s.pattern('snap','....b.......d...',.69,-.18,offset=.019)
    s.pattern('snare','....8.......b..3' if j%2 else '....9..2....b...',.79,offset=.017)
    s.pattern('hat','9.7.6.959.7.7.63' if j%2==0 else '9.645.86a.7.6.65',.53,-.27,offset=.006)
    s.pattern('shaker','47b537a569b43895',.48,.37)
    s.pattern('open','..........7.....',.51,.18)
    if part in (1,2,4):
        s.pattern('ride','e...9...b...a...',.51,-.47)
        s.pattern('conga','...7......8...6.',.53,.42,53,offset=.009)
        s.pattern('bongo','.......6.......7',.51,.2,59)
    if j in (0,4):
        s.drum('crash',0,.49,-.31)
    if j==7:
        s.pattern('snare','..........53..6.',.63)
        for k,n in enumerate([51,46,43]):
            s.drum('tom',12+1.5*k,.54,(k-1)*.31,n)


def bass(s,hs,j,part):
    h=hs[j]
    r,f,n=h.bass,h.fifth,hs[(j+1)%8].bass
    if r>=40:
        r-=12
        if f-r>12:
            f-=12
    if n>=40:
        n-=12
    if part==0 and j<4 or part==5 and j>4:
        line=[(0,r,6.52,.99),(8,f,1.56,.68),(10,r,4.62,.89)]
    elif part==3:
        line=[(0,r,3.54,.91),(4,f,1.51,.72),(6,r+12,2.4,.79,-2),(9,f,2.47,.67),
              (12,r,1.48,.84),(14,n+1,1.73,.71)]
    elif j%2:
        line=[(0,r,2.61,.95),(3,f,1.39,.76),(6,r+12,1.63,.82,-2),
              (8,r,3.41,.95),(12,f,1.39,.76),(14,n-1,1.38,.74)]
    else:
        line=[(0,r,5.21,1.,-1),(6,r+12,1.54,.74),(8,f,1.51,.71),(10,r,2.31,.95),
              (13,n+2,.84,.68),(14,n+1,1.39,.78)]
    s.riff('finger',line,1.,var=j%3,jitter=.0054)


def render():
    s=Studio(META['bpm'],META['bars'],seed=903,swing=.094,duck=.159,room_time=2.61,echo=3.08)
    s.mix.update(reed=.95,finger=1.04,puff=.89,tine=1.07,air=.94,stick=.83,hat=.93)
    for bar in range(s.bars):
        s.bar=bar
        part,j=divmod(bar,8)
        hs=[RAIN,RAIN,LIGHT,HARBOR,RAIN,HOME][part]
        h=hs[j]
        s.volume=[.87,1.,1.,.88,1.03,.86][part]
        if part==0 and j<4 or part==5 and j>=6:
            s.volume*=.91
        drums(s,part,j)
        bass(s,hs,j,part)
        # Sparse electric piano shells with lightly rolled top notes.
        if part in (0,3,5):
            s.chord('tine',0,h,6.11,.86,-.18,strum=.009,spread=.32)
            s.chord('tine',8,h,6.61,.65,-.19,strum=.012,spread=.32)
        else:
            for k,at in enumerate([0,5,10] if j%2==0 else [0,6,9,13]):
                s.chord('tine',at,h.chord[-(3 if k else 4):],(3.63,1.81,2.66,1.4)[k],
                        (.82,.56,.67,.51)[k],-.24,strum=.007 if k%2 else .011,spread=.28)
        s.chord('air',-.13,h.chord[1:],15.71,.62 if part in (1,4) else .51,.16,spread=.46)
        if part in (1,4):
            s.riff('reed',SAX[j],.93,.05,var=j%3,fx=1.14,jitter=.0051)
            if part==4:
                s.riff('strat',[(p,n,k*.66) for p,n,k,*_ in SAX[j] if p>5],.67,-.37,fx=1.12)
            if j in (0,2,5,7):
                glint(s,h,11,.41,.42,rise=(j==5))
        elif part==2:
            s.riff('strat',SOLO[j],1.22,.04,fx=1.36,jitter=.004)
            if j%2==1:
                s.riff('reed',[(9,h.arp(2),2.71,.87,-2),(12,h.arp(3),3.29,.91)],
                       .66,.24,var=2,fx=1.29)
        elif part==3:
            if j>=4:
                s.riff('reed',HUSH[j],.91,.07,var=j%3,fx=1.29)
            else:
                s.riff('tine',HUSH[j],1.22,.11,fx=1.29)
                run(s,'nylon',h,[0,2,3,1,0,1,3,None],.57,.32,spacing=2,gate=1.82)
        elif part==0:
            s.riff('tine',SAX[j],1.16,.11,fx=1.43)
            if j in (2,5,7):
                glint(s,h,11,.43,.42,rise=False)
            if j>=4:
                s.riff('reed',[(p,n,k,*args) for p,n,k,*args in SAX[j] if p<6],.73,.12,var=1)
        elif part==5:
            s.riff('reed' if j<6 else 'strat',SIGN[j],.84 if j<6 else 1.03,.07,fx=1.31,var=2)
            if j in (0,3,6):
                glint(s,h,10,.39,-.31)
        if part in (1,2,4):
            for i,g in [(2,.54),(7,.39),(11,.43),(14,.49)]:
                s.chord('mute',i,h.chord[-3:],.59,g,.42,strum=.007,spread=.13,fx=1.15)
        if part in (0,3,5) and j==0:
            s.drum('down',0,.39,.19)
    return s
