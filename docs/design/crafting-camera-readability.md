# Auralis v142: workshop, zoom and readability

## Merchant workshop
Existing merchants open a compact Shop / Quests / Craft chooser. An unavailable service is shown disabled; teleporters are unchanged. Weapon merchants make weapons and shields; armor merchants make chest pieces, pants, gloves and boots; consumable merchants make jewelry and two enchantment scrolls. A character can make gear for another class, but equip requirements remain intact. Legendary crafting is not yet available; VIP still sells its existing stock. Crafting and upgrades are separate.

Recipes are deterministic; use the item catalogue's existing tiers and rarity rules. Review price, pictured materials, owned/required quantities and tappable source details. The crafting fee and material consumption are atomic with the new item and save. No real-money costs or online dependency.
- Regional ordinary mobs: 34% metal (1–3), or 21% fiber (2–3), mutually exclusive.
- Regional rare seal: 14% from minibosses and dungeon bosses, 26% from world bosses; one when successful.
- Low-level common items can cost 45 gold; a purple Lv15 bow costs 3,275 plus ingredients, including one seal; a purple Lv56 bow costs 41,120 plus ingredients, including two seals. Weapon/armor scrolls cost 7,300/4,300 plus Forest materials. Recipes intentionally do not undercut resale with self-generating gold.
- Dropped materials use the same loot pickup rules and backpack capacities as every other item. Other drop rolls, including catacombs enchantment scrolls, stay separate.

Crafting is inspired by the [official Karos crafting guide](https://karos.gamexp.com/about/other/craft/) (specialized sellers and material recipes), not its graphics or economy.

## Camera and clarity
Two fingers on world canvas scale the ordinary view 85%–165%. This keeps the fixed isometric angle; gestures on buttons and windows remain independent. Both map arrows use the same facing in the on-screen coordinate system while marker positions stay map-relative.

Ordinary monsters have no overhead name; injured HP bars stay, full names appear in the target HUD. Major bosses keep their overhead titles. NPC labels render at double text resolution with higher contrast; the minimap doubles its backing resolution without growing its footprint. The equipment window has a separate class portrait and a 640×520 figure preview with the existing live enchantment overlay.
