#!/usr/bin/env python3
"""Measure the painted baseline offset of every (family, weight, size) used on the page.

    python tools/calibrate_baseline.py [--ref tools/measurements/reference.json]

Chromium paints a line-height:1 run with its baseline on an integer pixel, but the offset
from the top of the box is not a simple function of the font size (the font ascent and
descent are rounded before the half-leading is computed).  This renders a stem glyph ("I")
at a known integer top for every text style, reads the bottom edge of the ink and stores the
offset in reference.json ("baselineOffsets"), where tools/build_html.py picks it up.
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

TOP = 20          # integer top of every calibration run
PITCH = 130       # vertical distance between the runs


def styles(data):
    seen = []
    for t in data['texts']:
        key = (t['family'], t['weight'], t['size'])
        if key not in seen:
            seen.append(key)
    return seen


def page(styles):
    rows = []
    for i, (fam, w, fs) in enumerate(styles):
        rows.append(
            f'<span class="r font-{fam}" style="top:{TOP + i * PITCH}px;font-size:{fs}px;font-weight:{w}">I</span>'
        )
    return (
        '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../assets/styles.css">'
        '<style>html{text-rendering:geometricPrecision}body{margin:0;background:#fff}'
        '.r{position:absolute;left:20px;line-height:1;white-space:nowrap;color:#000}</style>'
        '</head><body>' + ''.join(rows) + '</body></html>'
    )


def measure(img, y0):
    a = (255.0 - np.asarray(img.convert('L'), dtype=np.float64)[y0:y0 + PITCH - 20, 10:60]) / 255.0
    cov = a.sum(axis=1)
    full = cov.max()
    rows = np.where(cov > 0.03 * full)[0]
    last = rows.max()
    return last + min(1.0, cov[last] / full), full


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref', default=os.path.join(HERE, 'measurements', 'reference.json'))
    args = ap.parse_args()
    data = json.load(open(args.ref))
    st = styles(data)
    work = os.path.join(ROOT, '.work')
    os.makedirs(work, exist_ok=True)
    html = os.path.join(work, 'cal.html')
    png = os.path.join(work, 'cal.png')
    open(html, 'w').write(page(st))
    env = dict(os.environ, AWS_EXECUTION_ENV='AWS_Lambda_nodejs22.x')
    subprocess.run(['node', os.path.join(HERE, 'shot.mjs'), 'file://' + html, png, '200', str(TOP + len(st) * PITCH), '1', 'plain'],
                   check=True, env=env, stdout=subprocess.DEVNULL)
    img = Image.open(png)
    table = {}
    for i, (fam, w, fs) in enumerate(st):
        off, full = measure(img, TOP + i * PITCH)
        off_i = int(round(off))
        key = f'{fam}-{w}-{fs:g}'
        table[key] = off_i
        print(f'{key:20s} offset {off:6.3f} -> {off_i}   (stem coverage {full:.2f})')
    data['baselineOffsets'] = table
    data.setdefault('notes', {})['baselineOffsets'] = 'painted baseline minus integer top for a line-height:1 run (tools/calibrate_baseline.py)'
    json.dump(data, open(args.ref, 'w'), indent=1, ensure_ascii=False)
    print('updated', args.ref)


if __name__ == '__main__':
    main()
