"""Golden Hour — Mira Vale / Solara FM.

F sharp minor to A major. The dotted rising four-note figure also works as a
short station ident. Written out in sixteenth-note positions within each bar.
"""
from studio import Studio
from arrange import chords,run,fill,glint,stabs

META = dict(id='golden', title='Golden Hour', artist='Mira Vale', station='Solara FM',
            bpm=108,bars=56)

A = chords(
    'D2 A3 C#4 E4 F#4', 'E2 G#3 B3 C#4 F#4', 'C#2 G#3 B3 C#4 E4', 'F#1 A3 C#4 E4 G#4',
    'B1 A3 C#4 D4 F#4', 'E2 G#3 C#4 D4 F#4', 'A1 G#3 B3 C#4 E4', 'C#2 G#3 B3 C#4 F4'
)
B = chords(
    'F#1 A3 C#4 E4 G#4', 'D2 A3 C#4 D4 F#4', 'A1 A3 B3 C#4 E4', 'G#1 G#3 B3 E4 F#4|E2',
    'B1 A3 B3 D4 F#4', 'D2 A3 C#4 E4 F#4', 'C#2 G#3 B3 D#4 E4', 'C#2 G#3 B3 C#4 F4'
)
C = chords(
    'B1 A3 C#4 D4 F#4', 'D2 A3 C#4 E4 F#4', 'C#2 G#3 B3 C#4 E4', 'F#1 A#3 C#4 E4 G#4',
    'B1 A3 C#4 D4 E4', 'E2 G#3 B3 D4 F#4', 'A1 G#3 B3 C#4 E4', 'C#2 G#3 B3 C#4 F4'
)

# Pitch, gate, velocity and an optional approach interval (slide from the pitch
# that many semitones away). The last few phrases intentionally cross bar lines.
HOOK = [
    [(0,'F#4',1.64,.88,-1),(2,'A4',1.35,.86),(3.5,'C#5',2.45),(6,'E5',1.77,.93,-1),
     (8,'F#5',3.3,1.02,-2),(12,'E5',1.37,.91),(14,'C#5',1.7,.79)],
    [(0,'B4',4.72,.96,2),(5,'C#5',1.2,.73),(6.5,'B4',1.28,.77),(8,'G#4',4.63,.88,-1),
     (14,'F#4',.94,.72),(15,'G#4',.92,.76)],
    [(0,'B4',2.55,.91),(3,'C#5',2.66,.94,-2),(6,'E5',4.83,1.01,-1),
     (11,'C#5',.88,.81),(12,'B4',1.35,.76),(14,'G#4',1.81,.84)],
    [(0,'A4',5.49,1.,-1),(6,'C#5',1.48,.8),(8,'F#5',1.73,.95,-3),(10,'E5',1.37,.83),
     (12,'C#5',3.1,.94)],
    [(0,'D5',2.67,1.,-1),(3,'C#5',1.63,.73),(5,'B4',2.82,.9),(8,'A4',2.88,.89),
     (11,'F#4',2.33,.79),(14,'A4',1.51,.79)],
    [(0,'B4',3.84,.93,-2),(4.5,'D5',1.46,.92),(6,'C#5',2.9,.92,1),(9,'B4',1.99,.78),
     (11,'G#4',3.54,.87,-2)],
    [(0,'E5',5.2,.97,-3),(6,'C#5',1.41,.84),(8,'B4',1.74,.81),(10,'A4',4.32,.93,-2)],
    [(0,'G#4',2.87,.91),(3,'B4',2.88,.84),(6,'C#5',2.92,1.,-1),(9,'G#4',1.78,.76),
     (12,'F4',1.35,.79),(14,'G#4',1.37,.76)]
]

VERSE = [
    [(1,'C#5',1.5,.9),(3,'E5',2.5,.9,-2),(6,'C#5',5.65),(13,'A4',1.91,.54)],
    [(0,'A4',2.62),(3,'F#4',4.94,.82,2),(10,'A4',1),(11,'B4',1.45),(13,'C#5',2.67)],
    [(1,'E5',2.1),(3.5,'B4',1.73,.82),(6,'C#5',2.87,.91),(11,'A4',3.91,.97,-2)],
    [(2,'B4',2.4,.74),(5,'G#4',4.58),(10,'E4',1.5),(12,'F#4',2.83)],
    [(0,'D4',2.8),(3,'F#4',2.75,.88),(6,'A4',2.19),(9,'B4',5.11,1.,-2)],
    [(0,'C#5',1.7),(2,'D5',1.72,.77,-1),(4,'C#5',2.55,.74),(7,'A4',1.77),(10,'F#4',3.94)],
    [(1,'G#4',2.53),(4,'B4',1.82,.81),(6,'C#5',3.79,.94),(10,'E5',3.28,.89,-2)],
    [(0,'F5',1.72,.89,-1),(2,'G#5',1.51,.84),(4,'F5',6.5,1.,1)]
]

