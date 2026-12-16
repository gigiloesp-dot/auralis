# Warrior skills
The original warrior cast IDs and unlock levels are kept. The ten added
actives and six automatic ranked passives are localized in RU/EN/ES. Actives
use the usual four slots; passives require no slot. The rank gates permit
rank V across the set at character level 54 without discarding saved ranks.

Only the Warrior gets this new kit. The asset banks cover all fifteen active
motions on the registered body in eight directions. Built-in weapon art and
the existing three basic attacks remain in use. The greatsword and its
separate three-hit animation preview are not part of this release.

To rebuild the motion asset bank from source:
```sh
OPENBLAS_NUM_THREADS=1 python scripts/swordsman-rig/skill_export.py
```
