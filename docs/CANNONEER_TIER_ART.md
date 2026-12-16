# Cannoneer tier appearance

Approved cards 01–11 are displayed in their existing catalog order. Armor
requires levels 5/9/14/21/28/32/37/42/48/52/56; cannon levels are
4/8/15/22/27/33/38/42/48/52/56. The level-one Forge Apprentice A outfit and
Cannon B are unchanged. Existing gear IDs, class rules, rarity, item stats,
iron cannonball, attack timing, recoil, muzzle and all skill effects are
unchanged.

The five columns of `assets/equipment/cannoneer-tiers/parts.webp` are weapon,
chest, pants, gloves, boots. They are drawn from the three approved concept
sheets. Use `scripts/cannoneer-rig/pack-tier-art.py <reference directory>` to
rebuild the atlas. Item panels draw directly from those cells, and the same
painted samples shade the pose-fitted pieces. Torso, pants, gloves and boots
are independent; there is no helmet layer. Original baked poses retain grip
and occlusion, including during recoil and all active skills.

Fitted locomotion is packed in four-frame pages at the first encounter of each
group, retained across facings and paces; combat overlays have a separate
bounded retention limit. Changing equipment invalidates the old fit. The
targeted WebGL test exercises cold and repeated walk/run cycles across all
eight directions, combat and skills, all 55 gear icons, independent removal
and the unchanged level-one presentation.
