#!/usr/bin/env python3
"""Share of the absolute difference between a render and the reference, per element.

    python tools/contrib.py <render.png> [top]

Every stage pixel is assigned to one element (text run, icon, box, photo, panel or backdrop) and
the sum of |render - reference| over its pixels is reported, so the table shows where the remaining
error sits.  Regions are taken from tools/measurements/reference.json.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = '/tmp/arena-coding-uploads/image-1.png'
DATA = os.path.join(ROOT, 'tools', 'measurements', 'reference.json')

PHOTO_BOXES = {'video', 'pip'}


def main():
    render = sys.argv[1]
    top = int(sys.argv[2]) if len(sys.argv) > 2 else 12
    ref = np.asarray(Image.open(REF).convert('RGB')).astype(float)
    ren = np.asarray(Image.open(render).convert('RGB')).astype(float)
    H, W = ref.shape[:2]
    d = np.abs(ref - ren).sum(2)
    data = json.load(open(DATA))

    owner = np.full((H, W), -1, int)
    names = []

    def claim(mask, name):
        owner[mask & (owner < 0)] = len(names)
        names.append(name)

    for t in data['texts']:
        x0, y0, x1, y1 = t['win']
        claim(np.zeros((H, W), bool) | ((np.arange(H)[:, None] >= y0) & (np.arange(H)[:, None] < y1)
                                       & (np.arange(W)[None, :] >= x0) & (np.arange(W)[None, :] < x1)),
              'text:' + t['id'])
    yy, xx = np.mgrid[0:H, 0:W]
    for name, v in data['icons'].items():
        if isinstance(v, dict):
            x0, x1 = v['cx'] - v['r'], v['cx'] + v['r']
            y0, y1 = v['cy'] - v['r'], v['cy'] + v['r']
        else:
            x0, y0, x1, y1 = v
        claim((xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1), 'icon:' + name)
    boxes = sorted(data['boxes'].items(), key=lambda kv: (kv[1]['rect'][2] - kv[1]['rect'][0]) * (kv[1]['rect'][3] - kv[1]['rect'][1]))
    for name, b in boxes:
        if name == 'panel':
            continue
        l, t, r, bb = b['rect']
        mask = (xx >= l) & (xx < r) & (yy >= t) & (yy < bb)
        claim(mask, 'photo' if name in PHOTO_BOXES else 'box:' + name)
    l, t, r, bb = data['boxes']['panel']['rect']
    claim((xx >= l) & (xx < r) & (yy >= t) & (yy < bb), 'panel')
    claim(np.ones((H, W), bool), 'backdrop')

    total = d.sum()
    print('total %.3fM  (mean %.3f)' % (total / 1e6, total / (H * W * 3)))
    rows = []
    for i, name in enumerate(names):
        m = owner == i
        rows.append((d[m].sum(), name, int(m.sum())))
    groups = {}
    for s, name, px in rows:
        g = name.split(':')[0]
        a = groups.setdefault(g, [0.0, 0])
        a[0] += s
        a[1] += px
    print('groups: ' + ', '.join('%s %.3fM' % (g, v[0] / 1e6) for g, v in sorted(groups.items(), key=lambda kv: -kv[1][0])))
    for s, name, px in sorted(rows, reverse=True)[:top]:
        print('  %-20s %.3fM  %5.1f%%  px %7d  mean %6.2f' % (name, s / 1e6, 100 * s / total, px, s / max(px, 1) / 3))


if __name__ == '__main__':
    main()
