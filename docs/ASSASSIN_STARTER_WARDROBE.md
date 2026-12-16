# Assassin starter outfit A

The approved level-one visual is a sleeveless charcoal vest with a brown
diagonal strap and plum sash, fitted trousers, leather boots and wristguards,
and plain paired straight daggers. Current item IDs, gifts, stats and saves
stay unchanged. It applies to both the level-one catalog items and existing
equivalent leather items on Assassin. Archer keeps her own appearance.
There is no headgear.

`AssassinStarterWardrobe.js` reads the existing body frame and attaches only
the equipped garment layers. `assassinStarterDaggers.js` draws the existing
level-one weapon in both measured hands. Bag, Character, item details, shops,
storage and loot use the same item-art definitions. No separate animation
clock, damage, movement or chest logic is added.

To rebuild the fitted garment atlas, from the project root run
`python scripts/assassin-rig/elf_starter_export.py` with NumPy, Pillow and
SciPy installed. In a sparse workspace, pass the directory containing the
shipped Assassin base atlas, gait WebP and combo WebP as the first argument.
The rig and approved source stencil are in `scripts/assassin-rig/`.
The script writes the Phaser wardrobe multiatlas under
`assets/actors/heroes/base/assassin-wardrobe/`. A comparison sheet goes to
`/tmp/elf-starter-wardrobe-qa.jpg`; `--quick` draws only that sheet.
Wardrobe parts are warped in the pose rig, not resized over the final body.
When adding an animation bank later, bake its four independent overlays and
map that same bank in `AssassinStarterWardrobe.js`. New bespoke skill motions
are not part of this release; the current skill pose is already clothed.
