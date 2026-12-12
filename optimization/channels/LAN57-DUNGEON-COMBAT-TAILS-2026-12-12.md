# LAN57 post-terrain: settled dungeon renderer and real combat

Isolated sanitized LAN57 Windows Smoke package plus matching installed-source overlay. Both runs included the travel waiting fix, early nearby monster atlases, and confirmed terrain patch `de4b1bd5bab9dc5ad1b83d01b9f5ae23375e187b`. Asset restoration and limits as in the [earlier lifecycle report](LAN57-ATLAS-LIFECYCLE-AB-2026-12-12.md). Chromium SwiftShader (software WebGL), mobile 740×360 with touch. Fresh browser profile and synthetic archer each run. Real login, channel selection, first dungeon difficulty, normal world update, player movement validated by server, basic attack key and skill HUD button. The fixture chose the nearest authoritative live monster through the standard target selection routine; it did not bypass movement validation or inject damage. 17 accepted normal attacks and 2 accepted skills per run; 22 reported hit events per run. No uncaught page errors.

Settled entrance was observed for 15 seconds after the map was ready. The archer moved from the entrance through the first passages using normal movement input, then engaged for 15 seconds. The ray from the entrance and target coordinates were equivalent across runs, but activity and monster movement were naturally variable. First run had a native trace; second repeated with lightweight hooks only. No settings, population, effects or art were removed, overwritten or disabled. This compares real gameplay phases with different scenes/density, not an experiment that isolates combat effects by itself.

Mean FPS is inverse mean interval; 1% and 0.1% lows use inverse mean of the slowest ceil(n × fraction) intervals. p99 is nearest rank. `POST_RENDER` is Phaser's completion of submission, not display presentation or GPU completion. Each pooled phase has only two raw intervals in the 0.1% calculation.

| Settled phase, pooled | Interval count | Mean FPS | 1% low | 0.1% low | p99 interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Entrance, browser rAF | 1,341 | 44.78 | 17.49 | 13.34 | 50.0 ms |
| First rooms in combat, browser rAF | 1,235 | 39.48 | 14.18 | 11.99 | 66.6 ms |
| Entrance, Phaser POST_RENDER | 1,341 | 44.80 | 16.28 | 13.34 | 51.8 ms |
| First rooms in combat, Phaser POST_RENDER | 1,235 | 39.50 | 13.64 | 11.09 | 63.4 ms |

Run-by-run rAF p99 entrance was 50.0 / 50.0 ms, combat 50.1 / 66.6 ms. Phaser submission cadence p99 was 51.6 / 54.4 ms entrance and 59.3 / 68.5 ms combat. Within combat, intervals tagged active hero swing/cast had rAF p99 50.0 / 50.1 ms; other combat intervals 50.1 / 66.7 ms. The tags don't imply absence of monster effects or projectiles in either group. Sustained effects and every class/boss skill were not tested.

## What the long intervals contain

- Geometry and population change during movement: 10 resident monsters at entrance; 10–18 in the first rooms, with median WebGL draw calls 2→3 and submitted triangles 8,610→16,074–16,209. More geometry is consistent with the lower mean in the rooms, but it does not isolate a cause attributable to skills or monster animation.
- In the sampled fight intervals above 50 ms, the monster client update took at most 1.0 ms, hero rig update at most 0.2 ms, and hit label generation at most 0.6 ms; instrumented total renderer CPU submission reached 10.2 ms. Wall submission is included in that renderer total and reached 8.7 ms in those samples. Ordinary wall submission is a real cost, but none of these individually explains a 50–83 ms interval.
- Aligned native trace C1: the longest 66.6–66.7 ms intervals contained ~63–66 ms overlapping GPU-process `GPUTask` and `GLContextEGL::MakeCurrent` spans in software SwiftShader. Main-thread image decoder was effectively absent on those tails. Most of the sampled long intervals had little or no V8 GC; one ~50 ms combat interval overlapped ~20 ms of main-thread GC-labeled marker time alongside ~43 ms GPU-process spans. These are simultaneous events, not additive and not proof of causation on a physical Android GPU.
- No new effects/rendering change was accepted. Removing an effect, reducing visibility or replacing geometry without proving exact visual equivalence would not address the demonstrated software-backend limitation. The evidence supports physical Android profiling with CPU vs GPU timing, and a separately tested pixel-identical optimization if a recurring hardware-side render bottleneck is found.

## Re-run

The [synthetic combat browser probe](dungeon-combat-tail.test.tail) is concatenated after the real dungeon test's common prefix (everything before `test('trace readiness`). Place in `server/dungeon-combat-tail.test.mjs` of the isolated package. Use `PLAYWRIGHT_MODULE`, `CHROMIUM_BIN`, and `AURALIS_FRAME_JSON`. For one bounded trace use `AURALIS_GPU_TRACE=1` and `AURALIS_NATIVE_TRACE`. Measurement windows above used `AURALIS_COMBAT_WINDOW_MS=15000`. Raw traces/browser profiles are not committed. Live server and saves were not touched.
