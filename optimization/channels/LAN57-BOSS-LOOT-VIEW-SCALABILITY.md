# LAN57 boss-loot view CPU scalability

The exact 688-source audit archive and hashes were verified. Both variants include the previously validated account-view and expired boss-loot reverse-index patches. The isolated candidate modifies only the read-only `server/accounts.mjs:bossLootView` filter order: prune already-expired rows as before, then skip the wrong channel, region, private space or beyond the **same exact radius** before computing the viewer ownership digest. It does not change item generation, drop times, visibility radius, ownership, reward/account writing or pickup logic.

## Isolated AccountStore ABBA

Node 24.24.0 on Linux cloud, synthetic records, two mixed distributions, 3,072 calls per block (24 batches of 128, reported p50 is the median of batch-normalized µs/view). No server and no WAN for this microbenchmark. Drop counts are synthetic simultaneous records, not an observed production distribution.

| Live indexed drops | Mixed nearby / far p50 before → after (µs/view) | Quiet area p50 before → after (µs/view) |
|---:|---:|---:|
| 24 | 15.23–20.61 → 1.09–2.04 | 15.19–15.27 → 0.45–0.45 |
| 96 | 54.31–59.50 → 3.94–4.87 | 61.13–62.29 → 1.99–2.10 |
| 512 | 352.90–388.45 → 18.72–18.94 | 382.67–384.07 → 11.32–11.48 |

At 512 mixed, CPU time measured across each block was ~375–379 µs/view versus ~20.65 afterward; returned item counts were identical. The shape that benefits is many same-realm records outside the viewer's radius. In an additional **all 96 in range** run (1,024 calls/block), median ranges overlapped: 71.89–74.72 → 70.85–73.30 µs/view. Do not extrapolate to actual server capacity, FPS, Windows, or levels of ordinary loot. This does not remove the O(n) lifetime sweep or claim a RAM reduction.

## Behavior gates

- Current `bossLootView` results matched byte-for-byte throughout 96 mixed-case comparisons across synthetic viewpoints and expiry windows, plus 40 dense-case comparisons with exact radius boundary (+0.01 outside), open/reserved, cross-channel/cross-map, private, missing and nonfinite coordinates. Every timed block also matched returned item counts.
- On a separate reconstructed LAN57 loopback copy **with the candidate patch applied**, existing native boss/party award and guarded loot recovery after a synthetic worker crash passed (1/1, 22.4 s).
- No production/desktop access, live main/stable changes, independent 30-minute run, or data external sharing. No deployment authorized by this report.

## Reproduce

On disposable cloud-only exact-source replay, apply the prior account-view and expired-index patches to `server/accounts.mjs`, preserve that file as variant A, then apply [scope/radius filter candidate](LAN57-boss-loot-view-spatial-shortcircuit.patch) and copy the updated file to `server/accounts-scope-lab.mjs`. Restore A to `server/accounts.mjs`. Run the [microbenchmark](measure-boss-loot-view.mjs) with the verified replay path and a disposable work path, optionally `--dense`.

```sh
node optimization/channels/measure-boss-loot-view.mjs /path/to/verified/replay /path/to/disposable/cloud
node optimization/channels/measure-boss-loot-view.mjs /path/to/verified/replay /path/to/disposable/cloud --dense
```

For the integration regression, use the sanitized smoke assets, restore the qualification test fixture, overlay the audited source, apply all three `accounts.mjs` patches, then run `node --test --test-reporter=tap --test-name-pattern '^native boss death freezes' server/channel-lab.test.mjs` strictly in isolation.
