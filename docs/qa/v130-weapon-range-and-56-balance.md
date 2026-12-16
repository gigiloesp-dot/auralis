# v130: weapon roll and unenchanted progression audit

- Weapon attack keeps the previous minimum; maximum is exactly 30% above it (rounded internally to four decimals). Each damage calculation with a weapon rolls between these bounds; fixed attributes and jewelry are unchanged. The character screens show the full unbuffed base range before crits, skills, movement penalties, and target mitigation. Item cards, comparison, loot and the shop show the weapon's own contribution. Displayed attack and defense use at most one decimal.
- No changes to NPC/monster damage, XP tables, drops, armor values, saved data, or enhancement. The modeled full quest route uses the real quest acceptance, objectives, claim and XP rules, simulates a single easy clear for each required dungeon, and includes XP from required fights. It does not model travel, material drop luck, dodges, full physical-device play, or class-specific solo boss feasibility.

| Region | Levels after area | Extra kills, all mapped quests | Extra kills, leave at the goal | Extra kills, all except major outdoor bosses |
|---|---:|---:|---:|---:|
| Forest | 25 | 0 | 0 | 69 |
| North | 38 | 3 | 29 | 5 |
| Ancient | 42 | 0 | 201 | 149 |
| Desert | 56 | 1 | 865 | 486 |

Recommendation: keep XP unchanged until the intended quest pacing is decided. Leaving at the recommended level while skipping open high-level quests causes a large XP gap. In the full route, the modeled desert path before Lv56 includes the Lv54 Phoenix bounty, but does not require the Lv56 Stone Giant. If major outdoor bosses should be optional for solo leveling, move a share of experience into ordinary one-time contracts, especially in the Desert and Ancient Lands. The model picks the best level-eligible ordinary camp if no one-time quest is available, so counts aren't guaranteed for casual farming.

On the real Lv56 mantis descriptor, with comparable Lv56 Mighty gear, no stat spend and no enhancements, it takes 11–18 ordinary outgoing hits across classes under the static midpoint calculation. Incoming ordinary physical attacks remain 100 paladin and 190 cannoneer under the controlled build; 111/206 from the owner's Android run were already accepted as-is. Reproduce calculations with `node scripts/audit-level-56-balance.mjs --finish-map` and without the flag. Add `--skip-major-bosses` to the full route to omit outdoor world/large bounties, keeping minibosses and easy dungeon clears.
