# Swordsman neutral visual refresh
The transparent 192×256 authored cells use the same eight neutral extents
and foot registration as the current warrior. Forty frames per direction
and per pace are derived from the approved movement preview. The current
painted sword, armor and shield still use their existing item IDs and art,
now with the animated sockets and body occlusion from the registered model.
The existing attack timing, slot rules, class ID, roll and save contract are
not changed. This does not ship a new attack repertoire or gear design.
Full joystick speed and world projection are unchanged; partial travel
uses the shared walk/run control curve.

Rebuild from the approved neutral sprite with Pillow, NumPy and SciPy:
```sh
OPENBLAS_NUM_THREADS=1 python scripts/swordsman-rig/export.py
```
