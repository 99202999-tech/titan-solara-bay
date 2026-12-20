"""The original English TITAN archive. All effects, ambiences and tape drifts
are generated here at mix time. No samples except the local voice takes.
"""
import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d

RATE = 24000


def samples(seconds):
    return int(round(seconds * RATE))


def clock(x):
    return np.arange(len(x), dtype=np.float64) / RATE


def silence(seconds):
    return np.zeros(samples(seconds))


def rms(x):
    return np.sqrt(np.mean(np.square(x)))


def normalized(x):
    return x / max(1e-8, rms(x))


def filtered(x, border, kind="bandpass", order=3):
    return signal.sosfilt(signal.butter(order, border, kind, fs=RATE, output="sos"), x)


def delayed(x, seconds):
    return np.pad(x, (samples(seconds), 0))[:-samples(seconds)]


def energy(x, width):
    return np.sqrt(np.maximum(0, uniform_filter1d(x * x, samples(width))))


def rise(t):
    return np.clip(t, 0, 1)


def tail(x, seconds):
    """Stop the reel over a few milliseconds, leaving no sharp digital edge."""
    return x * rise((len(x) - 1 - np.arange(len(x))) / max(1, samples(seconds)))


# Small speed curves accentuate words, keep breaths and release stressed
# syllables. Each contour is measured over one take between its acoustic edges.
# Positive amounts lift the pitch through that part of the take.
CONTOUR = {
    "hail":  (1.3, 5.7, 1.1, -2.7,  .4, -2.4, -3.2),
    "lights":(5.1, 5.4, 1.4,  1.3,  .4,  3.2, -3.1),
    "glare":  (2.1,  .9, 3.3, -1.2, 1.4,  4.7, -4.1),
    "wheel":   (4.4, 6.1, 2.8,  -.6,  .5,  4.1, -1.1),
    "home":   ( .7,  .8,-2.1,  2.3,-1.9, -4.1, -5.3),
    "found":   (3.2, 7.7, 8.6,  5.9, 2.1,  -.7, -2.6),
    "got": (6.6, 8.2, 3.5,  -.7,-2.4, -1.2,  1.4),
    "little": ( .8, 2.0, -.2, -2.8,-1.6,  -.1,  2.8),
    "only": (1.1, 4.1, 5.1,  1.5, 1.4,  4.2, -1.1),
    "wire":  (4.2, 3.9, 1.4,  3.7,  .1,  -.2, -2.5),
    "tonight": ( .4, 4.2, 2.1,  5.3, 6.9,  4.7,   .7),
    "dark":   (-3.7,-1.4,-3.3, -2.2,-4.2, -2.3, -4.4),
    "spare":  (-3.3,-2.7,-3.1, -3.1,-2.1,  1.9,   .1),
    "log":   ( .1,-1.3,-2.5,   .1,-4.3,   .2, -1.7),
}


def inflection(key, y):
    shape = np.array(CONTOUR[key]) / 100
    speed = np.interp(np.linspace(0, 1, len(y)), np.linspace(0, 1, len(shape)), shape)
    position = np.cumsum(1/(1+speed))
    return np.interp(np.arange(round(position[-1])), position-1, y)



def take(folder, key):
    """Find acoustic onsets and preserve a little room around consonants."""
    sr, data = wavfile.read(folder / (key + ".wav"))
    y = signal.resample_poly(data.astype(np.float64) / 32768, RATE, sr)
    y = filtered(y, 77, "highpass", 2)
    envelope = energy(y, .011)
    active = np.flatnonzero(envelope > np.max(envelope) * .036)
    if not active.size:
        raise ValueError(f"{key} is silent")
    start = max(0, active[0] - samples(.057))
    end = min(len(y), active[-1] + samples(.079))
    y = inflection(key, y[start:end])
    return tail(normalized(y) * .114 * rise(clock(y) / .012), .013)


