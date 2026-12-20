# TITAN dialogue heads

The ten portrait recipes share the same face layout, masks and motion channels. Each has a distinct set of proportions, colour fields, hair and accessories. All an actor needs at runtime is the decoder and three static files. [WORKSHOP.md](WORKSHOP.md) lists the available Blender scenes and explains how to edit and export them.

## Runtime

For a style number n, fetch public/cast/n/face.bin as an ArrayBuffer and pass it to the async decodeFace function from src/assets/face-format.js. It expands one gzipped stream and returns vertices, indices and solid. The input also accepts the already-inflated byte stream if the hosting layer removed the gzip wrapper. Decode in an asset worker where practical, and transfer the two resulting array buffers to the renderer.

The decoded vertex data uses 40 little-endian 32-bit floats per vertex. The attribute lengths in shader order are 3, 3, 2, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3. Geometry positions and deltas are in millimetres, relative to the existing head frame. Divide by 1000 once before applying the game's metre-space model transform. The renderer draws indices 0 through solid minus 1 in the depth and opaque passes. Draw remaining indices with normal alpha blending, depth testing enabled, and depth writes disabled. Disable face culling on the thin hair cards.

The companion images skin.png and detail.png are positive-alpha RGBA8 textures. Use createImageBitmap with premultiplyAlpha and colorSpaceConversion set to 'none'. Preserve pixel row order, including in the WebGL upload. Read colour from skin.rgb with the shader's own single gamma conversion, and read linear AO from skin.a. Detail RG is a tangent-space normal encoded as 0.5 + 0.5 XY. Reconstruct the positive Z and use the mesh UV gradients to orient the tangent frame. The B and A channels carry linear roughness and transmission. See portrait.frag for the lighting reference.

On skin vertices extra.x carries the beard mask, extra.y the transition to the separate body and extra.z the ambient occlusion of that transition. The pigment colour on those vertices matches the sRGB costume neck.

Material 9 stores roughness, metallic, clearcoat and fabric weight in extra.xyzw. Older outputs with zero roughness use the shader's standard matte finish. The metal fittings on a cap or helmet retain material 5.

The six expression weights are blink, mouth opening, lip rounding, smile, eyebrow lift and brow compression. Use 0 for rest and 1 for the full morph. The two normal deltas accompany eyelid and jaw motion. Drive mouth primarily from the normalized per-line audio envelope. Round and smile work best as small secondary weights. For gaze, convert the other actor's eyes into the observing head's local coordinates first. The direction in portrait.frag is normalize(vec3(target.x, target.y, -1)). A small horizontal convergence offset is applied to each eye independently.

## Blender release

The final character workshop builds the runtime geometry directly from the saved Blender scenes. Follow [WORKSHOP.md](WORKSHOP.md) to create and modify an actor and to reproduce the Blender release. The following reference compiler is also used to provide geometry when a new scene has not yet been created.

The cast_profiles.py sheet contains seven additional anatomical recipes, performance landmarks, hairstyles and colour keys. The compiler projects each new face at quarter-millimetre spacing to find its neutral mouth seam and eyelid excursion. The skin pass derives a continuous contact shade behind the brows and hairline from the same curves used by the actual strands. Each working atlas is 768 by 1536 pixels. The optional trial_atlas.py script explores a larger 1024 by 2048 version in a temporary directory, separately from the deployed files.

## Reproduction

The generator uses Python with NumPy and Pillow, a C++ compiler, curl, and Node.js with DecompressionStream. Run `python3 build.py` in this directory to retrieve the pinned graphic data, compile the baker, produce the three reference character packages, and test the compressed and expanded bytes against the original vertices and triangles. Run `python3 build.py --cached 12` to rebuild only slot 12 without making a network request. The input manifest and licence details live in sources.lock.json and CREDITS.md.

No compiler, source asset or server-side code is needed to play. The renderer loads the package once per active character. The binary omits the temporary shirt and collar used by the fitting studio.

## Studio checks

The optional browser harness preview.mjs uses the project's local playwright-core, esbuild and gl-matrix packages, listed in package.json. It renders in an isolated WebGL 2 canvas, with optional supersampling and a simple temporary jersey. Run from this directory with CHROME pointing to Chrome, TITAN_RESULTS pointing to an output folder and CAST set to the style. W and H specify output dimensions. SS multiplies the canvas size. STUDIO=1 selects the Blender branch and PACKED=1 selects the compressed deployment packages. Use EARLY=1 to enable an opaque depth prepass. Set FAST=1 to use four taps for studio shadow filtering. SHOTS is a JSON array of view options such as name, style, yaw, pitch, target, mouth, blink and smile. Each new style in SHOTS reopens the fixture and loads its own assets. The fixture binds only to the loopback interface and exposes an allowlist of the generated model, its two textures and the studio shaders.

Studio captures establish geometry, motion and shader appearance under controlled lighting. They do not measure performance on the player's devices or establish how the game scene, wardrobe and environmental lighting appear together.
