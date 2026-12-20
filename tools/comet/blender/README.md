# TITAN · Comet C12 studio

This offline tool turns the original Comet panel design into a Blender master and the game's 14-part C12 asset. All meshes, materials, lights, marks and lettering come from this repository. Blender is needed only to make or edit the car.

## Build from the original panels

Run at the repository root with Node.js, the project's usual dependencies and Blender 5.3.1. Set the BLENDER variable to the executable if it is outside your PATH.

```sh
export BLENDER=blender
nice -n 6 node tools/comet/blender/build.mjs --work .cache/comet-studio
```

The work directory receives `Comet-C12.blend`, `comet-v1.bin`, intermediate data and the geometry report at `source/geometry.json`. The launcher uses one CPU render thread. It decodes the final packet with the game loader and reports the GPU buffer sizes. To update the game after reviewing the result, run the following.

```sh
cp .cache/comet-studio/comet-v1.bin public/models/comet-v1.bin
node --test tests/comet.test.js
```

The optional argument `--output public/models/comet-v1.bin` copies the validated packet directly. Running the earlier JavaScript-only bake in the parent directory replaces this asset with the earlier procedural version.

## Edit in Blender

The project uses metres. The car's nose faces +Y in Blender and −Z in the game. The timeline shows the closed car on frame 1, raised lamps on 25, both doors open on 58 and the closed car on 120. The `street`, `rally`, `rallyLeft` and `rallyRight` collections contain the optional trim. Turn on their individual object visibility to preview them.

The panel generator in `stage.mjs` keeps the original cockpit, glass, door pivots and tyre specifications. It splits the surface into editable component cages and supplies reference curves. Blender makes the cast wheels and tyres, brake assemblies, lamp optics, grilles, shuts and cooling intakes. The Screw, Array, Bevel, Weighted Normal and Subdivision modifiers remain editable. Tyres and cooling ducts use a higher render resolution in the studio.

Preserve each object's `c12_part` property, the `Axis •` empties, and the materials' `titan_id`, `titan_color` and `titan_role` properties. The optical UV layer is called `C12 optical mapping`. The vertex attribute `c12_ao` stores cavity shading. A duplicated object inherits these values. The opposite wheel mirrors and rear caliper copies are for the studio. The game places the canonical wheels and calipers on both axles and spins the rims independently. Doors, side glazing and door numbers share a hinge on each side.

Save edits under a new filename to keep them separate from a fresh build. To export from an edited master without regenerating the car, use the following command and run the game tests on the resulting packet.

```sh
nice -n 6 "$BLENDER" -b .cache/comet-studio/Comet-C12.blend --threads 1 \
  --python-exit-code 1 -P tools/comet/blender/export.py -- \
  --packet .cache/comet-studio/edited
```

## Render the studio

```sh
nice -n 6 "$BLENDER" -b .cache/comet-studio/Comet-C12.blend --threads 1 \
  --python-exit-code 1 -P tools/comet/blender/render.py -- \
  --camera Rear --frame 1 --width 1920 --samples 24 \
  --render .cache/comet-studio/Comet-C12-1080p.png
```

Choose `Rear`, `Low`, `Front`, `Details` or `Doors`. For a quick lighting check use `--width 624 --samples 2`. The studio uses Cycles, AgX, soft area lights, a satin cyclorama and Open Image Denoise. Its product photographs are separate from the real-time browser renderer.

## Game handoff

The game needs only the baked binary. The exporter evaluates the Blender viewport modifiers at frame 1, transforms positions and normals into the game's coordinate system and packs the normal, ambient occlusion, tint, material ID and UVs into the existing 28-byte vertex. Each part uses unsigned 16-bit indices. Separate transparent glazing uses material 50 and switchable optics use material 36. The existing model selector retains the compact Comet for low quality settings and as a fallback. No extra texture fetch, runtime dependency or shader change is required.

