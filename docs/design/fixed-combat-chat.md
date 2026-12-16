# Fixed combat chat (v146)

- The top-left HUD keeps two thin resource bars (HP/MP) beneath the portrait and area name. Experience is a full-width 4 px passive line at the bottom, with an accessible progress value but no visible numbers or border. The four-line preview sits directly below at exactly the same width. It does not reposition when the target, map, quests or status icons change; the empty preview is transparent and has no visible label. Tap it to open the existing channel dialog.
- The selected channel fills the preview, plus sent and addressed received PMs in time order; preview selection does not mix in messages from other channels. Each channel keeps up to 50 entries for the session.
- The default is Info, with actual health lost, localized attacker name and usable XP credited. A kill at the level cap reports zero explicitly; it does not change XP rules.
- Multiplayer is still not connected. Only local echo and a validated, addressed receive path are available; the tests simulate an incoming PM.
