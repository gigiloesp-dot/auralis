# Connecting the existing bounded reward frontier to an original world cut

This checkpoint does **not** make live LAN57 originate protected receipts, admit anyone, or leave quarantine. It connects a pinned synthetic source cut to the real sanitized LAN57 AccountStore with the previous reward-frontier patch in a lab. Existing success cases were not rerun. The 688-file installed source manifest was verified before layering that earlier patch.

The issuer consumes one contiguous, independently approved source frame at a time. A barrier frame advances only the source position. A native dungeon reward gets an immutable sequential ordinal **only once**, together with its original source frame, canonical recipients and payload. The durable anchor keeps at most 32 pending bodies, each at most 12 KiB, and caps the entire file at 128 KiB. Queue-full or a digest/identity mismatch does not consume a frame or advance the ordinal. The issuer does not accept a prepaid ID inside an event body. After acknowledgement, the source cursor persists while the pending body is removed, so a replay cannot be re-issued under a new number. An independent account proof must match the pending ordinal, source digest and payload digest; an absent or aged-out proof is not payment evidence.

The writer reuses the bounded fixed-slot stage helper. Persisting a typed issue or acknowledgement re-reads the last anchor token inside the existing sole-writer lease contract. The lab tests use a private scope and real Linux flock for the two killed children; a token alone is not cross-process exclusion. Nothing here opens a channel or treats the presence of a temporary file as proof.

## New checks

1. A verified barrier does not mint an ordinal; gaps, forged source payloads, relabelled original identity and already-retired origins are denied.
2. Malformed slot, repeated recipient and preassigned IDs cannot reserve an ordinal even when present in the pinned source file.
3. Backpressure at 32 leaves the unissued source available. A matching already-delivered account witness retires only the oldest pending body and releases capacity; mismatched or unavailable witness does not.
4. Force a real worker process death after the issuer anchor rename; restart observes exactly the same pending original event. Force a second process death after real AccountStore frontier rename but before the issuer receives an acknowledgement. AccountStore startup resumes its v8 journal; retry is recognized, an unproven acknowledgement changes nothing, and a verified acknowledgement compacts the outbox. Both original dungeon recipients converge to one XP/gold credit, then another process-level load sees the durable result. No production I/O.

Run `LAN57_EXACT_ROOT=/sanitized/stand node --test optimization/channels/occupied-recovery/reward-issuer-lab.test.mjs`, applying only the previous `LAN57-reward-frontier-lab.patch` to that stand. Rollback is removal/revert of these lab files, no world or account migration.

Remaining integration: the server must capture independently verifiable authoritative source events at a real world cut, preserve gameplay ownership and required world state at that cut, wire the closed issuer to fenced delivery, and prove atomic publication and capacity under real traffic. The fixture's source file is a known trusted test witness, not a production verification API. No Windows/power-loss claim.
