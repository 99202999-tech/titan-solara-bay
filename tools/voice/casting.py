"""TITAN, Seventeen Seconds. Direction for the present-day cast."""
import json
from pathlib import Path
import re
import numpy as np

# Model, voice seed, length scale, vocal variation and timing variation.
# Teo's older voice is slower and lower than the 1969 workbench recording.
CAST = {
    # Six pier vendors and Hal, the pier photographer.
    "jo":    ("en_GB-vctk:p225", 19890901, 1.063, .428, .36),
    "gus":   ("en_GB-vctk:p237", 19890902, 1.093, .407, .365),
    "liv":   ("en_GB-vctk:p229", 19890903, 1.077, .421, .381),
    "nell":  ("en_GB-vctk:p240", 19890904, 1.133, .409, .37),
    "ben":   ("en_GB-vctk:p251", 19890905, 1.092, .426, .38),
    "sal":   ("en_GB-vctk:p247", 19890906, 1.102, .421, .385),
    "hal":   ("en_GB-vctk:p243", 19890907, 1.108, .412, .38),
    "mira":  ("en_GB-vctk:p239", 19890617, 1.204, .401, .374),
    "teo":   ("en_GB-vctk:p245", 19890708, 1.044, .397, .351),
    "rafa":  ("en_GB-vctk:p226", 19890718, 1.024, .429, .365),
    "skye":  ("en_GB-vctk:p231", 19890720, 1.245, .402, .414),
    "alba":  ("en_GB-vctk:p238", 19890725,  .981, .367, .355),
    "ines":  ("en_US-kathleen",  19890821, 1.063, .502, .324),
    "luz":   ("en_GB-vctk:p250", 19890927, 1.186, .416, .402),
    "nico":  ("en_GB-vctk:p260", 19891019, 1.204, .399, .328),
    "alex":  ("en_GB-vctk:p292", 19891102, 1.089, .425, .398),
    "alexF": ("en_GB-vctk:p267", 19891203, 1.102, .42, .388),
}

# The speech engine would otherwise try to spell out accented characters.
# These hints are confined to pronunciation and leave the actual script intact.
SPOKEN = {
    "Inés": "Iness", "Teo": "Tay-oh", "Marín": "Marine", "Luz": "Loose",
    "Isa": "Eesa", "Horizonte": "Oreezontay", "Cobre": "Coh-bray",
}

# A small pause keeps the adjacent s sounds in "splice sounds" separate.
# For Teo, let the final t of "walked" release before "the service line".
# The last column is the length scale of the replacement sentence.
PICKUPS = {
    "pier-14": (1, "a splice sounds", "a splice, sounds", 1.004),
    "pier-14-f": (1, "a splice sounds", "[[ə sp lˈaɪs,]] sounds", .956),
    "port-01": (0, "walked the", "[[wˈɔːk t]] the", .941),
}

# Pause for an answer, hesitate or take a breath in a particular scene.
LENGTH = {
    "pier-03": 1.032, "pier-05": 1.074, "pier-08": 1.055,
    "studio-01": 1.117, "studio-03": 1.02, "studio-08": .968, "print-05": 1.062,
    "port-03": 1.069, "port-05": 1.066, "port-06": 1.046,
    "hull-03": .98, "faro-03": 1.053, "faro-11": 1.071,
    "faro-06": 1.052, "pits-01": .968, "pits-04": 1.052,
    "pitstop-02": 1.079, "pitstop-06": 1.145, "pitstop-07": 1.042, "sands-07": 1.053,
    "splice-01": 1.068, "splice-03": 1.052, "splice-08": 1.032, "summit-05": 1.122,
    "summit-07": 1.092, "live-01": 1.054, "live-04": 1.028,
    "live-06": 1.057, "live-17": .946, "live-19": 1.078,
    "call-9": 1.067, "call-12": .969, "call-18": 1.065,
}


def script(path):
    rows = json.loads(Path(path).read_text(encoding="utf-8"))
    seen = set()
    for row in rows:
        key = row["id"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", key) or key == "pier-answer" or key in seen:
            raise ValueError(f"Bad or reserved dialogue id {key}")
        if row["speaker"] not in CAST or row["effect"] not in ("clear", "radio") or not row["text"].strip():
            raise ValueError(f"Invalid dialogue {key}")
        seen.add(key)
    return rows


def pronunciation(text):
    text = text.replace("What did you do when", "What did [[jˈuː]] do, when")
    text = text.replace("’69", "sixty nine").replace("’", "'")
    text = text.replace("“", "").replace("”", "")
    return re.sub(r"\b(" + "|".join(SPOKEN) + r")\b", lambda m: SPOKEN[m[0]], text)


def record_dialogue(rows, models, work):
    """Keep distinct sentences so the editor can set the space between them."""
    from speech import Voice

    work.mkdir(parents=True, exist_ok=True)
    for role, (name, seed, length, noise, weight) in CAST.items():
        lines = [row for row in rows if row["speaker"] == role]
        if not lines:
            continue
        actor = Voice(models, name, seed)
        rate = actor.rate
        performances = []
        for row in lines:
            key = row["id"]
            playback = length * LENGTH.get(key.removesuffix("-f"), 1)
            line = pronunciation(row["text"])
            phrases = actor.phrases(line, playback, noise, weight)
            performances.append((row, line, phrases))
            print(f"{key:16s} {line}", flush=True)
        del actor
        # Record pickups separately to keep the actor's seeded sequence
        # intact for the rest of the scene.
        for row, line, phrases in performances:
            key = row["id"]
            if key in PICKUPS:
                i, original, delivery, speed = PICKUPS[key]
                sentences = re.split(r"(?<=[.!?])\s+", line)
                if len(sentences) == len(phrases) and i < len(phrases) and original in sentences[i]:
                    pickup = Voice(models, name, 19890617)
                    phrases[i] = pickup.read(sentences[i].replace(original, delivery), speed, .353, .292)
                    del pickup
            np.savez(work / (key + ".npz"), *phrases, rate=rate, source=row["text"], role=role)

