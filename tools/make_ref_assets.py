#!/usr/bin/env python3
"""Cut the photographs out of the reference screenshot for the `?photos=reference` variant.

    python tools/make_ref_assets.py

The generated stand-in photos (assets/*.jpg) are the default.  This script writes a second set
under assets/ref/ that is taken pixel-for-pixel from the reference screenshot:

    doctor.png        video-call photo, 576x516, with the HTML overlays painted out
    you.png           picture-in-picture photo, 131x88, with the "You" pill painted out
    avatar-*.png      the five 30x30 avatars, with the area outside the circle filled in

"Painted out" means: the pixels come from the generated stand-in, corrected by a smooth
(harmonic) membrane so that the fill meets the reference seamlessly at its border.  Only a
1-3 px margin around each overlay is ever visible, because the HTML draws the overlays on top.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
REF = '/tmp/arena-coding-uploads/image-1.png'
OUT = os.path.join(ROOT, 'public', 'assets', 'ref')

# overlay boxes on the video photo (stage px) and the margin that covers their soft edges
VIDEO_OVERLAYS = {
    'namepill': 3.0,
    'pip': 3.0,
    'ctl1': 3.0,
    'ctl2': 3.0,
    'ctl3': 3.0,
    'timer': 4.5,
}
PIP_OVERLAYS = {'youpill': 3.0}
AVATARS = {'avatar': 'george', 'tavatar': 'edward', 'rav1': 'alexander', 'rav2': 'olivia', 'rav3': 'sophie'}
VIDEO_RADIUS = 9.75          # measured on the reference corners
PIP_INNER = (802, 183, 933, 271)   # picture-in-picture photo, inside the white ring


def membrane(diff, mask, iters=800):
    """Harmonic interpolation of `diff` (HxWx3) into the pixels where mask is True."""
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = max(ys.min() - 2, 0), ys.max() + 3, max(xs.min() - 2, 0), xs.max() + 3
    d = diff[y0:y1, x0:x1].copy()
    m = mask[y0:y1, x0:x1]
    d[m] = diff[~mask].mean(axis=0)
    for _ in range(iters):
        p = np.pad(d, ((1, 1), (1, 1), (0, 0)), mode='edge')
        avg = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4.0
        d[m] = avg[m]
    out = diff.copy()
    out[y0:y1, x0:x1] = d
    return out


def paint_out(ref, gen, boxes, margins):
    """Replace the overlay boxes of `ref` with seamless `gen` content. Returns the filled image."""
    out = ref.copy()
    h, w = ref.shape[:2]
    for name, margin in margins.items():
        l, t, r, b = boxes[name]['rect']
        x0, y0 = max(0, int(np.floor(l - margin))), max(0, int(np.floor(t - margin)))
        x1, y1 = min(w, int(np.ceil(r + margin))), min(h, int(np.ceil(b + margin)))
        mask = np.zeros((h, w), bool)
        mask[y0:y1, x0:x1] = True
        # the border values come from the reference pixels around the overlay
        filled = gen + membrane(ref - gen, mask)
        out[mask] = np.clip(filled[mask], 0, 255)
    return out


def round_corners(img, radius, centre_boxes):
    """Fill everything outside the rounded shape by reflecting the inside across the arc.

    centre_boxes: (x0, y0, x1, y1) of the shape in image pixels.  The HTML clips the image again
    with the same radius, so the edge is anti-aliased exactly once."""
    x0, y0, x1, y1 = centre_boxes
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    out = img.copy()
    for cx, cy, sx, sy in ((x0 + radius, y0 + radius, -1, -1), (x1 - radius, y0 + radius, 1, -1),
                           (x0 + radius, y1 - radius, -1, 1), (x1 - radius, y1 - radius, 1, 1)):
        dx, dy = (xx - cx) * sx, (yy - cy) * sy          # >0 towards the corner
        d = np.hypot(dx, dy)
        outside = (d > radius - 0.6) & (dx > -0.5) & (dy > -0.5)
        k = np.where(d < 2 * radius, (2 * radius - d) / np.maximum(d, 1e-6), 0.95 * radius / np.maximum(d, 1e-6))
        sx_ = np.clip(np.rint(cx + dx * k * sx).astype(int), 0, w - 1)
        sy_ = np.clip(np.rint(cy + dy * k * sy).astype(int), 0, h - 1)
        out[outside] = img[sy_[outside], sx_[outside]]
    return out


def fit_cover(src, w, h):
    """What object-cover does to `src` in a w x h box (top-left aligned)."""
    s = max(w / src.width, h / src.height)
    im = src.resize((int(np.ceil(src.width * s)), int(np.ceil(src.height * s))), Image.LANCZOS)
    return np.asarray(im, dtype=np.float64)[:h, :w]


def main():
    data = json.load(open(os.path.join(HERE, 'measurements', 'reference.json')))
    boxes = data['boxes']
    ref = np.asarray(Image.open(REF).convert('RGB'), dtype=np.float64)
    os.makedirs(OUT, exist_ok=True)

    # ---- video photo -------------------------------------------------------------
    l, t, r, b = (int(round(v)) for v in boxes['video']['rect'])
    crop = ref[t:b, l:r].copy()
    gen = fit_cover(Image.open(os.path.join(ROOT, 'public', 'assets', 'doctor.jpg')).convert('RGB'), r - l, b - t)
    local = {k: {'rect': [v['rect'][0] - l, v['rect'][1] - t, v['rect'][2] - l, v['rect'][3] - t]}
             for k, v in boxes.items()}
    crop = paint_out(crop, gen, local, VIDEO_OVERLAYS)
    crop = round_corners(crop, VIDEO_RADIUS, (0, 0, r - l, b - t))
    Image.fromarray(np.clip(np.rint(crop), 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'doctor.png'))

    # ---- picture-in-picture photo ------------------------------------------------
    x0, y0, x1, y1 = PIP_INNER
    crop = ref[y0:y1, x0:x1].copy()
    gen = fit_cover(Image.open(os.path.join(ROOT, 'public', 'assets', 'you.jpg')).convert('RGB'), x1 - x0, y1 - y0)
    local = {'youpill': {'rect': [v - o for v, o in zip(boxes['youpill']['rect'], (x0, y0, x0, y0))]}}
    crop = paint_out(crop, gen, local, PIP_OVERLAYS)
    # the first column/row of the crop is partly covered by the white ring in the reference;
    # the HTML ring is drawn over it again, so take the clean neighbour instead
    crop[:, 0] = crop[:, 1]
    crop[0, :] = crop[1, :]
    Image.fromarray(np.clip(np.rint(crop), 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'you.png'))

    # ---- avatars -----------------------------------------------------------------
    for name, who in AVATARS.items():
        l, t, r, b = boxes[name]['rect']
        # the integer box index.html lays the avatar out on (see geom() in build_html.py), so that
        # object-fit: cover shows this crop 1:1
        x0, y0 = int(np.floor(l + 1e-6)), int(np.floor(t + 1e-6))
        x1, y1 = int(np.ceil(r - 1e-6)), int(np.ceil(b - 1e-6))
        crop = ref[y0:y1, x0:x1].copy()
        radius = (r - l) / 2.0
        crop = round_corners(crop, radius, (l - x0, t - y0, r - x0, b - y0))
        Image.fromarray(np.clip(np.rint(crop), 0, 255).astype(np.uint8)).save(os.path.join(OUT, f'avatar-{who}.png'))

    for f in sorted(os.listdir(OUT)):
        im = Image.open(os.path.join(OUT, f))
        print('%-22s %dx%d' % (f, im.width, im.height))


if __name__ == '__main__':
    sys.exit(main())
