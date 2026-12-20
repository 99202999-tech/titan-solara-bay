# TITAN • Character workshop

The dialogue portraits use the regular game skeleton for body motion. Blender owns the editable head, eyewear, expression shapes and the final strand guides. The game loads compact copies of the edited objects and the two skin atlases. It does not need Blender installed.

## Open an actor

* The animated Alex scene is stored in `studio/0/Alex.blend`.
* The animated Mira scene is stored in `studio/9/Mira.blend`.
* The animated Rafa scene is stored in `studio/12/Rafa.blend`.

Each file includes the packed colour and surface images. Open a file in Blender 5.3.1 and select the PERFORMANCE object. Expand Custom Properties in Object Properties. Six controls move the upper lids, jaw, lip rounding, smile, eyebrow lift and brow compression. Two additional controls aim the eyes in radians. All eight use Blender's native driver system and can be set with ordinary animation keyframes. The game maps the voice envelope to the same jaw control.

The head and neck retain the original UV atlas and shared anatomical topology. In Object Data Properties select the desired shape key and then sculpt that key in Edit Mode. The eyelash roots, brows, tongue, lower teeth and individual beard ribbons move with the corresponding performance controls. To view the physically lit studio setup, switch to camera view and render with Cycles.

## Edit the design

1. The optical workshop contains separate lenses, cyclic Bézier rims, bridge, nose-pad stems, temple curves, polished inlays and rounded metal fittings. Move the control points of a rim in Edit Mode. The overlaid accent is a separate spline.
2. The editable locks collection contains tapered Bézier guides for the visible part and forelock. Adjust the handles or point radius. The sculpted crown and dense individually tinted strands are in the Hair collection. The Comb vertex groups isolate the strands that were trimmed back from the ear and jaw.
3. The skin shader separates the colour, ambient occlusion, tangent normal, roughness and transmission channels. Only the two packed atlases are used in Chrome. If you repaint an image, pack the edited PNG back into the file before exporting.
4. Save the Blender file in its original slot directory. The exporter reads the saved scene. It reconstructs the six relative shape deltas from the actual shape keys, evaluates the Bézier curves and bevels, transforms the mesh to the game pivot and groups the transparent lenses after the opaque surfaces. Vertex identity must remain consistent across the six shapes. Keep the existing point attributes and shape names when editing the rig.

Mira has 33 additional Bézier guides for the bob. Each Guide object owns a shaded hair volume and finer tapered fibres. In Edit Mode move the spline points and handles, or use Alt+S for radius. Tilt controls the wave. Use width_mm and depth_mm to vary the thickness and tone to vary the honey highlights. Save the file and run the exporter to regenerate only the affected locks. The exporter works in memory and leaves the saved file untouched. To keep hand-edited mesh geometry instead, disable follow_curve on that particular guide. The two turquoise earrings each have an editable bezel, stone, hook and stud.

The Throat vertex group tracks the feathered transition to the separate body. The skin object's Pigment attribute stores the 8-bit-equivalent colour of the costume neck in linear space. Face channel X is the facial hair mask. Y controls the neck transition and Z its ambient occlusion. The game uses linear interpolation in the shader. The body and head each move with their own joint. Keep the end of the nape at least 8 mm inside the throat before animation.

The temporary fitting shirt, camera and studio lighting are excluded from the runtime character.

## Export and verify

Run `python3 workshop.py --blender /path/to/blender 12` in the character tooling directory to re-export the saved Rafa scene. Pass `0` for Alex, `9` for Mira, or omit the slots to export all three. Add `--render` to request a separate Cycles proof. The command uses Python with NumPy, Node.js with DecompressionStream and Blender in background mode with one render thread. A missing scene is generated from the pinned source assets and the local character design, using Pillow, curl and a C++ compiler. An existing scene is reopened so edits are respected.

The command writes `studio/public/cast/<slot>/face.bin`, `skin.png` and `detail.png`. It preserves the pre-studio control packages. The maximum size of each individual deployed file is checked before packaging.

The optional browser proof has the same optical settings as the model checks. From the project tooling directory, set CHROME to your Chrome executable, STUDIO=1, PACKED=1 and CAST=12. Set W and H for the output and run `node preview.mjs`. Its developer dependencies are listed in package.json. Set SHOTS to a JSON array containing objects such as `{"style":0,"name":"alex","mouth":0.44,"brow":0.28,"yaw":14,"distance":590,"fov":21,"center":[0,80,-61]}`. The resulting image is written to out/alex.png unless TITAN_RESULTS overrides the directory. All character resources are served from the local machine.

On an unmodified Mira file, pass `--test-edit` to move one guide point by 3.25 mm, confirm that both the base and the fine strands update, and restore the original point before export. This checks generated geometry and should be omitted on hand-sculpted variants.

The Blender check compares evaluated geometry against a weighted sum of the six shape keys and verifies the two driven eyes. The packing check compares every referenced index and quantized vertex channel. The neck check finds boundary edges and measures the lower rim against the throat of the moving body. The motion check rasterizes the decoded face and inspects eye and mouth openings at rest, mid-blink, full closure, rounded vowels and a speaking smile. A separate Chromium fixture can load these exact files with STUDIO=1 and PACKED=1. The generated view is a framing and shading check for the actor, independent of the full game's lighting and costumes.

## Provenance

The generic head topology and the numeric morph and pigment inputs are documented in CREDITS.md and sources.lock.json. The glasses, temple pieces, hair guides, facial refinements, controllers and export scripts are original TITAN work.
