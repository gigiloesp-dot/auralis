# LAN57 wall frustum qualification (candidate only)

The earlier [opt-in lab](LAN57-DUNGEON-WALL-FRUSTUM-LAB-2026-12-12.md) measured less redundant geometry at one entrance. This checkpoint verifies the guarded [default-inside-WebGL candidate](LAN57-dungeon-wall-frustum-webgl-candidate.patch) against the same sanitized LAN57 installed-source overlay and the verified travel/atlas/terrain/190e3f texture changes. It is not a production deployment. Android remains the next acceptance gate; include this only in the independently labeled wall-cull variant.

## Qualification matrix

Real installed Phaser 3.90.0, Chromium/SwiftShader, actual authored walls in every layout. Each case uses the same scene with and without culling, samples six positions through a stepped camera path, and changes zoom, rotation and viewport inset. Compare all backing RGBA bytes via SHA-256 inside the WebGL arm. Canvas arm checks actual render lists and confirms the candidate did not wrap any Canvas Graphics. It does not claim pixel-verified Canvas culling: the candidate intentionally never enables it.

| Scope | Layouts | Exact WebGL comparisons | Canvas no-hook checks |
| --- | ---: | ---: | ---: |
| 17 ordinary dungeons, all three difficulties | 51 | 306 | 306 |
| Viper Keep / Gala Sanctum, all difficulties | 6 | 36 | 36 |
| Three catacombs, all five floors each | 15 | 90 | 90 |
| Four public regions | 4 | 24 | 24 |
| Two siege layouts | 2 | 12 | 12 |
| Circle of Trials | 1 | 6 | 6 |
| Caravan gorge/road | 2 | 12 | 12 |
| Hunt for Seals, three brackets and both arena phases | 6 | 36 | 36 |
| **Total** | **87** | **522** | **522** |

All 522 WebGL pairs matched exactly; every one of the 72 eligible layouts had actual offscreen submissions removed, and no excluded case changed its render list. Some excluded cases are branch guards rather than complete outdoor/event art rendering: e.g. Hunt uses its own unchanged ChunkWorld painter, so no standard wall object was instantiated; the caravan wall path had 50 and 92 authored objects without cull. This is not a claim that every event or layout had a full online playthrough. Canvas had no installed culling hooks. An initial Canvas pair mismatch also reproduced with culling bypassed in both arms (same 11 objects); no pixel-equivalence claim based on that unstable Canvas snapshot procedure.

## Unchanged gameplay and actual client

Source diff is only `game/js/world/render/DungeonStoneArt.js` and the new `DungeonWallGraphicBounds.js`. Server, textures/assets, world loading logic, collision geometry, creature definitions and actions are byte-identical to the test baseline. Static wall metadata is only used by rendering, not by gameserver/physics. The candidate does not change object membership, visible flags, base art, view distance, or depth ordering; it can only decline a known offscreen drawing per camera. It explicitly fails open for Canvas, events, masks, shake, post pipelines, non-ordinary transforms/blend, unknown/invalid authoring bounds, edge cases and changed path command-buffer identity/length. The original drawing methods remain authoritative. Sixteen deterministic geometry/guard checks passed; same-length in-place graphics edits are not supported by this static-only path and would require invalidation.

Actual LAN57 browser/server entry and return succeeded through the normal login/channel/dungeon flow. The camera submitted 6 of 7 resident wall layers at the entrance. Three known passable points and three blocked points returned the expected client geometry classifications. The synthetic user traveled the authored corridor and bend into the first room, server confirmed four ordinary attacks and one skill, then the user walked back to the real exit and returned to the Forest. The return still rejected an attempt out of range; the smoke was rerun with a normal approach. The renderer matrix, this end-to-end entry/return, and the earlier fixed-camera A/B are different tests. No fresh FPS or physical Android GPU result, no production or player-data change, no altered gameplay.

## Re-run or revert

The candidate patch is distinct from the original lab patch; do not apply both. Apply after the separately verified terrain and 190e3f texture work. Run the standalone `server/dungeon-wall-frustum-qualification.test.mjs` included in the patch with `PLAYWRIGHT_MODULE` and `CHROMIUM_BIN`. For online runtime smoke concatenate the common dungeon fixture prefix with [this test tail](dungeon-wall-default-runtime-smoke.test.tail); set the same variables, `AURALIS_FRAME_JSON`, and `AURALIS_COMBAT_WINDOW_MS=4000`. Disable simply by reversing the two runtime files / patch on the isolated copy. Raw screenshots, browser logs and source archives are not in Git.
