# TITAN character data

## Generic anatomical source

The character study uses the MakeHuman hm08 mesh and numeric morph data distributed with [MPFB](https://github.com/makehumancommunity/mpfb2/tree/232321450cb8f1090efb30dd70465c6749dc94d6/src/mpfb/data), revision 232321450cb8f1090efb30dd70465c6749dc94d6. The [project licence, section C](https://github.com/makehumancommunity/mpfb2/blob/232321450cb8f1090efb30dd70465c6749dc94d6/LICENSE.md#c-the-license-for-the-bundled-assets) specifically lists the base mesh, targets, modifiers and expressions under [CC0 1.0 Universal](https://github.com/makehumancommunity/mpfb2/blob/232321450cb8f1090efb30dd70465c6749dc94d6/LICENSE.ASSETS.md). The [base mesh header](https://github.com/makehumancommunity/mpfb2/blob/232321450cb8f1090efb30dd70465c6749dc94d6/src/mpfb/data/3dobjs/base.obj) records the release in September 2020 by Data Collection AB, Joel Palmius and Jonas Hauquier.

TITAN uses graphical data only. The MakeHuman and MPFB software and add-ons are not distributed or required. The character compiler checks each MPFB file against its published Git object ID before using it. It selects only the cranial and upper neck faces, fits the joint axes to the game, sculpts a different combination of measures and asymmetry for each character, subdivides and repacks the mesh and derives six expression shapes.

## Skin pigment references

The official [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) identify makehuman_system as author and CC0 as the licence of each of the following eight entries from the [CC0 archive](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip).

| Asset | File within the asset directory | SHA-256 |
| --- | --- | --- |
| old_caucasian_male | old_lightskinned_male_diffuse.png | dfb2310ed3e0ad024ea7a3ad321215e2e9e2994cca64043d9f3d07c6543ec847 |
| old_african_male | old_darkskinned_male_diffuse.png | 4bcc74baf88f28a0ac4887f22d3cf395bbcb60810121697dafbf0bf3293d0e72 |
| young_caucasian_male | young_lightskinned_male_diffuse.png | 862a26e335e958b70534cb5f0d7c47ef30ab148a56c42b3e9da969cf76f12963 |
| young_african_male | young_darkskinned_male_diffuse.png | e3f0dbb634e4c68561338f0087f7a122444e84ec56df102212f1222aa12e4d50 |
| old_caucasian_female | old_lightskinned_female_diffuse.png | 00c45246c145562b917371e92de44a1fe394bc5f4bd91418addf24b6adff5e9d |
| old_african_female | old_darkskinned_female_diffuse.png | 816103ffe714803ca577e39eeceaadb9e9c67595dc12ee6df0b602d9cf59d158 |
| young_caucasian_female | young_lightskinned_female_diffuse.png | b2a6ac8cd4f9febdb447368e29c76cd68410bb66e46d9dcfa2d5f75126eea8fc |
| young_african_female | young_darkskinned_female_diffuse.png | 96aa4a96b247fc90d371587bb88e6ae3bfc77e83f5126f17e6bbb713aa200470 |

Only head and neck UV samples are used as pigment inputs in a custom rasterizer. The resulting face atlases combine pigments and procedural skin variation with a new height field, aged folds, roughness, transmission and short-range occlusion integrated from 56 viewing directions. Neither the original textures nor the source meshes are loaded directly by Chrome.

## Original character work

The identities, geometry compiler, rig retargeting, shader design, texture baker, grooming, bespoke frames and lenses, Bézier bob, earrings, procedural dentition, eyeballs, iris patterns and motion controls were developed for TITAN. No character is modelled on a named person or taken from another game.
