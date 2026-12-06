# Paladin equipment tiers

The approved 01–11 equipment cards supply the palette and artwork for the
Paladin. Chest, trousers, gloves, boots and shields unlock at 5, 9, 14, 21,
28, 32, 37, 42, 48, 52 and 56. Her short swords unlock at 4, 8, 15, 22,
27, 33, 38, 42, 48, 52 and 56. Equipment IDs, statistics, rarity rules,
save format, slot independence and level-one outfit A / sword A / shield B
are unchanged. Other classes' equipment is unaffected.

The bag, Character, shops, ground loot and storage use the same immutable
WebP atlas as the world rig. Artifact textures are loaded before play. The
GPU fits armor to the authored local pose masks; heavier hip plates follow
the legs and are owned by the chest slot. Both hand-held items use the
existing registered hand sockets and rear/foreground ordering including
the shield bash. The compatibility Canvas renderer uses a static tint for
clothing, without building any new pose-specific textures.

Reproduce the atlas with
`python scripts/paladin-rig/pack-tier-art.py PATH_TO_APPROVED_BOARDS`.
The original boards must retain the names Auralis-paladin-01-04.png,
Auralis-paladin-05-08.png and Auralis-paladin-09-11.png.

The regression `tests/browser-paladin-tier-equipment.cjs` uses mobile
landscape Chromium to compare icons and distinct renders, drive 8
directions, walking, running, all 3 basic attacks and 15 abilities,
and check that cold turns and casts do not upload wardrobe textures.
