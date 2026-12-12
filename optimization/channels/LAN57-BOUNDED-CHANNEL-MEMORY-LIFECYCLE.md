# LAN57 bounded channel memory lifecycle

**Passed, one test (80.4 seconds total).** Linux cloud, Node 24.24.0, three loopback workers, 12 synthetic accounts (4 per channel), one safe map and four sequential cohorts. The first three cohorts explicitly logged out (36 successful calls); the fourth ceased activity and waited 70 seconds. No production, Windows, physical Android or real-account data. This is a new bounded lifecycle diagnostic, **not** a capacity or interrupted-long-run substitute.

The replay input was verified by archive SHA-256, with 688/688 extracted source files verified before three candidate patches (receipt pumps, timeout budget, account view). The instrumentation in [instrument-lan57-memory-lab.py](instrument-lan57-memory-lab.py) uses `--expose-gc` and lab-only diagnostic output; never ship it. The initial outdated driver exceeded the existing four concurrent login limit (429) and was excluded before the paced run; no guard was changed.

| Phase | World actors (active and bound) | Summed RSS MiB | Summed used V8 heap after GC MiB |
|---|---:|---:|---:|
| cold-idle | 0/0/0 | 471.18 | 134.19 |
| active-0 | 4/4/4 | 521.69 | 146.55 |
| after-logout-0 | 0/0/0 | 521.87 | 146.44 |
| active-1 | 4/4/4 | 521.90 | 146.76 |
| after-logout-1 | 0/0/0 | 521.90 | 146.54 |
| active-2 | 4/4/4 | 522.22 | 147.18 |
| after-logout-2 | 0/0/0 | 522.47 | 147.20 |
| active-3 | 4/4/4 | 522.53 | 147.39 |
| after-silent-timeout | 0/0/0 | 366.88 | 147.97 |

Every cleanup also reached zero current online accounts, zero pending receipts, and zero pending worker arrivals. Final worker used heaps after GC were 36.44 / 36.44 / 36.44 MiB (coordinator 38.66 MiB). Each warmed explicit-logout reading retained some loaded world/cache memory but no tested actor references: the measured used heap increased 0.76 MiB across the three logout checkpoints. Heap at 70 seconds after silent stop was 1.53 MiB above the first warmed logout; authentication-session lifetime differs on silent stop, so the two endpoints are not interchangeable. In particular, RSS remaining near 522 MiB immediately after logout was **not evidence of actor retention**; it subsequently fell to 366.88 MiB without used heap falling. Summed process RSS can double-count shared pages. A small slope over four short cohorts does not prove or rule out a general leak; no production memory change is justified by this result alone.

## Reproduce

1. Open a new disposable Linux cloud directory. Confirm SHA-256 of both approved private inputs as in [the replay checkpoint](LAN57-CLOUD-SOAK-CHECKPOINT.md).
2. Extract the sanitized smoke ZIP. Apply `LAN57-qualification-tests.patch` with `git apply --ignore-space-change` to install the test fixture, then overlay the exact installed-source ZIP and check all 688 listed hashes.
3. Apply the three candidate runtime patches pinned in the replay checkpoint, then run the test-only instrument from this branch in that disposable replay:

```sh
python3 /path/to/instrument-lan57-memory-lab.py --confirm-disposable-synthetic-replay
node --test --test-reporter=tap --test-name-pattern '^bounded channel memory lifecycle' server/channel-lab.test.mjs
```

This fixture does not test allocation rates, every map/instance, concurrent channel switching, in-flight combat/transactions, the active-channel crash path, long-run growth or realistic-client capacity. No crashes were deliberately induced, and OS-level memory or latency is not comparable while forcing GC.
