# LAN57: dungeon texture registration and remaining long frames (2026-12-12)

Isolated LAN57 only. No production service, saves, assets, dimensions, visibility, actor density or combat logic were changed. Evidence for the separate real combat and Chromium GPU trace is in [LAN57-DUNGEON-COMBAT-TAILS-2026-12-12.md](LAN57-DUNGEON-COMBAT-TAILS-2026-12-12.md). The earlier outgoing ground and floor clipping fix is a prerequisite, not credited again here.

## Confirmed construction waste

For the immutable source art in `bakeDungeonInterior`, Phaser 3.90.0 previously allocated a pooled canvas, registered and uploaded its blank pixels, synchronously read the canvas in `CanvasTexture`, painted, then uploaded a second time via `refresh`. The candidate uses the same pooled canvas dimensions and the same drawing commands before one `addImage` registration. Pinned Phaser's ordinary Texture owns and releases the canvas through its TextureSource. Older versions retain the previous path. Unsupported dungeon content and existing keys are rejected without publishing an extra texture. Projected relief destination canvases are unaffected and still incur their own paint and registration.

The direct test alternates which implementation is invoked first for each tile; it renders real game dungeon data in both WebGL (SwiftShader) and Canvas with Phaser 3.90.0. It compares every source pixel, screenshots after real Phaser transforms for four samples per renderer, and verifies both texture removal and non-replacement of an existing key. This test is intentionally scoped to the textures; it is not an end-to-end FPS number.

| Renderer | Sample pairs | Median bake, ms | p95 bake, ms | Registration readbacks | WebGL uploads |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGL | 99 | 6.3 → 4.4 | 14.8 → 13.5 | 99 → 0 | 198 → 99 |
| Canvas | 99 | 2.4 → 2.3 | 5.4 → 5.6 | 99 → 0 | n/a |

Per renderer: 79,359,744 bytes of baked RGBA compared exactly, four transformed screenshots byte-identical, and successful removal of all test texture keys. The new path uses the original CanvasPool so unload/reuse is preserved; no sprite cache policy changed.

## Browser + real isolated server: C/D/D/C

Four independent Chromium sessions (740 × 360, software WebGL), each with a cold and a returning entry through the real dungeon UI and the same closed walking circuit. Movement uses the existing controls axis and the existing world/presence simulation, not character teleports. The outgoing route follows the first corridor from (170, 300) to within 15 world units of (690, 300), then returns to the exit. Thirty-six synchronous near-chunk loads per build at entry. Nine correct visible monster sprites and zero placeholders at every reveal (8/8), with no missing atlas HTTP responses or page exceptions in the counted sessions. One preliminary baseline session was discarded due to a missing asset in the sanitized lab archive; both compared builds use the identical forestRaider pair, byte-checked against two retained Auralis project copies. This is not a claim about a new byte census on the live server.

| Window | Build | Intervals | Mean FPS | 1% low | 0.1% low | p99, ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Settled at entrance | C | 1083 | 45.28 | 13.20 | 10.00 | 66.6 |
| Settled at entrance | D | 1109 | 46.34 | 16.73 | 13.33 | 50.1 |
| Move out and back | C | 817 | 45.35 | 14.99 | 10.00 | 50.1 |
| Move out and back | D | 818 | 45.83 | 19.25 | 14.99 | 50.1 |

Percentiles use rAF intervals, pooled only within each equally rehearsed window. The low metrics are inverse means of the longest 1% and 0.1% intervals. The 0.1% metric here depends on only one or two intervals. These are brief cloud runs, not evidence of more FPS everywhere or fewer long frames on Android: moving p99 is unchanged, and 49.9+ ms moving intervals were 44 vs 45. The entrance p99 improved in the pooled sample, but stationary code after warm-up generally builds no chunk and the samples cannot attribute the improvement to the texture patch. Cold entry wall time was mixed rather than better (C 2.15–2.47 s, D 2.57–2.75 s); returning entry C 0.80–0.82 s, D 0.62–0.82 s. Do not deploy based on these timings alone.

Chunk construction does take meaningful CPU in isolated bursts: max synchronous build was 43.0 → 36.9 ms and max `ChunkWorld.update` on entry 109.3 → 102.8 ms. Walking prefetch slices reached 28.2 → 23.9 ms despite the nominal 2.5 ms budget because an atomic bake/upload step cannot be preempted. Registration timings must not be added to callers' inclusive timings. Projected relief still creates/refreshes a destination texture. On the route, only three of 45 candidate intervals ≥49.9 ms overlapped a prefetch slice of ≥1 ms (diagnostic same-clock overlap, not causal); the stationary or moving long tail cannot be explained by that work alone.

The independent real combat run shows the same cloud limitation: frames at 50–66.6 ms occur outside swings/casts too, with main-thread actors ≤1 ms and bounded renderer submission. The longest captured spans repeatedly overlap long GPU-process work in software GL. More room geometry, actors, and effects covary, so no single one has been diagnosed as the mobile bottleneck. Retain the current graphic assets, population, visibility, and atlas policy. A focused experiment on avoiding provably invisible wall draw submissions is separate from this patch.

## Reproduce / reverse

1. Rehydrate sanitized exact LAN57 with identical art, apply the travel-presence and early-atlas patches, then the previous `LAN57-ground-texture-without-readback.patch`. Save an unmodified C copy. Apply `LAN57-dungeon-static-texture-registration.patch` only to D.
2. On D, copy C's `game/js/world/render/DungeonInteriorArt.js` alongside D's implementation as `DungeonInteriorArt-before-registration-lab.js`. Run `node server/qa-dungeon-texture-registration.mjs` from D with `PLAYWRIGHT_MODULE`, `CHROMIUM_BIN`, and the local Chromium runtime library path set.
3. In both builds generate `server/dungeon-texture-registration-ab.test.mjs` from the import/boot prefix of the existing `dungeon-entry-texture-probe.test.mjs` (everything before the first top-level `test(`), then append `dungeon-texture-registration-ab.test.tail`. With the same pinned Chromium, run each in order C1/D1/D2/C2 via `AURALIS_DUNGEON_WINDOW_MS=5500 AURALIS_FRAME_JSON=<result> node --test server/dungeon-texture-registration-ab.test.mjs`. Summarize with `python3 summarize-dungeon-texture-registration.py C1.json D1.json D2.json C2.json`. All files/accounts during the tests are isolated and synthetic. Store bulky local traces and transient logs outside Git.
4. Reverse only this change with `git apply -R LAN57-dungeon-static-texture-registration.patch`. The round trip restored the original source bytes (mixed line endings preserved) and removed the added test. Remove the QA-only baseline copy and generated fixture separately. No production update.
