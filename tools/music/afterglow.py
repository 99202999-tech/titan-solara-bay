"""Afterglow — South Coil / Circuit 98.

G minor electro-funk. A swung break, clipped electric keys, a rubbery octave
bass, portamento lead and synth formants. All scratches are oscillator sweeps.
"""
from studio import Studio,midi
from arrange import chords,run,glint,stabs

META=dict(id='afterglow',title='Afterglow',artist='South Coil',station='Circuit 98',bpm=98,bars=48)

CRUISE = chords(
    'G1 F3 A3 Bb3 D4','C2 G3 Bb3 D4 E4','G1 F3 A3 Bb3 D4','D2 A3 C4 D4 F4',
    'G1 F3 G3 Bb3 D4','C2 A3 Bb3 D4 E4','Eb2 G3 Bb3 D4 F4','D2 F#3 A3 C4 Eb4'
)
WIND = chords(
    'Eb2 G3 Bb3 D4 F4','F2 A3 C4 Eb4 G4','G1 F3 A3 Bb3 D4','Bb1 Ab3 C4 D4 G4',
    'C2 G3 Bb3 D4 E4','Eb2 G3 Bb3 D4 G4','F2 A3 C4 Eb4 G4','D2 F#3 A3 C4 D4'
)
DRIFT = chords(
    'G1 G3 Bb3 D4 F4','G1 F3 A3 Bb3 D4','C2 G3 Bb3 C4 E4','C2 G3 Bb3 D4 E4',
    'G1 G3 Bb3 D4 F4','D2 A3 C4 D4 F4','Eb2 G3 Bb3 D4 F4','D2 F#3 A3 C4 Eb4'
)

CALL = [
    [(0,'G4',2.61,.91,-4),(3,'Bb4',1.77,.82),(6,'D5',4.41,1.,-5),(12,'F5',1.42,.84),(14,'D5',1.43,.78,3)],
    [(0,'C5',3.32,.93,2),(5,'Bb4',1.48,.8),(7,'G4',3.48,.89,3),(12,'E4',2.44,.72,-2)],
    [(1,'F4',1.38,.83),(3,'G4',2.61,.93,-2),(6,'Bb4',1.42,.79),(8,'D5',4.58,.99,-3)],
    [(0,'F5',2.56,.94,-3),(3,'D5',1.44,.76),(6,'C5',2.38,.81),(9,'A4',3.49,.89,3)],
    [(0,'G4',1.72,.87,-2),(2,'Bb4',2.47,.72),(5,'D5',2.42,.96,-3),(8,'F5',2.67,.91,-3),
     (11,'G5',3.61,.93,-2)],
    [(0,'E5',4.61,.91,3),(6,'D5',1.21,.69),(8,'Bb4',2.52,.83,4),(12,'G4',2.19,.79)],
    [(0,'Bb4',2.61,.87,-3),(3,'G4',1.19,.71),(5,'F4',1.31,.8),(7,'Eb4',4.11,.9,2)],
    [(0,'D4',2.52,.83,-3),(3,'F#4',2.46,.88),(6,'A4',3.71,.89,-3),(10,'C5',1.53,.81),(12,'A4',1.32,.69)]
]
LIFT = [
    [(0,'G4',4.64,.95,-3),(6,'Bb4',1.43,.86),(8,'D5',2.48,.91,-2),(11,'Eb5',3.23,.84,-1)],
    [(1,'C5',2.34,.83),(4,'A4',2.45,.78),(7,'F4',4.21,.89,4),(12,'G4',1.63,.69)],
    [(0,'Bb4',2.87,.94,-2),(3,'D5',2.55,.88),(6,'G5',5.38,.93,-5),(12,'F5',1.21,.68)],
    [(0,'D5',3.23,.91,2),(4,'Bb4',1.53,.82),(6,'Ab4',1.36,.71),(8,'G4',5.26,.84,-2)],
    [(0,'E4',2.51,.91,-1),(3,'G4',2.44,.83),(6,'Bb4',1.51,.85),(8,'C5',4.31,.9,-2)],
    [(0,'D5',3.82,.95,-2),(5,'G4',2.51,.83),(8,'Bb4',1.63,.79),(11,'D5',3.44,.94,-3)],
    [(0,'C5',2.52,.89),(3,'A4',3.48,.93,3),(7,'C5',2.48,.78),(10,'Eb5',2.49,.93,-3)],
    [(0,'D5',4.61,.92,-2),(6,'A4',2.36,.79),(9,'F#4',3.45,.82,3)]
]

