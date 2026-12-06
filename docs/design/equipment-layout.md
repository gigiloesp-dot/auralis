# Equipment panel and quick item row (v145)

- The two quick-use targets keep their 44 px hit areas; empty labels and equipped icons sit directly on the HUD without decorative frames.
- Left column: chest, trousers, gloves, boots. Weapon is centered under the hero. Right: amulet, Ring I, Ring II, shield. Only Paladin can equip shields; old equipped shields are preserved until explicitly removed, with a separate remove-only action to prevent losing items from legacy saves.
- Ring II is a saved equipment position, not a catalog item type. Both items add their own stats. The backpack fills the first available ring position; when both are occupied it replaces Ring I by default. From the Character panel the chosen position is honored independently.
