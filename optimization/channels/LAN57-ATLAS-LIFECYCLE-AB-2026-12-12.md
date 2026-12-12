# LAN57: repeated atlas lifecycle and runtime art A/B

Isolated QA; no game code change or production update. LAN57 Windows Smoke package (682319d8…52d9d) plus installed LAN57 source overlay (654e6671…e853). Both builds include the same dungeon travel fix. The only JavaScript differences were the existing early-atlas patch's four files. The asset trees were identical; thirteen missing image/atlas pairs were restored after byte comparisons between two existing project copies, not verified against the live Windows disk.

One sequential A/B, clean Chromium SwiftShader viewport 740×360 with touch. A synthetic account used real login, character and channel menus, first dungeon difficulty, normal dungeon return handler, and 10-second channel countdown. Three full rounds on CH-1, CH-2, CH-3, ending at CH-1: nine real transitions each, six transfer API successes each, no uncaught page errors, no actor image/JSON 404. Five candidate atlas unit tests passed separately.

| Metric | Baseline | Early preload |
| --- | ---: | ---: |
| Scene atlas entries / estimated decoded atlas RGBA after a switch | 5 / 30 MiB | 5 / 30 MiB |
| Same metrics inside the dungeon | 8 / 48 MiB | 8 / 48 MiB |
| Largest settled idle atlas budget used | 24 MiB / 4 | 24 MiB / 4 |
| Pending atlas loads after all settled samples | 0 | 0 |
| Loader complete listener count through loops | 2 | 2 |
| Phaser texture keys after each switch | 137 | 137 |
| Phaser texture keys inside each dungeon / after return | 91 / 140 | 91 / 140 |
| Post-collection V8 heap first scene → final same-channel scene | 34.71 → 37.01 MiB | 34.29 → 38.71 MiB |
| Median FPS of 3 short settled dungeon windows | 46.50 | 47.50 |
| Same, dungeon exit | 55.54 | 55.61 |
| Same, after channel switch | 54.55 | 54.55 |
| Median p95 frame interval, 3 dungeon windows | 34 ms | 50 ms |
| p95 frame interval, initial settled scene | 33 ms | 67 ms |

Every first visible dungeon frame had all 9 sprites and no placeholders in both builds without induced network delay. The candidate recorded one early atlas registration on each channel scene; the baseline recorded none. Eight visible/retained source atlases checked in the first dungeon had exactly matching decoded RGBA SHA-256, frame counts (32 each), and dimensions (1536×1024), including the early forest mini-boss atlas and spider/bear/skeleton. This is pixel equivalence of the source art as rendered into canvas, not identical whole-screen screenshots or physical GPU allocations. Decode-byte counts estimate RGBA and exclude browser/GPU overhead.

No accumulating atlas entries, texture keys, completion listeners, or pending loads in these three repeated cycles. Post-GC JS heap did increase in both builds; the small sample cannot establish or exclude a general JS leak. Settled median FPS did not deteriorate here, but p95 intervals were worse in the single candidate series; repeat A/B with longer windows and a physical Android before declaring frametime stable. Network-authoritative public-map repetition, GPU memory and Android remain open; the separate [four-map delayed-atlas test](LAN57-MONSTER-ATLAS-FOUR-REGIONS-2026-12-12.md) covers independent entries and the targeted delay previously reproduced.

## Re-run on sanitized cloud copies only

Apply `LAN57-travel-wait-for-current-presence.patch` to both trees and `LAN57-monster-atlas-early-decode.patch` to candidate only; match assets in both. The [test tail](monster-atlas-lifecycle.test.tail) uses the already-published dungeon fixture bootstrap. Concatenate the beginning of `dungeon-entry-texture-probe.test.mjs` (everything before the `test('trace readiness` line) and the tail into `server/monster-atlas-lifecycle.test.mjs` in each copy. Run sequentially with `PLAYWRIGHT_MODULE=/absolute/path/index.mjs CHROMIUM_BIN=/absolute/path/chromium node --test server/monster-atlas-lifecycle.test.mjs`. Leave `TMPDIR` unset or match parent and child temp configuration to pass the built-in loopback/isolated-store guard. The synthetic user and profile are removed afterward.


## Follow-up: same-scene public map replay

Two loops North → Ancient → Desert → Forest on each build (eight transitions), using the real `WorldScene.withWorldLoading` and `WorldRuntime.load` in Chromium. This subtest boots the renderer offline through browser routing and makes only the synthetic local hero survive combat to prevent automatic respawn from replacing a measured scene. It covers the actual client handoff, not travel validation on the server. The online dungeon/channel runs above exercise the real server.

The selected authored atlases served 26–44 visible monsters per transition, and none of these monsters showed fallback art on the first visible frame. Same scene throughout, no uncaught page errors or stuck requests. The cache stayed within 30 MiB idle, at most seven settled records, two loader listeners. Both builds had 23 load starts (including non-target atlases); the candidate additionally reported eight early registrations. Final forest pass after forced collection: 39.4 MiB baseline vs 39.2 MiB candidate (JS, not GPU memory).

| Phase | Median of eight per-transition p95 frame intervals: base → candidate |
| --- | ---: |
| Loading cover active | 433.5 → 350 ms |
| First 500 ms after reveal | 250 → 200 ms |
| Settled | 67 → 66.5 ms |

This was one short sequential software-rendered A/B; not evidence of a stable speedup or a physical Android FPS result. Both variants had their longest intervals around scene handoff. Separately, a Node-only warmup probe measured 2,326–2,603 descriptor records per map, median 0.35–1.21 ms and p95 1.35–4.22 ms. The duplicate preview enumeration is a possible small allocation optimization, not an explanation for the observed hundreds-of-milliseconds intervals. No speculative descriptor change shipped.

To repeat, use [map loop tail](monster-atlas-map-loop.test.tail) instead of the earlier test tail, leaving the same harness prefix and synthetic-only boot. 
