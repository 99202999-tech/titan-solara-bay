# F88 fleet

Brisa Taxi, Vigil SSP and Alto LX are original game models made in Blender 5.3.1.
The three variants share a coachbuilding program. The game supplies their
wheel positions, dimensions, steering and door pivots. The sheet metal, glass,
15-inch wheels, interior, lights, original lettering and fleet markings are
built from meshes, curves and modifiers. No external files or fonts are needed.

## Rebuild or edit

From the repository root, set `BLENDER` to the Blender 5.3.1 executable
if it is not already on your path. Run the following to build all models.

```sh
node tools/sedan/build.mjs
node --test tests/sedans.test.js tests/comet.test.js
```

Append one or more keys to build a subset, for example
`node tools/sedan/build.mjs cab`. Generation replaces the selected local
masters in `.cache/blender/sedans` and the selected packets in `public/models`.
The corresponding JSON reports give the compressed size, mesh memory and
triangle count for each component.

Open `.cache/blender/sedans/cab.blend` to inspect the taxi. Frames 1 and 58
show the doors shut and open. The master contains a self-contained Cycles
studio. The kit and traffic collections are hidden in the default view.
The opposite wheels are Mirror modifiers for the studio. The game instances
one wheel per axle twice and poses the brake calipers independently.

To keep edits made in Blender, save the master, close Blender and use
`node tools/sedan/build.mjs --edited cab` before rebuilding anything.
Preserve the named axle pivots and the custom properties of existing game
objects and materials. The `c12_part` property assigns each object to a
game mesh. Duplicate an existing component to retain its assignments when
adding a new detail. Studio props are excluded. Save a separate copy of
your edited master outside the cache.

## Runtime

The F88 v1 packet uses the shared native 28-byte vertex layout, 16-bit indices
and lossless shuffled gzip stream. Its distinct signature and component
directory separate it from the Comet C12. The seventh component contains
an entire middle-distance vehicle in one instanced draw. Near vehicles use
articulated wheels, independent front doors, glazing and optional sport kits.
Material 36 holds the lamp-cell UVs. Material 50 uses the vertex occlusion
channel for glass transmission. The cockpit camera retains the original
instruments, hands and mirror rig.

Medium and above request the relevant file only when a vehicle of that type
is visible at close or middle distance. Low, Potato, distant traffic and
failed requests keep the original procedural meshes.
