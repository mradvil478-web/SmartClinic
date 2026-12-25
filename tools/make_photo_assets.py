#!/usr/bin/env python3
"""Prepare the generated stand-in photos so that they sit exactly where the reference photos sit.

    python tools/make_photo_assets.py            # bake assets/*.jpg from assets/generated/*.jpg
    python tools/make_photo_assets.py --search   # also re-run the alignment search (slow)

assets/generated/ holds the pictures exactly as the image model returned them.  This script
writes the files the page loads:

    doctor.jpg          1152x1032, re-aligned to the reference photo and tone-matched to it
    you.jpg              807x542,  re-aligned to the picture-in-picture crop
    avatar-george.jpg    192x192,  desaturated: the reference header avatar is a black-and-white photo

"Re-aligned" means: the generated picture is resampled so that `object-fit: cover` in the box
used by index.html reproduces the scale/offset that matches the reference screenshot best
(found by maximising the correlation with the reference crop).  Where the picture has to be
shifted beyond its own border, the edge pixels are repeated.  The tone match is one global
linear function per colour channel - no reference detail is copied into the stand-ins.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
REF = '/tmp/arena-coding-uploads/image-1.png'
SRC = os.path.join(ROOT, 'public', 'assets', 'generated')
OUT = os.path.join(ROOT, 'public', 'assets')
PIP_INNER = (802, 183, 933, 271)      # picture-in-picture photo, inside the white ring
VIDEO_BOX = (369, 171, 945, 687)

# best scale/offset of the generated picture against the reference crop:
#   crop pixel (x, y)  <->  generated pixel ((x + ox) / s, (y + oy) / s)
AVATARS = {'avatar': 'george', 'tavatar': 'edward', 'rav1': 'alexander', 'rav2': 'olivia', 'rav3': 'sophie'}

RELIGHT_SIGMA = 12                  # px at video scale; 0 disables the broad colour match

ALIGN = {
    'doctor': dict(box=VIDEO_BOX, s=0.50000, ox=-1.00, oy=0.00),
    'you': dict(box=PIP_INNER, s=0.16237, ox=-0.85, oy=-1.00),
}


def load(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float64)


def place(src, w, h, s, ox, oy, interp=Image.BICUBIC):
    """Resample `src` to a w x h crop: crop pixel (x, y) <- src pixel ((x + ox) / s, (y + oy) / s)."""
    a = Image.fromarray(np.clip(np.rint(src), 0, 255).astype(np.uint8))
    return np.asarray(a.transform((w, h), Image.AFFINE, (1 / s, 0, ox / s, 0, 1 / s, oy / s), resample=interp),
                      dtype=np.float64)


def ncc(a, b, m):
    x, y = a[m].mean(axis=1), b[m].mean(axis=1)
    if x.std() < 1e-6 or y.std() < 1e-6:
        return -1.0
    return float(np.corrcoef(x, y)[0, 1])


def search(src, ref, mask, scales, span, step):
    best = (-2.0, None, None, None)
    h, w = ref.shape[:2]
    for s in scales:
        for ox in np.arange(-span, span + 1e-6, step):
            for oy in np.arange(-span, span + 1e-6, step):
                n = ncc(place(src, w, h, s, ox, oy), ref, mask)
                if n > best[0]:
                    best = (n, s, ox, oy)
    return best


def search_alignment(name, src, ref, mask, s_lo, s_hi, n_s, span):
    n, s, ox, oy = search(src, ref, mask, np.linspace(s_lo, s_hi, n_s), span, 1.0 if span <= 4 else 3.0)
    for step, ds in ((0.5, 0.004), (0.25, 0.002), (0.1, 0.001), (0.05, 0.0005), (0.02, 0.0002)):
        n, s, ox, oy = search(src, ref, mask, np.linspace(s - ds, s + ds, 5), 1.0, step)
    return n, float(s), float(ox), float(oy)


def bake_cover(src, w, h, s, ox, oy, pad=24):
    """Resample `src` to a canvas on which `object-fit: cover` in a w x h box gives
    crop pixel (x, y) <- src pixel ((x + ox) / s, (y + oy) / s)."""
    gh, gw = src.shape[:2]
    cw, ch = int(np.ceil(w / s - 1e-9)), int(np.ceil(h / s - 1e-9))
    s2 = max(w / cw, h / ch)                      # the scale object-cover will use
    cx, cy = (cw - w / s2) / 2.0, (ch - h / s2) / 2.0   # its centre crop, in canvas pixels
    k = s2 / s
    # canvas pixel (u, v) <- src pixel ((u - cx) * k + ox / s, (v - cy) * k + oy / s)
    bx, by = ox / s - cx * k, oy / s - cy * k
    padded = np.pad(src, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
    im = Image.fromarray(np.clip(np.rint(padded), 0, 255).astype(np.uint8))
    out = np.asarray(im.transform((cw, ch), Image.AFFINE, (k, 0, bx + pad, 0, k, by + pad), resample=Image.BICUBIC),
                     dtype=np.float64)
    return out, (cw, ch)


def gblur(a, sigma):
    """Gaussian blur (FFT), per channel."""
    h, w = a.shape[:2]
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    k = np.exp(-2 * (np.pi ** 2) * (sigma ** 2) * (fy ** 2 + fx ** 2))
    if a.ndim == 2:
        return np.fft.irfft2(np.fft.rfft2(a) * k, s=(h, w))
    return np.stack([gblur(a[..., c], sigma) for c in range(a.shape[2])], axis=2)


def relight(shown, ref, mask, sigma):
    """Broad colour cast of the reference relative to the stand-in, as a smooth correction field.

    The residual (reference - stand-in) is averaged over a sigma-px Gaussian window, ignoring the
    pixels hidden by the call overlays.  Only large-scale colour/lighting differences survive;
    edges and texture (the part that makes the two pictures different) are not transferred."""
    w = mask.astype(float)
    res = (ref - shown) * w[..., None]
    return gblur(res, sigma) / np.maximum(gblur(w, sigma), 1e-6)[..., None]


def downscale(a, w, h):
    """Antialiased resize of an HxWx3 float array (what the browser's image scaler does)."""
    im = Image.fromarray(np.clip(np.rint(a), 0, 255).astype(np.uint8))
    return np.asarray(im.resize((w, h), Image.LANCZOS), dtype=np.float64)


def upsample(a, size):
    """Bicubic resize of an HxWx3 float array."""
    return np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32), mode='F').resize(size, Image.BICUBIC))
                     for c in range(a.shape[2])], axis=2)


