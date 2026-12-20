# TITAN · Seventeen Seconds · English voice production

The browser plays the finished recordings. All synthesis and editing happen locally before the build. The game makes no speech-service requests, downloads no voice models and needs no microphone.

## Recordings

- `cast.json` is the release script for 153 generated conversation lines. Each actor has a fixed voice in `casting.py`. The two Alex options have separate performances. The guest recording is outside the generation list, and its filename is reserved.
- `PICKUPS` in `casting.py` records three sentences separately for clearer consonants. Both Alex voices separate “splice” from “sounds”, and Teo releases the final consonant of “walked”. The pauses in `dialogue.py` preserve the scene timings without changing the speed of the recordings.
- `takes.json` is the script for the seven recordings from 1969. Dani's call is rendered and treated as one continuous transmission. The first edit is at the final hiss of “lights”, so the second fragment starts with “on the quay”. The last syllable of “one” trails off at the damaged cut.
- `studio.py` creates the marine receiver, booth reflections, tape effects and switches. It gives young Teo a slightly brighter, faster delivery than the same speaker twenty years later.
- `dialogue.py` sets pauses between individual sentences, applies light room reflections for in-person lines and a separate dispatch channel for radio calls. The target is −21 LUFS integrated, mono. Scene audio is Ogg Opus and the tape archive is Ogg Vorbis.
- `speech.py` uses one CPU thread per offline rendering job. `models.py` pins the model revision and verifies every model and configuration file against its SHA-256 digest.

## Optional local reproduction

For production, use Python 3.12 and FFmpeg with libopus and libvorbis. The release was produced on Linux with Python 3.12.14 and FFmpeg 7.1.5. Run the following in the repository root. The first three commands after creating the environment prepare dependencies and model files. Once those are present, all rendering and tests can run offline.

```bash
python3 -m venv .cache/voice/env
source .cache/voice/env/bin/activate
python3 -m pip install -r tools/voice/requirements.txt
python3 tools/voice/models.py .cache/voice/models

python3 tools/voice/render.py --models .cache/voice/models \
  --work .cache/voice/reels --output .cache/voice/archive-preview
python3 tools/voice/dialogue.py --models .cache/voice/models \
  --work .cache/voice/lines --output .cache/voice/dialogue-preview
```

The two required model weights total about 140.2 MB. They stay in the local production directory. Use `--remix` with the same work directory to reuse the saved performances after changing timing, filtering or compression. A new script, speaker or pronunciation calls for a fresh recording pass. Different CPU instruction sets and codec versions can affect exact samples and timings.

To replace release audio after reviewing a local render, use `public/cues/archief` or `public/cues/dialogue` as the corresponding output directory. These commands write only their designated filenames. Keep all existing guest recordings in place.

## Offline verification in Chrome

These tests use the repository's Playwright dependency, headless Chrome and local bytes. Set `CHROME` to the browser executable if needed. The first argument selects the folder and the second optionally saves a JSON map of decoded durations in seconds.

```bash
node tools/voice/check.mjs .cache/voice/archive-preview .cache/voice/reel-times.json
node tools/voice/check-dialogue.mjs .cache/voice/dialogue-preview .cache/voice/line-times.json
```

Omit both arguments to check the release recordings. The archive test replays the seven files at 24, 44.1 and 48 kHz. The dialogue test replays every generated ID at 44.1 and 48 kHz, measures mono loudness at 48 kHz with the BS.1770 K filters and gates, checks the file budget, and flags clipping, long gaps, abrupt edges and timing differences. Both checks use local Web Audio without contacting a server. Listen to the edited recordings before release to verify words, accents and emotional timing.

## Credits and licensing

Most English performances are synthetic. One approved guest performance as Alex is included as the finished file `pier-answer.ogg`, recorded separately from the generated dialogue. The two published copies are byte-identical. Raw recordings are excluded.
The ten South Pier lines use the same local pipeline with `pier.json` and the cast defined in `casting.py`. The fictional dialogue, performances, editing, effects and mixing were created for TITAN. The public voice data below supplied trained speech models. Voice names and corpus codes identify model settings and carry no implication of endorsement or participation by the original contributors.

**CSTR VCTK Corpus 0.92** by Junichi Yamagishi, Christophe Veaux and Kirsten MacDonald, University of Edinburgh Centre for Speech Technology Research, 2019. [Source and citation](https://doi.org/10.7488/ds/2645) · [License supplied with the corpus](https://datashare.ed.ac.uk/bitstreams/956a1688-0b59-428c-8a2f-10837433dde3/download) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [English VCTK model card](https://huggingface.co/rhasspy/piper-voices/blob/c6f97394e50f7b497d4c739188a49a0f1b532767/en/en_GB/vctk/medium/MODEL_CARD) describes resampling of the mic1 recordings and fine-tuning. All generated roles except Inés use this model.

**Kathleen voice data** supplied through [OHF-Voice / Nabu Casa Voice Datasets](https://github.com/OHF-Voice/voice-datasets) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The [Kathleen model card](https://huggingface.co/rhasspy/piper-voices/blob/c6f97394e50f7b497d4c739188a49a0f1b532767/en/en_US/kathleen/medium/MODEL_CARD) describes this American English model, used for Inés.

**Hi-Fi Multi-Speaker English TTS Dataset** by Evelina Bakhturina, Vitaly Lavrukhin, Boris Ginsburg and Yang Zhang, NVIDIA Corporation, 2021. [Dataset and citation](https://www.openslr.org/109/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [Hi-Fi TTS 92 base model card](https://huggingface.co/rhasspy/piper-voices/blob/c6f97394e50f7b497d4c739188a49a0f1b532767/en/en_US/hifi_tts_92/medium/MODEL_CARD) credits reader 92, Cori Samuel, and describes its public-domain LibriVox source. Both final models were fine-tuned from that model.

**Production tools.** The [Piper voices collection](https://huggingface.co/rhasspy/piper-voices/tree/c6f97394e50f7b497d4c739188a49a0f1b532767) carries MIT metadata. Each model card identifies the source dataset license. [Piper 1.9.2](https://pypi.org/project/piper-tts/1.9.2/) is GPL-3.0-or-later. Its [voice documentation](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md) explains the intended personal and research uses and the individual model licenses. The production tool and its weights stay out of the web distribution. See [GPLv3 §2](https://www.gnu.org/licenses/gpl-3.0.html#section2) on program output.

