# Fixed combat chat (v146)

- The safe-area-width top HUD has three compact resource bars in one row. The next row has four message lines; it does not reposition when the target, map, quests or status icons change. An empty preview contains no label. Tap it to open the existing channel dialog.
- The selected channel fills the preview, plus sent and addressed received PMs in time order; preview selection does not mix in messages from other channels. Each channel keeps up to 50 entries for the session.
- The default is Info, with actual health lost, localized attacker name and usable XP credited. A kill at the level cap reports zero explicitly; it does not change XP rules.
- Multiplayer is still not connected. Only local echo and a validated, addressed receive path are available; the tests simulate an incoming PM.
