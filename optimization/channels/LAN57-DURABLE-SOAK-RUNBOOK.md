# LAN57: durable benchmark on a separate runner

The previous two Dot attempts were interrupted by executor loss and do not count. The isolated exact-source 90-second control is in [LAN57-cloud-baseline90.json](LAN57-cloud-baseline90.json). No third long test was started on that executor.

## Runner availability

- Connected inventory: live Windows and the same Dot cloud computer. Neither is appropriate for the next acceptance run. The Dot's CLI additionally has no GitHub authentication configured (the app connector can save code and compact reports, but it does not give a subprocess a credential).
- There is a saved, independently provisionable Codex cloud configuration named **auralis**. It mounts the repo at its default `main` ref; use a read-only clean sandbox and prepare the optimization ref separately. The signed private Library inputs, quota, uninterrupted 35-minute lifetime and narrowly scoped checkpoint writer have **not** been verified in that configuration; do not treat it as available to run yet.
- Repository metadata confirms `gigiloesp-dot/auralis` is public. Do not use its issues, comments, workflow logs or artifacts to store private inputs or telemetry. [Standard GitHub-hosted Linux on public repositories](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) is free and provides 4 vCPUs / 16 GB; this is a practical independent compute fallback **only after** exact inputs can be handed off privately, underlying public logs are verified clean, and off-runner telemetry is verified. Public GitHub Actions alone does not provide the persistent telemetry mount. No workflow/deployment was created as part of this check.
- Before a long launch, verify all of: isolated Linux executor with a known remaining lifetime of at least 35 minutes (65 for a 60-minute target), current quota without charges, inputs present privately and validated by SHA-256, Git checkpoint access, a separately mounted private storage path verified readable from a replacement executor after the first one exits, enough free RAM (minimum 3 GiB; abort below 1.5 GiB) and dedicated CPU headroom. Once qualified, launch once and observe the first external checkpoint; do not lower safeguards or use the live machine.

## Run

Follow [LAN57-CLOUD-SOAK-CHECKPOINT.md](LAN57-CLOUD-SOAK-CHECKPOINT.md) for private source verification and test-only telemetry replay. Rebase nothing onto the live server and don't use real player data. Supply a least-privilege GitHub credential authorized for contents writes to this repo through the runner's secret mechanism; never put it in a command, input artifact, report or chat. The benchmark subprocess is given only a small allowlist of generic environment values and the lab flags, not publisher credentials.

```sh
python3 optimization/channels/test-durable-cloud-channel-soak.py -v
python3 optimization/channels/durable-cloud-channel-soak.py \
  --candidate /path/to/verified/sanitized/replay \
  --telemetry-root /separate/private/benchmark-telemetry \
  --run-id lan57-YYYYMMDD-unique-suffix \
  --duration 1800 --runner-lease-sec 2100
```

Set `--runner-lease-sec` to the actual verified remaining lease in seconds, not an estimate. A unique ID is required for every fresh run. Confirm the private mount is a separate filesystem and not a local overlay/tmpfs. Then prove provider-side durability before any long run: write a random, non-secret probe, sync it, stop the test executor, and read the identical value from a replacement through the same mounted storage. A different filesystem alone is not proof of persistence. Neither production nor the backup folder is a telemetry destination.

The supervisor creates one bounded numerical snapshot per minute in the external per-run directory (4 KiB each, at most 70; no raw requests or credentials), using atomic replace and file/directory sync. Git gets a compact start checkpoint and one final or orderly interruption result, not a series of commits. Two inaccessible durable snapshots stop the job. A hard executor loss can leave the Git record stale, but successfully synchronized telemetry must still be readable independently if the mount is valid. Do not stitch old snapshots into a new run. Every loss stays **interrupted/unverified**; only a new continuous run can qualify.

A pass requires the actual subprocess to finish with exit 0, the full target time and expected poll count, no skipped/faulted presence calls, all six classes active in the last quarter, synthetic saves, and zero active world actors after idle. The supervisor and Git transport are tested with synthetic data/fixtures. A child process abruptly exited after writing snapshots and an independent reader found them unmodified; no provider-side runner-loss test or authenticated long run was performed. The comparator still uses 500 ms polling, so passing does not establish true-client 72/115/170 ms capacity or authorize stepping past 100. Separate realistic-cadence validation is still required before 150/300/500.
