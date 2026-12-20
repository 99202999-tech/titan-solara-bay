# TITAN · Blender workshop

These in-progress files are preserved with the development backup. They are outside the build. They do not change the public game or get downloaded by players.

| Folder | Saved here | Integration status |
| --- | --- | --- |
| FARO | Unity 6000.7.1f1 project for the working tape deck, including the scene and game data | The game uses the existing runtime. The editable build sources are in ../studio. |
| versions | Earlier editable Blender studies of costumes, cars, trees and buildings | Archived for comparison and recovery. |
| cast | Native Blender scenes, face geometry, skin maps, material maps and tools for seven additional characters | The Alba scene has the newer earrings. Its bundled game export still uses the previous version. Verify all seven faces in Chrome. |
| costumes | Ten editable outfits, fitting tools and compact game meshes | Compare against the live wardrobe before merging. The set includes updates for the three original speaking roles. |
| sedans | Cab, patrol car and saloon with a scene and a mesh for each, generators, tests and a patch | The live vehicle loader has changed. Review the patch in a separate checkout. |
| coast | Shoreline geometry, sand shader, generator, editable shoreline scene and a patch against an earlier build | Needs a pass on the beach near the pier and around story triggers. |
| beach | Beach furniture and rescue station generators, placement code and a preliminary beach mesh | The station and the interaction code still need work. |

The actor IDs are 5 Hal, 6 Isa, 7 Nico, 8 Teo, 10 Luz, 11 Alba and 14 Inés. Credit and licence details for the anatomical data appear in `cast/CREDITS.md`. Open the scenes with Blender 5.3.1. The folders are working material from separate project checkouts. Some scripts require a copy of the main source tree. Consult the folder notes before copying anything over a working game.

Use `sha256sum -c SHA256SUMS.txt` from this directory to check the contents of this snapshot.

