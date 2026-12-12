# LAN57 multi-step request deadline audit

Read-only review of the sanitized exact installed LAN57 (source manifest supplied separately). No production traffic, settings, saves, or changes. The previous presence-only patch does not change any operation below.

## Channel switch

- `game/js/onlineAlpha.js`, `request` and `pickChannel`: `channels/select` has a 9,000 ms total browser timeout. Its in-world call can try the same ticket up to three times, with 300 ms and 600 ms gaps after an uncertain error. `channels/prepare` only validates coordinator state and issues a ticket; it does not invoke a worker.
- `server/start.mjs`: while the original request is switching the account, the general POST guard returns 409 `busy` before the select replay path. A completed switch result can be replayed with the original authenticated ticket and epoch for 45 seconds. `GET /api/channels/current` requires the current binding token and gives a null binding for the old epoch; after a lost switch response it cannot distinguish an unfinished transfer from a completed transfer with a new token.
- `server/channelBridge/bridge/coordinator.mjs`, `transfer` and `completeTransfer`: the normal success path awaits source freeze, source receipt acknowledgement, source detach, and destination activate in sequence. The worker RPC deadline of 6,500 ms is per RPC, not per HTTP request.

### Bounded model, not a production or end-to-end reproduction

Giving those four replies 6,000, 4,000, 2,000 and 1,000 ms respectively meets every individual deadline and finishes at 13,000 ms, without counting HTTP overhead. The first client wait ends at 9,000 ms and both retries can meet the still-active switch and be rejected at about 9,300 and 9,900 ms. Thus the client can exhaust all attempts and show failure before the permitted first request has finished. No duplicate switch or data loss is established by this model.

## Other operations

The character-switch variant of `POST /api/world/leave` still has a 6,000 ms browser budget. In the process bridge it awaits source freeze, receipt acknowledgement, and hide in sequence. The regular leave uses freeze, materialization, acknowledgement and detach. Neither route should inherit a global timeout increase or a generic replay rule. The optional boss-group laboratory party path can also await a cross-worker pause followed by sync; that does not establish a production problem for ordinary party requests.

## Release gate

No runtime patch here. Do not paper over this with broad longer timers, a fresh switch ticket, or retries of unrelated economic operations. A channel-specific fix should expose a bounded, authenticated read of the outcome for the exact existing ticket/old binding (pending, completed with bound response, or explicit terminal failure); it must not allow stale tickets to disclose a different current binding. Verify late success, lost HTTP confirmation, busy/pending, stale ticket/epoch, crash before and after ownership moves, and an unchanged account revision on replay. If proof is unavailable, retain the unknown outcome and the existing server-side ownership fences.
