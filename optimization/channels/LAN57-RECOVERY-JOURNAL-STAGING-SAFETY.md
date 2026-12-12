# Recovery journal temporary staging after interruption

All tests use disposable synthetic files on Linux cloud ext4, cooperative exclusive `flock --nonblock --no-fork` held by the writer, and real process termination. No running LAN57, Windows, file-system fault injection, power-loss claim, or repeat timing benchmark.

## Fixed slot: bounded and fail-closed

The [earlier storage-budget harness](measure-recovery-budget.mjs) already uses a fixed `.synthetic-next` path and exclusive creation; a killed writer can leave one orphan but cannot open another stage in that lane. [Standalone lab helper](recovery-journal-stage.lab.mjs) uses the same fixed-slot sequence and adds an explicit 1 MiB per-slot cap and normal-unwind cleanup only for the slot that the same invocation created. It is not a production cleanup or automatic recovery policy.

Three tests passed in 0.8 seconds:

1. **Before rename:** kill writer immediately after temporary bytes were flushed; old anchor and source journal are unchanged. Five fresh exclusive lease holders successfully retook the lease, but all refused to create the already occupied stage. Directory retained exactly one stage, one anchor, one journal and the persistent lock inode; all three data files remained byte-identical across retries.
2. **After rename, before parent-directory flush:** kill writer; replacement is readable in this process-exit test, no staging slot remains, and original source journal is retained. The test does not infer a durable successful response or select which anchor would survive real power loss.
3. **Ordinary throw and excessive input:** reject over-cap bytes before creating a stage; pre-rename throw cleans only the stage its invocation opened, with the old anchor and source journal unchanged.

```sh
AURALIS_LAB_EXT4_ROOT=/path/to/disposable/cloud/ext4 \
  node --test optimization/channels/recovery-journal-stage.lab.test.mjs
```

## Separate candidate risk: UUID staging

`occupied-recovery/activation-retry.lab.mjs`, blob `cc1e1476d6122f990b0411a1659a908ce2ddcc4e`, still generates a different UUID temporary filename for each replacement. A private copy instrumented with SIGKILL after the file flush but immediately before rename accumulated **1, 2, 3, 4, then 5** orphan files over five fresh exclusive lease acquisitions. Canonical synthetic world and account files remained byte-identical. Prior tests for interruption **after** durable milestones do not cover this temp-file-growth boundary. The lease serializes cooperating writers but does not bound UUID residue. This adjacent lab and production paths were not modified.

## Safe cleanup gate before integration

Use at most one fixed, exclusive stage slot per known artifact/active lane; enforce a per-slot byte cap before writing and reserve disk space for journal + old anchor + staged successor together. Do not retry endlessly on a stale stage. On uncertainty keep the channel quarantined and **retain** the old anchor, journal and evidence; never delete from a wildcard, age, filename prefix, or size check alone.

An automatic cleanup would require a separately qualified recovery step: obtain the same exclusive lease, prove the prior writer is gone and the lane/epoch/transaction still match, then verify authoritative anchor contents plus the full replay interval and receipt frontier against the retained segment. Only if the orphan is proved uncommitted and reconstructible from the canonical anchor/segment may a trusted recovery step remove the exact synthetic stage and sync the directory before rebuilding. If replacement may have occurred, reconcile old/new durable anchors before retiring any segment. This step is **not implemented** here; fail-closed blocking is intentional. No quarantine is removed.
