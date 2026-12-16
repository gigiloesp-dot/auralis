# Archer starter layers and personal gift chests

The Archer wears the level-one linen/leather torso, olive trousers, mid-calf
boots and leather cuffs as four separate slots. Tier 0 and the equivalent
legacy leather items use these layers. Unequipping hides only that garment.
The base neutral underclothes remain; higher-tier equipment keeps its prior
visual until it has its own art. Other classes' clothing art is unchanged.

The overlays use the actual selected source frame, origin, depth, reflection,
scale, rotation, tint and motion timing. Source banks cover eight facings,
walk/jog, fast run, all three current basic shots and all fifteen active skills.
They do not retime movement or the existing shortbow A. The equipment panel
uses the same renderer. Generates with `scripts/build-archer-starter-wardrobe.py`
from current original Archer atlas plus reviewed motion sheets. Atlas pages can
be inspected separately without re-encoding any source actor.

Personal chests are a backpack entry for new and existing saves. Open 1, 5,
10, 15, 20 in order. Claimed rewards are retained and no automatic equipment
replacement occurs. The next named chest appears immediately until the final
claim. The gift contains existing catalogue items (current closest unlocked
ring tier for level 10 and weapon tier for level 20). No duplicate rewards on
reload; a bag, potion-cap or save failure leaves the same chest available.
English, Russian and Spanish supported. The existing per-character level cap,
combat stats, potion mechanics and equipment restrictions are unchanged.

Checks: `node --test tests/starterGift.test.mjs`, `node tests/browser-starter-gift.cjs`,
`node tests/browser-archer-starter-wardrobe.cjs`.
