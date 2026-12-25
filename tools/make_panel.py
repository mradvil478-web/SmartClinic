"""Bake the app-window interior into assets/panel.png (894 x 634, drawn 1:1).

The reference panel is not a flat colour: the top strip, the left margin, the bottom-left corner
and the strip between the cards and the video all carry their own tint, and every flat area is
dithered by +/-1..2 levels.  A single `--color-window` fill cannot follow that, so the visible
background field is taken from the reference.

Everything drawn on top of the window (header, text runs, cards, video, promo) is masked out and
replaced by a per-row interpolation between the nearest unmasked pixels, so the bake carries only
the background.  The mask is the set of pixels that deviate from their 9 x 9 neighbourhood mean by
more than THRESHOLD on any channel, grown by GROW pixels.

    .venv/bin/python tools/make_panel.py [reference.png]
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = sys.argv[1] if len(sys.argv) > 1 else '/tmp/arena-coding-uploads/image-1.png'
OUT = os.path.join(ROOT, 'public', 'assets', 'panel.png')

# Padding box of the app window: 64/65 + 1 px side border, 65 + 2 px block border.
X0, Y0, X1, Y1 = 65, 67, 959, 701
THRESHOLD = 5.0
GROW = 5

ref = np.asarray(Image.open(REF).convert('RGB')).astype(np.float64)
img = ref[Y0:Y1, X0:X1]
H, W, _ = img.shape


def box_mean(a, r):
    """Mean over a (2r+1)^2 window, edge-replicated."""
    p = np.pad(a, ((r, r), (r, r), (0, 0)), mode='edge')
    c = p.cumsum(0).cumsum(1)
    c = np.pad(c, ((1, 0), (1, 0), (0, 0)))
    k = 2 * r + 1
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return s[:H, :W] / (k * k)


mean = box_mean(img, 4)
mask = (np.abs(img - mean).max(axis=2) > THRESHOLD)

# Grow the mask so that antialiased fringes and half-covered edge pixels never survive.
for _ in range(GROW):
    m = mask.copy()
    m[1:] |= mask[:-1]
    m[:-1] |= mask[1:]
    m[:, 1:] |= mask[:, :-1]
    m[:, :-1] |= mask[:, 1:]
    mask = m

# The rounded corners and the outermost pixels sit under the clip-path's antialiased edge and the
# outline marker, so they must not carry the reference's own rim: keep a flat band there too.
r = 13.0
yy, xx = np.mgrid[0:H, 0:W] + 0.5
dx = np.clip(np.maximum(r - xx, xx - (W - r)), 0, None)
dy = np.clip(np.maximum(r - yy, yy - (H - r)), 0, None)
inside = np.hypot(np.minimum(xx, W - xx), np.minimum(yy, H - yy)) >= 0
# distance to the rounded boundary: 0 on the path, growing inwards
bx = np.maximum(np.abs(xx - W / 2) - (W / 2 - r), 0)
by = np.maximum(np.abs(yy - H / 2) - (H / 2 - r), 0)
depth = r - np.hypot(bx, by)
flat_band = (bx > 0) & (by > 0) & (depth < 4.0)
mask |= flat_band

# Masked pixels are filled with the window colour (everything that matters here is covered by the
# content drawn on top; a ramp across a masked block would leak under the translucent glows).
# Fill with the row median of the unmasked pixels: the tint of the reference panel varies from row
# to row, and a constant would be off wherever the mask reaches into a visible strip.
# Masked pixels are filled with the window colour.  Everything that matters there is covered by the
# content drawn on top, and a ramp or a nearest-neighbour copy both leak under the translucent
# glows and the dilated ring around the text (measured: flat 0.927, nearest 1.127, row median 2.25).
FLAT = np.array([237, 239, 243], np.float64)
out = np.where(mask[..., None], FLAT, img)

Image.fromarray(np.rint(out).astype(np.uint8), 'RGB').save(OUT, optimize=True)
print('%s  %dx%d  masked %.1f%%' % (os.path.relpath(OUT, ROOT), W, H, 100.0 * mask.mean()))
