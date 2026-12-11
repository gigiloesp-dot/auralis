# Account/cache and synchronous storage instrumentation

Scope: portable tuple in isolated Dot Linux fixtures. No production config, state, ports, network policy or game code deployed. `patches/account-storage-profile.patch` is measurement-only and requires the explicit diagnostic flag, loopback and an ephemeral fixture. Aggregate timings have sampling cost; they are not a controlled statement of speed versus the uninstrumented server.

- Unique scope cache hits, misses and outside-scope parses, plus bytes and time. The existing cache still gives independent parsed objects. For rows evicted lazily by the global generation, distinguish actual later re-reads of the same key, identical bytes, and whether writes since the cached generation affected that account, other accounts, only non-account files or overflowed the bounded history. Diagnostic identifiers exist only in process-local state and are never emitted. A miss for a file that cannot be read is not a successful re-read.
- Persistence measures stringify, existing `writeFileSync(..., flush: durable)` including optional flush, rename and temp-file cleanup, partitioned by durability and account/resource. Doesn't separate the kernel write from the optional flush inside Node, measure directory fsync, or include separate final deletion of the transaction journal. Durability policy and call ordering stay unchanged; recorded wall time can include scheduler delay.
- Validation: original core suite 2/2; account cache mutation isolation, stale-key refresh and attribution of an unrelated unchanged re-read; synthetic partial trade journal restored both accounts and replayed idempotently; two-way ordinary gold transfers preserved total gold and items (the interruption test models a partially materialized state, not power-loss testing).

## Smoke: 10 local archers, 15 seconds

All 600 planned requests got HTTP 200, no skipped requests; p95 3.89 ms, p99 8.32 ms. During 14.002 entirely measured seconds, there were 2171 cache-hit parses taking 41.60 ms total (2.97 ms/s), 528 scoped miss parses and 1510 outside-scope parses. Four real rereads, all after a write to that same account; no unchanged unrelated read in this workload. 55 non-durable account replacements took 10.29 ms total; max 0.43 ms. No durable writes in the timed HTTP smoke stage.

## Separate durable smoke: 24 live local transactions

On the isolated Linux fixture, 24 synthetic gold swaps exercised 24 durable journal replacements and 48 durable account replacements. Aggregate write+flush **1.46 ms** on tmpfs vs **71.87 ms** on the workspace ext4 mount (24.77 ms journals and 47.10 ms accounts); ext4 write+flush max 1.73 ms. This was a small synchronous API-level rehearsal with small local records, not game-request latency, home Windows disk performance or power-loss durability. The normal load harness stores its data on tmpfs here; its timings must not be used to dismiss disk stalls on a real host.

## Reproduce

Restore tuple via `resume-checkpoint.sh`, apply patch fuzz=0, then run `node tests/storage-profile-recovery.mjs <isolated-source> --durable-run [--workspace-disk]` from a writable test directory. For HTTP load, use `AURALIS_STORAGE_PROFILE_TEST=1` with the usual fixture guard and `tests/http-load-real-login/run.sh`. Summarize the output using `tests/http-load-real-login/storage-profile-summary.py`. Only full-second windows inside the stage contribute to metrics, excluding authentication and world warmup. Keep raw stdout and temporary data out of Git.

## 100 local archers, 90 seconds — measured

36,000 HTTP 200 / 0 skips; p95 9.26 ms, p99 19.89 ms, peak 74.72 ms. 1002 accepted basic attacks, 93 accepted skills and 1785 successful external save requests. Economy/travel/party scenarios and dispersed maps weren't exercised. This isn't production capacity or a controlled speedup.

88 full windows / 88.134 seconds: cache hits 133,470 parses, 210,934,150 bytes, 1571.39 ms total / **17.83 ms per wall second**; misses 33,074 parses / 695.42 ms; outside scopes 91,516 parses / 920.40 ms. Hits account for 51.72% of parse count and 49.31% of observed parse time, **not** half of server CPU. Main-thread scheduled run time: 410.80 ms per wall second in diagnostic windows; span and scheduler clocks should not be treated as identical. Individual cache-hit parse observed max 12.08 ms, which can include scheduler delay and is not assigned to a specific network tail.

Global invalidation caused 68 measured re-reads, **all after writes to the same account**, no unchanged unrelated reads in this run. Although technically reproducible with an open scope, it's not a priority for this game mix. Non-durable account replacements: 1906 (persistent rewards as well as requested saves), 245.62 ms total / 2.79 ms/s, max 3.50 ms; stringify 31.04 ms, write+flush 117.11 ms, rename 46.84 ms, cleanup 29.80 ms. No durable writes in the timed gameplay stage. These account writes were on tmpfs; see separate ext4 durable test above. Neither test establishes a live root cause.

Next step: attribute repeated reads to specific hot call paths; pair the same measurement across dispersed and clustered areas. Only then A/B a narrowly scoped reuse that preserves authoritative records, orders and freshness. No storage architecture changes from this trace alone.
