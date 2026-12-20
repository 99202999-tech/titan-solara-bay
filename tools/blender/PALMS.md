# Solara palm nursery

`palms.py` builds six editable palms, each at three levels of detail. It also exports the evaluated Blender meshes in a compact format used directly by the game. The two families share TITAN's existing 2048 × 2048 vegetation atlas. The fan palms use folded radial leaves. The coconut palms use swept pinnate leaves. Each tree has its own leaning axis, stem taper, spacing of old leaf bases, branch length, crown age and skirt profile. All geometry and textures are original to this project.

## Integration

Copy `public/models/palms.bin` to the game at the same path and `palm-pack.js` to `src/assets/palm-pack.js`. Copy `palms.py` and the editable `palms.blend` to the source archive. Only the binary and the bundled loader need to reach a browser.

With the vegetation study's shaders and atlas already in place, import `loadPalms` once. Start loading when the renderer starts its surface fetch or in the `Models` constructor. The first example allows loading to overlap the rest of the world.

```js
import {loadPalms} from '../assets/palm-pack.js'

// In the Models constructor
this.palms=null
loadPalms().then(pack=>{this.palms=pack})

// In scenery, after resolving id, lod, variant and arid
const model=(plants && this.palms?.model(this,key,lod,variant)) ||
  this.get(id,m=>plants?plant(m,key,lod,variant,arid):landmark(m,key,lod))
```

The loader uses the existing `Models.get` cache. Its cache key ends with `@p` so preloaded procedural meshes never mask an incoming Blender mesh. Each key gets a single instanced GPU upload on first use and sets `leafMask` for shadow casting. Unsupported plant names use the existing path. The file fetch accepts an optional abort signal and a URL, in that order. The default URL is relative to the document, which also works with a GitHub Pages subdirectory. A failed, aborted or invalid response returns `null` and keeps the existing vegetation active. The game can also await the promise during initial loading to avoid a visible switch between the two sets.

The loader retains a single packed copy in memory. Material packing, triangulation and child transforms are computed offline in Blender. In the browser, each first use reads the packed attributes into the normal game mesh and uploads it through the existing cache. The renderer retains the usual distance thresholds, world placement, collision, batched instance colour, light, wind and masked shadows.

## Editing the nursery

The `.blend` contains the six trees side by side, organized into aligned collections named `LOD 0`, `LOD 1` and `LOD 2`. The two lower detail collections start hidden. Use Material Preview or Rendered to see the atlas cutouts. A camera, sun, sky and simple ground support inspection. They are excluded from export.

All tree elements are native Blender meshes. Select a child such as Green blades or Pruned leaf bases and use its vertex groups to select an individual fan, stem, fruit or scar. The root empty places a tree in the nursery and defines its local export origin. Root transforms are removed on export. Edit meshes, child transforms, colours, UVs and modifiers to change the game asset. The exporter applies the evaluated child transforms, normals and triangulation before packing each tree. Keep the `titan_species`, `titan_variant` and `titan_detail` properties on the root and `titan_surface` on the material. Assign a truthy `titan_exclude` property to any temporary mesh under a root to omit it.

The `Pigment` colour attribute carries the sRGB tint and an ambient occlusion factor in alpha. The `Atlas` layer uses a repeated bark tile, radius-weighted angular U on palmate fans and regular UVs on all other leaf surfaces. The material nodes remove the angular weight after interpolation. The atlas normal map uses packed RG normals, B occlusion and A roughness. The game shader and Blender node tree both apply the corresponding V convention. The maps are packed into the source file for portability.

## Reproduction

From the repository root with Blender 5.3.1 on PATH, use the commands below. The first command regenerates the source scene, replacing any manual edits to that file. The second preserves the current artist-edited scene and exports its evaluated geometry.

