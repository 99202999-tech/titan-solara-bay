# TITAN · Character workshop

The dialogue portraits use the game's body skeleton and a separate animated head. Blender stores the editable head, eyewear, expression shapes, hair guides and accessories. The game loads compact copies of the edited objects and two skin atlases. Players only need a browser.

## Open an actor

Each shipped scene is in `studio/<slot>/<name>.blend`. The table describes every available recipe. A smaller source archive may include a selection of scenes.

| Slot | Scene | Character design |
| --- | --- | --- |
| 0 | Alex.blend | Dark quiff and double bridge glasses |
| 5 | Hal.blend | Faded marina cap, curved visor and salt-grey stubble |
| 6 | Isa.blend | High ponytail, gathered seafoam band and pulled side hair |
| 7 | Nico.blend | Tapered pilot's part and short dark sideburns |
| 8 | Teo.blend | Vented impact helmet, reinforced shell and dock insignia |
| 9 | Mira.blend | Side-swept honey bob and inherited turquoise earrings |
| 10 | Luz.blend | Cropped sides, compact curls and dark enamel studs |
| 11 | Alba.blend | Graduated dark wedge, paired copper pins and pearls |
| 12 | Rafa.blend | Individual silver whiskers and bronze optical frames |
| 14 | Inés.blend | Ash-blonde overcut and the matching turquoise earrings |

Both PNGs are packed inside each scene. Open the file in Blender 5.3.1 and select the PERFORMANCE object. Expand Custom Properties in Object Properties. Six controls move the upper lids, jaw, lip rounding, smile, eyebrow lift and brow compression. Two additional controls aim the eyes in radians. All eight use Blender's native driver system and can be set with ordinary animation keyframes. The game maps the voice envelope to the same jaw control.

The head and neck retain the original UV atlas and shared anatomical topology. In Object Data Properties select the desired shape key and sculpt that key in Edit Mode. The eyelash roots, brows, tongue, lower teeth and individual beard ribbons follow the corresponding performance controls. To view the physically lit studio setup, switch to camera view and render with Cycles.

## Edit the design

1. The optical workshop contains separate lenses, cyclic Bézier rims, bridge, nose-pad stems, temple curves, polished inlays and rounded metal fittings. Move the control points of a rim in Edit Mode. The overlaid accent is a separate spline.
2. The Editable locks collection contains tapered Bézier guides for the visible part and forelock. Adjust the handles or point radius. The sculpted crown and dense individually tinted strands are in the Hair collection. Comb vertex groups isolate the strands that were trimmed back from the ear and jaw.
3. In the Accessories collection, the helmet, cap and hair tie are editable control cages with small trim pieces on separate objects. The exporter samples the Base Color, Roughness, Metallic and Coat Weight sliders from their Principled materials. The fourth value in the `titan_surface` property controls the fabric weave in the game. Keep this value at zero for moulded plastic.
4. The skin shader separates colour, ambient occlusion, tangent normal, roughness and transmission. If you repaint an image, pack the edited PNG back into the file before exporting.
5. Save the Blender file in its original slot directory. The exporter reads the saved scene. It reconstructs the six relative shape deltas from the actual shape keys, evaluates the Bézier curves and bevels, transforms the mesh to the game pivot and groups the transparent lenses after the opaque surfaces. Keep vertex identity, point attributes and shape names consistent across every expression.

Mira, Inés, Alba, Luz, Nico and Isa have Guide objects. Each owns a shaded hair volume and finer tapered fibres. In Edit Mode move the spline points and handles, or use Alt+S for radius. Tilt controls the wave. Use `width_mm` and `depth_mm` to vary the thickness and `tone` to vary highlights. Save the scene and run the exporter to regenerate only the affected locks. The exporter works in memory and leaves the saved file untouched. To keep hand-edited mesh geometry, disable `follow_curve` on that particular guide. The two turquoise earrings each have an editable bezel, stone, hook and stud.