def tone_affine(gen, ref, mask):
    """Least-squares linear map per channel, ref ~ a * gen + b."""
    out = np.zeros_like(gen)
    coefs = []
    for ch in range(3):
        A = np.stack([gen[..., ch][mask], np.ones(int(mask.sum()))], axis=1)
        (a, b), *_ = np.linalg.lstsq(A, ref[..., ch][mask], rcond=None)
        out[..., ch] = a * gen[..., ch] + b
        coefs.append((float(a), float(b)))
    return out, coefs


def save(arr, path, quality=93):
    im = Image.fromarray(np.clip(np.rint(arr), 0, 255).astype(np.uint8))
    im.save(path, quality=quality, subsampling=0, optimize=True)
    return im.size


def video_mask(shape, boxes, offset):
    """Pixels of the video photo that are not covered by an overlay or its soft edge."""
    m = np.ones(shape[:2], bool)
    for name, margin in {'namepill': 3.0, 'pip': 3.0, 'ctl1': 3.0, 'ctl2': 3.0, 'ctl3': 3.0, 'timer': 4.5}.items():
        l, t, r, b = boxes[name]['rect']
        m[int(np.floor(t - margin)) - offset[1]:int(np.ceil(b + margin)) - offset[1],
          int(np.floor(l - margin)) - offset[0]:int(np.ceil(r + margin)) - offset[0]] = False
    m[:3] = m[-3:] = False
    m[:, :3] = m[:, -3:] = False
    return m


def pip_mask(shape, boxes, offset):
    m = np.ones(shape[:2], bool)
    l, t, r, b = boxes['youpill']['rect']
    m[int(np.floor(t - 3)) - offset[1]:int(np.ceil(b + 3)) - offset[1],
      int(np.floor(l - 3)) - offset[0]:int(np.ceil(r + 3)) - offset[0]] = False
    m[0, :] = False
    m[:, 0] = False
    return m


