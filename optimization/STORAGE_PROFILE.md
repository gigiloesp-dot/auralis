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
