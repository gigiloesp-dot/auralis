# LAN57 coordinator CPU attribution

This is a profiling diagnostic, not repeat capacity qualification. Run Node 24.24 isolated on Linux with synthetic accounts, loopback only, three channels and four regions. Fixture: 100 clients, 500 ms interval, 45 seconds, current combined audit candidate (see LAN57-AUDIT-COMBINED-REGRESSION-2026-12-12.md, including the Velaron landing fix). No changes deployed.

The profiler ran only during the sustained window, excluding association and starting simulation. 9,000/9,000 updates; zero application/transport faults and skipped polls. All six classes used skills in the last quarter. p95 14.16 ms, p99 43.95 ms, max 300.26 ms, 12 responses above 250 ms. By design, this diagnostic did not run periodic saves/replenishment, long soak, or true client cadence. CPU times include sampling bias; `process.cpuUsage()` measured roughly 35% of one logical core for the coordinator and 23–24% per worker; no claims about production.

Exclusive non-idle profile categories (nearest qualifying stack, approximately 12.576 s total):
- Account read/parse stack: 4.018 s (31.9%).
- Other JS server stacks: 3.714 s (29.5%).
- IPC: 1.335 s (10.6%).
- HTTP reply serialization/write: 1.259 s (10.0%); outside reply, another 1.006 s (8.0%).
- Account write stack 0.535 s (4.3%), unassigned 0.389 s (3.1%), GC 0.321 s (2.5%).
These are sampled stacks, not separate timers for JSON parsing, disk, syscalls and CPU. Less exercised economic writes are not considered resolved.

The highest identifiable stack leads to `server/accounts.mjs:read`. The process bridge reads the same account twice consecutively for its character/revision/pending state and for the complete receipt ID list. Preserve both credited and pending IDs, resolve once within the existing ownership gate, and do not cache a record or reuse a pre-await frame. Do not change durable write ordering or transmission protocols based on this profile alone.

Reproduce just the short diagnostic, in a fresh isolated combined candidate:
```sh
git apply --ignore-space-change LAN57-coordinator-cpu-profile-lab.patch
AURALIS_PROFILE_OUTPUT="$PWD/../unique-local-profile.cpuprofile" \
AURALIS_RUN_CHANNEL_LOAD=1 AURALIS_CHANNEL_FULL_GAMEPLAY=1 AURALIS_CHANNEL_STUDY_CHANNELS=3 \
AURALIS_CHANNEL_MIN_START_FREE_MIB=3000 AURALIS_CHANNEL_MIN_RUNNING_FREE_MIB=1500 \
AURALIS_CHANNEL_PREPARED_HOMES_LAB=1 AURALIS_CHANNEL_LOAD_SECONDS=45 \
node --test --test-reporter=tap --test-name-pattern='^channel capacity fixture:' server/channel-lab.test.mjs
python3 server/summarize-coordinator-profile.py "$PWD/../unique-local-profile.cpuprofile"
```
Profile via internal inspector session, no debug socket. Keep raw profiles outside Git; only share aggregate synthetic metrics. Do not run alongside FPS tests.
