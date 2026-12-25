"""Bake the promo card's vertical gradient into assets/promo.png (1 px wide, one colour per row).

The rasteriser dithers CSS gradients across the row; the reference gradient is flat along x, so
the per-row colour that minimises the absolute difference to the reference is baked into a 1-px
image and stretched over the card with image-rendering: pixelated.  The umbrella artwork and the
Buy button are left out of the fit, and text pixels are rejected by a robust two-pass median
(ink is far darker than the card, so the median of a row is a card pixel).

    .venv/bin/python tools/make_promo.py
"""
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = '/tmp/arena-coding-uploads/image-1.png'
OUT = os.path.join(ROOT, 'public', 'assets', 'promo.png')
PANEL = np.array([237, 239, 243], np.float64)      # window colour behind the card
D = json.load(open(os.path.join(ROOT, 'tools', 'measurements', 'reference.json')))
ART = (250, 556, 362, 664)                          # umbrella artwork region (stage px)

ref = np.asarray(Image.open(REF).convert('RGB')).astype(np.float64)
l, t, r, b = D['boxes']['promo']['rect']
x0, y0, x1, y1 = int(np.floor(l)), int(np.floor(t)), int(np.ceil(r)), int(np.ceil(b))
rad = D['boxes']['promo']['r']
bl, bt, br, bb = D['boxes']['buy']['rect']

allowed = np.zeros(ref.shape[:2], bool)
for y in range(y0, y1):
    inset = int(rad) + 2 if (y < t + rad + 1 or y >= b - rad - 1) else 1
    allowed[y, int(np.ceil(l)) + inset:int(np.floor(r)) - inset + 1] = True
ax0, ay0, ax1, ay1 = ART
allowed[ay0:ay1, ax0:ax1] = False
allowed[int(bt) - 2:int(bb) + 3, int(bl) - 2:int(br) + 3] = False


def best_colour(px, start=None):
    c = np.rint(px.mean(axis=0) if start is None else start).astype(np.int32)
    best = np.abs(px - c).sum()
    improved = True
    while improved:
        improved = False
        for ch in range(3):
            for d in (-1, 1):
                cand = c.copy()
                cand[ch] = min(255, max(0, cand[ch] + d))
                e = np.abs(px - cand).sum()
                if e < best:
                    best, c, improved = e, cand, True
    return c, best


TEXT_ROWS = set()
for tx in D['texts']:
    wx0, wy0, wx1, wy1 = tx['win']
    if wy1 > y0 and wy0 < y1 and wx0 < r:
        TEXT_ROWS.update(range(wy0 - 1, wy1 + 1))

rows, total, used = [None] * (y1 - y0), 0.0, 0
for i, y in enumerate(range(y0, y1)):              # rows without text: every allowed pixel is card
    if y < np.ceil(t) or y >= np.floor(b) or y in TEXT_ROWS:
        continue
    px = ref[y][allowed[y]]
    if len(px) < 20:
        continue
    rows[i], e = best_colour(px)
    total += e
    used += len(px)
clean = [i for i, c in enumerate(rows) if c is not None]
for i, y in enumerate(range(y0, y1)):              # rows with text: keep the pixels near the card colour
    if y < np.ceil(t) or y >= np.floor(b) or i in clean:
        continue
    lo = max((k for k in clean if k < i), default=None)
    hi = min((k for k in clean if k > i), default=None)
    if lo is None or hi is None:
        continue
    w = (i - lo) / (hi - lo)
    guess = (1 - w) * rows[lo] + w * rows[hi]
    px = ref[y][allowed[y]]
    px = px[np.abs(px - guess).sum(axis=1) < 10]
    if len(px) < 20:
        continue
    rows[i], e = best_colour(px, guess)
    total += e
    used += len(px)
known = [i for i, c in enumerate(rows) if c is not None]
for i in range(len(rows)):                  # rows without usable pixels: interpolate
    if rows[i] is None:
        lo = max((k for k in known if k < i), default=None)
        hi = min((k for k in known if k > i), default=None)
        if lo is None:
            rows[i] = rows[hi]
        elif hi is None:
            rows[i] = rows[lo]
        else:
            w = (i - lo) / (hi - lo)
            rows[i] = np.rint((1 - w) * rows[lo] + w * rows[hi]).astype(np.int32)
# The first and last rows are only partly covered by the card (the clip-path anti-aliases them
# against the window colour): choose the fill colour so that the blended row matches the reference.
for y in (y0, y1 - 1):
    cov = (y0 + 1 - t) if y == y0 else (b - (y1 - 1))
    if cov < 0.05:
        continue
    px = ref[y, int(l) + 22:int(r) - 22]
    c = np.clip(np.rint((px.mean(axis=0) - (1 - cov) * PANEL) / cov), 0, 255).astype(np.int32)
    rows[y - y0], e = best_colour((px - (1 - cov) * PANEL) / cov, c)
    print('edge row %d: coverage %.2f, fill %s, residual %.0f over %d px' % (y, cov, rows[y - y0].tolist(), e * cov, len(px)))
img = np.array(rows, np.uint8).reshape(y1 - y0, 1, 3)
Image.fromarray(img, 'RGB').save(OUT, optimize=True)
print('%s  %d rows (%d fitted)  sum|d| %.0f over %d px' % (os.path.relpath(OUT, ROOT), y1 - y0, len(known), total, used))
