# TITAN dialogue heads

The offline compiler currently provides character slots 0 and 12. Both share the same face layout, masks and motion channels. Each has a separate set of proportions, colour fields and groom parameters. All an actor needs at runtime is the decoder and three static files.

## Runtime

For a style number n, fetch public/cast/n/face.bin as an ArrayBuffer and pass it to the async decodeFace function from src/assets/face-format.js. It expands one gzipped stream and returns vertices, indices and solid. The input also accepts the already-inflated byte stream if the hosting layer removed the gzip wrapper. Decode in an asset worker where practical, and transfer the two resulting array buffers to the renderer.

The decoded vertex data uses 40 little-endian 32-bit floats per vertex. The attribute lengths in shader order are 3, 3, 2, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3. Geometry positions and deltas are in millimetres, relative to the existing head frame. Divide by 1000 once before applying the game's metre-space model transform. The renderer draws indices 0 through solid minus 1 in the depth and opaque passes. Draw remaining indices with normal alpha blending, depth testing enabled, and depth writes disabled. Disable face culling on the thin hair cards.

The companion images skin.png and detail.png are positive-alpha RGBA8 textures. Use createImageBitmap with premultiplyAlpha and colorSpaceConversion set to 'none'. Preserve pixel row order, including in the WebGL upload. Read colour from skin.rgb with the shader's own single gamma conversion, and read linear AO from skin.a. Detail RG is a tangent-space normal encoded as 0.5 + 0.5 XY. Reconstruct the positive Z and use the mesh UV gradients to orient the tangent frame. The B and A channels carry linear roughness and transmission. See portrait.frag for the lighting reference.

The six expression weights are blink, mouth opening, lip rounding, smile, eyebrow lift and brow compression. Use 0 for rest and 1 for the full morph. The two normal deltas accompany eyelid and jaw motion. Drive mouth primarily from the normalized per-line audio envelope. Round and smile work best as small secondary weights. For gaze, convert the other actor's eyes into the observing head's local coordinates first. The direction in portrait.frag is normalize(vec3(target.x, target.y, -1)). A small horizontal convergence offset is applied to each eye independently.

## Reproduction

The generator uses Python with NumPy and Pillow, a C++ compiler, curl, and Node.js with DecompressionStream. Run `python3 build.py` in this directory to retrieve the pinned graphic data, compile the baker, produce both character packages, and test the compressed and expanded bytes against the original vertices and triangles. Run `python3 build.py --cached 12` to rebuild only slot 12 without making a network request. The input manifest and licence details live in sources.lock.json and CREDITS.md.

No compiler, source asset or server-side code is needed to play. The renderer loads the package once per active character. The binary omits the temporary shirt and collar used by the fitting studio.

The build writes to tools/characters/public/cast/. To update the game after inspecting the output, copy the approved subfolders into the project’s public/cast/ directory.
