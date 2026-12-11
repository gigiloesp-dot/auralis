# Wind potion diagnostic: LAN57

Desktop Chromium 740×360 at DPR 1.5 using software WebGL. Exact client fixture; scripted pure movement near the forest starter camp, 24 moving wolves or none, no loot, no combat, no network delay. 0.8 s warmup, 2.8 s sampling each; forward/reverse order. The first cold clean run is reported but is not a like-for-like comparison. One missing irrelevant mailbox asset in the fixture.

| Stage | Travel | Visible wolves | FPS | Frame p95 ms | World update p95 ms |
|---|---:|---:|---:|---:|---:|
| run:clean | 347.06 | 0 | 35.21 | 32.1 | 5 |
| wind:clean | 875.43 | 0 | 26.57 | 64.3 | 0.4 |
| wind:moving | 827.81 | 24 | 23.72 | 85.9 | 0.4 |
| run:moving | 626.6 | 24 | 25.25 | 77.4 | 0.4 |
| run:moving | 606.74 | 24 | 24.23 | 62.4 | 0.4 |
| wind:moving | 816.9 | 24 | 23.11 | 77.1 | 0.4 |
| wind:clean | 868.33 | 0 | 25.8 | 57 | 0.5 |
| run:clean | 624.79 | 0 | 26.49 | 55.6 | 0.4 |

Comparable clean windows: 25.8–26.57 FPS under wind vs 26.49 without. At the same wolf count: 23.11–23.72 with wind vs 24.23–25.25 without, with considerable frame-time noise. The effect made the same hero travel about 1.4× farther in the clean comparison. Measured world-update p95 on warmed stages remained 0.4–0.5 ms. This reproduces a wolf-area cost without loot, but does not establish a potion-specific root cause or rule out cold chunk boundaries, server jitter or device thermals. No change to wolf stats, counts, rendering, potion, or production. Keep open; next compare actual cold chunk crossings and a physical mobile run using longer identical routes.
