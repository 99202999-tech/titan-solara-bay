# TITAN · Photographic materials

These 13 tiling surfaces come from [Poly Haven](https://polyhaven.com/). The original maps are released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The page for each asset, the artist names and their roles appear in [CREDITS.txt](../../public/surfaces/photo/CREDITS.txt). The game serves local WebP files. Players do not need a third-party account, a runtime API key or a connection to Poly Haven.

## Rebuilding and verifying

Run the following from the project root. Only the offline texture build needs Python. The reference build used Python 3.12, Pillow 13.0.0, libwebp 1.6.0 and NumPy 2.3.5.

```sh
python3 -m pip install -r tools/textures/requirements-photo.txt
python3 tools/textures/photo.py
node tools/textures/check-photo.mjs
```

The first run downloads 65 original 2K JPEGs, about 176 MB, into `.cache/cc0-photos`. Each request is sequential and uses the project's User-Agent. The recipe checks the original file length and the MD5 published by Poly Haven before decoding any cached or downloaded image. [polyhaven-sources.json](polyhaven-sources.json) pins the addresses, source checksums, authors, dimensions, optional swatches and encoder settings. To rebuild just two layers at one level, run the following command.

```sh
python3 tools/textures/photo.py --levels 1024 --assets asphalt_02 clean_asphalt
```

[photo-layers.json](photo-layers.json) records the generated dimensions, SHA-256 digests, compressed sizes and calibration values. Encoder versions can change the WebP bytes. Keep the regenerated metadata with the files. Each `rmse` measures error in byte units against the prepared image immediately before WebP encoding. It excludes resampling and subsequent shader processing.

The optional browser check requires the project's Playwright dependency and a local Chrome executable. It uses a private page with intercepted requests, decodes all files in an OffscreenCanvas worker and checks the packed channel means. Only the first layer of each level uses the full output size for this test. The others use smaller readbacks to limit memory use.

```sh
CHROME=/path/to/chrome node tools/textures/check-photo.mjs --chrome
```

## Transfer and memory

| Target side | WebPs | Bytes transferred | Largest file | Two RGBA8 arrays, all layers | With full mip chains |
| --- | --- | ---: | ---: | ---: | ---: |
| 512 | 39 | 2,892,974 | 142,678 | 26 MiB | 34.7 MiB |
| 1024 | 39 | 8,953,614 | 529,924 | 104 MiB | 138.7 MiB |
| 2048 | 39 | 27,656,560 | 1,958,488 | 416 MiB | 554.7 MiB |

Transfer sizes are sums of the encoded files before HTTP headers. GPU sizes are calculated from texel counts and exclude browser copies and driver overhead. Load one tier and decode one file at a time on constrained devices. Close each ImageBitmap once its planes are copied. The largest grayscale strip at 2048 occupies up to 32 MiB when decoded to RGBA.

## Unpacking

Every layer uses three opaque files under `surfaces/photo/{side}/{id}-{part}.webp`. The output side is the array texture resolution. The width of each file is its native square plane size. Normal and scalar maps use independently chosen resolutions. Stacking grayscale planes avoids the chroma subsampling that blurs unrelated channels in lossy WebP. No colour data is stored behind a transparent alpha.

| File | Source layout, top to bottom | Destination |
| --- | --- | --- |
| `-c.webp` | One RGB square | `base.rgb` stores sRGB albedo |
| `-n.webp` | Two monochrome squares | `detail.rg` stores OpenGL tangent X and Y |
| `-p.webp` | Three monochrome squares | Height goes to `base.a`, roughness to `detail.a`, ambient occlusion to `detail.b` |

Decode with `colorSpaceConversion: 'none'` and `premultiplyAlpha: 'none'`. Let `w = bitmap.width`. For plane index `k` use `ctx.drawImage(bitmap, 0, k*w, w, w, 0, 0, side, side)`. Read the red byte for each scalar. The test worker in [check-photo.mjs](check-photo.mjs) contains a complete implementation. Transfer the resulting two byte arrays directly to GPU memory. Sending a packed array through another canvas may multiply its RGB by its height or roughness.

Use repeat wrapping, trilinear filtering and anisotropy where available. Linearize `base.rgb` exactly once with an sRGB texture format or an explicit transfer function. All other fields are linear data. The build filters albedo in linear light and gives Lanczos taps across each tile boundary access to the opposite edge. The two fabric scans have tailored seam patches from the same material. All channels use matching patches. Broad folds in the fabric height and normal data are removed, and significantly biased normal components are recentered.

## Sampling and lighting

Divide world coordinates measured in metres by `meters` to obtain tiling UVs. These scales come from the Poly Haven dimensions in millimetres. Use road-aligned coordinates for asphalt and panel-aligned coordinates for masonry. The aerial asphalt layer covers 30 m and is useful for tyre marks over finer asphalt. Rock outcrops span 50 m. The two clothing samples are much smaller.

| Index | ID | Metres per repeat | Mean height | Roughness | Ambient occlusion |
| ---: | --- | ---: | ---: | ---: | ---: |
| 0 | `asphalt_02` | 3 | 0.627 | 0.770 | 0.720 |
| 1 | `clean_asphalt` | 2.1 | 0.424 | 0.660 | 0.892 |
| 2 | `aerial_asphalt_01` | 30 | 0.580 | 0.775 | 0.753 |
| 3 | `concrete_pavement_02` | 1.8 | 0.628 | 0.784 | 0.917 |
| 4 | `gravel_concrete` | 2.12 | 0.557 | 0.761 | 0.626 |
| 5 | `coast_sand_04` | 3.94 | 0.381 | 0.806 | 0.744 |
| 6 | `damp_beach_sand` | 2 | 0.496 | 0.942 | 0.904 |
| 7 | `grass_ground` | 2.51 | 0.344 | 0.937 | 0.798 |
| 8 | `aerial_rocks_02` | 50 | 0.559 | 0.817 | 0.783 |
| 9 | `white_stucco` | 1.9981 | 0.347 | 0.881 | 0.983 |
| 10 | `brick_wall_005` | 1.44 | 0.431 | 0.794 | 0.887 |
| 11 | `denim_fabric` | 0.1 | 0.354 | 0.808 | 0.597 |
| 12 | `fabric_leather_01` | 0.4 | 0.316 | 0.645 | 0.375 |

The original normal maps use OpenGL +Y. With image rows stored top down, +X points along increasing columns and +Y points toward decreasing rows. Align the bitangent with that direction. If the bitangent points down the image, negate the decoded Y once. Rebuild the upper hemisphere with the following code.

```glsl
vec2 xy = detail.rg * 2.0 - 1.0;
float z = sqrt(max(1e-5, 1.0 - dot(xy, xy)));
vec3 tangentNormal = normalize(vec3(xy * normalStrength, z));
```

The mean measurements refer to prepared source maps. For a painted surface, divide the linear albedo by the layer's linear mean before applying the intended paint colour. For untreated surfaces retain the original diffuse colour. Blend ambient occlusion into indirect light only. The leather and denim scans already have strong occlusion. Wet sand needs a separate wetness response because its dry reference roughness is high.

For subtle parallax, centre the height on `mean.height`. The field `mean.estimatedReliefMeters` comes from fitting the tangent slopes to height derivatives. It gives an approximate full 0–1 vertical range, with considerable uncertainty on aerial material. It is not a surveyed elevation. Limit screen-space displacement at grazing angles and fade it near distant mip levels.
