# Radio Horizonte · FARO 69

This interactive scene runs on Unity 6.7.1f1 (Editor build 6000.7.1f1, Web Build Support). It is loaded on demand from the radio menu and during the story. The rest of TITAN uses the WebGPU or WebGL 2 renderer under `src/render`. The studio controls, sound, tape position and subtitle preferences are shared with a lighter fallback under `src/ui/deck.js`. No Unity sign-in is required to play.

## Files

* `Faro.cs` creates the recorder and moves its reels, needles and switches.
* `Resources/Studio.shader` supplies the material and lighting pass.
* `Plugins/Bridge.jslib` connects the scene to the controls in the browser.
* `Editor/StudioBuilder.cs` creates a fresh scene, checks the shader and builds the WebAssembly player.
* `public/models/horizonte.glb` is the same Blender model that appears outdoors. `scripts/studio.mjs` converts its vertices, indices and names to the Unity resource.
* `public/studio/runtime/build.json` describes the compressed runtime files and their SHA-256 digests. A normal web build reuses these files and needs no copy of the Editor.

## Rebuilding the Unity scene

Install a licensed Unity Editor with Web Build Support if you plan to recompile this optional component. Use an account with the appropriate Unity permissions on the build machine. Keep any credentials and Editor state outside the project. Set `UNITY_EDITOR` to the executable. From the project root on Linux, run the commands below.

```bash
node scripts/studio.mjs prepare
"$UNITY_EDITOR" -batchmode -nographics -quit -projectPath "$PWD/.cache/UnityStage" -buildTarget WebGL -executeMethod StudioBuilder.Build -logFile -
node scripts/studio.mjs publish
npm run build
```

The local `publish` command only writes files under `public/studio/runtime`. It never uploads to a hosting service. The staging project is generated in `.cache/UnityStage`. Edit the sources under `tools/studio` and run `prepare` again when making changes.

## Test

Point `CHROME` at Google Chrome for Testing. Run `node tests/studio.mjs` for both render paths and `node tests/studio-archive.mjs` for the story reels and English audio. Set `TITAN_PUBLIC` to a deployed site ending in a slash to run the first test online.

