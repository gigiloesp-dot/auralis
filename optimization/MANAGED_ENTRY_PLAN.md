# Auralis: readiness-driven entrance (not deployed)

Owner request 2026-12-11. Finish the current dispersed 100 baseline. This experiment is independent of future channel deployment, and it does not re-enable the previous in-HTTP FIFO. No production changes.

## Stage A — controlled input comparison

On the isolated single-channel server, keep 75 already playing and start 25 newcomers at t+15 s. Both halves must use the same maps, normally authenticated synthetic actors, content, warmed regions, client/CPU budget and actual authoritative simulation. Send first world requests all at once vs over 4500 ms; test both orders and quantify skipped/over-deadline actions, p95/p99 for residents and entrants, first/last true playable snapshot from the same demand timestamp, server-loop/phase tails and actual schedule spread, not just faster request durations. Auth already occurred; this is not a password-login test.

The local harness verifies real authenticated slot metadata, a successful normal world warmup for the destination and a usable world definition in its client runtime. It then measures first successful world snapshot separately from the input schedule. Node does not render the game, download/decode image assets or prove browser readiness; this benchmark tests admission **input shape**, not a working loading screen. The 4500 ms is a deliberately different demand schedule only in the experiment; it does not add a sleep in game code.

## Stage B — real loading screen after a useful A/B

Keep the player in a pre-world loading state. Prepare only the correct destination and authoritative spawn against the existing collision/instance rules; capture the current server version and visit. A successful response proves server preparation (including map/instance and initial bounded view), but must not publish the actor or start ordinary sync until the authenticated client's real map/renderer/input initialization and initial state application are confirmed. Confirm the same version/visit (reject expired, duplicate incorrectly, stale or mismatched confirmations); discard on disconnect or transition. If no capacity is contended and both sides are ready, enter immediately. Under pressure dynamically issue only as many permits as measured work and ready slots allow, with a bounded queue and clear retry/error. Never hold an idle ready client for a fixed four seconds just to make performance look better. Never turn off authorization or validation.

Test browser asset/state readiness including cancelled load, missing/slow resources, stale routes, mobile reconnect and existing players during a burst. Use an authoritative first snapshot and an unambiguous active acknowledgement to transition from loading to playable. Do not equate server callback times with worldwide ping. This implementation is isolated-only until a real positive comparison and owner direction; no gate or timer has been added to the live game.

## Owner refinement: stabilization and progress UI

- Under contention compare the burst to a 4–6 s spread (4500 ms is within the approved experimental band). No pressure: release permits as soon as actual readiness and the chosen budgets allow. In-game simulation load should not be hidden by choosing only per-request timing: report elapsed from the original entrance intent to playability for every entrant.
- Render only an animated bar and 0–100%, without step text. Progress comes from actual verified readiness and never reaches 100% on a timer. Keep gameplay input disabled while loading. After server prepares state and client is ready, keep the overlay for **1–2 seconds of real stabilization**: receive the initial authoritative snapshot and measure successive accepted updates/acknowledgements for the same visit, with no pending install/resync or stale data. Show 100% and close only after that succeeds; missing/late snapshots keep loading pending or trigger the existing safe retry, never auto-start. The stabilization interval is a checked observation window, not a way to hide slow processing.
- The current Node comparison cannot test UI frames, asset rendering or this stabilization interval. Introduce the isolated client prototype only with matching site/asset evidence and verify that no movement/combat or active visibility starts prematurely. Use separate diagnostics for initial sync vs active input and for the already-playing cohort.

## Stage A fixture smoke

Apply `patches/entry-shape-harness.patch` inside a disposable copy of the normal HTTP harness (not on the soak harness). Existing tuple/normal warmup and the same public APIs. Set `AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_LATE_JOIN_WAVE_TEST=1 AURALIS_ENTRY_SHAPE_TEST=1`, then compare `AURALIS_ENTRY_SPREAD_MS=0` and `4500`; both use the same readiness checks. Keep measurement intervals fixed; print p99 of already-playable players and explicit counts/first usable snapshots for newcomers (their scheduled denominator will differ in the 5-second wave window).

