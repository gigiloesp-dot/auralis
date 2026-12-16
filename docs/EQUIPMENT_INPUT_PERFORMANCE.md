# Equipment rendering: input-performance gate

In Auralis v117 the Archer wardrobe used an entire 40-frame movement page to
show one standing pose. It also compiled other directions in a background
idle callback that could continue behind the character menu. These unnecessary
jobs were confirmed. The player's specific complete Android freeze was not
reproduced; the exact cause of that freeze is still unverified. Rings and
amulets did not cause it independently in the browser fixture.

In v118, loading an Archer or opening Character requires only the selected
standing pose; movement pages are created on demand and reused across facings.
The Swordsman's existing tier gear uses static textures and does not create
runtime textures for walking or running. Art, stats and save data are unchanged.

For other class outfitting:

- Prefer static fitted sprites; if dynamic fitting is necessary, use bounded
  packed pages. Never redraw or upload new textures every frame. Release stale
  pages after equipment changes.
- Do not prepare unused movement pages while loading a character, idle,
  or while a menu is open. The Character preview needs only a standing pose.
- Exercise all released tiers with each piece alone, matching and mixed
  outfits, jewelry, and both movement speeds in eight directions. Test a
  saved slot and menu interactions, not only a newly created character.
- Measure cold creation separately from a repeated loop, and require zero
  texture uploads once the same movement frames have already been visited.
- Chromium emulation is a regression check, not physical Android acceptance.

v118 test matrix: 11 tiers per class, 55 isolated pieces, 11 mixed sets and
11 Character panel opens for each of Archer and Swordsman. Each class
rendered 25,861 checked poses. No repeated movement uploads on either
class; the Swordsman also had zero cold movement uploads. The test slot
with level-21 chest and pants, a level-27 bow, a ring and an amulet was
saved, loaded again, and its Character panel opened.

Tests: `tests/browser-tier-equipment-input-cost.cjs`,
`tests/browser-archer-tier-cache.cjs`,
`tests/browser-swordsman-tier-equipment.cjs`.

## Cold directions and combat follow-up (v119)

A physical Android retest found the remaining case that the warm-loop gate
missed: start an existing equipped Archer, enter a previously unseen facing, or
enter an unseen shot pose. Input recovered when the pose data had been generated;
leaving the game and reopening reset the cache. This is separate from network or
equipment statistics.

The WebGL Archer pipeline now colors the original loaded pose masks directly
from the loaded equipment sheet. It synthesizes no fitted armor canvas or atlas
on a turn, a normal shot, a shot into a target, or a skill. One packed bow atlas
per equipped item contains every carry, attack and hurt orientation. The
existing CPU path remains a renderer fallback. Character art and sockets come
from the same approved assets; only sampling is now done by the GPU.

Release criteria include a fresh resumed slot, first-facing switches and
shot/hurt transitions with zero fitted equipment texture uploads, before the
warm-loop check. The combat regression uses the actual attack touch control and
a real live wolf's projectile impact path, plus an air-shot control. The visual
comparison covers front, profile, rear and diagonal masks across all four
equipment regions, movement, basic shots, and skills.

## Cannoneer follow-up (v120)

The v119 Cannoneer test exposed the same cache-miss pattern: in a browser with
4x CPU throttling, a first turn while walking could spend 251 ms compiling a
four-frame wardrobe page. A repeated loop had zero uploads, which alone
would have missed it. The next revision moves live higher-tier material
and painted cannon overlays to the GPU using the existing pose atlas, gear
sheet and registered body points. Startup/new gear still shares one decoded
art sheet. The original CPU fitter is retained only for an unsupported renderer.

The regression renders the same class and existing approved starter outfit,
11 distinct higher-tier looks, all equipment slots and icon bindings, four
representative poses across the eight facings, and the same visual inputs on
CPU and GPU. A level-56 save with mixed systems (gear, ring and amulet) is
reopened, followed by first turns, slow/fast movement, firing, and skills.
No runtime wardrobe pages or texture uploads should occur in the WebGL first
or repeated pass. No stats, visuals selected by the user, draw anchors, iron
cannonball, recoil, or assets are replaced.
