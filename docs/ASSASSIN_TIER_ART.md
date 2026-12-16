# Assassin equipment tiers

The approved 01–11 cards supply all costume art and two separate dagger
illustrations per tier. Clothing levels are 5, 9, 14, 21, 28, 32, 37,
42, 48, 52 and 56. Dagger pair levels are 4, 8, 15, 22, 27, 33, 38, 42,
48, 52 and 56. Level-one outfit and daggers A, item IDs, combat balance,
rarity presentation and the save format remain unchanged.

Icons and world sprite materials share one immutable WebP. Fitted
layers reuse the existing body pose, including casts. Each dagger's
grip is registered to the existing right or left hand. The hilt is
under the painted fist; the blade follows the hand's foreground or
background depth. The last pair preserves its separate violet and
turquoise inlays. Texture setup happens at world load; changing pose
never bakes, loads or uploads another fitted garment texture. Canvas
fallback uses fixed tones, without generating pose textures.

Reproduce with
`python scripts/assassin-rig/pack-tier-art.py PATH_TO_APPROVED_BOARDS`.
The original sheets are named Auralis-assassin-01-04.png,
Auralis-assassin-05-08.png, and Auralis-assassin-09-11.png.

The regression `tests/browser-assassin-tier-equipment.cjs` checks all
tiers in mobile landscape Chromium, including eight directions, three
basic attacks, all active skills, hand depth, cold reload, independent
unequip and the shared shop/character icons.
