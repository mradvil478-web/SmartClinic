"""Bake the page backdrop into assets/backdrop.png: a 1 x 768 image with one colour per row.

The reference backdrop is a vertical gradient whose rows are flat (within-row spread < 1.5
levels).  The rasteriser dithers CSS gradients across the row, which costs about 0.3 levels per
pixel, so the gradient is baked into a 1-px-wide PNG that is stretched over the stage with
image-rendering: pixelated.  For every row the colour is the integer triple that minimises the
sum of absolute differences to the reference over the visible part of the row.

    .venv/bin/python tools/make_backdrop.py
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = sys.argv[1] if len(sys.argv) > 1 else '/tmp/arena-coding-uploads/image-1.png'
OUT = os.path.join(ROOT, 'public', 'assets', 'backdrop.png')

ref = np.asarray(Image.open(REF).convert('RGB')).astype(np.int32)
H, W, _ = ref.shape
mask = np.ones((H, W), bool)
mask[62:706, 61:963] = False          # the app window and its outline

rows = np.zeros((H, 3), np.uint8)
total = 0.0
for y in range(H):
    px = ref[y][mask[y]]
    c = np.rint(px.mean(axis=0)).astype(np.int32)
    # refine: coordinate descent on the L1 error over the 3x3x3 neighbourhood
    best = np.abs(px - c).sum()
    improved = True
    while improved:
        improved = False
        for ch in range(3):
            for d in (-1, 1):
                cand = c.copy()
                cand[ch] += d
                if not 0 <= cand[ch] <= 255:
                    continue
                e = np.abs(px - cand).sum()
                if e < best:
                    best, c, improved = e, cand, True
    rows[y] = c
    total += best
Image.fromarray(rows.reshape(H, 1, 3), 'RGB').save(OUT, optimize=True)
print('%s  %d rows  sum|d| %.0f (mean %.3f over %d px)' % (os.path.relpath(OUT, ROOT), H, total, total / mask.sum(), mask.sum()))
print('top', rows[0].tolist(), 'middle', rows[H // 2].tolist(), 'bottom', rows[-1].tolist())
