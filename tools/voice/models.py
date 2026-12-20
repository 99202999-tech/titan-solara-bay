"""Pinned English voice files used to produce TITAN's seven archive recordings.

Only an explicit invocation of this file downloads anything. The game and the
audio production script have no model downloader or network dependency.
"""
import argparse
import hashlib
from pathlib import Path

REVISION = "c6f97394e50f7b497d4c739188a49a0f1b532767"
BASE = f"https://huggingface.co/rhasspy/piper-voices/resolve/{REVISION}/en"
# SHA-256 for the ONNX file and the matching phoneme/configuration file.
MODELS = {
    "en_US-kathleen": (
        "173115e17ff8efb7aa895a4957fb0bccf7c6d9048d82f8c5821902a68f959cc3",
        "9cb87b28715abfe6d73a70df52283fe29849950ecce74d2c36556db91d93c124",
    ),
    "en_GB-vctk": (
        "fc3d92d266b1a6c03af2a38215e0eee430ca7fb360f641d7c3dcb17c7670c0f3",
        "8cc5a7678bf893c35cb6fde5d0812fb7e2b63e1eef54db250afd525277471f2d",
    ),
}


def model_files(directory):
    for key, digests in MODELS.items():
        locale, speaker = key.split("-", 1)
        name = f"{key}-medium.onnx"
        for filename, digest in zip([name, name + ".json"], digests):
            yield directory / filename, digest, f"{BASE}/{locale}/{speaker}/medium/{filename}"


def verify(file, expected):
    with file.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != expected:
        raise ValueError(f"{file} has unexpected contents. Expected {expected}, found {actual}")


def fetch(directory):
    import shutil
    from tempfile import NamedTemporaryFile
    from urllib.request import urlopen

    directory.mkdir(parents=True, exist_ok=True)
    for file, digest, url in model_files(directory):
        if file.exists():
            verify(file, digest)
            continue
        print(f"Downloading {file.name}", flush=True)
        with NamedTemporaryFile(dir=directory, delete=False) as tmp:
            partial = Path(tmp.name)
        try:
            with urlopen(url, timeout=120) as remote, partial.open("wb") as stream:
                shutil.copyfileobj(remote, stream)
            verify(partial, digest)
            partial.replace(file)
        finally:
            partial.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fetch and verify TITAN’s English Piper models")
    parser.add_argument("directory", type=Path)
    fetch(parser.parse_args().directory)

