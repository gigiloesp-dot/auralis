# Occupied-channel recovery: isolated verification and next checkpoint

**The production quarantine must stay enabled.** This directory is a test-only plan validator. It is not imported by the server, does not restore any world, does not write accounts, and cannot reopen any channel.

## Independently reproduced

Linux cloud, Node v24.24.0, synthetic LAN57 Windows smoke archive SHA-256 `682319d8a4db323b2c862ad7ae47fc90a35869a8312b465e8549cdd246652d9d` with the LAB optimization patches. No real accounts, production process or production network used.

- An ordinary nonlethal wolf fight was interrupted by real worker termination. Wolf HP was 621 cold and 541 after the attack; a controlled cold process read the original 621 again. Saved player HP, MP and position persisted in this case. The channel returned 503 and refused a blank restart; no live reopening of the dirty world.
- A completed ordinary open-world party award survived worker loss as one scoped batch.
- Empty-channel replacement was allowed; an occupied dirty worker did not auto-restart. Cold startup respected the portable dirty ledger. Four targeted integration tests passed.
- The standalone planner passes nine tests: old/other channel fencing, corrupt world or WAL rejection, missing tail, same-ID conflict, unknown account ledger and suppression of the already recorded reward.
- The source-only installed audit export matches world-child and channel-epoch-ledger after newline normalization. The first run's coordinator differs in the independently developed per-channel pump, not in crash fencing. Results are not a production crash test.

## What is durable today

`channel-epoch-ledger.mjs` stores a flushed clean/dirty marker; it has no world payload. `coordinator.mjs` only finishes a clean epoch when ownership, recovery/transfer state, worker stats and relevant receipt drains allow it. It auto-restarts only an exited, proved-empty process. The worker's live actor, arrival and command maps plus damaged/active NPCs, client-visible effects and arbitrary private-instance state are not covered by a complete recoverable checkpoint. Existing account saves and specific durable receipt and transfer paths are not a full simulation checkpoint.

## Runtime prerequisites before replacing quarantine

1. Build an inventory of every authoritative world mutation and partition static map data out of the checkpoint. Capture stream position, channel/epoch, schema/build, actor/cooldown and queued effects, NPC state/AI, respawn/loot, encounter state and private instance/party ownership. Do not silently drop unsupported entities.
2. Keep the existing coordinator as sole account writer. Persist accepted simulation transitions and receipt intents before acknowledgment, with stable idempotency IDs, channel epochs and compare-and-commit at the account store. Confirm a repeat matches the original logical receipt. No new storage format deployed by this checkpoint.
3. Derive a durable published end cursor separately from the received segment; use crash-safe atomic publication, including torn-write/power-loss tests. Hashes in this lab detect corruption against trusted metadata, not malicious tampering. A false caller attestation or a checkpoint containing an unjournaled tail cannot be made safe by the validator.
4. Rebuild off-network, compare the reconstructed world and ownership/account boundaries, and promote only under a new fenced epoch after process exit is established. Fail closed on missing/corrupt state, unresolved transfers, conflicting receipts, stale owner, incompatible build or unreconciled write.
5. Before considering a release, assert end-state equality and one-time rewards with crashes before/after WAL publish, account write and acknowledgment, covering normal hits, bosses, buffs, movement/cooldowns, death, party/private instances, loot, event rewards and cross-channel transfer. Check other channels keep responding. Measure durable writes and CPU/memory in the full isolated soak. Keep quarantine and previous builds as rollback until each condition passes.

## Running

```sh
node --test optimization/channels/occupied-recovery/recovery-proof.test.mjs
# In an isolated synthetic replay of the LAN57 candidate:
node --test --test-concurrency=1 --test-name-pattern 'interrupted nonlethal|automatic isolated channel recovery|portable channel ledger|ordinary open-world party award survives worker loss' server/channel-lab.test.mjs
```

### Receipt coverage across snapshot compaction

The lab now binds ordered, still-reconcilable receipt intents present **at** the snapshot boundary to the trusted anchor in addition to validating the WAL suffix. A receipt that was created before the boundary but not written to the account store must not be discarded during compaction. The validator rejects omitted or altered intents and duplicate receipt IDs spanning snapshot and suffix. It consults the durable receipt store for both sides, skips identical already-committed effects, and only lists the rest as candidates for atomic commit. This does not capture any live receipts and opens no channels. Runtime remains unchanged.