def noise(rng, template, low, high):
    x = rng.normal(size=len(template))
    return normalized(filtered(x, [low, high], order=2))


def bell(t, center, width):
    return np.exp(-.5 * ((t - center) / width)**2)


def switch(t, bed, events):
    """A relay or a tape stop, with a lightly ringing contact and spring."""
    x = np.zeros_like(t)
    for offset, level, freq, damping in events:
        k = t - offset
        env = np.exp(-np.maximum(k, 0) / damping) * rise(k * 8250)
        phase = 2*np.pi*freq*k
        x += env*level*(.76*np.sin(phase) + .21*np.sin(phase*1.77) + .46*bed)
    return x


def tape(x, generator, treble=6370):
    """Band-limited receiver, moderate saturation, flutter and a faint print-through."""
    t = clock(x)
    y = .31 * np.tanh(x * 3.71)
    position = t + .00043*np.sin(2*np.pi*t*.83) + .000029*np.sin(2*np.pi*t*7.52)
    y = np.interp(position, t, y)
    y += filtered(delayed(y, .068), 3120, "lowpass") * .077
    y += noise(generator, x, 1280, 7790)*.0027 + noise(generator, x, 38, 220)*.0019
    return filtered(y, [96, treble])


def marine(x, marks):
    """A single continuous 1969 call from Dani's boat. The cuts are made last."""
    rng = np.random.default_rng(1969)
    t = clock(x)
    end = len(x) / RATE
    # Marine handheld microphone. Wet windscreen and early metal reflections.
    gust = noise(rng, x, 44, 760)*(.33 + .36*np.cos(2*np.pi*t*.48) + .57*np.sin(2*np.pi*t*1.4))
    x = x + .07*delayed(x, .018) + .037*delayed(x, .026) + .013*gust
    x += .19*filtered(x, [730, 1160]) + .17*filtered(x, [1630, 2210])
    x = filtered(x, [218, 3670])
    # Fast speech limiting, some VHF overload on sibilants and plosives.
    x *= .136 / (.079 + energy(x, .045)*.76)
    x = .28*np.tanh(5.2*x)
    x = filtered(x, [236, 3260], order=4)
    # A marginal carrier. RF fading briefly unmasks receiver hiss.
    rough = (.33*bell(t, 1.11, .025) + .36*bell(t, marks[1]-.047, .039) +
             .28*bell(t, marks[2]+.057, .028) + .16*bell(t, marks[3]-.112, .073))
    air = noise(rng, x, 1160, 4550)
    floor = noise(rng, x, 430, 3660)
    chatter = .5 + .2*np.sin(t*23.4) + .125*np.sin(t*51.7) + .09*np.cos(t*92.1)
    x = x*(1-rough) + floor*.0046 + (.006+.014*rough)*air*chatter
    # Only the start of the complete message has a transmitter relay.
    x += air*(.042*bell(t, .081, .036) + .014*bell(t, end-.027, .028))
    x += floor*.061*bell(t, .047, .01)
    x *= rise((t-.034)/.018)
    # Small paper speaker and transmitter hum.
    x = filtered(x, [259, 3880]) + .13*filtered(x, [1315, 1610], order=2)
    x += .0023*np.sin(2*np.pi*100*t) + .0023*np.sin(2*np.pi*50*t)
    y = tape(x, rng, 6100)
    y += switch(t, floor, [(.018, .096, 241, .019), (.029, .074, 520, .011)])
    return y


