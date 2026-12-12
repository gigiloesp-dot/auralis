# LAN57: isolate the background channel receipt pump

Status: tested candidate; not deployed. Work used a clean LAN57 Windows Smoke replay (archive SHA-256 `682319d8a4db323b2c862ad7ae47fc90a35869a8312b465e8549cdd246652d9d`), three real Node child processes, loopback and synthetic accounts only. Installed-source inventory confirmed coordinator and world-child content matched after normalizing line endings; account turn gate matched byte-for-byte.

## A/B
In a disposable copy, hold only the first CH-1 `drain` response for 1,400 ms by awaiting in the worker's IPC handler before running the normal handler. Log IPC drain arrival time with Date.now() alongside the beginning and end of the hold; count new drain requests inside the observed hold window; other RPC types were not delayed. Poll cadence was 200 ms.

| Candidate | Observed hold | Subsequent CH-1 drains during hold | CH-2 | CH-3 | Workers reporting healthy after hold |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unmodified | 1,401 ms | 0 | 0 | 0 | 3 |
| Per-channel lanes | 1,400 ms | 0 | 6 | 6 | 3 |

Real HTTP tests (5 of 5): admission/fenced transfer/combat isolation; party and atomic gold trade across a switch; cross-channel consignment; durable shared private-room kill award; pending solo boss award after a worker crash. Deterministic scheduler test (1 of 1): healthy progress under a stalled lane, recovery after rejection, no overlapping drains on one lane including worker replacement.

Apply beside a sanitized replay of the current installed files: `git apply --ignore-space-change --check PATH/LAN57-independent-receipt-pumps.patch` then `git apply --ignore-space-change PATH/LAN57-independent-receipt-pumps.patch`. Reverse-check and undo using `git apply -R --ignore-space-change`. Unit: `node --test server/channelBridge/bridge/receipt-pump.test.mjs`.

The existing account turn gate, token/slot/channel fences, durable writes before acknowledgement, and per-channel PvP/boss/ordinary receipt order remain in use. Stale worker callbacks do not enqueue normal receipts after a lane has been replaced. This removes one background dependency only. Shared storage/coordinator outages, shared party operations, full occupied-world recovery, general production capacity and physical Android behavior are not established by this test. No production service or data touched.