```sh
nice -n 15 blender -b --factory-startup --threads 1 --python-exit-code 1 \
  -P tools/blender/palms.py -- --scene tools/blender/palms.blend
nice -n 15 blender -b --factory-startup --threads 1 tools/blender/palms.blend \
  --python-exit-code 1 -P tools/blender/palms.py -- --reexport
```

From this isolated study folder, the source command is `nice -n 15 "$BLENDER" -b --factory-startup --threads 1 --python-exit-code 1 -P palms.py -- --atlas ../real/public/surfaces`. Pass `--out path.bin` to override the default output path. Use `--scene` to put a new source scene at a different location.

## TPM1 layout

Every integer is little-endian. The 12-byte header holds four ASCII bytes `TPM1`, a 16-bit mesh count of 18, a 16-bit vertex size of 16 and the 32-bit byte length of the remainder. Entries appear in order of family, LOD and variant. Each entry has four bytes for family, LOD, variant and a zero reserved byte, then two unsigned 16-bit counts for vertices and triangles. The compact vertex array and unsigned 16-bit triangle indices follow immediately.

| Byte | Field |
| --- | --- |
| 0–5 | Signed 16-bit X, Y, Z in game axes. X and Z use 4096 units/m. Y uses 2048 units/m about an 8 m origin. |
| 6–7 | Octahedral unit normal in two signed bytes |
| 8–10 | sRGB tint |
| 11 | Two high bits for surface 16, 34 or 35. Six low bits for AO. |
| 12–15 | Two unsigned normalized 16-bit UVs on leaves. Signed 16-bit repeats at 4096 units/tile on bark. |

## Asset audit

The final `p2` export weighed 489,918 bytes in TPM1 and 354,805 bytes when compressed by Node's default `gzipSync`. The latter is a local size measurement. A production server may send the raw file. The editable source scene occupies 2,691,826 bytes with both atlases packed. The game never downloads the source file.

A fresh Blender 5.3.1 session opened that file and found 129 editable meshes, 1,555 vertex groups and 14,199 native polygons across the 18 trees. Moving the Green blades object changed the evaluated coordinates as expected. Restoring it restored the original bytes. Re-exporting the complete scene yielded a byte-identical TPM1 file. The test only edited the loaded copy in memory.

| Family | Near triangles | Street triangles | Horizon triangles | Tallest | Widest radius |
| --- | --- | --- | --- | --- | --- |
| Washingtonia | 3,383–4,047 | 466–546 | 109–125 | 15.71 m | 3.51 m |
| Cocos | 3,409–3,796 | 392–436 | 118–132 | 13.82 m | 6.70 m |

The 18 decoded meshes occupy 743,274 bytes of vertex and index data combined, compared with 468,254 bytes for the earlier 18 parametric palm meshes. This excludes GPU driver allocations and the retained quantized copy. Each tier and variant is requested only when drawn.

The test cache recorded 18 uploads after repeated requests for every combination. It also checked the 18 procedural fallback keys, an append with an existing mesh, truncated and invalid inputs, failed requests and aborts. The 99 unaffected test combinations preserved their original geometry. A separate CPU projection test sampled three angles per variant near each transition. At 512 the pooled coverage ratios for Washingtonia were 96% and 94% of the previous LOD. Cocos measured 96% and 100%. At 2048, the ratios were 96% and 94% for Washingtonia, and 98% and 100% for Cocos. These are area comparisons. They do not measure shimmer, frame time or motion through a transition.

Run these checks in this isolated directory. The CPU test uses the alpha masks prepared by the sibling vegetation study. The browser fixtures use a local clone of the renderer from the same study. Their single in-memory substitution connects the model cache to the loader.

```sh
nice -n 15 "$BLENDER" -b --factory-startup --threads 1 palms.blend \
  --python-exit-code 1 -P audit.py -P palms.py -- --reexport --out tmp/p2-audit.bin
cmp public/models/palms.bin tmp/p2-audit.bin
node verify.mjs
node silhouette.mjs . 512 fan palm
node silhouette.mjs . 2048 fan palm
```

