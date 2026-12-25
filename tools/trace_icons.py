"""Vectorise the small icons of the reference screenshot.

    python tools/trace_icons.py

For every icon box in tools/measurements/reference.json the ink coverage is computed
(colour distance from the local background), contoured at 50 % with marching squares
(sub-pixel, linear interpolation), simplified and stored as an SVG path (even-odd fill)
in reference.json under "iconPaths".  The page then draws the icons with those paths,
so their shape matches the reference pixel for pixel.
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import refcov  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'measurements', 'reference.json')


def segments(cov, level=0.5):
    """Marching squares. cov is padded with zeros. Returns a list of closed polylines
    as lists of (x, y) in pixel coordinates of the unpadded image."""
    h, w = cov.shape
    segs = []
    for i in range(h - 1):
        for j in range(w - 1):
            a, b, c, d = cov[i, j], cov[i, j + 1], cov[i + 1, j + 1], cov[i + 1, j]
            idx = (a > level) * 8 + (b > level) * 4 + (c > level) * 2 + (d > level)
            if idx in (0, 15):
                continue

            def pt(p, q, v0, v1):
                t = (level - v0) / (v1 - v0) if v1 != v0 else 0.5
                return (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))

            top = lambda: pt((j, i), (j + 1, i), a, b)          # noqa: E731
            right = lambda: pt((j + 1, i), (j + 1, i + 1), b, c)  # noqa: E731
            bottom = lambda: pt((j, i + 1), (j + 1, i + 1), d, c)  # noqa: E731
            left = lambda: pt((j, i), (j, i + 1), a, d)          # noqa: E731
            table = {
                1: [(left(), bottom())], 2: [(bottom(), right())], 3: [(left(), right())],
                4: [(top(), right())], 5: [(left(), top()), (bottom(), right())],
                6: [(top(), bottom())], 7: [(left(), top())], 8: [(top(), left())],
                9: [(top(), bottom())], 10: [(top(), right()), (left(), bottom())],
                11: [(top(), right())], 12: [(right(), left())], 13: [(bottom(), right())],
                14: [(left(), bottom())],
            }
            segs.extend(table[idx])
    # chain the segments into closed loops (orientation of the table entries is not uniform)
    key = lambda p: (round(p[0], 4), round(p[1], 4))  # noqa: E731
    adj = {}
    for s in segs:
        a, b = key(s[0]), key(s[1])
        adj.setdefault(a, []).append((s, b))
        adj.setdefault(b, []).append((s, a))
    loops = []
    used = set()
    for s0 in segs:
        if id(s0) in used:
            continue
        used.add(id(s0))
        loop = [s0[0], s0[1]]
        while True:
            nxt = None
            for s, other in adj.get(key(loop[-1]), []):
                if id(s) not in used:
                    nxt = (s, other)
                    break
            if nxt is None:
                break
            used.add(id(nxt[0]))
            loop.append(nxt[1])
        if len(loop) > 3:
            loops.append(loop[:-1])
    return loops


def simplify(pts, tol):
    """Douglas-Peucker on a closed loop given as pts + [pts[0]]."""
    pts = list(pts)
    m = len(pts) - 1

    def dp(a, b):
        if b <= a + 1:
            return []
        p0, p1 = np.array(pts[a]), np.array(pts[b])
        v = p1 - p0
        n = np.hypot(*v) or 1e-9
        dmax, idx = -1.0, None
        for k in range(a + 1, b):
            w = np.array(pts[k]) - p0
            dist = abs(v[0] * w[1] - v[1] * w[0]) / n
            if dist > dmax:
                dmax, idx = dist, k
        if dmax <= tol:
            return []
        return dp(a, idx) + [idx] + dp(idx, b)

    if m < 8:
        return pts[:-1]
    far = max(range(m), key=lambda k: (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2)
    mid = dp(0, far) + [far] + dp(far, m)
    return [pts[0]] + [pts[k] for k in mid]


def trace(img, box, light=False, pad=3, tol=0.12):
    x0, y0, x1, y1 = box
    a = img[y0 - pad:y1 + pad, x0 - pad:x1 + pad]
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    d = np.sqrt(((a - bg) ** 2).sum(2))
    peak = np.percentile(d, 99.0)
    ink = np.median(a[d >= 0.9 * peak], axis=0)
    v = ink - bg
    cov = ((a - bg) * v).sum(2) / max((v * v).sum(), 1e-6)
    cov = np.clip(cov, 0, 1)
    cov = np.pad(cov, 1)
    loops = segments(cov)
    out = []
    for lp in loops:
        pts = [(p[0] - 1 + x0 - pad, p[1] - 1 + y0 - pad) for p in lp]
        area = 0.5 * sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts)))
        if abs(area) < 0.6:
            continue
        pts = simplify(pts + [pts[0]], tol)
        if len(pts) < 3:
            continue
        out.append((area, pts))
    d = ' '.join('M' + 'L'.join(f'{p[0]:.2f} {p[1]:.2f}' for p in pts) + 'Z' for _, pts in out)
    return dict(box=[x0, y0, x1, y1], d=d, ink=refcov.hexcolor(ink), bg=refcov.hexcolor(bg), loops=len(out))


def main():
    data = json.load(open(DATA))
    img = refcov.load(refcov.REF)
    paths = {}
    for name, box in data['icons'].items():
        if not isinstance(box, list):
            continue
        light = name == 'handsetWhite'
        r = trace(img, box, light)
        paths[name] = r
        print(f"{name:13s} box {box} loops {r['loops']} ink {r['ink']} on {r['bg']} path {len(r['d'])} chars")
    data['iconPaths'] = paths
    json.dump(data, open(DATA, 'w'), indent=1, ensure_ascii=False)
    print('updated', DATA)


if __name__ == '__main__':
    main()
