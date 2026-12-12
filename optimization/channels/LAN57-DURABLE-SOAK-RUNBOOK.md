# LAN57: durable benchmark on a separate runner

The previous two Dot attempts were interrupted by executor loss and do not count. The isolated exact-source 90-second control is in [LAN57-cloud-baseline90.json](LAN57-cloud-baseline90.json). No third long test was started on that executor.

## Runner availability

- Connected inventory: live Windows and the same Dot cloud computer. Neither is appropriate for the next acceptance run. The Dot's CLI additionally has no GitHub authentication configured (the app connector can save code and compact reports, but it does not give a subprocess a credential).
- There is a saved, independently provisionable Codex cloud configuration named **auralis**. It mounts the repo at its default `main` ref; use a read-only clean sandbox and prepare the optimization ref separately. The signed private Library inputs, quota, uninterrupted 35-minute lifetime and narrowly scoped checkpoint writer have **not** been verified in that configuration; do not treat it as available to run yet.
- GitHub Actions is a possible independent infrastructure path, not an available runner: no workflow runs returned for the checked incident commit. No verified input handoff or usage quota/permission. Do not copy private source archives/assets, real data or credentials into the repository or publish them as artifacts to bypass this.
- Before a long launch, verify all of: isolated Linux executor with a known remaining lifetime of at least 35 minutes (65 for a 60-minute target), current quota without charges, inputs present privately and validated by SHA-256, Git checkpoint access, enough free RAM (minimum 3 GiB; abort below 1.5 GiB) and dedicated CPU headroom. Once qualified, launch once and observe the first external checkpoint; do not lower safeguards or use the live machine.

## Run

Follow [LAN57-CLOUD-SOAK-CHECKPOINT.md](LAN57-CLOUD-SOAK-CHECKPOINT.md) for private source verification and test-only telemetry replay. Rebase nothing onto the live server and don't use real player data. Supply a least-privilege GitHub credential authorized for contents writes to this repo through the runner's secret mechanism; never put it in a command, input artifact, report or chat. The benchmark subprocess is given only a small allowlist of generic environment values and the lab flags, not publisher credentials.

```sh
python3 optimization/channels/test-durable-cloud-channel-soak.py -v
python3 optimization/channels/durable-cloud-channel-soak.py \
  --candidate /path/to/verified/sanitized/replay \
  --run-id lan57-YYYYMMDD-unique-suffix \
  --duration 1800 --runner-lease-sec 2100
```

Set `--runner-lease-sec` to the actual verified remaining lease in seconds, not an estimate. A unique ID is required for every fresh run. No job starts without a confirmed first commit on `optimization/auralis-channels`. A checkpoint overwrites the same file at most about once a minute (4 KiB maximum, no raw trace). It retains progress, last sample time, RAM and coordinator heap peaks, and approved numerical aggregates. An abruptly destroyed runner can leave a stale `running` record: it is **interrupted/unverified**, not a pass, and should not be resumed or stitched into a new measuring window. Two failed checkpoint publications stop an active run, and a final publication failure leaves no durable pass even if the local test exited successfully. Git blob CAS prevents overwriting a concurrent checkpoint or restarting an existing run ID.

A pass requires the actual subprocess to finish with exit 0, the full target time and expected poll count, no skipped/faulted presence calls, all six classes active in the last quarter, synthetic saves, and zero active world actors after idle. Transport is unit-tested with GitHub response fixtures; an independent authenticated runner has not been exercised. The comparator still uses 500 ms polling, so passing does not establish true-client 72/115/170 ms capacity or authorize stepping past 100. Separate realistic-cadence validation is still required before 150/300/500.
