# LAN57 dungeon handoff: eliminate confirmed terrain work

Source: isolated LAN57, same private synthetic fixture and art parity as the [four-run A/B](LAN57-DUNGEON-FRAMETIME-ABBA-2026-12-12.md). No server install. This patch is client-only and does not change loading deadlines or monster atlas selection, animation, visibility or encounter counts.

## What was confirmed and changed

1. **Outgoing-map texture registration.** In the handoff window, the instrumentation showed `Texture.addCanvas` for outgoing Forest 512×512 terrain chunks spending up to 145.0 ms; as much as 144.4 ms was `CanvasTexture.getImageData`. The start marker precedes the Playwright click, so this is not proof that source chunk work happened *after* the loading cover drew. The readback itself is confirmed. Finished terrain pixels are not subsequently changed; only the full static ground branch `composeTerrainChunk` registers this image as a plain `Texture` via the pinned Phaser 3.90.0 path, avoiding the CPU copy. Other engine versions or a missing API retain `addCanvas`. This does not change how source pixels are painted or how lifecycle cleanup happens.
2. **Destination floor baking.** Some dungeon chunks never intersect the walkable rectangles. The painter formerly ran material/layout work inside an empty Canvas clip anyway. Skip just the work that would draw nothing. Preserve the void, outside edge treatment, projections and backdrops. Arena and Party Hunt special paths are not touched.
3. **Not changed:** monster textures, visual geometry, zoom/resolution, CPU frame limiter, damage and collisions. Slow atlas decode/register and GPU/scheduler spikes still exist. No claim that this explains all of the lower settled mean FPS.

Patch: [LAN57-ground-texture-without-readback.patch](LAN57-ground-texture-without-readback.patch) at de4b1bd5bab9dc5ad1b83d01b9f5ae23375e187b. Engine evidence: [CanvasTexture constructor](https://github.com/phaserjs/phaser/blob/v3.90.0/src/textures/CanvasTexture.js), [TextureSource canvas support](https://github.com/phaserjs/phaser/blob/v3.90.0/src/textures/TextureSource.js).

## Verified on isolated Chromium

- **Rendered pixels:** 256,000 pixels matched exactly in each of WebGL and Canvas, with transparency, rotation, scale and zoom. Original registration did one source readback; plain static texture did zero. Both texture keys were subsequently removed successfully.
- **Dungeon floor pixels:** 85 paired tiles across 17 standard dungeon layouts, including 34 with no playable floor, 62,556,880 bytes bit-identical. Counterbalanced per-tile CPU painting median for empty tiles 3.1 → 1.0 ms (p95 8.0 → 3.7 ms); this is Canvas painting time, not total frame time.
- **Integrated two-entry trace:** the singled-out Forest registration path changed from 11.4–145.0 ms `addCanvas` spans (10 calls) to 0.1–0.2 ms `addImage` spans (4 calls observed; elapsed windows and counts differ). No forced CanvasTexture readback for these four registrations. Both before and after the patch two real dungeon entries exposed 9 correctly painted monsters with no silhouettes; retained decoded actor atlas budget remained 48 MiB. Total click-to-visible time varied (cold 2.12 → 2.38 s; repeat 1.14 → 0.66 s): this does not establish a total loading-speed win.
- **Four-map graphics smoke after patch:** in a local same-scene renderer fixture, eight handoffs across all four maps completed, target actors painted on first visible frames; no pending atlas requests afterwards. This is separate from network travel, not a physical Android test.

Reproduce pixel checks from app root. Copy the original `game/js/world/render/DungeonInteriorArt.js` to adjacent `DungeonInteriorArt-before-lab.js` in the scratch copy *before* applying the patch. Set `PLAYWRIGHT_MODULE`, `CHROMIUM_BIN` and any necessary browser library path; run `node server/qa-static-canvas-pixels.mjs` and `node server/qa-dungeon-floor-pixels.mjs`. For integrated transition use the prior render-cost fixture, also wrapping `TextureManager.addImage`. Do not deploy the QA scripts or benchmark on the working laptop.

## Settled-frame confirmation

Same lightly instrumented fixture as the non-native-trace half of the cache ABBA, two actual entries per configuration. New column is a separate confirmation run, not another full ABBA. Report percentiles from raw rAF intervals; 0.1% low averages only two slowest intervals per column.

| Metric | Old cache | Early preload, no terrain fix | Early preload + terrain fix |
| --- | ---: | ---: | ---: |
| Settled intervals | 1,809 | 1,706 | 1,903 |
| Mean FPS | 46.37 | 43.75 | 48.80 |
| 1% low FPS | 15.40 | 16.86 | 17.13 |
| 0.1% low FPS | 10.01 | 13.33 | 12.00 |
| p99 frame interval | 50.1 ms | 50.1 ms | 50.0 ms |

Both entries after the fix again showed 9 of 9 correct monster sprites at first reveal; actor decoded atlas estimate 48 MiB. This confirms removal of a measured stall mechanism, not a repeatable overall FPS improvement or 60 FPS on Android. The worst remaining settled intervals require actual-device CPU/GPU data. Rollback re-applied and reversed the final patch, restoring both source files byte for byte. Production remains unchanged.
