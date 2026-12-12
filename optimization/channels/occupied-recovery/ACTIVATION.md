# Recovery activation: lab checkpoint

The WAL/receipt planner's success is not sufficient to reopen a channel. This lab makes publication conditional on a confirmed exit of the exact old worker, a fresh epoch owned by the isolated replacement, the independently verified replay digest and cursor, no outstanding transfers or receipts, and unchanged account revisions. An unknown value is not equivalent to zero. A shadow worker that has already accepted traffic or writes is rejected.

`node --test optimization/channels/occupied-recovery/activation-proof.test.mjs`: 5/5 isolated tests on Node v24. Includes an intervening coordinator revision, wrong or unfinished shadow replay and unproven old-worker exit. No soak was run.

The lab does not implement a durable compare-and-publish adapter or prove complete live world serialization. Do not mark the existing durable epoch clean or remove quarantine. The next runtime gate is an atomic conditional publication against the sole writer and the affected account/transfer fences, with a durable independent replay digest, real process identity and exit evidence, and crash tests around publication. The interface here is not a release patch and does not change the existing store.
