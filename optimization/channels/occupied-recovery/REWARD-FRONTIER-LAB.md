# Durable bounded reward frontier: exact LAN57 laboratory integration

This patch is not referenced by start.mjs, never activates a worker, never reopens quarantine, and has no production data or migration. The option is false by default; the normal store rejects the distinct lab v8 journal rather than attempting to replay it. Only synthetic native-dungeon recipients were tested.

## Contract

A trusted issuer supplies gap-free immutable ordinals to reward **batches** within the original channel/epoch. Recovery must not relabel or reissue the same event with a new ordinal. The proof records the highest contiguous queued ordinal and at most 64 recent payload hashes. A replay whose recent hash matches is a verified no-op; an older ordinal outside the window does not grant anything and does not attest its payload was the one originally paid. A gap, mismatched digest, absent file, wrong visit, malformed data or closed/unopened epoch blocks. Sealing the epoch is only a pure plan, requiring an independent current durable issuer cut, and has no runtime writer. No old receipt or epoch list grows forever.

The exact AccountStore lab extends the existing v8 transaction so all account queue changes and the new proof frontier are represented in one write-ahead record. On Linux process death, restart either sees no commit record or finishes the same recorded account images and proof. This uses LAN57's existing single AccountStore-owner assumption; it is not an independent inter-process lock, new database, disk power-loss test or hardware-barrier qualification. The existing reward reducer is still the only one that credits queued progress. Future wiring needs a trusted persisted issuer, cross-filesystem/platform durability, fenced issuance/activation and a complete world/loot/receipt cut.

## Tests

- 20,000 dense synthetic transitions proved a 64-entry recent window and denial of old/renamed/closed/gapped/modified replays and unproved epoch seals.
- Exact two-account receipt was credited. The original account journal row was then pruned by the existing time window, and later the last matching hash by the 64-entry window. After opening a fresh AccountStore, reissuing the original ordinal changed neither account nor marker byte and did not add progress.
- Four real Linux SIGKILL cuts: before journal rename, after journal rename, after the first account rename, after the frontier rename. After a durable journal existed, replay committed each recipient's original award exactly once. Before rename, no award or cursor was committed, and the same original intent could be retried.
- Request 513 was blocked at 512 retained rows, with all pending receipts and proof identical; after credit and actual retention expiry, the same waiting ordinal resumed. It did not silently drop rewards. The new lab path caps the incoming digest envelope at 32 KiB and prepared v8 record at 16 MiB. Strong clamps don't apply to other existing producers or filesystem staging left by SIGKILL (their cleanup requires a fenced ownership-aware pass).
- Joint run: same sanitized source with the expired-boss reverse-index patch, pickup outbox lab, and both opt-in account constructor flags. All 10 pickup checks and all 10 frontier checks passed (including the cross-feature case). In a shared test account, saving the pickup while crediting a reward, then committing a second reward and a later save, preserved the pickup witness and produced one inventory increment and one credit per original reward after restart. World publication stayed disabled.

## Observed local budget

On Linux cloud, the exact one-account synthetic loop of 512 enqueue operations left a 4,736-byte proof frontier and a 146,613-byte account file (contains the queued effects, not only proof). On two runs the loop took 0.66–0.69 s wall / 0.69–0.72 s CPU, p95 2.36–2.39 ms per commit, max 5.26–7.56 ms. Process peak sampled heap ~55–58 MiB and RSS ~138–141 MiB in the same Node test process, including loaded LAN57 modules and preceding tests, not marginal feature overhead. Per-process physical write bytes were uninformative on this filesystem, so use the independent rotation benchmark rather than infer actual disk traffic from this test. Synchronous account rewrites are not authorized for the live simulation loop; batching/independent durability coordination still needs qualification.

Independent bounded journal rotation: [budget report](../LAN57-RECOVERY-JOURNAL-BUDGET-LAB.md), commit `77d8f9d` (standalone synthetic format; not this AccountStore v8 runtime). Pickup crash lab `da09f65`; repeated recovery process failures `e04ca62`; memory cleanup `114a6f8`.

## Reproduce / reverse

1. On a fresh sanitized exact installed LAN57 copy, apply `LAN57-reward-frontier-lab.patch`. Do not use any working account or server.
2. Run `LAN57_EXACT_ROOT=/path/to/that/root node --test reward-frontier.test.mjs`. The joint case intentionally skips unless the pickup lab source is also present and `LAN57_COMBINED_PICKUP=1` is set. To combine with pickup, merge the two false-by-default options `recoveryRewardLab=false,sharedPickupOutboxLab=false` in the same constructor; only that line overlapped. Then apply the previous memory cleanup to the copied tree. Linux process-kill cases are skipped elsewhere.
3. `git apply -R LAN57-reward-frontier-lab.patch` restored the original source bytes and removed the module when checked on the standalone patch. No normal runtime activation, quarantine, graphical setting or production server has changed.
