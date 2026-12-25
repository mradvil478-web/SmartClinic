"""Cut the logo badge out of the reference screenshot -> assets/badge.png (26x26, placed 1:1).

The badge is the brand mark: a small raster logo with soft gradients that an inline SVG only
approximates, so the reproduction uses the mark itself.  The crop lies inside the white logo pill,
so its corners are the pill's own white.
"""
import os

from PIL import Image

REF = '/tmp/arena-coding-uploads/image-1.png'
BOX = (85, 86, 111, 112)          # stage pixels, same constant as BADGE_BOX in tools/build_html.py
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'assets', 'badge.png')
im = Image.open(REF).convert('RGB').crop(BOX)
im.save(out)
print('wrote', out, im.size)
