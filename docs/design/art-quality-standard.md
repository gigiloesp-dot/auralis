# Auralis visual quality standard

For every new or revised character, item, NPC, enemy, tree, rock, bridge, prop and interface visual, use the highest useful source detail the game can display. Approve visual quality in the game, not solely from an isolated concept, a portrait or a zoomed-in source sheet.

- Keep editable/native-resolution art; export from it, not from already reduced sprites. Enlarging a small source or adding a sharpening pass does not replace missing detail.
- Review faces, hair, cloth, metal, seams and outlines in the world and in Character. Check stance, movement and attack in eight directions, especially layer boundaries. Item icons, inventory, shop, and equipped art must remain recognizable as the same item.
- Check every affected region, including snow, trees, rocks, bridges and environmental motifs. Test alongside nearby NPC/monster silhouettes and touch controls. Test normal zoom, pinch zoom and small Android landscape layouts.
- Keep raster pixels separate from game coordinates. High-density drawing must not change hit positions, camera framing, world collision, map/quest markers or UI placement.
- Measure frame-time and memory impact before accepting richer sprites or shaders. Reuse atlases and cached layers; don't rebuild artwork during movement, turns or attacks. For weak devices, protect stable combat inputs and streaming. Emulation is not physical-phone signoff.
- If an asset fails, record the affected class/region/variants and whether the limiting factor is render quality, low-resolution source, or art alignment. Don't mark whole categories 'HD' based on a general rendering improvement.

## v150 technical pass
The game requests up to 2× native backing resolution on dense mobile displays within a fixed pixel budget, and caps low-memory devices to 1.5×. Camera framing and target/input conversion remain expressed in the same gameplay coordinates. Older sub-200-pixel animation sources are still an art-production limit; this pass does not claim that those sheets were redrawn. In NPC dialogs, old coordinate dumps (NPC position, redundant town and portal tables) are omitted; useful actions and actual dialogue remain available.

The asset audit covered all six classes with equipped previews and their tier catalogs; 55 named NPCs across four regions; 5,144 outdoor monster and boss placements; 1,344 normal-dungeon placements across three difficulties; 1,002 catacomb placements across 15 floors; plus 42 Arena trials. IDs and directional atlas metadata were checked for those encounter groups; this is not a claim that every pose was reviewed on a handset. Four procedural world prop families (snow cliffs, ice, ruined lintels and carved ruins) have higher-resolution textures, and bridges use richer deck/stone detail without changing their walkable geometry.