BRIDGE = [
    [(0,'F#4',2.68),(3,'A4',1.18),(5,'B4',1.31),(7,'C#5',1.14),(8,'D5',3.98,.91,-1)],
    [(0,'C#5',1.26),(2,'A4',2.46),(5,'E4',2.52),(8,'F#4',3.22,.84),(13,'A4',2.41)],
    [(1,'G#4',1.77),(3,'B4',1.94),(5,'C#5',5.6,1.,-1),(12,'E5',2.81,.76)],
    [(0,'A#4',4.41,1.,-1),(5,'C#5',2.38),(8,'E5',2.22),(11,'F#5',2.2),(14,'E5',1.9)],
    [(0,'D5',1.91),(2,'B4',6.48,.96),(10,'A4',1.65),(12,'F#4',3.34)],
    [(0,'G#4',3),(3,'B4',2.14),(6,'D5',2.51),(9,'F#5',3.4,.94,-1),(13,'D5',1.56)],
    [(0,'C#5',6.52,1.,2),(8,'B4',1.52),(10,'A4',5.72,.93)],
    [(0,'B4',3.55),(4,'G#4',1.91,.86),(6,'F4',2.19,.74),(9,'C#4',3.16,1.,1)]
]

HARMONY = [
    [(3.5,'A4',2.1),(8,'D5',3.3),(12,'C#5',1.68),(14,'A4',1.9)],
    [(0,'G#4',4.91),(8,'E4',4.68)], [(3,'G#4',2.56),(6,'C#5',4.64),(12,'G#4',1.43)],
    [(0,'F#4',4.89),(8,'C#5',1.75),(10,'C#5',1.31),(12,'A4',3.32)],
    [(0,'B4',2.7),(5,'F#4',2.51),(8,'F#4',2.81)], [(4.5,'B4',1.41),(6,'G#4',2.8),(11,'E4',3.56)],
    [(0,'C#5',5.1),(6,'A4',1.5),(10,'E4',4.26)], [(3,'G#4',2.72),(6,'F4',2.87)]
]


def kit(s, part, j):
    if part==0 and j<4:
        s.pattern('puff','d.......b.....7.' if j!=3 else 'c.....7.a.......',.89)
        s.pattern('hat','..8...7...9...8.',.76,-.28)
        s.pattern('stick','....a.......b...',.69,.2,offset=.011)
        if j==3:
            fill(s,kind=2,volume=.72)
        return
    if part==3 and j<4:
        s.pattern('puff','e.........7.....',.75)
        s.pattern('shaker','..8.2.b...7.3.8.',.49,.31)
        s.pattern('snap','........a.......',.72,-.09,offset=.016)
        if j==3:
            s.put('rise',4,50,12,.69,.1)
        return
    if part==6 and j>=6:
        s.pattern('puff','d.......c.......' if j==6 else 'b...............',.84)
        s.pattern('hat','..9...7...6...6.',.64,-.33)
        s.pattern('stick','....b.......9...',.58,.22)
        return
    peak = part in (2,5)
    s.pattern('kick', ('f....5c.f...d...' if j%2==0 else 'f..9..a.f..a..b.')
              if not peak else ('f...b...e...c.b.' if j%2==0 else 'f...b.8.f..5d...'))
    s.pattern('snare', '....e.......f..3' if j in (1,5) else '....e.......f...',offset=.006)
    s.pattern('clap','....a.......d...',.78 if peak else .59,.08,offset=.012)
    s.pattern('hat','a.e4b..594d.9.4.' if j%2 else 'b.f.9..3a.d.8..4',.77,-.27)
    s.pattern('open','......c.......a.',.89,.23)
    s.pattern('shaker','49a4649548b55786',.57,.46)
    if peak:
        s.pattern('tam','..b...b...9...b.',.58,-.54)
        s.pattern('pedal','..9.3.....a...6.',.63,.05)
    if j in (3,7):
        fill(s,kind=part+j,volume=.87 if j==7 else .63)
    if j==0 or (peak and j==4):
        s.drum('crash',0,.87 if peak else .66,-.24 if j==0 else .3)
    if j==7:
        s.drum('snare',10,.43,.09)
        s.drum('snare',11,.62,-.09)
        s.put('rise',0,50,16,.68 if peak else .82,-.1)


