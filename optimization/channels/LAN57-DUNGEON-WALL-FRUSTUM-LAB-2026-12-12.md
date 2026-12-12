# LAN57 dungeon wall frustum: opt-in laboratory candidate

This is not a shipping change. [Experiment patch and renderer test](LAN57-dungeon-wall-frustum-lab.patch) is disabled unless the laboratory injects its flag before the scene is created. The live game, visibility distance, sprite/texture quality, decorations, and mechanics were not changed.

## Confirmed cause of redundant work

In installed Phaser 3.90.0 (vendor SHA-256 e92ddef111ba42e92d316979c732311757093688ea1810591cb7aa2858eba7a7), camera manager first calls camera.preRender() and then filters scene children by willRender(camera). Ordinary Graphics checks display/visibility/alpha and cameraFilter, not its path bounds. The manager does not use Camera.cull for this display list. Renderer scissor clips pixels later; GraphicsWebGLRenderer already iterates the command buffer and MultiPipeline.batchFillPath already calls Earcut every frame. DungeonStoneArt emits one such Graphics layer per ordinary dungeon chunk, except special caravan/ripple cases. Chunk streaming has 120-unit near guard and 500-unit prefetch, so a fully exterior layer can remain resident and continue being submitted.

Offline sampling of authored Dungeon 1 (740×360 modeled settled camera, 3 backing-pixel pad):

| Route point | Near-set exterior commands | Full anticipated prefetched set |
| --- | ---: | ---: |
| Entrance (170,300) | 331 / 1,623 | 331 / 1,623 |
| Corridor (400,300) | 0 / 1,623 | 404 / 2,027 |
| Bend (678,300) | 38 / 1,623 | 442 / 2,027 |
| Fight point (700,509) | 38 / 1,623 | 442 / 2,027 |
| Second room (780,595) | 240 / 2,027 | 240 / 2,027 |
| Modeled last room | 130 / 959 | 711 / 1,540 |

These are counted wall fill/stroke/path commands, not measured frame gains. Chunk residency, culling benefit and GPU time vary with where the camera has been.

## Bounds and safety

Record all projected vertices, line endpoints expanded by half the current stroke width, and full circle/ellipse extents as the locked static wall and relief art is authored. The owning chunk rectangle or the projected wall midpoint is not sufficient: geometry extends beyond both. Once Phaser has computed the camera's final matrix, transform all four bound corners with the same scroll subtraction and affine matrix as Graphics. Reject only a footprint wholly clear of the active viewport, with an additional 3 render-pixel safety margin. Disabling cull, unsupported transforms or draw commands, nonfinite bounds, masking/post pipelines, parenting, altered command-buffer length, partially visible objects and edge-touching boxes all fail open. No global visibility toggle; clipping decision is per camera. Additional bridge/ripple art and caravan canvas layer stay untouched. Keep the experiment restricted to static command buffers: same-length in-place edits would need explicit invalidation before shipping. The guard is not a general scene-wide frustum.

Eight offline bound checks passed. The full actual Phaser ground-independent geometry fixture held all 11 authored Dungeon 1 wall/relief Graphics resident. Existing renderer submitted all 11; opt-in submitted 5–8 over the 12 views. Full RGBA hashes were byte-identical in all 24 same-backend comparisons (12 views × actual Canvas/WebGL). Cases include entrance and battle positions, min/max zoom, rotations and cut/offset viewports. Not a claim that WebGL and Canvas match each other, not physical Android verification and not a test of every dungeon.

## Future experiment

Runtime pixel appearance must remain identical through moving camera, resize, shake, scene reload and all dungeon relief types. Effectively skipping completely exterior layers can save CPU ear clipping/submission and GPU vertex work; it will not necessarily fix the software EGL scheduler tail. Avoid arbitrary radius/draw-distance changes. Pre-tessellation is a higher-risk follow-up: reuse exact Phaser Earcut triangle order, tint/alpha, stroke joins, transforms and winding on WebGL only, leave original Canvas path rendering, and require independent pixel evidence. Pre-rendering wall chunks to raster would add texture memory/uploads and can change scaling/AA, so is not an equivalent fallback.
