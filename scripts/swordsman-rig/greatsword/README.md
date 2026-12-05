# Warrior greatsword motion

With Pillow, NumPy and SciPy installed, run these commands from `scripts/swordsman-rig`:

```sh
OPENBLAS_NUM_THREADS=1 python greatsword/export_greatsword.py /tmp/auralis-greatsword
OPENBLAS_NUM_THREADS=1 python greatsword/export_starter_sword_art.py
```

The first command exports the trimmed atlas to copy to `assets/actors/heroes/base/swordsman-greatsword` and socket data to copy to `js/characters/animations`. The three strikes use the approved left-hand reach and return; walking/running samples the same grounded gait for all eight facings. These baked frames use the plain broad steel blade for all compatible swords to avoid duplicating the animation bank. No combat timing, socket calibration, or gear definitions are changed.

The second command regenerates the standalone starter weapon world sprite (168 × 32, grip at 30,16, tip at 162,16, faces right at zero rotation) and the matching 96 × 96 item icon under `assets/equipment/warrior-starter`.

For the linen outfit's movement optimization, run
`AURALIS_LINEN_EXPORT=/tmp/linen-gait node scripts/swordsman-rig/export_linen_gait.cjs`
from a complete runnable game checkout, then `python scripts/swordsman-rig/pack_linen_gait.py /tmp/linen-gait`.
This captures the same corrected body-matched painter as individual clothing
slots and packs them at the native moving sprite's half resolution.

For a cuff-only visual revision use `pack_linen_gait.py /tmp/linen-gait --cuffs-only` on a previously packed checkout.
This retains every torso, pants and boot frame and replaces only the cuff index slots.
