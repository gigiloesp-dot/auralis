# World arrivals and capital residents

The Forest, North, Ancient Lands and Desert each have an opaque loading card
with their existing capital art, local colors, a short wish and rotating
travel advice in Russian, English and Spanish. The percentage is based on
asset loader progress and subsequent playable-world milestones. Until the
destination camera has painted, its nearby chunks are in place, and the
player pose has been drawn, the cover stays up and gameplay input is held.
The displayed 100% is the final painted milestone, not a countdown. A stalled
optional atlas can use the engine's existing fallback after the readiness grace
period instead of trapping the player.

The cover is used by new games and continued saves, reload/import, NPC and
scroll travel, gates, dungeon exits and entries, and respawn. Saved travel is
still transactionally validated by the existing travel code; rejected travel
restores the original world and dismisses the cover without reporting 100%.

Only passive ambience was reduced in the four capitals: Forest 9 → 3,
North 13 → 4, Ancient 11 → 4, Desert 13 → 4 (46 → 15 total). Each retains a
stationary talking pair and a castle-loop walker; the larger groups still have
another pacer. Merchant, quest, named and teleport NPCs, services, navigation,
geometry and save coordinates were not changed.

Verification: mobile browser covered all four themed arrivals, new/resumed
saves, real NPC touch travel, a return scroll from paused inventory, dungeon
entry/exit, and rollback after an injected staging failure. Ambient resident
tests cover all four capitals and unchanged service NPCs.
