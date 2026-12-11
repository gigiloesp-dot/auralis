"""Append fist-occluded carry frames to the existing Bow A atlas.

The original 88 poses remain decoded pixel-identical (including all shots).
The new art is the same bow, lifted from the existing side carry frames.
"""
from pathlib import Path
import math
import sys
from PIL import Image

path = Path(sys.argv[1])
im = Image.open(path).convert('RGBA')
cell = 128
cols = 11
assert im.width == cols * cell and im.height in (8 * cell, 9 * cell)
out = Image.new('RGBA', (im.width, 9 * cell))
out.paste(im.crop((0, 0, im.width, cell * 8)))
for i, old in enumerate((0, 4 * cols)):
    x, y = old % cols * cell, old // cols * cell
    carry = im.crop((x, y, x + cell, y + cell))
    for yy in range(57, 71):
        for xx in range(57, 71):
            r, g, b, a = carry.getpixel((xx, yy))
            d = math.hypot((xx - 64) / 5.3, (yy - 63.5) / 4.9)
            carry.putpixel((xx, yy), (r, g, b, round(a * min(1, max(0, (d - .83) * 4)))))
    out.paste(carry, (i * cell, 8 * cell))
out.save(sys.argv[2] if len(sys.argv)>2 else path, lossless=True, method=5)