def bass(s, chords_, part, j):
    h = chords_[j]
    r,f,n = h.bass,h.fifth,chords_[(j+1)%8].bass
    o = r+12
    if part==3 and j<4:
        s.riff('finger',[(0,r,6.8),(8,o,1.37,.56),(10,f,2.77,.77),(14,r,1.46,.77)],.86)
        return
    if part==0 and j<4 or part==6 and j>4:
        seq=[(0,r,5.66),(6,f,1.61,.71),(8,r,4.14,.91),(14,o,1.32,.69)]
    elif part in (1,4):
        seq=[(0,r,2.54),(3,f,1.61,.78),(5,o,1.1,.64),(7,r,2.63,.93),(10,r,1.6,.89),
             (12,f,1.4,.72),(14,o,1.23,.69,-2)]
    else:
        seq=[(0,r,1.58),(2,o,1.44,.78),(4,r,1.49,.91),(6,f,1.51,.82),(8,r,1.33),
             (10,o,1.49,.76),(12,r,1.49,.91),(14,f,1.58,.74)]
    if j in (3,6):
        seq=[e for e in seq if e[0]<12]+[(12,o,1.37,.82),(14,n+2,1.0,.76),(15,n+1,.89,.76)]
    if j==7:
        seq=[e for e in seq if e[0]<10]+[(10,f,2.3,.77),(13,r,.99,.69)]
    s.riff('low',seq,.94 if part==0 else 1.05)


def render():
    s=Studio(META['bpm'], META['bars'], seed=947, swing=.016, duck=.229)
    s.mix.update(snare=.94,hat=.93,halo=1.05,tine=.97)
    for bar in range(s.bars):
        s.bar=bar
        part,j=divmod(bar,8)
        harmony=[A,B,A,B,C,A,A][part]
        h=harmony[j]
        peak=part in (2,5)
        kit(s,part,j)
        bass(s,harmony,part,j)
        if part==3 and j<4:
            s.chord('air',-.04,h,15,.72,-.09,spread=.44)
            s.chord('tine',0,h,6.92,.82,.16,strum=.009)
            s.chord('tine',9,h.chord[-3:],5.88,.58,.21,strum=.012)
            s.riff('strat',VERSE[j],1.27,-.23,fx=1.42)
            glint(s,h,11,.48)
            continue
        s.chord('pad',0,h,15.77,.78 if peak else .64,-.065,spread=.45,var=(j%3))
        if peak or (part==0 and j<4):
            s.chord('air',-.32,h.chord[-2:],14.6,.63,.24,spread=.29)
        if part in (0,2,5,6):
            if part==6:
                s.riff('tine',HOOK[j],1.26,.08,fx=1.34)
                if j<6:
                    s.riff('strat',HARMONY[j],.83,-.27,fx=1.31)
            else:
                s.riff('halo',HOOK[j],.94 if part==0 else 1.,.024,var=j%3)
                if peak:
                    s.riff('brass',HARMONY[j],.78 if part==5 else .57,-.16)
                if part==5 and j%2:
                    s.riff('bell',[(p,n,k*.71) for p,n,k in HARMONY[j]],.58,.32)
            if part in (0,6):
                run(s,'arp',h,[0,1,3,4,2,3,4,1],.54,spacing=2,gate=1.75)
            else:
                run(s,'arp',h,[0,1,3,4, 2,1,3,4, 0,3,4,5, 2,1,3,1],.59,pan=.36)
                stabs(s,'mute',h,'..e..7.e..f..89.',.62,-.34)
            if j in (1,3,6):
                glint(s,h,12,.54,pan=.47,rise=(j==1))
        else:
            if part==4:
                s.riff('flash',BRIDGE[j],.88,.035,var=j%3)
                run(s,'pluck',h,[0,2,3,1,3,4,5,2],.54,spacing=2,gate=1.33,pan=.23)
                s.chord('tine',0,h,5.7,.73,-.22,strum=.007)
                s.chord('tine',8,h.chord[1:],5.91,.66,-.2,strum=.007)
            else:
                s.riff('tine',VERSE[j],1.37,.07,fx=1.43)
                s.riff('strat',[(p,n,k*.88) for p,n,k,*_ in VERSE[j] if p<6 or p>10],.91,-.14)
                run(s,'arp',h,[1,None,2,4,3,None,5,3],.53,spacing=2,gate=1.61,pan=.29)
                if j in (2,4,6):
                    glint(s,h,11,.53)
            stabs(s,'strat',h,'..e...8..c....b.',.56,-.39,length=1.06,count=3)
            stabs(s,'mute',h,'...7...b..6..a.7',.47,.38,length=.57,count=2)
        if bar in (0,24,40,48):
            s.drum('down',0,.51,.23)
    return s
