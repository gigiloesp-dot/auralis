# LAN57 Android performance QA package

Prepared a private, isolated LAN57 preview package with three fresh launch profiles:
- baseline: 688-file installed source manifest, both input archives verified;
- patched: the collected LAN57 presence/travel, early atlas, outdoor/dungeon terrain and static dungeon texture patches;
- wall-cull: precisely the WebGL frustum candidate on top of patched; same entire asset corpus.

The launcher copies to temporary directories, invents credentials/characters, uses an isolated server on 127.0.0.1 with an OS-assigned port, transfers no production environment variables, and neutralizes the production shortcut in its local copy. No production service or data touched. Device testing uses USB ADB reverse, one synthetic test account, and a full LAN57 game/assets directory already available to the owner; preview never writes there. Both comparison arms must report the same entire staged asset hash. Included smoke assets do not represent the complete installed art and are explicitly marked in every exported sample as ineligible for performance qualification. This package is a Chrome/PWA preview, not an APK or a deployment.

## Collector

The recorder uses 45-second explicit opt-in samples, bounded typed arrays, browser rAF and independent Phaser POST_RENDER deltas, mean / 1% / 0.1% low and p50/p95/p99, WebGL vs Canvas metadata, a coarse software GPU indication when the browser exposes renderer info, and the same asset fingerprint in the output. It does not record inputs, sessions, names, account data or URLs, and it does not transmit any JSON. Window background, resize, WebGL loss, invalid elapsed length or no rendered frames invalidate the result. It hides itself while recording.

## Reproduction on a sanitized tree

Use the clean and reconstructed safe replay archives described by LAN57-SOURCE-MANIFEST.json and prior source rebase reports. Preserve the 688 original files for baseline and use one curated smoke asset corpus for all arms. Install the pinned dependency with `npm ci --ignore-scripts`. Copy the recorder and launcher into `qa/`; place changed client sources under `qa/patched/game/js/` (include the added visibleMonsterAtlasWarmup.js) and list their paths relative to app root in `qa/files.txt`. Add the two client files from the WebGL frustum candidate to the same structure under `qa/wall-cull/` with index `qa/wall-files.txt`. No world/economy file belongs in those overlays. The infrastructure artifacts/archives and raw captures stay out of public Git.

Run `node qa/start.mjs --variant=baseline --smoke --self-test` and repeat for patched and wall-cull. `android-qa-browser-proof.mjs` takes the package root and variant, with local PLAYWRIGHT_MODULE and CHROMIUM_BIN configured. It tests login/selection/menu/dungeon, rejection of resize, a full measurement window, local JSON export, correct provenance and zero off-loopback HTTP requests. It asserts no FPS target and does not qualify Android. The device checklist is included in the private package. Use patched/wall-cull/wall-cull/patched on identical routes and conditions; keep the work server unchanged.

## Verified for this package

All three loopback synthetic-login self-tests passed. Fresh isolated Chromium sessions for patched and wall-cull each authenticated through the game UI, selected the channel and starter character, entered the old mill dungeon, rejected a resized sample, captured a full 45-second valid sample, and downloaded a local JSON with correct variant/asset provenance. No uncaught page errors or off-loopback HTTP requests. The reduced smoke assets lack some scenery; the archive therefore is not an art completeness certification. The release-like frustum profile remains an explicit device arm. No claim has been made about mobile GPU frame times, USB/Windows execution, or sustained channel load on the host.

Full room and map-family qualification: [LAN57-DUNGEON-WALL-FRUSTUM-QUALIFICATION-2026-12-12.md](LAN57-DUNGEON-WALL-FRUSTUM-QUALIFICATION-2026-12-12.md). Portable archive SHA-256: `72f67514e41d801d948f43ddd6cbfe4a4d78b8c061de90c494c84d827521a7ec`.
