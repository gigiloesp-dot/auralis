# LAN57: shared ground pickup across split commit boundaries

Scope: synthetic lab extension of exact sanitized installed-source LAN57 (`654e6671b9df635f4d4e50140ea3f760a0bd026611cbae2053b59e14bb35e853`), following [receipt boundary evidence](EXACT-RECEIPT-BOUNDARIES.md). No source update to working server, no user accounts or saves, no startup wiring, no default schema migration. [Reversible patch and tests](LAN57-shared-pickup-outbox-lab.patch).

## Boundary addressed

The same existing AccountStore path applies the inventory/potion grant, persists the account, then calls `sharedLoot.claim(...).consume(remaining)` on its live in-memory row. A crash after save and before consume previously left an irreducible split if an old world snapshot was replayed. A later whole-character save overwrites the short `fieldWrites` retry record; it cannot prove the historical quantity that was granted.

An explicitly opt-in lab writes a per-pickup receipt **inside the same AccountStore row** as the accepted grant, before the file write and before consuming the in-memory drop. It retains immutable drop ID, realm, private visit/owner, world epoch, creation time, location and item fingerprint, authenticated receiving slot/account hash, transaction and revision pair, and exact before/remainder quantities. The real shared loot store supplies the stamp only after its existing eligibility checks. The opted-in file write uses flush + atomic rename. Plain default AccountStore does not write lab metadata. Mixed shared + durable boss pickup in a single transaction is deliberately denied only in the lab adapter pending a separate proof.

The read-only reconciler only projects a remainder for an anchored drop and externally verified complete post-write roster at a frozen cut. It reconstructs a strictly decreasing quantity sequence across eligible receiving accounts and checks immutable scope, unique operations, revision progression, chain gaps/forks, and original TTL. It **never publishes a drop**, and every result says `publishAllowed:false`. No automatic account ledger pruning: test cap is 256 receipts per account, then fail closed. No gate was added to the coordinator.

## Actual SIGKILL tests

A party-authorized potion stack starts at 5. Recipient A starts at 98 and is limited to 100. Recipient B starts at 3 and can finish the last 3. Each child used the exact pickup route and was killed inside or immediately adjacent to the existing AccountStore/consume boundary.

| Recipient interrupted | Process death point | Persisted accepted grant | Shadow ground remainder |
| --- | --- | ---: | ---: |
| A, first pickup | Before account rename | 0 | 5 |
| A, first pickup | After account rename, before consume | 2 | 3 |
| A, first pickup | After real in-memory consume | 2 | 3 |
| B, after A completed | Before B's account rename | A: 2, B: 0 | 3 |
| B, after A completed | After B's account rename, before consume | A: 2, B: 3 | 0 |
| B, after A completed | After real in-memory consume | A: 2, B: 3 | 0 |

Confirmed no consume-entry marker before or immediately after rename, and the expected 3/0 live quantity after the real consume callback. After-account cases replayed the same transaction without another claim or grant. After an unrelated next save replaced `fieldWrites`, the persistent receipt still reconstructed the quantity. Additional checks covered the two-recipient partial/full chain; wrong channel, visit and private receiver; incomplete/untrusted roster, stale epoch, operation duplication and quantity fork; TTL; and the untouched default data format. **10/10 test runner entries passed, including six process-death boundaries**.

`node --test server/channelBridge/recovery/shared-pickup-outbox-lab.test.mjs` on a sanitized patched copy. Patch reverse apply dry-run passed. All files and users used by the crash harness are synthetic and temporary.

## Still outside this proof

The external roster/cut verifier in tests is a fixture, not a production checkpoint authority. Need a durable publication/source anchor with a trusted complete account scan or equivalent whole-store journal, immutable character/slot incarnation identity, replayable account + world cut and fence, measured I/O/retention, and testing of mixed boss loot, full event/world recovery, and malformed/incomplete storage. Process death is proven here; power loss, filesystem metadata durability and hardware failure are not. Existing quarantine remains unchanged.
