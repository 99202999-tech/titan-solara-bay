# Solara 1989 · Blender wardrobe

Rafa Mar wears a sand cotton shirt with a pin, folded taxi slip, rolled sleeves and a compass pendant. Alex Marín wears an oxblood courier jacket with a contrasting yoke, fingerless driving gloves, a nickel slider, a pierced zipper pull and two brass pocket tabs. Mira wears a faded twill studio jacket with coral piping and a sea-glass drop. Her padded monitors sit around her neck on tilted cup axes, with separate grilles, suspended pivots and a flexible cable.

Alba carries a 35 mm camera with a turned filter seat, adjustable flash shoe, advance lever and retaining cord. Inés wears an enamel locket with two gulls and a working-size hinge. Teo's marine handheld has a whip aerial, a textured control wheel and a physical channel 16 readout. Nico's wings, Isa's rescue whistle, Luz's chequered lapel pin and Hal's folded sunglasses are separate pieces of editable geometry.

All garments use the same metre-scale, 28-byte vertex layout as the street rig. The scene and animation are editable in Blender. An artist can change the shape keys or edit the hardware, export a small fitting file and see it on the moving character in Chrome. The game has no Blender dependency.

## Rebuild

Run from the TITAN project root with Node.js 22+ and Blender 5.3.1. The source scripts use only Blender's bundled Python, NumPy and mathutils. These commands assume that the scripts are in `tools/wardrobe`. Substitute another directory if needed.

```sh
node tools/wardrobe/pattern.mjs .cache/tailor
blender -b --factory-startup --threads 1 --python-exit-code 1 \
  --python tools/wardrobe/studio.py -- \
  --input .cache/tailor --output .cache/tailor/out
blender -b --factory-startup --threads 1 --python-exit-code 1 \
  --python tools/wardrobe/review.py -- \
  --input .cache/tailor --output .cache/tailor/out
node tools/wardrobe/check.mjs .cache/tailor/out
```

Each performer has a numbered pair of `.mesh` and `.json` intermediates. Blender creates the matching editable `.blend` and runtime `.bin` files. Only the latter is needed by Chrome. No scene includes reference heads, third-party scans or external textures.

| Slot | Performer | Blender accessory |
| --- | --- | --- |
| 0 | Alex | Metal sliders and pierced pocket tabs |
| 5 | Hal | Folding sunglasses |
| 6 | Isa | Rescue whistle, lanyard and buoy patch |
| 7 | Nico | Raised gilt wings and shoulder ranks |
| 8 | Teo | Marine radio and spring clip |
| 9 | Mira | Hinged headphones, grilles and jade pendant |
| 10 | Luz | Glove-friendly pull and chequered flag |
| 11 | Alba | Camera filter, winding lever and flash shoe |
| 12 | Rafa | Brass compass and pocket clip |
| 14 | Inés | Double-gull locket and articulated chain |

To work on a subset, pass space-separated slot numbers after the output directory to both Node commands. Pass the same numbers after `--styles` to both Blender scripts.

## Edit

Open a scene and scrub frames 1–96. The 17-bone armature uses the gameplay transforms at ten rehearsal poses. All coordinates are in metres, with millimetres used for small dimensions. The artist sees Blender's standard Z-up coordinates. The exporter maps them to TITAN's Y-up orientation. The existing torso, arms, wrist, glove, palm, finger groups and neck stay independently animated.

* **Base patterns** splits each outfit into named mesh pieces. The original UV coordinates, pigment, cavity shading, game vertex indices and normals remain attached. Every fitted garment piece has its original Basis and an editable sculpt key. The edges pinned at the seam have their own vertex group. Preserve the topology. Keep each change within ±6.35 mm per axis.
* **Hand finishing** holds the actual stamped metal, enamel, brass and curved wire pieces. The clasp and zipper frames have proper cut-outs, bevels and undersides. The wire is made of editable Bezier curves with circular sweeps. The studio fits them against a BVH built from the changed cloth. Keep the existing bone parenting. The exporter reads each object's first material and its material's viewport swatch for the in-game colour.
* The hidden low-detail placeholders allow the scene to record which triangles to retire on a successful upgrade. Their original vertex ranges stay allocated so fitting indices stay stable.
* The light rig and physically based material swatches are for Blender inspection. Chrome retains its own lighting, fabric shading and time of day.

To export a modified scene without discarding the edits, run the exporter directly on that `.blend` file.

```sh
blender -b .cache/tailor/out/0.blend --threads 1 --python-exit-code 1 \
  --python tools/wardrobe/export_fit.py -- .cache/tailor/out/0.bin
node tools/wardrobe/check.mjs .cache/tailor/out 0
```

## Runtime

On the high-detail scene path, fetch the relevant `.bin` in parallel with the portrait, as a same-origin `ArrayBuffer`. Keep the existing complete garment if the request fails. Once `cinematicCostume` has built the new meshes, call `applyFitting(parts, style, buffer)` on the array of `{id, mesh}` before freezing or serialising it. A successful call updates the original parts in place and returns true. Missing assets, damaged data and mismatched rig layouts return false without mutating the meshes. No per-frame calls are needed.

The little-endian TFIT v1 record starts with a four-byte magic, a version, a style and a 16-bit part count. Each block contains a 16-byte name, six 32-bit counts, optional retired triangle ranges, sparse 8-byte vertex changes, 14-byte new ornament vertices and 16-bit indices. New ornament coordinates are rounded to 1/32768 m. The sculpt changes use 0.05 mm steps. The checksum guards against unintentional damage. The file is not executable.

## Optional mesh checks

The sleeve test samples the left and right elbow and wrist through 68 listening, speaking, reaching and waving poses. Each joint has three transverse sections with 48 rays per section. The script reports uncovered directions and the thinnest measured radius in millimetres. It uses only Node.js.

```sh
node tools/wardrobe/sleeves.mjs 0 5 6 7 8 9 10 11 12 14
```

The additional contact test uses the same face decoder, garment builder, fitting file, actor pose and gaze code as the game. It requires the corresponding `public/cast/<slot>/face.bin`, `public/wardrobe/<slot>.bin` and a C++17 compiler. Run from the project root on a little-endian host.

```sh
c++ -O3 -std=c++17 tools/wardrobe/contact.cpp -o .cache/tailor/contact
node tools/wardrobe/contact.mjs .cache/tailor/contact 0 5 6 7 8 9 10 11 12 14
```

The test samples ten directions, three actions and eleven animation phases. It measures the radial overlap of the skin boundary against 48 triangulated throat sectors. It checks geometric separation between the upper garment and the jaw, hair, earrings or eyewear. Head-local coordinates in the last column are in millimetres. Expression 0 is neutral, 1 uses a strong phrase, 2 opens the jaw and 3 opens the jaw with half lip-rounding and half smile. The reported distances apply to these sampled poses. They do not prove continuous clearance for arbitrary motion, and the geometric check does not evaluate visibility or lighting. Set `TITAN_BASIC=1` to inspect fallback pattern geometry without the optional Blender fitting.

Both scripts accept a subset of the slot numbers. They also honour `TITAN_WARDROBE` for the folder of numbered fitting files. The contact script accepts `TITAN_HEADS` for the folder of numbered portrait directories.

## Authorship

The cutting patterns, wearer-specific tailoring, curves, fitted metalwork, camera and radio details, enamel designs and procedural swatches are original TITAN assets. No acquired clothing model or third-party texture was used. Blender, Node.js and the bundled Python packages are build tools. None is distributed to the player. The separately rendered heads and the game's optional fabric maps retain their own attribution.

