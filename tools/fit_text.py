#!/usr/bin/env python3
"""Refit the text runs of reference.json against the reference screenshot.

    python tools/fit_text.py [--only t-buy,t-timer] [--apply]

The reference is a resampled (slightly blurred) screenshot, so a plain correlation between a
crisp render and the reference cannot tell a light weight from a heavy one and is biased on
size.  This tool renders candidate runs in Chromium and scores them with a small generative
model of the reference:

    reference = background + (coverage of the candidate, Gaussian-blurred) * (ink - background)

The ink colour is solved in closed form for every candidate, so size, letter-spacing, pen x,
baseline, weight and ink are fitted together against the residual sum of squares.
"""
import argparse
import json
import math
import os
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import refcov  # noqa: E402

DATA = os.path.join(HERE, 'measurements', 'reference.json')
MX, MY = 6, 6            # margin around a window inside its calibration cell
MARK = 16                # extra cell width that holds the baseline marker
SIGMAS = (0.0, 0.35, 0.5, 0.65, 0.8, 1.0)
WEIGHTS = (400, 500, 600, 700)


def gaussian(a, sigma):
    if sigma <= 0:
        return a
    r = max(1, int(math.ceil(3 * sigma)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = np.apply_along_axis(lambda m: np.convolve(m, k, mode='same'), 0, a)
    return np.apply_along_axis(lambda m: np.convolve(m, k, mode='same'), 1, out)


def shift(a, dy):
    if dy == 0:
        return a
    out = np.zeros_like(a)
    if dy > 0:
        out[dy:] = a[:-dy]
    else:
        out[:dy] = a[-dy:]
    return out


def render(cands, path_html, path_png):
    """cands: list of dicts(text, family, weight, size, ls, x, win, yint, bg, ink)."""
    cw = cands[0]['win'][2] - cands[0]['win'][0] + 2 * MX + MARK
    ch = cands[0]['win'][3] - cands[0]['win'][1] + 2 * MY
    cols = max(1, min(40, 3800 // cw))
    rows = int(math.ceil(len(cands) / cols))
    body = []
    for i, c in enumerate(cands):
        cx, cy = (i % cols) * cw, (i // cols) * ch
        top = MY + (c['yint'] - c['boff'] - c['win'][1])
        w0 = c['win'][2] - c['win'][0]
        style = (f'top:{top}px;font-size:{c["size"]}px;font-weight:{c["weight"]};'
                 f'letter-spacing:{c["ls"]}em;color:{c["ink"]}')
        body.append(
            f'<div style="position:absolute;left:{cx}px;top:{cy}px;width:{cw}px;height:{ch}px;background:{c["bg"]}">'
            f'<span class="r font-{c["family"]}" style="left:{MX + c["x"] - c["win"][0]}px;{style}">{c["text"]}</span>'
            f'<span class="r font-{c["family"]}" style="left:{MX + w0 + 8}px;{style}">I</span></div>'
        )
    html = ('<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../assets/styles.css">'
            '<style>html{text-rendering:geometricPrecision}body{margin:0;background:#fff}'
            '.r{position:absolute;line-height:1;white-space:nowrap}</style></head><body>'
            + ''.join(body) + '</body></html>')
    open(path_html, 'w', encoding='utf-8').write(html)
    env = dict(os.environ, AWS_EXECUTION_ENV='AWS_Lambda_nodejs22.x')
    subprocess.run(['node', os.path.join(HERE, 'shot.mjs'), 'file://' + path_html, path_png,
                    str(cols * cw), str(rows * ch), '1', 'plain'], check=True, env=env, stdout=subprocess.DEVNULL)
    return np.asarray(Image.open(path_png).convert('RGB'), dtype=np.float64), cw, ch, cols


def candidate_coverage(img, c, cw, ch, cols, i):
    """Coverage of candidate i over its window, aligned on the painted baseline."""
    cx, cy = (i % cols) * cw, (i // cols) * ch
    cell = img[cy:cy + ch, cx:cx + cw]
    bg = np.array([int(c['bg'][j:j + 2], 16) for j in (1, 3, 5)], float)
    ink = np.array([int(c['ink'][j:j + 2], 16) for j in (1, 3, 5)], float)
    v = ink - bg
    cov = ((cell - bg) @ v) / (v @ v)
    # painted baseline from the "I" stem at the right edge of the cell
    w = c['win'][2] - c['win'][0]
    stem = cov[:, MX + w + 8:MX + w + 12]
    rowsum = stem.sum(axis=1)
    full = rowsum.max()
    rows = np.where(rowsum > 0.03 * full)[0]
    last = rows.max()
    base = last + min(1.0, rowsum[last] / full)
    r0 = int(round(base - (c['yint'] - c['win'][1])))
    h = c['win'][3] - c['win'][1]
    patch = cov[r0:r0 + h, MX:MX + w]
    if patch.shape != (h, w):
        return None
    return np.clip(patch, 0, 1)


def score(rc, rpx, bgs, cov):
    """Best (sse, dy, sigma, ink vector) of the generative model for one candidate."""
    null = float(((rpx - bgs) ** 2).sum())
    best = None
    for dy in (-1, 0, 1):
        c = shift(cov, dy)
        for s in SIGMAS:
            cb = gaussian(c, s)
            den = float((cb * cb).sum())
            if den < 1e-9:
                continue
            v = (cb[..., None] * (rpx - bgs)).sum(axis=(0, 1)) / den
            res = rpx - bgs - cb[..., None] * v
            sse = float((res * res).sum())
            if best is None or sse < best[0]:
                best = (sse, dy, s, v, refcov.ncc(rc, cb))
    best = best + (1 - best[0] / null,)
    return best


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--apply', action='store_true')
    ap.add_argument('--max', type=int, default=1600)
    args = ap.parse_args()
    data = json.load(open(DATA))
    ref = refcov.load(refcov.REF)
    only = [s for s in args.only.split(',') if s]
    runs = [t for t in data['texts'] if not only or t['id'] in only]
    work = os.path.join(ROOT, '.work')
    os.makedirs(work, exist_ok=True)
    boff = data['baselineOffsets']

    def key(t):
        return f'{t["family"]}-{t["weight"]}-{t["size"]:g}'

    def make(ri, **over):
        t = runs[ri]
        c = dict(text=t['text'], family=t['family'], weight=t['weight'], size=t['size'], ls=t['ls'],
                 x=t['x'], yint=int(round(t['y'])), win=t['win'], boff=boff[key(t)],
                 bg=ctx[ri][3], ink=ctx[ri][4])
        c.update(over)
        k = f'{c["family"]}-{c["weight"]}-{c["size"]:g}'
        c['boff'] = boff[k] if k in boff else int(round(0.8555 * c['size'])) - 1
        return c

    def evaluate(cands, ctx):
        """cands: list of (run index, candidate dict). Returns the list of scores (None = unusable)."""
        out = [None] * len(cands)
        groups = {}
        for n, (ri, c) in enumerate(cands):
            groups.setdefault((c['win'][2] - c['win'][0], c['win'][3] - c['win'][1]), []).append(n)
        for members in groups.values():           # a batch shares one cell size
            for start in range(0, len(members), args.max):
                idx = members[start:start + args.max]
                img, cw, ch, cols = render([cands[n][1] for n in idx], os.path.join(work, 'fit.html'),
                                           os.path.join(work, 'fit.png'))
                for j, n in enumerate(idx):
                    cov = candidate_coverage(img, cands[n][1], cw, ch, cols, j)
                    if cov is not None:
                        out[n] = score(ctx[cands[n][0]][0], ctx[cands[n][0]][1], ctx[cands[n][0]][2], cov)
        return out

    ctx = []
    for t in runs:
        x0, y0, x1, y1 = t['win']
        mode = t.get('bg', 'ring')
        rpx = ref[y0:y1, x0:x1]
        ink = np.array([int(t['ink'][j:j + 2], 16) for j in (1, 3, 5)], float)
        bgs = refcov.background(rpx, mode)
        rc = refcov.coverage(rpx, mode, ink)
        flat = refcov.background(rpx, 'ring')
        bghex = refcov.hexcolor(flat)
        dark_bg = flat.mean() < 128
        ctx.append((rc, rpx, bgs, bghex if dark_bg else '#ffffff', '#ffffff' if dark_bg else '#000000'))

    best = [(None, make(ri)) for ri in range(len(runs))]
    queue = [(ri, c) for ri, (_, c) in enumerate(best)]
    res = evaluate(queue, ctx)
    for (ri, c), s in zip(queue, res):
        if s is not None:
            best[ri] = (s, c)
    for rnd in range(3):
        steps = [
            ('size', [-0.4, -0.3, -0.2, -0.1, -0.05, 0.05, 0.1, 0.2, 0.3, 0.4] if rnd == 0 else [-0.08, -0.04, -0.02, 0.02, 0.04, 0.08]),
            ('ls', [-0.02, -0.012, -0.006, -0.003, 0.003, 0.006, 0.012, 0.02] if rnd == 0 else [-0.004, -0.002, -0.001, 0.001, 0.002, 0.004]),
            ('x', [-1.0, -0.6, -0.3, -0.15, 0.15, 0.3, 0.6, 1.0] if rnd == 0 else [-0.1, -0.05, -0.02, 0.02, 0.05, 0.1]),
            ('weight', [w for w in WEIGHTS if w != best[0][1]['weight']] if rnd < 2 else []),
            ('family', [f for f in ('display', 'text') if f != best[0][1]['family']] if rnd == 0 else []),
        ]
        for param, deltas in steps:
            queue = []
            for ri, (s, c) in enumerate(best):
                for d in deltas:
                    if param == 'weight':
                        over = {'weight': d}
                    elif param == 'family':
                        over = {'family': d}
                    elif param == 'size':
                        over = {'size': round(c['size'] + d, 3)}
                    elif param == 'ls':
                        over = {'ls': round(c['ls'] + d, 4)}
                    else:
                        over = {'x': round(c['x'] + d, 3)}
                    queue.append((ri, make(ri, **over)))
            res = evaluate(queue, ctx)
            for (ri, c), s in zip(queue, res):
                if s is not None and s[0] < best[ri][0][0]:
                    best[ri] = (s, c)
    print('id                R2     ncc   sigma dy   size    ls        x        base   weight  ink     (was: size ls x base weight)')
    changed = False
    for ri, t in enumerate(runs):
        s, c = best[ri]
        sse, dy, sig, v, ncc, r2 = s
        flat = refcov.background(ref[t['win'][1]:t['win'][3], t['win'][0]:t['win'][2]], 'ring')
        ink = np.clip(flat + v, 0, 255)
        inkhex = refcov.hexcolor(ink)
        base = c['yint'] + dy
        old = (t['size'], t['ls'], t['x'], t['y'], t['weight'], t['ink'])
        print('%-16s %.4f %.3f  %.2f  %+d  %-6g %-8.4f %-8.2f %-5d %-6d %-7s %-7s (was: %g %g %.2f %.2f %d %s)' % (
            t['id'], r2, ncc, sig, dy, c['size'], c['ls'], c['x'], base, c['weight'], inkhex, c['family'], *old))
        if args.apply:
            t['size'], t['ls'], t['x'], t['y'], t['weight'], t['ink'] = c['size'], c['ls'], c['x'], float(base), c['weight'], inkhex
            t['family'] = c['family']
            t['fit'] = {'r2': round(r2, 4), 'ncc': round(ncc, 4), 'sigma': sig}
            t.pop('dy', None)
            changed = True
    if args.apply and changed:
        json.dump(data, open(DATA, 'w'), indent=1, ensure_ascii=False)
        print('updated', DATA)


if __name__ == '__main__':
    main()
