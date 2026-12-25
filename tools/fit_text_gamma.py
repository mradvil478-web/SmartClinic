"""Fit the glyph colour and the coverage curve of every text run against the reference.

    python tools/fit_text_gamma.py <render.png> [--apply]

The reference rasteriser draws glyph edges crisper than this one and its solid glyph interior is a
little lighter than the nominal design colour.  For each run the model

    pixel = bg - clip(gain * a ** gamma, 0, 1) * (bg - ink)        a = coverage of the render

is fitted to the reference pixels (grid over gamma and gain; for each pair the ink is the weighted
median of (bg - ref) / coverage).  The generator emits the curve as
<feComponentTransfer><feFuncA type="gamma"> after the sub-pixel filter of the run and uses the
fitted ink as the text colour.  Results go to tools/measurements/reference.json as "ink", "vg"
(gamma) and "va" (gain).  Runs over a photo or the promo gradient keep their nominal ink.

The model is fitted on a render, so it can be optimistic: the reference glyphs are also misaligned
with the render's by a fraction of a pixel, which the tone curve cannot fix.  After rendering the
fitted page, run

    python tools/fit_text_gamma.py --verify <render before the fit> <render after the fit>

which keeps only the runs whose error really dropped in the new render (by more than 1 %) and
removes the curve and the ink change from the others.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(HERE, 'measurements', 'reference.json')
REF = '/tmp/arena-coding-uploads/image-1.png'
GAMMAS = (0.8, 0.9, 1.0, 1.05, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2.0)
GAINS = (0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.4, 1.5)
NO_INK = ('t-promo-', 't-remote', 't-you')


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def tohex(c):
    return '#%02x%02x%02x' % tuple(int(np.clip(round(v), 0, 255)) for v in c)


def wmedian(values, weights):
    o = np.argsort(values)
    v, w = values[o], weights[o]
    c = np.cumsum(w)
    return v[np.searchsorted(c, c[-1] / 2)]


def verify(before_png, after_png):
    """Keep the fitted curve/ink only for the runs that improved in the real render."""
    before = np.asarray(Image.open(before_png).convert('RGB')).astype(np.float64)
    after = np.asarray(Image.open(after_png).convert('RGB')).astype(np.float64)
    ref = np.asarray(Image.open(REF).convert('RGB')).astype(np.float64)
    data = json.load(open(DATA))
    kept = dropped = 0
    for t in data['texts']:
        if 'vg' not in t and 'va' not in t and 'ink0' not in t:
            continue
        x0, y0, x1, y1 = t['win']
        e0 = np.abs(before[y0 - 3:y1 + 3, x0 - 3:x1 + 3] - ref[y0 - 3:y1 + 3, x0 - 3:x1 + 3]).sum()
        e1 = np.abs(after[y0 - 3:y1 + 3, x0 - 3:x1 + 3] - ref[y0 - 3:y1 + 3, x0 - 3:x1 + 3]).sum()
        gain = (e1 - e0) / max(e0, 1e-9)
        keep = gain < -0.01
        print('%-18s %7.0f -> %7.0f (%+5.1f%%)  %s' % (t['id'], e0, e1, 100 * gain, 'keep' if keep else 'drop'))
        if keep:
            kept += 1
        else:
            dropped += 1
            t.pop('vg', None)
            t.pop('va', None)
            if 'ink0' in t:
                t['ink'] = t.pop('ink0')
    print('kept %d, dropped %d' % (kept, dropped))
    with open(DATA, 'w') as fh:
        json.dump(data, fh, indent=1)
    print('written', DATA)


def main():
    if '--verify' in sys.argv:
        args = [a for a in sys.argv[1:] if not a.startswith('--')]
        return verify(args[0], args[1])
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    ren = np.asarray(Image.open(args[0]).convert('RGB')).astype(np.float64)
    ref = np.asarray(Image.open(REF).convert('RGB')).astype(np.float64)
    data = json.load(open(DATA))
    promo = np.asarray(Image.open(os.path.join(ROOT, 'public', 'assets', 'promo.png')).convert('RGB')).astype(np.float64)[:, 0]
    pt = int(data['boxes']['promo']['rect'][1])
    tot0 = tot1 = 0.0
    for t in data['texts']:
        x0, y0, x1, y1 = t['win']
        x0, y0, x1, y1 = x0 - 3, y0 - 3, x1 + 3, y1 + 3
        ink0 = hexrgb(t['ink'])
        r, f = ren[y0:y1, x0:x1], ref[y0:y1, x0:x1]
        if t['id'].startswith('t-promo-'):
            bg = np.stack([promo[np.clip(np.arange(y0, y1) - pt, 0, len(promo) - 1)]] * (x1 - x0), axis=1)
        else:
            bg = np.broadcast_to(np.median(r.reshape(-1, 3), axis=0), r.shape)
        a = np.clip((bg - r) / (bg - ink0), 0, 1).mean(axis=2)
        base = np.abs(r - f).sum()
        fit_ink = not t['id'].startswith(NO_INK)
        best = (base, 1.0, 1.0, ink0)
        for g in GAMMAS:
            ag = a ** g
            for gain in GAINS:
                c = np.clip(ag * gain, 0, 1)
                if fit_ink:
                    u = np.array([wmedian(((bg[..., i] - f[..., i]) / np.maximum(c, 1e-3)).ravel(), c.ravel()) for i in range(3)])
                    ink = bg.reshape(-1, 3).mean(axis=0) - u
                    # keep the fitted colour close to the nominal one
                    if np.abs(ink - ink0).max() > 45:
                        ink = ink0
                else:
                    ink = ink0
                m = bg - c[..., None] * (bg - ink)
                e = np.abs(np.clip(m, 0, 255) - f).sum()
                if e < best[0]:
                    best = (e, g, gain, ink)
        tot0 += base
        tot1 += best[0]
        ink = best[3]
        print('%-18s base %7.0f  best %7.0f (%+5.1f%%)  gamma %.2f gain %.2f  ink %s -> %s' % (
            t['id'], base, best[0], 100 * (best[0] - base) / max(base, 1e-9), best[1], best[2], t['ink'], tohex(ink)))
        if '--apply' in sys.argv:
            if (best[0] - base) / max(base, 1e-9) < -0.005:
                t['vg'], t['va'] = best[1], best[2]
                if fit_ink:
                    t['ink0'] = t['ink']
                    t['ink'] = tohex(ink)
            else:
                t.pop('vg', None)
                t.pop('va', None)
    print('total %.0f -> %.0f (%+.1f%%)' % (tot0, tot1, 100 * (tot1 - tot0) / tot0))
    if '--apply' in sys.argv:
        with open(DATA, 'w') as fh:
            json.dump(data, fh, indent=1)
        print('applied to', DATA)


if __name__ == '__main__':
    main()
