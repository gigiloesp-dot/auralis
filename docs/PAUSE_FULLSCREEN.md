# Fullscreen from the pause menu

The user can enter or leave fullscreen from Pause in Russian, English or
Spanish. The browser's own fullscreen API runs in the tap handler, and
fullscreen applies to the whole document, including the HUD and dialogs.
The Phaser canvas is resized from the new viewport after fullscreenchange
as on normal viewport resize. The game stays paused until Continue.

The mode does not install an application, navigate to a different address,
rewrite local saves or change the asset cache. A browser that rejects the
action gets a localized explanation. After reload, browsers may require a
fresh tap to enter fullscreen again.

Regression: real touch in landscape Chromium, fullscreen enter/exit plus
resize, all three languages, unchanged saved hero/equipment and reload,
and a simulated denial. This is not a physical Android or embedded-WebView
guarantee.
