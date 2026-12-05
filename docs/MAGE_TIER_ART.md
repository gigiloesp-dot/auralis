# Mage wardrobe and staffs

Approved Mage sheets 01–11 were converted into one compact static atlas using
the exact garment and staff illustrations. Clothing levels are 5, 9, 14, 21,
28, 32, 37, 42, 48, 52 and 56. Staff levels are 4, 8, 15, 22, 27, 33, 38, 42,
48, 52 and 56. Approved level-one clothing B and amber staff B remain in place.
No item IDs, stats, tiers, rarity, animation lengths, saves or spell
parameters were changed.

Three principles carry over from the mobile performance fixes:

1. The item cards and on-character pieces both reference the same artwork.
   Chest, pants, gloves and boots are independent; the longer wardrobe hem
   belongs to the chest slot and leaves the character when that slot is empty.
2. Use the existing authored pose masks and the shared GPU material pipeline
   for the higher-tier garments. Staff and robe hems are immutable atlas cells;
   their positions come from the already registered body and hand points.
   No costume texture is drawn or uploaded on a new turn or spell pose.
3. The light on each staff stays at its painted crystal, using the existing
   projectile/skill coordinate. Taking off the staff also takes off its light;
   menu and world views share the same pieces.

Rebuild from the three approved images with
`python scripts/mage-rig/pack-tier-art.py DIRECTORY_WITH_APPROVED_BOARDS`.
Browser regression uses a restored level-56 slot and 11 equipment ranks,
including cold turns, saved gear, casting, UI icons, independent slots, and
the level-one starter. This does not substitute for physical Android review.
