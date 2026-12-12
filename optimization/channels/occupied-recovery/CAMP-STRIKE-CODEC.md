# LAN57 exact-source gate-state codec (LAB)

The synthetic lab patch extends the actual `campStrikeGate()` closure in LAN57 `server/sharedMonsters.mjs`, rather than modelling the gate separately. Verified against sanitized LAN57 source, source file SHA-256 `ab4a3a0b22b61e7fe7a9afd88d14ba201cae7f54e2d58c30966e3008c5846a52`. The two live inputs are a target-presence identity and an absolute melee/ability deadline, alongside the trim cursor. The restore stages and completely validates all entries before changing the isolated gate. The production call remains a function with the same branch and timing logic; the lab methods are not used by any server route or writer.

`node --test server/camp-strike-checkpoint.lab.test.mjs` after applying the enclosed patch **only on an isolated exact-source fixture**: 4/4 passed on Node 24. Verified both attack window boundaries, the cleanup cursor, non-staggered and boss behavior, rejection of foreign/malformed records without partial hydration, and rejection when the prior visit identity is missing.

## Coverage, not yet activation proof

- The gate is used by `fieldMonsterMotion.mjs` for melee and ability scheduling. Its key contains a presence row ID. `presence.mjs` allocates this ID using `randomUUID()` on a fresh visit, so copying this gate into a fresh unhydrated worker is not valid. An authoritative restore needs exact old presence IDs/scope, or a separately proved one-to-one mapping for all dependent state. The lab rejects missing IDs.
- The worker owns actor/visit bindings, pending arrivals, incomplete receipts and PvP transient state; the monster subsystem owns encounter-scoped mutable entities including HP, statuses, threat, movement/ability cooldowns, projectiles, respawns, private-use timers and tick lanes. The existing network serializer sends a client view, not these authoritative fields. Presence and receipt/ownership are not included in this gate codec.
- Absolute deadlines require compatible authoritative time. No reboot clock-jump, Windows, storage or restart qualification was run. No snapshots are written, no authority changes, and full world quarantine remains enabled.
