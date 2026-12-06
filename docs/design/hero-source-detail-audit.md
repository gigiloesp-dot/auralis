# Hero and gear source detail

The shipped atlases and fitted layers, not a menu icon, determine in-world detail. Each live world hero and character-panel preview uses the same painted actor and equipped layers.

| Hero | Major shipped actor frame sources | Equipped-art path |
|---|---|---|
| Мечник | 192×256 registered base; 96×131 main gait; separate greatsword/skill and arm atlases | Authored articulated metal parts and sword art, including separate arm occlusion |
| Лучница | 192×256 registered idle now used at rest; 96×128 registered gait/attacks (1,432 body frames total) | Independent silhouettes per pose with a 504×1144 tier art feed |
| Ассасин | 192×256 registered idle; sheet gait/combos use their own smaller frames | Independent fitted cloth and paired dagger art from 672×1232 tier source |
| Маг | 192×256 registered idle now used at rest; 96×131 gait (648 frames), separate casts/combos | Fitted cloth and separate staff/continuous staff glow from a 560×1232 tier source |
| Паладин | 192×256 registered idle now used at rest; 96×131 gait/attacks (936 frames) | Fitted cloth, graded weapons/shields from 672×1232 tier source |
| Канонир | 192×256 registered idle source; 96×131 gait/carry (656 frames) and separate skills | Separate carry/fitted silhouette and stylized gun swatches from 440×968 tier source |

The painted source bodies now retain local detail better in WebGL via a small atlas-safe contrast pass. The independent fabric atlas sampler in the Archer, Assassin, Mage and Paladin layers uses the same bounded idea. Sampling is clamped within the active crop/part, RGB remains premultiplied and alpha is preserved. Archer, Mage and Paladin also bypass the known half-resolution copies of their existing authored idle frames, keeping their original full-size registered face and hair. Their original gait sockets and separately fitted garment masks remain anchored to the gait canvas. No new texture upload, atlas, per-frame CPU image work, art replacements, or animation coordinate changes. Canvas and unavailable WebGL retain the original renderer.

This does not reconstruct missing eyelashes, hair strands, garment surface detail, or pixels removed by a 96px export, and it is not a redraw or an assertion that all asset art is HD. Genuine native improvements require registered higher-resolution source exports, preserved directional anchors and silhouettes, per-tier review, and a performance/asset-budget review before replacing motion sheets. A source size or sharper screenshot is not an FPS result on Android.
