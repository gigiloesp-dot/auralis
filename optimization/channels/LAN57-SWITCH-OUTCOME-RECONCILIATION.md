# LAN57 channel switch timeout reconciliation

Isolated checkpoint, not a release or installation. In-world handoff only. The 9 s HTTP deadline and 6.5 s worker timeout are unchanged; character leave, party, economy, initial admission and working server are not changed.

The client reads the exact authenticated old token, visit, slot, destination and original ticket. It leaves pending handoffs alone and only replays the same operation when the server says it can be retried. Unknown is not failure: the user can recheck the same ticket even if the destination has filled. Presence and stale local saves for that exact visit are held until reconciliation. No fresh ticket is started for the unresolved path.

Apply `LAN57-switch-outcome-reconciliation.patch` to the sanitized exact installed LAN57 source overlay; the separate `.test.patch` adds synthetic delay injection and tests only, and must not enter production. Apply/reverse checked. Independently applied atop nonvisual integrated candidate `a1b012e`, content blob `27ce5003ba990056c9c7628ac6f22af62678e72d`.

Final combined tests: 2 passed. Real isolated server delayed destination activation by 10.4 s; a 9 s request timed out, followed by pending then confirmed CH-2. Wrong owner, visit and epoch returned unknown; repeated receipt reads preserved the revision/binding and counted one online actor (26.75 s). Chromium with confirmation withheld saw unknown, rechecked even when full, then entered CH-2 with exactly one switch POST (44.27 s). The focused branch stops after CH-2; ordinary exit/resume was not tested by it. An exploratory longer variant reached CH-2 but timed out in its later ordinary exit-to-slots locator. Do not treat this unrelated path as qualified. Android, whole coordinator restart receipt durability, and long-load qualification were not tested.

SHA-256: runtime `c9b6316f2c767644b0ad6ffec82660a5a00c80e9efbe8aa814a49c7382d4f1d6`; test-only `776a22bdec6e4fab40f56f182f93696125b7c6010441537985ac0e303e665914`.
