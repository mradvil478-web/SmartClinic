"""Compare a render with the reference screenshot.

    python tools/diff.py <render.png> [ref.png] [--sheet out.png] [--heat out.png]

Prints global and per-region error statistics (mean |diff|, RMS, share of pixels whose
largest channel error exceeds 8 / 24 / 64) and optionally writes a side-by-side sheet.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import refcov  # noqa: E402

REGIONS = {
    'header': (64, 65, 960, 128),
    'greeting': (64, 128, 960, 166),
    'today': (75, 166, 365, 312),
    'appts': (75, 312, 365, 542),
    'promo': (75, 542, 365, 692),
    'video': (365, 166, 950, 692),
}


def stats(d):
    ad = np.abs(d)
    mx = ad.max(axis=2 if d.ndim == 3 else 1)
    return (float(ad.mean()), float(np.sqrt((d * d).mean())), float((mx > 8).mean() * 100),
            float((mx > 24).mean() * 100), float((mx > 64).mean() * 100))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('render')
    ap.add_argument('ref', nargs='?', default=refcov.REF)
    ap.add_argument('--sheet')
    ap.add_argument('--heat')
    args = ap.parse_args()
    ref = refcov.load(args.ref)
    ren = refcov.load(args.render)
    if ren.shape != ref.shape:
        print('size mismatch', ren.shape, ref.shape)
        return 1
    d = ren - ref
    m, r, p8, p24, p64 = stats(d)
    print(f'global   mean {m:7.3f}  rmse {r:7.3f}  >8 {p8:6.2f}%  >24 {p24:6.2f}%  >64 {p64:6.2f}%')
    mask = np.ones(ref.shape[:2], dtype=bool)
    for name, (x0, y0, x1, y1) in REGIONS.items():
        mask[y0:y1, x0:x1] = False
        m, r, p8, p24, p64 = stats(d[y0:y1, x0:x1])
        print(f'{name:9s} mean {m:7.3f}  rmse {r:7.3f}  >8 {p8:6.2f}%  >24 {p24:6.2f}%  >64 {p64:6.2f}%')
    m, r, p8, p24, p64 = stats(d[mask])
    print(f'backdrop mean {m:7.3f}  rmse {r:7.3f}  >8 {p8:6.2f}%  >24 {p24:6.2f}%  >64 {p64:6.2f}%')
    if args.heat:
        e = np.clip(np.abs(d).max(axis=2) * 4, 0, 255).astype(np.uint8)
        Image.fromarray(e).save(args.heat)
    if args.sheet:
        crops = [(64, 65, 480, 320), (480, 65, 960, 320), (64, 320, 480, 700), (480, 320, 960, 700)]
        w = 416
        h = 255
        sheet = Image.new('RGB', (w * 4 + 30, h * 2 + 10), (255, 0, 255))
        for i, (x0, y0, x1, y1) in enumerate(crops):
            a = Image.fromarray(ref[y0:y1, x0:x1].astype(np.uint8)).resize((w, h), Image.LANCZOS)
            b = Image.fromarray(ren[y0:y1, x0:x1].astype(np.uint8)).resize((w, h), Image.LANCZOS)
            sheet.paste(a, (i * (w + 10), 0))
            sheet.paste(b, (i * (w + 10), h + 10))
        sheet.save(args.sheet)
    return 0


if __name__ == '__main__':
    sys.exit(main())
