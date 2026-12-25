#!/usr/bin/env python3
"""Fit the 1-px glow that the reference shows around the glyphs of every text run.

    python tools/fit_text_halo.py <render.png> [--apply] [--refit]
    python tools/fit_text_halo.py --verify <render before.png> <render after.png>

The reference draws a one-pixel outline around its glyphs in a colour that lies a little beyond
the background, away from the ink (lighter around dark text, darker around light text).  The
generator (tools/build_html.py) draws it as part of the run's SVG filter: the glyph alpha, grown
by one pixel, filled with the colour "halo" of the run and merged underneath the glyphs.

The colour is fitted per run on a render: with c the coverage of the render and m the glow mask
(one pixel around every glyph pixel with more than 40 % coverage, weighted by 1 - c so that the
glyphs stay on top),

    render + m * d  ~=  reference        ->        d = sum((ref - render) * m) / sum(m * m)

and the glow colour is the background of the run plus d.  As with the tone curve, the fit is made
on a render and can be optimistic, so --verify keeps only the runs whose error really dropped.

--refit adjusts the colours of the runs that already have a glow by the residual of a render that
was made with them.
"""
import collections
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(HERE, 'measurements', 'reference.json')
REF = '/tmp/arena-coding-uploads/image-1.png'
LUMA = np.array([0.2126, 0.7152, 0.0722])
THRESHOLD = float(os.environ.get("HALO_THRESHOLD", "0.4"))   # coverage above which a glyph pixel grows the glow (1 / HALO_SLOPE)
MIN_GAIN = 400.0         # sum|d| a run must gain in the model to get a glow
KEEP = 0.995             # --verify: keep a glow only if the error drops below this fraction


def load(png):
    return np.asarray(Image.open(png).convert('RGB')).astype(np.float64)


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def tohex(c):
    return '#%02x%02x%02x' % tuple(int(np.clip(round(v), 0, 255)) for v in c)


def dilate(m):
    p = np.pad(m, 1)
    out = np.zeros_like(m)
    for dy in range(3):
        for dx in range(3):
            out |= p[dy:dy + m.shape[0], dx:dx + m.shape[1]]
    return out


def model(t, ren):
    """Background, coverage and glow mask of a run in a render (None when the run has no contrast)."""
    x0, y0, x1, y1 = [int(round(v)) for v in t['win']]
    n = ren[y0:y1, x0:x1]
    ink = hexrgb(t['ink'])
    cnt = collections.Counter(map(tuple, n.reshape(-1, 3).astype(int)))
    bg = np.array(cnt.most_common(1)[0][0], float)
    bgl, inkl = bg @ LUMA, ink @ LUMA
    if abs(bgl - inkl) < 20:
        return None
    cov = np.clip((bgl - n @ LUMA) / (bgl - inkl), 0, 1)
    m = dilate(cov > THRESHOLD).astype(float) * (1 - cov)
    return n, bg, m


def win_error(t, img, ref):
    x0, y0, x1, y1 = [int(round(v)) for v in t['win']]
    return np.abs(ref[y0:y1, x0:x1] - img[y0:y1, x0:x1]).sum()


def fit(render_png, apply, refit):
    data = json.load(open(DATA))
    ref = load(REF)
    ren = load(render_png)
    rows = []
    for t in data['texts']:
        r = model(t, ren)
        e0 = win_error(t, ren, ref)
        old = t.get('halo')
        if r is None or r[2].sum() < 5:
            t.pop('halo', None)
            rows.append((e0, e0, t['id'], 0, None, old)); continue
        n, bg, m = r
        x0, y0, x1, y1 = [int(round(v)) for v in t['win']]
        d = ((ref[y0:y1, x0:x1] - n) * m[..., None]).sum(axis=(0, 1)) / (m * m).sum()
        # a render made with a glow already contains it, so a refit moves the old colour by the
        # residual instead of starting from the background
        colour = np.clip(hexrgb(old) + d, 0, 255) if (refit and old) else np.clip(bg + d, 0, 255)
        e1 = np.abs(ref[y0:y1, x0:x1] - np.clip(n + m[..., None] * d, 0, 255)).sum()
        gain = e0 - e1
        if apply:
            # a glow that does not move the pixel by at least two levels is not worth a filter
            if (gain > MIN_GAIN or (refit and old)) and np.abs(colour - bg).max() >= 2:
                t['halo'] = tohex(colour)
            else:
                t.pop('halo', None)
        rows.append((e0, e1, t['id'], int((m > 0).sum()), tohex(colour), old))
    rows.sort(reverse=True)
    print('%-16s %8s %8s %7s %6s  %-8s %-8s' % ('id', 'error', 'model', 'gain', 'px', 'glow', 'was'))
    for e0, e1, i, px, c, old in rows:
        print('%-16s %8.0f %8.0f %7.0f %6d  %-8s %-8s' % (i, e0, e1, e0 - e1, px, c or '-', old or '-'))
    if apply:
        json.dump(data, open(DATA, 'w'), indent=1)
        print('wrote', os.path.relpath(DATA, ROOT))


def verify(before_png, after_png):
    data = json.load(open(DATA))
    ref = load(REF)
    before, after = load(before_png), load(after_png)
    kept = dropped = 0
    for t in data['texts']:
        if not t.get('halo'):
            continue
        b, a = win_error(t, before, ref), win_error(t, after, ref)
        if a < KEEP * b:
            kept += 1
            print('keep   %-16s %8.0f -> %8.0f  %s' % (t['id'], b, a, t['halo']))
        else:
            dropped += 1
            print('drop   %-16s %8.0f -> %8.0f  %s' % (t['id'], b, a, t['halo']))
            t.pop('halo')
    json.dump(data, open(DATA, 'w'), indent=1)
    print('kept %d, dropped %d' % (kept, dropped))


if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--verify':
        verify(args[1], args[2])
    else:
        fit(args[0], '--apply' in args, '--refit' in args)
