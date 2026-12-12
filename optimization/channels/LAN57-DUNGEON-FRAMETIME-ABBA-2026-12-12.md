# LAN57 dungeon frame time: ABBA and source attribution

This is diagnostic only. The identical asset-matched LAN57 copies and the same separate dungeon travel correction were used; A is baseline and B the early-atlas candidate. Chromium/SwiftShader with touch, 740×360 viewport. Real browser/server flow with a fresh synthetic account/profile for each run. Two visits to «Корни под старой мельницей» per run, cold atlas acquisition then repeated entrance, about 22 seconds observed after each reveal. Order A1, B1 (both with native Chrome trace) then B2, A2 (neither with native trace). All eight first visible frames showed 9 monsters and 0 placeholders. No uncaught page errors or actor asset 404 on this fixture. No Windows, physical Android, production service or real data used.

Settled starts 2.5 seconds after reveal. Mean FPS is 1000 divided by mean rAF interval. The 1% and 0.1% lows use the arithmetic mean of the slowest ceil(1%) or ceil(0.1%) durations, then convert to FPS; p99 uses nearest-rank interval. rAF is not a GPU completion timer.

| Settled | Intervals | Mean FPS | 1% low FPS | 0.1% low FPS | p99 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| A1 baseline, trace | 1854 | 47.48 | 16.75 | 10.91 | 50.1 |
| B1 preload, trace | 1793 | 45.92 | 17.12 | 12.00 | 50.1 |
| B2 preload, no native trace | 1706 | 43.75 | 16.86 | 13.33 | 50.1 |
| A2 baseline, no native trace | 1809 | 46.37 | 15.40 | 10.01 | 50.1 |
| A pooled | 3663 | 46.92 | 15.96 | 10.44 | 50.1 |
| B pooled | 3499 | 44.83 | 16.92 | 12.63 | 50.1 |

The pooled numbers are descriptive, not a basis for a significance claim; preference is the like-for-like no-native-trace pair. The candidate had lower mean in these short runs but did not worsen p99 or lows. The first 500 ms after reveal yielded just 54–62 frame intervals per run (53.99→60.00 mean FPS in the untraced pair); tails in that window are not stable estimates.

## What blocked frames

- Cold monster WebP responses took 5–31 ms each over loopback, and repeated WebP responses 1–7 ms with zero transferred bytes. Native candidate `Image.decode()` was never invoked within these dungeon transitions; the early count remained one from the preceding map. Do not equate HTTP cache with avoiding image decode or WebGL registration.
- Initial world setup: long covered frames repeatedly include substantial synchronous work in `WorldRuntime.load` / `ChunkWorld.update` (up to 122 ms inside one baseline loading gap, 140 ms in traced B). These nested timings are not additive.
- A1 browser trace aligned to performance marks: a roughly 100 ms covered gap included 52 ms main-thread WebP Decode Image nested in atlas registration before receiving the dungeon WebPs. A warm covered gap included 63 ms of main-thread WebP Decode Image in an 83 ms atlas registration near cached spider/bear replies. Native events only report WebP format, not a URL; do not identify the files from overlap alone. Other covered gaps included 60–71 ms `RasterImplementation::ReadbackImagePixels` or GPU command wait. These indicate separate synchronous rendering/texture costs during handoff, not network latency.
- Among the worst sampled A1 settled gaps, V8 GC/decode did not block the main thread. A 67 ms interval had 61 ms overlapping GPU-process work, and an 83 ms interval had 80 ms, including `GPUTask` / `GLContextEGL::MakeCurrent` in SwiftShader. Other slow frames did not have these matches. On several, `MonsterSystem.update` was below 1 ms. Overlap is not a measurement of causally attributable CPU time; GC is not ruled out for all other frames or devices.

No enlargement of radius, disabling graphics, or production update was made. Do not claim stable 60 FPS or identify a single hardware-level cause from software-rendered Chromium. The benchmark fixture is [here](dungeon-frametime.test.tail). Combine it with the existing dungeon browser fixture prefix (before `test('trace readiness`) and run sequentially as in the [lifecycle report](LAN57-ATLAS-LIFECYCLE-AB-2026-12-12.md). `AURALIS_FRAME_JSON` is the output path. For native traces also set `AURALIS_CHROMIUM_TRACE=1` and `AURALIS_NATIVE_TRACE`. Raw traces and large logs intentionally not committed.


## Narrow renderer and texture-key probe

A separate candidate-only two-visit fixture instrumented Phaser's renderer, Graphics wall submission, CanvasTexture registration, and construction of chunks. It did not enter the A/B tables. Both visits again had nine original monster sprites at first reveal.

- Outgoing Forest world: inactive-source relaunch is not inferred. In the entry window four or more source-map 512×512 terrain canvases such as `chunk-forest-2-2-18` took 61–145 ms to register. The Phaser CanvasTexture constructor's synchronous `getImageData` accounted for 60.6–144.4 ms. Marker preceded Playwright's click command (and thus can include a wait for a stable target before event dispatch); this is not proof that outgoing chunk work continues after the loading cover is active.
- Destination dungeon: per-chunk full construction reached 39–44 ms, individual observed canvas registrations around 1 ms, and texture-source update/upload up to 22 ms. Those operations and the source-map canvas readback are distinct.
- Both before- and after-travel registrations can be slow. Identified source registrations: Forest, River and Ancient resident NPC art took 43–97 ms. Identified dungeon atlases: spider 75.2 ms cold / 55.4 ms warm; bear 42.8 / 46.4 ms; skeleton 38.8 ms cold. Each was 1536×1024. These are elapsed synchronous Phaser registration measurements, not isolated pure decoder time. They identify assets in this separate run but cannot be mapped one-for-one to the unnamed A1 trace decode events.
- Settled rendering CPU work: walls alone median 1.4–1.7 ms/frame, p95 5.8–6.0; complete renderer median 1.8–2.1 ms, p95 6.2–6.8. The wall calls are nested inside complete renderer time. In the longest sampled settled gaps (~83 ms), renderer submission occupied 2.2–3.9 ms and monster update <0.5 ms, so neither is a sufficient explanation for those specific frame gaps. These are timings of submission, not GPU completion.

No frame delay was masked with a timer or lower graphics. No new optimization was accepted on this evidence alone.
