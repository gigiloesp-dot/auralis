# LAN57 channel switch exit/resume follow-up

Completes the previously unqualified exit/resume segment in the switch checkpoint. No additional runtime change and no production update. Isolated sanitized LAN57, synthetic accounts, headless Chromium. Base: integrated candidate `a1b012e`. Candidate: same base plus runtime `68e6b30`. Regression extension: `5edf378` on top of the test-only patch `77e8e77`. Never apply the test patches to production.

- Base, ordinary CH-1 → CH-2: passed (45.4 s).
- Switch candidate, ordinary CH-1 → CH-2: passed (43.9 s).
- Switch candidate, delayed/witheld confirmation, exact same-ticket recheck, then CH-2: passed (53.6 s). The existing browser assertions also prove one switch POST and actual pending receipt reads.

Every run exited to slots with successful HTTP leave, save and channel release; observed zero players and resumed on CH-2. Base and candidate ordinary runs both emitted an extra slot save after release that was rejected with 409 staleBinding. That was not introduced by the switch patch and did not interfere with returning to the same channel; it was not changed. Physical Android, production, and the broader release stability gates remain outside these tests.
