# Opt-in Linux resource watchdog for isolated LAN57 runs

The [integration patch](LAN57-soak-linux-watchdog-integration.patch) applies to the benchmark supervisor from integrated checkpoint `a1b012e` (unchanged supervisor blob `c021134de58ea17e0203a5ea7432a71dfab36339`). It is stored as a separate patch; the default supervisor, LAN57, and release composition are unchanged. No server, real or synthetic player workload, public artifact, or Windows computer was involved.

In the patched disposable runner, explicit opt-in reuses the [effective cgroup gate](LAN57-SOAK-LINUX-RESOURCE-GATE.md) before launch, about once per second while a synthetic benchmark subprocess runs, and after the child exits. Unknown counters, insufficient effective RAM/CPU, or imminent lease expiry abort its own process group and write an `interrupted` terminal checkpoint. The private fsynced timeline contains the controlled reason; the compact Git checkpoint does not. One private timeline write per existing minute cadence and only start + terminal Git publication remain. A child already reaped at the final check receives no signal. This guard cannot prevent an instantaneous external OOM/runner loss, guarantee durable storage itself, or manufacture a pass.

## Isolated verification

4/4 integration checks passed with the real supervisor, real disposable local Node processes and filesystem timeline. The test substitutes resource readings, private-mount qualification and Git transport; the child has no Auralis runtime or listening port.

- Unknown at preflight: no child and no start/publication.
- Effective memory crossing below the floor after child start: child group terminated; private timeline and mocked Git only `running → interrupted`.
- Readable at start, unknown after real child start: same termination and incomplete result.
- Child naturally exited **0**, then final sample became unknown: still incomplete, no signal sent to a reaped process, and no passing checkpoint.

All 8 existing supervisor tests also passed with the default path. No long test was started, and no private mount or cloud lifetime was newly qualified. Current retirement criteria and independent runner blockers remain in the [runbook](LAN57-DURABLE-SOAK-RUNBOOK.md).

```sh
# Use only a disposable copy of the exact source checkpoint.
git apply --check optimization/channels/LAN57-soak-linux-watchdog-integration.patch
git apply optimization/channels/LAN57-soak-linux-watchdog-integration.patch
python3 optimization/channels/test-soak-linux-watchdog-integration.py -v

# Do not run until free lease/time, independently persistent private journal,
# private source handoff, Git checkpoint access, and real cgroup controls are proven.
python3 optimization/channels/durable-cloud-channel-soak.py \
  --candidate /path/to/verified/sanitized/replay \
  --telemetry-root /separate/private/benchmark-telemetry \
  --run-id lan57-YYYYMMDD-unique-suffix \
  --duration 1800 --runner-lease-sec 2100 \
  --linux-resource-watchdog --provider-gates-verified
```

Record the **actual externally confirmed remaining** lease, not merely the example number. Never count an incomplete run, reuse a lost-run ID, relax the verification flags, or use the production laptop.
