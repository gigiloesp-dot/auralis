# LAN57 soak qualification: effective Linux resource gate

## Evidence recovered — not rerun

- [Earlier completed 30-minute measurement](CHANNEL-STUDY-RECOVERY-2026-12-12.md), 02:27:58–02:57:58 UTC: 100 synthetic players, 3 channels, 4 maps, 360,000 updates with no synchronization failures or missed slots, p99 41.12 ms. **Different, earlier measured base.** It retained 34/33/33 worker actors after clients stopped, despite zero visible online; it cannot qualify the later release candidate.
- The [exact later 90-second baseline](LAN57-cloud-baseline90.json) ran 18,000 updates and reached zero active actors after stopping polls. Known earlier five-minute and scenario-specific passes remain valid in their scopes.
- The two [later exact-candidate 30-minute attempts](LAN57-CLOUD-SOAK-EXECUTOR-LIMIT-2026-12-12.md) ended without a retained complete run. The current composed release is **not** qualified at 100 over 30 minutes, much less 150/300/500. Measurements at 500-ms fixed polling do not qualify physical clients at their faster adaptive cadence.

## New preflight tool and actual probe

[Resource gate](soak-linux-resource-gate.py) is a read-only Linux preflight/periodic sample helper, not a server launcher. On cgroup v2 it reads host MemAvailable, visible CPU affinity and the complete accessible cgroup chain: effective headroom is the minimum of host available memory, all finite hard cap minus current usage margins, and applicable throttling margins. CPU is the minimum of visible affinity and finite quotas. It rejects a hidden/missing hierarchy instead of treating host counters as the container's entitlement.

Defaults are test gates, not production hardware requirements: ≥3 GiB effective headroom to start, ≥1.5 GiB during measurements, ≥4 effective CPU cores for this reference runner, external confirmation of lease/input isolation/telemetry retention, and ≥300 seconds start margin beyond the requested duration. The numerical snapshot is not independent proof of a lease, free quota, private mounts, or a switched-off laptop. At 60 seconds remaining, running checks block further qualification. Integration with an executor's actual cancellation/control plane is still a prerequisite; this tool does not send signals or stop any service.

**Actual Dot cloud CLI, 19:13:47 UTC:** reported 9,216 MiB host-available RAM and 9 visible affinity CPUs in separate host counters, but no visible cgroup-v2 root, so **blocked**, effective headroom and CPU quota unknown. Durable external storage, no-cost uninterrupted lease, and private input delivery on any different runner are not newly proven. The [private input/staging preflight](LAN57-INDEPENDENT-EXECUTOR-PREFLIGHT.md) remains the relevant handoff; no alternate runner, new visible chat, external uploads, Actions build, laptop or production load was started.

A compact blocked result was written to a new explicit local diagnostic path, synced and read back. The optional writer uses one fixed exclusive stage per result and refuses to overwrite an existing report or consume an orphan. This proves local file integrity only, not host-loss durability.

## Checks and commands

Six synthetic policy/file tests passed: ancestor hard/soft/CPU detection, leaf limit below host memory, hidden/missing controls, separate provider/lease gate, exclusive staging without overwrites. The actual CLI correctly returned exit code 2 before any server start.

```sh
python3 optimization/channels/test-soak-linux-resource-gate.py -v
python3 optimization/channels/soak-linux-resource-gate.py
# Only with independently verified provider gates:
python3 optimization/channels/soak-linux-resource-gate.py \
  --remaining-lease 2100 --duration 1800 --provider-gates-verified
```

If blocked, do not bypass the guard by launching at the host-reported budget. Continue only on an isolated authorized runner with validated visibility, lease, private inputs and private journal that survives runner replacement, using a fresh continuous run ID and the existing [durable supervisor](LAN57-DURABLE-SOAK-RUNBOOK.md).
