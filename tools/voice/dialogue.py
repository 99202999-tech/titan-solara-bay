"""Mix and encode the approved English dialogue IDs, one performer at a time."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess

for variable in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
    os.environ[variable] = "1"

import numpy as np
from scipy import signal
from scipy.io import wavfile

from casting import record_dialogue, script
from models import model_files, verify
from studio import RATE, bell, clock, delayed, energy, filtered, level, noise, normalized, rise, samples, silence, tail

# These pauses, in seconds, are measured from one syllable's release to
# the next pickup. The dry recordings have different lead and tail lengths.
BEATS = {
    "pier-03": (.232, .371), "pier-05": (.369,), "pier-08": (.19, .344, .411),
    "pier-09": (.279,), "pier-10": (.299,),
    # Match the scene timings after re-recording a sentence for each Alex
    # and the opening question for Teo. Preserve the natural pitch of each.
    "pier-14": (.206875,), "pier-14-f": (.203625,), "port-01": (.196625,),
    "studio-03": (.251,),
    "studio-04": (.314,), "studio-07": (.196, .327, .278), "studio-08": (.177, .233),
    "print-05": (.342,), "port-06": (.276, .349), "hull-03": (.16,),
    "faro-01": (.319, .341), "faro-03": (.238, .236, .316), "faro-05": (.381,),
    "faro-11": (.265,), "pits-01": (.341,), "pitstop-01": (.296,),
    "pitstop-03": (.204, .328), "pitstop-07": (.293, .258, .376),
    "pitstop-09": (.315,), "sands-07": (.31, .346), "splice-08": (.341,),
    "summit-04": (.288,), "summit-09": (.247,), "summit-11": (.302,),
    "live-01": (.281, .283), "live-04": (.366, .425), "live-05": (.315,),
    "live-06": (.306,), "live-08": (.329,), "live-15": (.303, .227),
    "call-0-0": (.149, .229), "call-11": (.139, .244, .166),
    "call-12": (.184, .242, .147), "call-18": (.268, .314),
}
# Small pitch offsets, not a resynthesis of one voice into other characters.
PITCH = {"teo": -.035, "rafa": -.029, "alba": -.018, "ines": -.014, "luz": .009}
INTERIORS = ("studio-", "splice-")
QUIET = ("pier-08", "faro-11", "splice-03", "summit-05", "summit-07", "live-19")


def read_phrase(rate, raw, row, take, count):
    y = signal.resample_poly(raw.astype(float) / 32768, RATE, rate)
    y = filtered(y, 78, "highpass", order=2)
    envelope = energy(y, .013)
    active = np.flatnonzero(envelope > .035 * np.max(envelope))
    if not active.size:
        raise ValueError(f"{row['id']} has a silent sentence")
    start = max(0, active[0] - samples(.051))
    end = min(len(y), active[-1] + samples(.112))
    y = y[start:end]
    if len(y) < samples(.095):
        raise ValueError(f"{row['id']} has a truncated sentence")

    # Each phrase starts from a breath, settles and responds to the one
    # before it. Last words sit a little lower, except in direct questions.
    ask = row["text"].endswith("?") and take == count-1
    key = row["id"].removesuffix("-f")
    role = row["speaker"]
    tone = PITCH.get(role, 0)
    if key in QUIET:
        tone -= .026
    if key in ("studio-01", "studio-03", "port-02", "pits-01", "live-17"):
        tone += .008
    start_pitch = .015 if take == 0 else -.006 + .018*(take % 2)
    shape = np.array([start_pitch, .012, -.006, .004, .028 if ask else -.016])
    if key in ("pitstop-07", "call-12"):
        shape *= 1.65
    speed = np.interp(np.linspace(0, 1, len(y)), np.linspace(0, 1, len(shape)), shape)
    position = np.cumsum(1/(1+tone+speed))
    y = np.interp(np.arange(round(position[-1])), position-1, y)
    y = normalized(y)*.103
    # Reduce the noise floor during gaps, preserving plosives and final /s/.
    y *= .39 + .61*rise((energy(y, .018)-.0018)/.009)
    y = tail(y * rise(clock(y)/.011), .022)
    return y


def spoken(row, path):
    key = row["id"].removesuffix("-f")
    with np.load(path, allow_pickle=False) as pack:
        if str(pack["source"]) != row["text"] or str(pack["role"]) != row["speaker"]:
            raise ValueError(f"Stale recording {row['id']}. Re-record before mixing.")
        names = [name for name in pack if name.startswith("arr_")]
        phrases = [read_phrase(int(pack["rate"]), pack[name], row, i, len(names))
                   for i, name in enumerate(names)]
    beats = BEATS.get(row["id"], BEATS.get(key, ()))
    radio = row["effect"] == "radio"
    parts = [silence(.062 if radio else .018)]
    for i, phrase in enumerate(phrases):
        if i:
            pause = beats[i-1] if i <= len(beats) else (.193 if radio else .244)
            parts.append(silence(max(.01, pause-.163)))
        strength = .94 if len(phrases) > 1 and i == len(phrases)-1 else 1.0
        parts.append(phrase*strength)
    parts.append(silence(.113 if radio else .047))
    return np.concatenate(parts)


def clear(x, interior):
    # Short, dark first reflections. Keep the centre of the voice close.
    body = filtered(x, [106, 312], order=2)
    focus = filtered(x, [1280, 2860], order=2)
    y = x + .071*body + .064*focus
    wall = filtered(y, 4410, "lowpass", order=2)
    y += .042*delayed(wall, .017) + .032*delayed(wall, .028)
    if interior:
        y += .044*delayed(wall, .011) - .035*delayed(wall, .037) + .026*delayed(wall, .053)
    return y


def contact(x, seed):
    # The 1989 dispatch channel has wider bandwidth than the old recording.
    rng = np.random.default_rng(seed)
    t = clock(x)
    y = filtered(x, [216, 4510])
    y += .117*filtered(y, [1450, 2580], order=2)
    y = .37*np.tanh(3*y) + .054*delayed(y, .008)
    squelch = .019*bell(t, .025, .014) + .021*bell(t, t[-1]-.061, .025)
    y += noise(rng, x, 1390, 6090)*(.0014+squelch)
    y += noise(rng, x, 297, 2460)*.0019
    return y


def mix(row, work):
    key = row["id"]
    x = spoken(row, work / (key+".npz"))
    x *= (.122/(.064+.625*energy(x, .054)))**.48
    if row["effect"] == "radio":
        x = contact(x, int.from_bytes(key.encode("ascii"), "big"))
    else:
        x = clear(x, key.startswith(INTERIORS))
    # Ease the loudest peaks so a nearby consonant cannot set the level of
    # an entire line. Match both actors and radio to the same mono target.
    x = .503*np.tanh(2.07*x)
    x = tail(x*rise(clock(x)/.007), .019)
    return level(x)


def encode(row, work, output, bitrate):
    key = row["id"]
    audio = mix(row, work)
    if not np.isfinite(audio).all() or len(audio) < samples(.36):
        raise ValueError(f"Check {key}")
    wav = work/(key+".wav")
    destination = output/(key+".ogg")
    wavfile.write(wav, RATE, np.int16(np.rint(audio*32767)))
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-threads", "1", "-i", str(wav),
        "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
        "-c:a", "libopus", "-application", "audio", "-frame_duration", "20",
        "-b:a", f"{bitrate}k", "-vbr", "constrained", "-compression_level", "9", str(destination),
    ], check=True)
    size = destination.stat().st_size
    print(f"{key:18s} {len(audio)/RATE:.3f}s   {size:6d} bytes", flush=True)
    return size


def main():
    parser = argparse.ArgumentParser(description="Produce TITAN's English dialogue")
    parser.add_argument("--models", type=Path)
    parser.add_argument("--work", type=Path, required=True, help="local scratch space for raw takes")
    parser.add_argument("--output", type=Path, required=True, help="destination for final Ogg files")
    parser.add_argument("--cast", type=Path, default=Path(__file__).with_name("cast.json"))
    parser.add_argument("--remix", action="store_true", help="reuse previously rendered takes")
    parser.add_argument("--bitrate", type=int, default=64, help="target rate in kbps")
    args = parser.parse_args()
    if not shutil.which("ffmpeg"):
        parser.error("FFmpeg with libopus is required")
    if args.work.resolve() == args.output.resolve():
        parser.error("temporary and final audio must be in separate directories")
    rows = script(args.cast)
    args.output.mkdir(exist_ok=True, parents=True)
    if not args.remix:
        if not args.models:
            parser.error("--models is required unless you use --remix")
        for path, digest, _ in model_files(args.models):
            verify(path, digest)
        record_dialogue(rows, args.models, args.work)
    size = sum(encode(row, args.work, args.output, args.bitrate) for row in rows)
    print(f"{len(rows)} files, {size} bytes")


if __name__ == "__main__":
    main()