12 synthetic clients (9 residents + 3 newcomers), corrected runner, spread first then burst: zero skips in both arms. Resident p99 burst→spread **6.46→7.12 ms**, newcomer p99 **12.04→14.35 ms**, time from entrance demand to last first valid snapshot **7.32→4506.56 ms**. Earlier smoke had a different order with mixed tails. No demonstrated improvement at this small size. This is a trajectory check, not a representative large burst. `tests/entry-stabilization-test.mjs` separately passes no timer-only completion, both readiness signals, fresh snapshot continuity, stale epoch and cancellation; real browser wiring is not done.

## Controlled entrance: 100 across four maps, 65 s

75 residents, 25 newcomers at t+15 s, burst first then 4500 ms distributed. Exact ordinary authentication, same CPU budget (server 4,6; client 5) and four public maps; no FIFO, no new loading UI/gate in either arm. Both fixtures authenticate before the timing phase; the idle second service still exists during the first phase. Measured phases did not overlap. This was one A/B order.

| Measure | Burst | 4500 ms spread |
|---|---:|---:|
| Residents: p99 in the 5 s entry window | 68.72 ms | 48.44 ms |
| Residents: p95, max in that window | 30.56 / 99.84 ms | 28.93 / 65.98 ms |
| Resident schedule in that window | 1500/1500 | 1500/1500 |
| Newcomers: p99 in that window | 66.03 ms | 54.28 ms |
| Newcomers: p95, max in that window | 31.97 / 68.74 ms | 32.41 / 68.29 ms |
| Newcomer schedule in that window | 500/500 | 284/284 |
| First snapshot acknowledged from initial demand, p95 / max | 71.60 / 72.06 ms | 4344.34 / 4511.03 ms |
| Whole-stage p99 of completed requests | 61.57 ms | 45.43 ms |
| Initial resident-wave skips before newcomers | 27 | 49 |
| Fully after the late wave: 44 complete windows each | 0 skips; 0 >250 ms; max 106.71 ms | 0 skips; 0 >250 ms; max 103.62 ms |

All 25 got genuine first snapshots in each arm. Their request denominator differed because distributed arrivals can't perform active polls before their first admission; do not read this as an optimized identical workload. The delayed cohort shows a potential reduction in interference for residents (~30% lower p99 in that five-second window), but has no late-wave skip advantage and the initial 75-person startup issue remains outside the tested change. Confirm with reverse order before integrating into the test build. Then explicitly test start of all 100 on four maps only if qualifying. The independent Chromium/HTTP readiness fixture is recorded separately in LAB_ENTRY_FIXTURE.md and was not part of this A/B.

## Reverse-order entrance A/B: no repeatable benefit to residents

Same 100 / 75+25 / four-map / 65 s fixture, 4500 ms first, burst second, CPUs 4,6 + 5. Separate sequential measured phases; both auth phases precede measured stages and the secondary server is idle in the first. Same ready checks. This is not a test of the browser overlay or integrated gate.

| Measure | Burst | 4500 ms spread |
|---|---:|---:|
| Residents: p99 in the 5 s entry window | 46.63 ms | 97.02 ms |
| Residents: p95, max in the window | 35.77 / 73.79 ms | 49.69 / 149.40 ms |
| Resident schedule in the entry window | 1500/1500 | 1500/1500 |
| Newcomers: p99 in entry window | 38.44 ms | 80.67 ms |
| Newcomer schedule in entry window | 500/500 | 284/284 |
| Last newcomer first valid snapshot from demand | 22.22 ms | 4518.44 ms |
| Whole-stage p99 of completed requests | 51.91 ms | 45.85 ms |
| Initial misses before the 25 join | 51 | 103 |
| After entry window (44 complete seconds each) | 0 skips; 0 >250 ms; max 110.11 ms | 0 skips; 0 >250 ms; max 69.66 ms |

All 25 got an authoritative first snapshot in both arms. The resident effect flipped and was worse in the reverse late wave. The whole-stage completed percentile and max later don't overturn the failed repeat of the target: traffic denominators differ, and both late windows already had zero missed polls. **Do not integrate the fixed spreading policy or enable the lab readiness probe in the game/test build on this evidence.** The 1–2 s stabilization bar remains a laboratory correctness prototype; no claims about real graphics/asset readiness. Explore a measured alternative later if needed, not another artificial delay or the rejected FIFO. Continue real six-class qualification in the independent ordinary-entry build.
