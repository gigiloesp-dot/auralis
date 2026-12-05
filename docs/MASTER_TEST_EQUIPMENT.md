# Equipment playtesting

On the exact master-test host: **Pause → Settings → Testing**. Open an
active character first. **Raise to level 56** uses the normal XP curve and
point awards without changing quest progress. **Add to backpack** gives
the selected item in the selected valid rarity, without replacing an
equipped item or bypassing the normal equip requirements. The picker
shows eligible equipment for the active class, including accessories;
removed headgear and illegal rarity/level combinations are not offered.

Changing a character prepares a checkpoint of its saved slot first.
**Restore pre-test character** asks for confirmation, then restores
that checkpoint and reloads the scene. The checkpoint covers the active
character and backpack, not the shared vault. The normal settings UI and
the mutators are both disabled on any other host. No change was made to
character balance or the save format.

Mobile landscape controls share a lower anchor while keeping their existing
hit target sizes. The bottom offset still reserves the system safe inset;
mouse layouts are unchanged. Verify with the two browser suites against
staged output:
`AURALIS_URL=http://127.0.0.1:PORT node tests/browser-test-gear-settings.cjs`,
and `AURALIS_TEST_URL=http://127.0.0.1:PORT node tests/browser-hud-low-controls.cjs`.
