# Archer skill expansion

The Archer has 15 active and six trainable passive skills that act automatically; the other five
classes are intentionally unchanged. The five original actives retain their IDs,
ranks, unlocks, mana costs and cooldowns. Four assignable combat slots and saved
assignments are unchanged. All Archer skills unlock through level 40.
Ranks have individual level gates: an unlock at level 5 requires levels
5, 10, 16, 23 and 31 for ranks one through five; a level-40 skill can still
reach rank five at level 54. Historical ranks remain usable and are never
removed by the new gates. New temporary combat statuses are not stored in a save.

| Level | New active | Gameplay role |
| ---: | --- | --- |
| 3 | Throughshot | Line with decreasing damage through up to three targets |
| 8 | Briar Sting | Single hit followed by venom ticks |
| 10 | Falling Step | Arrow and collision-checked backward movement |
| 15 | Trail Mark | Temporarily increases Archer damage against one target |
| 17 | Forest Echo | Impact followed by up to two short, weaker bounces |
| 23 | Frostshard | Splash damage and slow around the impact |
| 26 | Wind Mantle | Self-only shield reduces the next damaging hit |
| 34 | Last Trace | Damage bonus calculated at impact below 30% target HP |
| 37 | Vine Draw | Pulls ordinary enemies without moving bosses |
| 40 | Ash and Sparks | Three timed pulses at the chosen location |

The six Archer passives are learnable at levels 1, 4, 8, 16, 28 and 40.
They grant defense, stationary critical chance, discounts on new skills,
bonuses for long-range direct skill hits, MP refunds on finishing hits and
shorter new-skill cooldowns. They work automatically once learned and never
use action slots. The 21 rank-five skills cost 105 points; regular progression
grants 106 points by level 54 and four further points at 55–56. The existing
intrinsic class defenses and basic-attack cadence remain unchanged.

Design references: [Final Fantasy XIV Bard](https://na.finalfantasyxiv.com/jobguide/bard/)
for the separation between repositioning and periodic damage, and
[Guild Wars 2 Ranger](https://wiki.guildwars2.com/wiki/List_of_ranger_skills)
for distance and positional control. The names, parameters, effects and icons
are specific to Auralis. Combat effects and skill choreography are separate. The 15 active moves have
separate timing curves, hand positions and bow angles in all eight directions.
Focus raises the free hand; Wind Mantle reaches forward. Neither draws the bow.
The painting recipe in `scripts/build-archer-skill-poses.py` reproduces the atlas
from the neutral Archer body and existing grounded gesture art. Casting still
uses the existing combat clock and never adds projectile hits or cooldowns.
