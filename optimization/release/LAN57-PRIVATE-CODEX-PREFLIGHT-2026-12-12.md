# LAN57 final soak: independent private runner preflight

The owner authorized one separate private Codex task using the saved Auralis configuration, with no paid resource added, no production laptop, and no real player data. On 12 December at 20:02:50 UTC, the existing Linux resource gate returned `block` (exit 2) on this separate executor.

| Start gate | Observed | Required |
|---|---:|---:|
| Effective CPU allocation | 2 cores | >= 4 cores |
| Effective usable container memory | 2,553,028,608 bytes (~2.38 GiB) | >= 3 GiB |
| Continuous no-extra-charge lease | Not confirmed | >= 35 minutes |
| Independent private telemetry storage | Not confirmed; workspace is overlay | Survives executor replacement |

Both sanitized input names and sizes were visible to the authorized task in its Library. It did not download, hash, materialize or upload them because the resource gate blocked first. No workload, third retry on the earlier Dot environment, public workflow/artifact, paid infrastructure, Docker deployment, Windows load, or production change was started. This is a genuine resource preflight on an alternative host, **not an Auralis benchmark** and not evidence that Auralis itself fails.

Do not reduce resource checks or switch to public inputs to make this a pass. Existing short exact-source tests remain valid in their limited scope. The 30-minute test still requires an authorized independent runner meeting the existing gates, with the final code manifest pinned. [Prior Dot executor limits](../channels/LAN57-CLOUD-SOAK-EXECUTOR-LIMIT-2026-12-12.md) and [runner requirements](../channels/LAN57-DURABLE-SOAK-RUNBOOK.md) still apply. Keep occupied-channel quarantine and production unchanged; the synthetic backup rehearsal is not a fresh production cut.
