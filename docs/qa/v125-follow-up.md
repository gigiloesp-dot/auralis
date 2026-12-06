# Auralis: v125 follow-up

Baseline: `a1aba474b25ba72e2f7a501d1b34bdc952a4356b`, master-test v125. Public game files and player saves were not changed while the owner tested equipment.

## AUR-020 / AUR-205

The route check sampled 117,894 points on the four maps, at up to 8 units apart: road/trail centre lines, camp approaches, bridge centres, dungeon doors and camp centres. All 341 camps had a linked approach and no tested point was blocked. All 3,689 inspected building/fortification contact shapes are polygonal. Of 11,576 rock/cliff contacts, 69 conservative fallback circles remain (Forest 9, North 37, Ancient 12, Desert 11); these were not widened or removed.

Chromium landscape (simulated touch, prepared start, monster AI isolated) verified movement in both directions along one populated-map trail per region: Forest spot-041, North spot-045, Ancient spot-048, Desert spot-047. No blocked-ground frame was observed. This does not certify every visual junction or Android hardware. Run `node scripts/audit-world-routes.mjs /tmp/auralis-route-audit.json` to repeat the geometry audit.

## AUR-117

The quest model and save checks use the actual game modules. The original task-10 fixture now recognizes the four approved transfers of offers to vendors, still requiring original quest IDs, return NPCs, prerequisites and rewards. The new save regression tested 1,240 equipment/class/rarity combinations across all six classes without altering a second save or a completed unclaimed quest. It also checked all 306 class/dungeon/difficulty combinations for entering, saving and reloading inside, completing, refusing duplicate reward and returning outside.

In the public v125 landscape browser, the Russian introduction to the Desert waystone was accepted, completed by talking to the teleporter, reloaded and claimed through the giver; the tracker and reward persisted and the same reward could not be claimed twice. Representative starter quests and the Buried Cistern were also exercised. These targeted checks do not replace playing all quests and dungeons end-to-end on a physical Android device.

## Terrain streaming

Runtime profiling separated synchronous chunk preparation from overall frame time. At each viewport move, v125 could build an entire incoming strip before the next frame. The scheduler now builds the nearest speculative chunk first and at most one speculative chunk per update; it builds required chunks near the camera immediately, and the loading screen still waits for the full initial viewport and prefetch ring. Obsolete queued work is discarded on camera changes. Terrain, roads, saved positions and map content are unchanged.
