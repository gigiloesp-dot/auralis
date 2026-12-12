# One real scheduled field continuation after occupied worker exit

The exact-source LAN57 subprocess fixture from 196edb8 now includes a poison timer at the same persisted cut as presence, nonlethal monster state and other hero effects. The isolated test advances the existing `FieldCombat.tickAfflictions()` and normal worker receipt-append damage logic at explicit clock boundaries; it does not start the public simulation loop, admit players or open a channel.

Apply the prior recovery fixture patches, then `LAN57-occupied-timed-continuation.lab.patch` with `git apply --ignore-space-change`. `node --test server/channelBridge/recovery/occupied-worker-cut.lab.test.mjs`: 1/1 passed in 11.0 s on Node 24, Linux; the new patch reverse-checks clean.

- The replacement hydrated before the independently captured absolute deadline, without writing a receipt. It matched an uninterrupted worker: HP 100 and no receipt at T−1 ms; HP 88 and a single 12-damage receipt at T; rerunning the same T did not damage or enqueue again. The replacement's actual drain held exactly one receipt.
- A separate fresh process asked to hydrate at T with no authoritative receipt evidence refused; its queue stayed empty and it could not tick the failed restore. Discard that process.
- Keeping the deadline does not make a due tick replay safe when the old process may have executed it. The next protocol needs a durable accepted timer/receipt frontier to reconcile that ambiguity and an authority-aligned clock across recovery. No claims about skill cooldowns, other pending effects, account commit, or complete worker recovery. Existing quarantine and production remain unchanged.