The Throat vertex group tracks the feathered transition to the separate body. The skin object's Pigment attribute stores the 8-bit-equivalent colour of the costume neck in linear space. Face channel X is the facial hair mask. Y controls the neck transition and Z its ambient occlusion. The game uses linear interpolation in the shader. The body and head each move with their own joint. Keep the end of the nape at least 8 mm inside the throat before animation.

The temporary fitting shirt, camera and studio lighting are excluded from the runtime character.

## Export and verify

To re-export an existing scene, run the following command in the character tooling directory.

```sh
python3 workshop.py --blender /path/to/blender 12
```

Pass a sequence of slots to export a group. Omitting the slots exports all stored scenes. The command uses Python with NumPy, Node.js with DecompressionStream and Blender in background mode with one render thread. A missing scene is generated from the pinned source assets and the local design, using Pillow, curl and a C++ compiler. An existing scene is reopened so edits are respected.

| Option | Effect |
| --- | --- |
| `--compact` | Remove the temporary unpacked geometry after a successful export and all tests |
| `--render` | Render a separate Cycles proof in the studio scene directory |
| `--preview-size 75` | Set proof dimensions as a percentage of the studio camera |
| `--samples 8` | Set samples per pixel on the optional proof |
| `--test-edit` | Move a hair guide point, verify both layers moved and restore it in memory |

Use `--test-edit` on a fresh procedural hairstyle. Omit it on hand-sculpted variants. The export writes `studio/public/cast/<slot>/face.bin`, `skin.png` and `detail.png`. It preserves the pre-studio control packages. Each individual runtime file is checked against the deployment size limit.

## Inspect the results

Run `node test-cast.mjs` to validate all compact heads without reopening Blender. Add `--json` for exact decoded geometry sizes, base-level texture sizes and SHA-256 sums of the three runtime files per actor. The memory figures exclude GPU mipmaps, cache lifetime and driver allocations. Set TITAN_FACE_DIR to inspect a separate copy of the deployed cast directory.

For extra profile checks, run `STUDIO=1 TITAN_OBLIQUE=1 node test-motion.mjs 11 14`. This samples the two selected actors at five angles from −48° to +48°, with the eyes closed both at rest and during an expressive spoken phrase. It reports the projected area of any uncovered eye or visible tooth at quarter-millimetre spacing.

The Blender check compares evaluated geometry against a weighted sum of the six shape keys and verifies the two driven eyes. Additional diagnostics measure stud placement relative to the ear and sample the spacing between scalp and headgear. The packing check compares every referenced index and quantized vertex channel. The neck check finds boundary edges and measures the lower rim against the throat of the moving body. The motion check rasterizes the decoded face and inspects eye and mouth openings at rest, mid-blink, full closure, rounded vowels and a speaking smile.

The optional browser proof has the same optical settings as the model checks. From this directory, set CHROME to your Chrome executable, STUDIO=1, PACKED=1 and CAST=12. Set W and H for the output and run `node preview.mjs`. Its developer dependencies are listed in package.json. Set SHOTS to a JSON array containing objects such as `{"style":0,"name":"alex","mouth":0.44,"brow":0.28,"yaw":14,"distance":590,"fov":21,"center":[0,80,-61]}`. The resulting image is written to out/alex.png unless TITAN_RESULTS overrides the directory. All character resources are served from the local machine.

For Linux studio machines with Mesa EGL and OpenGL ES, `STUDIO=1 PACKED=1 CAST=12 python3 native.py` reads the same compressed package through the JavaScript decoder and runs the standalone shaders. Portrait checks establish framing and shading independently of the full game's lighting and costumes. Performance in this software renderer does not predict frame rates on player devices.

## Provenance

The generic head topology and numeric morph and pigment inputs are documented in CREDITS.md and sources.lock.json. The glasses, workwear, costume jewellery, hair guides, facial refinements, controllers and export scripts are original TITAN work.
