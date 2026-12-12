# LAN57 worker receipt snapshot: short A/B

Patch: [LAN57-coordinator-presence-receipt-view.patch](LAN57-coordinator-presence-receipt-view.patch) (6e674ed78efb684c938a75a7fa3ca38dab5562b2). Scope: serialize an identical worker authority envelope from one fresh account disk snapshot under the current owner gate. Preserve pending receipts and every known ID (including credited). No cache, reused reads across an await, write changes, timeout changes, or protocol changes.

- 1,000 calls: synchronous reads 2,000 → 1,000, equivalent complete envelope. A new receipt is visible on the next read, and changing a returned array cannot mutate the store. Default API shape unchanged.
- Four targeted unit assertions/suites passed, including relay independence and turn gate, plus the real isolated routing fixture (admission, transfer, save and combat isolation).
- Forward/reverse patch applicability verified. Worktree only; no production change.

Same fixture, 100 synthetic accounts / 4 maps / 3 channels / 500 ms poll / 45 seconds. Both got 9,000/9,000 polls, zero skipped/faulted, all six classes used skills late. No long-run or savings-cycle claims. Previous [CPU procedure](LAN57-coordinator-cpu-sample-2026-12-12.md) with no competing browser run. One sample pair:

| Metric | Baseline | Candidate |
|---|---:|---:|
| Account read/parse sampled stack time | 4.018 s | 3.191 s |
| Total non-idle profile sample time | 12.576 s | 11.598 s |
| Coordinator CPU, % of one logical core | 35% | 32% |
| HTTP p95 | 14.16 ms | 15.17 ms |
| HTTP p99 | 43.95 ms | 38.96 ms |
| Responses >250 ms | 12 | 1 |
| Coordinator RSS at end | 256 MiB | 264 MiB |

The deterministic gain is removal of one redundant read per worker envelope. The direction of sampled read/parse time is consistent with the gain, but the pair does not establish a general latency or RAM effect. Heavy persistence and true client request cadence still require separate qualification. Raw profiles and account data were not added to Git.