def room(x, seed, distant=False):
    """The rehearsal recorder in a hard-walled booth. This is separate from VHF."""
    rng = np.random.default_rng(seed)
    t = clock(x)
    end = len(x) / RATE
    # Early wall and glass reflections. The starter is further from the mic.
    y = x.copy()
    for lag, gain in [(.0087, .103), (.0173, .081), (.0284, -.066),
                      (.0378, .048), (.0681, .049), (.1273, .025)]:
        y += gain * (1.87 if distant else 1) * delayed(x, lag)
    y = filtered(y, [158, 4910] if distant else [101, 6380])
    y += filtered(y, [1330, 1830]) * (.17 if distant else .088)
    y *= .127 / (.083 + .74*energy(y, .038))
    room_noise = noise(rng, x, 77, 550)
    y += .0028 * room_noise + .0033*np.sin(2*np.pi*100*t)
    y += .0025 * noise(rng, x, 938, 4510)
    y = tape(y, rng, 5450 if distant else 6840)
    y += switch(t, room_noise, [
        (.025, .078, 519, .012), (.048, .121, 233, .023),
        (end-.228, .143, 278, .024), (end-.209, .083, 649, .015),
    ])
    return y


def finish(x, attack=.006, release=.008):
    y = tail(x * rise(clock(x)/attack), release)
    return y * min(.105/rms(y), .579/np.max(np.abs(y)))


def transmission(folder):
    def line(key):
        return take(folder, key)

    # One uninterrupted transmission. Pressing play on all four fragments
    # successively restores the original command and its audible context.
    hail = np.concatenate([silence(.187), line("hail"), silence(.201)])
    order = line("lights")
    # Find the trailing hiss of the final /s/ in “lights”. The voiced /ɒ/
    # just afterwards belongs at the very beginning of the next recording.
    hiss = energy(filtered(order, [3800, 9800]), .007)
    lo, hi = round(.43*len(order)), round(.6*len(order))
    peak = lo + int(np.argmax(hiss[lo:hi]))
    end = np.flatnonzero(hiss[peak:hi] < hiss[peak]*.077)
    if not end.size:
        raise ValueError("Check the splice in the command")
    lights_end = peak + int(end[0])
    sight = np.concatenate([silence(.233), line("glare"), silence(.093)])
    guide = np.concatenate([silence(.129), line("wheel"), silence(.237),
                            .91*line("home"), silence(.18)])
    # The last consonant is still trailing off as the damaged tape runs out.
    farewell = line("little")
    child = np.concatenate([silence(.137), line("found"), silence(.134),
                            line("got"), silence(.369), .91*farewell[:round(.938*len(farewell))]])
    source = np.concatenate([hail, order, sight, guide, child])
    a = len(hail) + lights_end
    b = len(hail) + len(order) + len(sight)
    c = b + len(guide)
    message = marine(source, np.array([0, a, b, c]) / RATE)
    message *= min(.105/rms(message), .578/np.max(np.abs(message)))
    chunks = {}
    for key, clip in zip(["negen", "kade", "lijn", "kind"], np.split(message, [a, b, c])):
        chunks[key] = tail(clip * rise(clock(clip) / .003), .003)

    return chunks


def master(folder):
    chunks = transmission(folder)

    def line(key):
        return take(folder, key)

    rehearsal = np.concatenate([silence(.184), line("only"), silence(.194),
                                line("wire"), silence(.289), line("tonight"), silence(.339)])
    starter = np.concatenate([silence(.189), line("dark"), silence(.202),
                              line("spare"), silence(.314)])
    book = np.concatenate([silence(.183), line("log"), silence(.33)])
    chunks["teo"] = finish(room(rehearsal, 196907))
    chunks["starter"] = finish(room(starter, 196911, True))
    chunks["boek"] = finish(room(book, 196913, True))
    return chunks


def level(data, target=-21):
    """Match speech to a mono integrated loudness target with headroom."""
    from pyloudnorm import Meter

    meter = Meter(RATE, filter_class="DeMan")
    signal_level = np.pad(data, (0, max(0, samples(.41) - len(data))))
    measured = meter.integrated_loudness(signal_level)
    if not np.isfinite(measured):
        raise ValueError("Silent recording")
    return data * min(10**((target-measured)/20), .673/max(1e-8, np.max(np.abs(data))))