def main():
    boxes = json.load(open(os.path.join(HERE, 'measurements', 'reference.json')))['boxes']
    ref_full = load(REF)
    align = {k: dict(v) for k, v in ALIGN.items()}

    # ---- video photo -------------------------------------------------------------
    x0, y0, x1, y1 = VIDEO_BOX
    ref = ref_full[y0:y1, x0:x1]
    mask = video_mask(ref.shape, boxes, (x0, y0))
    src = load(os.path.join(SRC, 'doctor.jpg'))
    if '--search' in sys.argv:
        n, s, ox, oy = search_alignment('doctor', src, ref, mask, 0.497, 0.503, 7, 2)
        print('doctor  ncc %.4f  s=%.5f ox=%.2f oy=%.2f' % (n, s, ox, oy))
        align['doctor'].update(s=s, ox=ox, oy=oy)
    a = align['doctor']
    baked, size = bake_cover(src, x1 - x0, y1 - y0, a['s'], a['ox'], a['oy'])
    # what the browser will show (object-cover), for fitting the tone map
    shown = place(baked, x1 - x0, y1 - y0, max((x1 - x0) / size[0], (y1 - y0) / size[1]), 0.0, 0.0)
    toned, coefs = tone_affine(shown, ref, mask)          # what the page will show, 1x
    # broad colour cast (see relight()); RELIGHT_SIGMA is in video pixels (the photo is 576 px wide)
    cast = relight(toned, ref, mask, RELIGHT_SIGMA) if RELIGHT_SIGMA > 0 else np.zeros_like(toned)
    for name, g in {'raw': shown, 'toned': toned, 'relit': toned + cast}.items():
        d = np.abs(g - ref).max(axis=2)[mask]
        print('doctor  %-5s mean|d|max %.2f  ncc %.4f' % (name, d.mean(), ncc(g, ref, mask)))
    print('doctor  canvas %dx%d  tone %s' % (size[0], size[1], ['%.4f*%s%+.2f' % (k, c, o) for (k, o), c in zip(coefs, 'RGB')]))
    print('doctor  relight sigma %d px: mean |cast| %.2f, 95th percentile %.2f, max %.2f' % (
        RELIGHT_SIGMA, np.abs(cast).mean(), np.percentile(np.abs(cast), 95), np.abs(cast).max()))
    canvas = np.stack([k * baked[..., c] + o for c, (k, o) in enumerate(coefs)], axis=2)
    canvas = canvas + upsample(cast, (size[0], size[1]))
    save(canvas, os.path.join(OUT, 'doctor.jpg'))

    # ---- picture-in-picture photo ------------------------------------------------
    x0, y0, x1, y1 = PIP_INNER
    ref = ref_full[y0:y1, x0:x1]
    mask = pip_mask(ref.shape, boxes, (x0, y0))
    src = load(os.path.join(SRC, 'you.jpg'))
    if '--search' in sys.argv:
        n, s, ox, oy = search_alignment('you', src, ref, mask, 0.15, 0.19, 9, 15)
        print('you     ncc %.4f  s=%.5f ox=%.2f oy=%.2f' % (n, s, ox, oy))
        align['you'].update(s=s, ox=ox, oy=oy)
    a = align['you']
    baked, size = bake_cover(src, x1 - x0, y1 - y0, a['s'], a['ox'], a['oy'])
    shown = downscale(baked, x1 - x0, y1 - y0)           # what the browser will show
    d = np.abs(shown - ref).max(axis=2)[mask]
    print('you     canvas %dx%d  mean|d|max %.2f  ncc %.4f' % (size[0], size[1], d.mean(), ncc(shown, ref, mask)))
    save(baked, os.path.join(OUT, 'you.jpg'))            # tone already matches; only the framing is fixed

    # ---- avatars: match the brightness and contrast of each reference crop ----------------
    # (the portraits show different people, so only the overall tone is matched; the header
    # avatar is additionally desaturated because the reference one is a black-and-white photo)
    for name, who in AVATARS.items():
        src = load(os.path.join(SRC, 'avatar-%s.jpg' % who))
        l, t, r, b = boxes[name]['rect']
        cx0, cy0 = int(np.floor(l + 1e-6)), int(np.floor(t + 1e-6))
        cx1, cy1 = int(np.ceil(r - 1e-6)), int(np.ceil(b - 1e-6))
        ref = ref_full[cy0:cy1, cx0:cx1]
        yy, xx = np.mgrid[0:ref.shape[0], 0:ref.shape[1]]
        rad = (r - l) / 2.0
        mask = np.hypot(xx + 0.5 - (l + rad - cx0), yy + 0.5 - (t + rad - cy0)) < rad - 1.2
        gh, gw = src.shape[:2]
        sc = max((cx1 - cx0) / gw, (cy1 - cy0) / gh)          # object-fit: cover in the box
        dw, dh = int(np.ceil(gw * sc)), int(np.ceil(gh * sc))
        big = np.asarray(Image.fromarray(np.clip(np.rint(src), 0, 255).astype(np.uint8)).resize((dw, dh), Image.LANCZOS),
                         dtype=np.float64)
        ox, oy = (dw - (cx1 - cx0)) // 2, (dh - (cy1 - cy0)) // 2
        gen = big[oy:oy + (cy1 - cy0), ox:ox + (cx1 - cx0)]   # what the browser shows
        sat = 1.0
        if name == 'avatar':
            ref_chroma = (ref.max(axis=2) - ref.min(axis=2))[mask].mean()
            gen_chroma = (gen.max(axis=2) - gen.min(axis=2))[mask].mean()
            sat = min(1.0, ref_chroma / gen_chroma)
        lum, ref_lum = gen.mean(axis=2), ref.mean(axis=2)
        gain = ref_lum[mask].std() / lum[mask].std()
        offset = ref_lum[mask].mean() - gain * lum[mask].mean()
        src_lum = src.mean(axis=2)
        out = (src_lum[..., None] + (src - src_lum[..., None]) * sat) * gain + offset
        shown = (lum[..., None] + (gen - lum[..., None]) * sat) * gain + offset
        print('avatar-%-9s saturation %.2f  gain %.3f  offset %+.1f  mean|d|max %.2f  (was %.2f)' % (
            who, sat, gain, offset, np.abs(shown - ref).max(axis=2)[mask].mean(), np.abs(gen - ref).max(axis=2)[mask].mean()))
        save(out, os.path.join(OUT, 'avatar-%s.jpg' % who))

    json.dump(align, open(os.path.join(HERE, 'measurements', 'photos.json'), 'w'), indent=1)
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.jpg'):
            print('  assets/%-22s %d bytes' % (f, os.path.getsize(os.path.join(OUT, f))))


if __name__ == '__main__':
    sys.exit(main())
