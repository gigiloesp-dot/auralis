# Archer body refresh
The level-one wardrobe and Bow A are unchanged items. The registered art binds
their layers to the same pose shown in the world and in Character. Each grip is
calibrated in the source body's units rather than estimated from its bounding
rectangle. All eight views use the accepted Assassin timing for walk and run
without changing joystick thresholds or actual movement speed. Attack events,
skill IDs and casts, starter gear IDs, icons, and save data are unchanged.

Rebuild from repository root with Pillow, NumPy and SciPy installed:
```sh
OPENBLAS_NUM_THREADS=1 python scripts/archer-rig/export.py
```
The archived and previous appearances are available from the release history;
the world loads only the registered Archer and trusted same Bow A artwork.
