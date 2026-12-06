# Approved Archer preview: side run

The two side facings use exactly the eight approved painted poses; the
west-facing case is reflected from the same strip. Crop cells are 192×256.
The source sheet SHA-256 is `$(sha256sum ../../generated_images/exec-8ae47c08-e8e9-47fb-9c2c-8254c7efc2eb.png | cut -d' ' -f1)`.
The runtime WebP SHA-256 is `$(sha256sum assets/actors/heroes/base/archer-side-run.webp | cut -d' ' -f1)`.

A single distance-driven cycle supports both speeds, rather than switching
animations when the stick crosses a threshold. The six other facings,
attacks, other classes, and save data retain their existing handling.
The new side cycle remains subject to visual acceptance on the real device.
