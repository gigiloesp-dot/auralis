# LAN57 coordinator heap attribution

## Warmed lifecycle: 24 clients × 4 cohorts, passed

Reconstructed the exact 688-source replay from both pinned archive hashes, then applied the receipt-pump, timeout and account-view candidates. Isolated Linux/Node 24.24.0, single safe map, three synthetic loopback channels (8 actors each), 96 completed logouts, one fixed admin session. One test passed in 14.2 seconds wall time. The initially attempted fifth cohort hit the unchanged authentication global burst cap (429); the measured test uses four cohorts below that limit. No live server, physical device, real account or soak acceptance.

| Coordinator measure | Warmed logout after cohort 1 | Logout after cohort 4 | Change |
|---|---:|---:|---:|
| Used heap after forced collection | 39,869,752 B | 40,105,040 B | +235,288 B |
| All external memory | 5,075,926 B | 5,075,938 B | +12 B |
| ArrayBuffer allocation | 939,781 B | 939,787 B | +6 B |
| Auth session count | 1 | 1 | 0 |

All post-logout samples had zero online, worker active/bound actors, pending worker receipts/arrivals, coordinator assignments, tracked channel sessions, and binding handles. Counted transfer/visit/suspension/quarantine and receipt lane maps had no surviving entries in this scenario. Only the deliberately retained admin login remained. Mail and guild caches were never loaded; this test does not characterize those caches under economy traffic.

Two post-collection V8 heap snapshots in the **same process**: total shallow node bytes 45,030,767 → 45,283,607 (+252,840 B); the V8 `code` category contributed 231,976 B (~92%), hidden 14,504 B, objects 2,224 B, arrays 952 B, and native 424 B. This is predominantly runtime code/feedback warmup in the measured workload, not evidence that session objects or buffer payloads accumulated. Shallow heap categories are not equivalent to process RSS or dominator retained sizes. Capturing a snapshot itself inflated RSS, so no benchmark latency or production RAM savings are inferred. Long-running, combat/economy/dungeon and failure-heavy memory curves remain open.

## Targeted confirmed fix: expired boss-loot reverse index

Source `server/accounts.mjs`: the expiry path removed the drop from the primary in-memory visible/index map but kept its drop ID in the owner's reverse index until a separate reindex. The isolated test advances the existing clock, leaving disk unchanged. After the first two drops expire, old code retained **1 primary drop, 2 owners, 3 reverse refs**; the [patch](LAN57-expired-boss-loot-index.patch) gives **1/1/1**, then **0/0/0** after the last drop expires. The still-live drop retained its reference at the first phase. Synthetic account files were byte-identical throughout; expiry time, loot visibility, ownership and rewards were not changed. No claim of a measured whole-server RSS reduction.

- Deterministic expiry regression: failed for the expected stale references before the fix, passed 1/1 after.
- Existing native boss/party award and guarded loot recovery after isolated worker crash: passed 1/1 with the patch.
- Patch applied cleanly and parsed on the audited `accounts.mjs` plus account-view candidate, with no lab diagnostics.
- The separate turn-order cache maintains gameplay semantics and is not changed here.

## Reproduce

Follow the exact-source steps in [the lifecycle report](LAN57-BOUNDED-CHANNEL-MEMORY-LIFECYCLE.md), but use `instrument-lan57-coordinator-heap.py --confirm-disposable-synthetic-replay` **instead of** the prior instrument. Run `node --test --test-reporter=tap --test-name-pattern '^attributed coordinator heap' server/channel-lab.test.mjs`. Analyze `lab-coordinator-3.heapsnapshot` and `lab-coordinator-9.heapsnapshot` with `summarize-lan57-coordinator-heap.py`. Do not publish heap snapshots. Copy `boss-loot-expiry-lab.test.mjs` under `server/` in that lab only and run it using `node --test` before and after the patch. The test-local diagnostic accessor is required, but is not part of the production patch.
