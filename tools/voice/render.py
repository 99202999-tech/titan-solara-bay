"""Offline radio-drama production. No model or speech service is used at runtime."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

for variable in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
    os.environ[variable] = "1"

import numpy as np
from scipy.io import wavfile

from models import model_files, verify
from studio import master, RATE, level


def record(lines, models, work):
    """Reuse a seeded session through each actor's lines, in order."""
    from speech import Voice

    for role, actor in lines.items():
        voice = Voice(models, actor["voice"], actor["seed"])
        for name, dialogue in actor["lines"].items():
            print(f"{role:8s} {dialogue[0]}", flush=True)
            take = voice.read(*dialogue)
            wavfile.write(work / (name + ".wav"), voice.rate, take)
        del voice


def encode(name, data, work, output):
    """Save a WAV master outside public/ and a single Vorbis file for the game."""
    peak = float(np.max(np.abs(data)))
    rms = float(np.sqrt(np.mean(data * data)))
    if not (.045 < rms < .14 and .22 < peak <= .65 and np.isfinite(data).all()):
        raise ValueError(f"{name} level out of range, RMS {rms}, peak {peak}")
    source = work / (name + "-master.wav")
    target = output / (name + ".ogg")
    wavfile.write(source, RATE, np.int16(np.rint(data * 32767)))
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-threads", "1", "-filter_threads", "1",
        "-i", str(source), "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
        "-c:a", "libvorbis", "-q:a", "4.5",
        str(target),
    ], check=True)
    print(f"{target.name:12s} {len(data)/RATE:6.3f} s   {20*np.log10(rms):.2f} dB RMS   "
          f"{peak:.3f} peak   {target.stat().st_size:6d} bytes", flush=True)


def main():
    parser = argparse.ArgumentParser(description="Produce TITAN's English audio archive")
    parser.add_argument("--models", type=Path, help="directory with the verified Piper models")
    parser.add_argument("--work", type=Path, required=True, help="raw takes and WAV masters")
    parser.add_argument("--output", type=Path, required=True, help="Vorbis output directory")
    parser.add_argument("--remix", action="store_true", help="reuse previously rendered WAV takes")
    args = parser.parse_args()
    if not shutil.which("ffmpeg"):
        parser.error("FFmpeg with libvorbis is required")
    if args.work.resolve() == args.output.resolve():
        parser.error("use separate directories for temporary takes and final audio")
    args.work.mkdir(exist_ok=True, parents=True)
    args.output.mkdir(exist_ok=True, parents=True)
    lines = json.loads(Path(__file__).with_name("takes.json").read_text(encoding="utf-8"))
    if not args.remix:
        if not args.models:
            parser.error("--models is required unless you use --remix")
        for path, digest, _ in model_files(args.models):
            verify(path, digest)
        record(lines, args.models, args.work)
    for name, audio in master(args.work).items():
        encode(name, level(audio), args.work, args.output)


if __name__ == "__main__":
    main()