def beat(s,part,j):
    half=part==3 and j<4
    if half:
        s.pattern('thump','f......6..b.....',.93)
        s.pattern('clap','........f.......',.84,-.16,offset=.011)
        s.pattern('zap','........e.....3.',.93,.11,offset=.013)
        s.pattern('hat','..b...9...b.8.9.',.48,-.31)
        if j==3:
            s.put('rise',2,45,14,.68,.23)
        return
    s.pattern('thump','f..6..a...e...a.' if j%2==0 else 'f....6..e..a.7..')
    s.pattern('zap','....d.......f...' if j%2==0 else '....f..3....e..4',1.,offset=.007)
    s.pattern('clap','....b.......d...',.82,.16,offset=.016)
    s.pattern('hat','7.c48.949.839.a7' if j%2==0 else '8.b68.849.759.78',.61,-.27)
    s.pattern('chip','......5....6....' if j%2==0 else '...6..........7.',.52,.39)
    if part in (1,2,4,5):
        s.pattern('open','..9.......a...6.',.72,.34)
        s.pattern('shaker','498679674a847997',.49,.48)
        s.pattern('pedal','..9..7..8..6..b.',.61,-.16)
    if j in (3,7):
        s.drum('scratch',12,.81,-.32,66 if j==3 else 61)
        s.drum('zap',14,.54,-.22)
        s.drum('zap',15,.74,.27)
    if j==0:
        s.drum('down',0,.52,.33)


def bass(s,h,part,j):
    r,f=h.bass,h.fifth
    if r>=40:
        r-=12
        if f-r>12:
            f-=12
    if part==3 and j<4:
        line=[(0,r,5.51),(6,f,1.42,.81),(8,r,2.52,.78),(11,r+12,3.54,.82,-5)]
    elif j%2==0:
        line=[(0,r,2.52),(3,r+12,1.72,.76,-4),(6,f,2.64,.83),
              (9,r+10,1.33,.79),(11,r+12,2.67,.87,-2),(14,f,1.49,.75)]
    else:
        line=[(0,r,3.52),(4,r,1.51,.82),(6,f,1.48,.74),(8,r+12,2.51,.89,-5),
              (11,f,1.42,.79),(13,r,2.32,.86)]
    if h.bass==39 or part in (2,4) and j==6:
        # Major-seventh pickup for E flat, minor seventh on dominant F.
        line=[(p, n+1 if p==9 and h.bass==39 else n, *v) for p,n,*v in line]
    s.riff('rubber',line,1.09,var=j%3,jitter=.003)


def answer(s,h,j):
    # Alternating close/open formants over the lower countervoice.
    for i,k in enumerate([0,2,1] if j%2==0 else [1,3,2]):
        s.put('vowel',i*2.15+8,h.chord[k],1.43,.73 if i!=1 else .59,.21,
              bend=-1.52 if i==0 else 0.,var=i%2,fx=1.1)


def render():
    s=Studio(META['bpm'],META['bars'],seed=683,swing=.115,duck=.213,room_time=1.87)
    s.mix.update(glide=1.02,clav=1.04,rubber=1.03,thump=.94)
    for bar in range(s.bars):
        s.bar=bar
        part,j=divmod(bar,8)
        h=[CRUISE,CRUISE,WIND,DRIFT,WIND,CRUISE][part][j]
        s.volume=[.89,1.,1.02,.82,1.,1.03][part]
        if part==3 and j<4:
            s.volume*=.91
        beat(s,part,j)
        bass(s,h,part,j)
        s.chord('air' if part in (0,3) else 'pad',-.18,h,15.46,.59,.07,spread=.44)
        if part!=3 or j>3:
            stabs(s,'clav',h,'..e...7...d..7..' if j%2==0 else '..b..8..a..7..8.',
                  .74,-.37,length=1.14,strum=.006,spread=.14,var=j%3)
        if part in (0,1,5):
            if part==0 and j%2==1:
                s.riff('vowel',[(p,midi(n)-12,k,*opts) for p,n,k,*opts in CALL[j]],.81,.12,var=1)
                glint(s,h,11,.48,-.31,rise=False)
            else:
                s.riff('glide',CALL[j],.99,.018,var=j%3)
            if part==5 and j%2==0:
                answer(s,h,j)
            if part==1:
                s.chord('tine',0,h,4.35,.67,.23,strum=.01)
                s.chord('tine',8,h.chord[1:],4.24,.54,.24,strum=.012)
        elif part in (2,4):
            s.riff('glide' if part==4 else 'strat',LIFT[j],.98 if part==4 else 1.28,.08,
                   var=j%3,fx=1.14)
            if j%2:
                answer(s,h,j)
            s.chord('tine',0,h,5.67,.69,.19,strum=.009)
            s.chord('tine',8,h.chord[-3:],5.34,.61,.27,strum=.007)
            if j%2==0:
                run(s,'arp',h,[0,None,2,1,3,None,4,1],.46,.41,spacing=2,gate=1.3)
        else:
            run(s,'tine',h,[0,3,1,2,0,1,4,2],.78,-.31,spacing=2,gate=2.21)
            s.riff('vowel',[(0,h.chord[1],1.93,.89,-2),(3,h.chord[0],1.48,.82),
                            (6,h.chord[2],2.42,.93)],.86,.11,var=1)
            answer(s,h,j)
            if j in (3,7):
                s.put('rise',1,41,15,.53,-.34)
        if part in (1,4,5):
            stabs(s,'mute',h,'...7.a.6.8.8.a.7',.47,.43,length=.57,count=2,strum=.006)
    return s
