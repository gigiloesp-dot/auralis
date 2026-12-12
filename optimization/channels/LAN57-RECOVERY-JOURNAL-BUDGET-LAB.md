# LAN57 recovery journal resource budget

**Bounded Linux lab only.** Node 24.24.0, disposable directories on the cloud ext4 workspace, three completed repeats of the [benchmark](measure-recovery-budget.mjs). No server processes, production/desktop load, account saves, workflow, real actions, or WAN. The helper requires ext4 to avoid misleading tmpfs fsync; these are not physical Windows storage or power-loss results.

## Real, existing primitive: channel epoch fence

Used the exact audited `channel-epoch-ledger.mjs`, 96 begin+finish pairs per repeat across three synthetic channels. Begin p95 0.99–1.24 ms; finish p95 1.04–1.40 ms. CPU 28.0–35.2 ms across 96 pairs, 384 B logical append, 786,432 kernel process-accounted write bytes on each repeat. A fabricated clean ledger with 32,760 previous pairs reached 131,071 B against its real limit 131,072 B. It refused the next begin, retained identical bytes and reopened clean. This fence is for world epochs, **not** per-action reward journaling.

## Synthetic append + anchor rotation

Illustrative single serialized writer, not the game's high-water reducer. Real SHA-256 calls over synthetic action IDs, about 310 B each modeled intent, 128 recent [ordinal, hash] pairs, 96 fills for append and 16 rotations per pending-size cell. Rotation reads the existing segment, serializes the lane frontier plus pending intents, writes/flushes the temporary anchor, renames and flushes the directory, **then** retires the segment and flushes its directory. Readback verifies pending order, counts, and frontier. No command journal is changed outside the disposable directory.

| Pending intents | Final anchor | Rotation p50 (ms) | Highest completed-repeat rotation (ms) | Total CPU for 16 rounds (ms) | Largest standalone RSS / heap used (MiB) |
|---:|---:|---:|---:|---:|---:|
| 0 | 9,449 B | 2.18–2.59 | 7.46 | 7.0–8.5 | 46.66 / 8.48 |
| 24 | 16,878 B | 2.54–2.80 | 4.97 | 11.3–11.7 | 46.79 / 9.22 |
| 96 | 39,188 B | 2.49–2.85 | 5.49 | 14.4–15.4 | 47.91 / 9.64 |
| 512 | 168,083 B | 3.76–4.60 | 5.97 | 44.0–60.8 | 55.41 / 14.37 |

With only 16 per cell, p95 rounds up to the maximum; it is not a robust live tail estimate. An earlier exploratory 512-intent rotation reached 21.75 ms versus 5.97 ms in the finished repeats, underscoring variability. CPU totals include segment seeding and anchor readback, not just compaction. Memory is total process checkpoint sampling, not the incremental server footprint or a proven transient peak.

- Single append+file sync: p50 0.67–0.92 ms, p95 0.90–3.66 ms, maximum 6.55 ms. 96 appends produced 29,740 logical B and 421,888 kernel-accounted write bytes (~14.2×). `/proc/self/io` is not actual SSD write amplification or storage quota.
- 512-intent cell: 158,635 B source segment + 168,083 B anchor. During steady same-size rotation, old anchor + temporary successor + journal is up to 494,801 logical B per lane; at three simultaneous equal lanes, ~1.42 MiB (excluding metadata/copies and future records). Across 16 rounds, 5,227,488 logical B written (including segment seeding), 5,308,416 kernel-accounted bytes.
- Generic standalone atomic write+rename+parent sync p95: 32 KiB 1.94–3.92 ms; 128 KiB 2.99–3.22 ms; 512 KiB 4.89–6.96 ms. These are storage primitive comparisons, not application timings.
- Synthetic strict assay rejected 513 rows, 256 KiB + 1 and an ordinal gap, with old anchor and new segment byte-identical. This tests the harness gate only. It does not simulate hard power loss, atomicity across arbitrary engine state, final reducer wiring or a live writer.

## Implementation budget, not release settings

Start integration trials with a soft rotation trigger near 96 pending or 64 KiB, whichever occurs first; treat **512/256 KiB** as an explicit test guard, not a production capacity decision. At a guard or slow/failing storage, apply backpressure or maintenance before accepting more; never acknowledge uncommitted actions or drop recoverable intent. Keep the durable anchor before deleting a covered segment, and keep appending/coalescing off the coordinator's synchronous simulation/presence path until real contention and tail latency are checked.

Meter per lane: pending/oldest age, contiguous accepted/committed frontier, bounded bytes and peak old+new overlap, append and file/directory sync p50/p95/p99, rotate and retry duration, commit failures and backpressure, plus CPU/heap/RSS of writer and coordinator separately. Establish storage limits from real game receipts and actual Windows/cloud timings; no restart, rollout, or 100-player conclusion is implied.

```sh
node --expose-gc optimization/channels/measure-recovery-budget.mjs /path/to/verified/sanitized/LAN57 /path/to/disposable/cloud/ext4
```
