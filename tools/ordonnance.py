#!/usr/bin/env python3
"""Hold a printed ordonnance against the pad it was measured from.

Both PDFs are rendered at the same dpi, then compared the way a press proof is: the rules and bars
that do not depend on the words (the header's pair of rules, the dashed pair, the foot rule, the two
blue bars, the pill) are read off the raster, and every band of ink down the page is listed side by
side so a block that sits a pixel off shows up as a number rather than a feeling.

    python3 tools/ordonnance.py .work/ordonnance/sheet.pdf \\
        /tmp/arena-coding-uploads/ORDONNANCE.pdf .work/ordonnance

Writes `side-by-side.png`, `overlay.png` (reference in red, the new sheet in blue) and prints the
band table.
"""

import sys
from pathlib import Path

import pymupdf
from PIL import Image

DPI = 200
INK = 200  # anything darker than this is ink


def render(pdf: Path, out: Path) -> Image.Image:
    doc = pymupdf.open(pdf)
    pix = doc[0].get_pixmap(dpi=DPI)
    pix.save(out)
    return Image.open(out).convert("RGB")


def grey_rows(image: Image.Image):
    """one row of grey values per pixel row"""
    return list(image.convert("L").getdata())


def bands(image: Image.Image, scale: float, x0: float, x1: float, gap: float = 1.2):
    """groups of consecutive rows that carry ink, as (top, bottom, ink width) in css px"""
    px = image.load()
    width = image.width
    left, right = int(x0 * scale), min(int(x1 * scale), width)
    rows = []
    for y in range(image.height):
        ink = sum(1 for x in range(left, right) if px[x, y][0] < INK)
        rows.append(ink)
    out, start = [], None
    for y, ink in enumerate(rows + [0]):
        if ink and start is None:
            start = y
        elif not ink and start is not None:
            out.append((start / scale, (y - 1) / scale, max(rows[start:y])))
            start = None
    merged = []
    for band in out:
        if merged and band[0] - merged[-1][1] <= gap:
            merged[-1] = (merged[-1][0], band[1], max(merged[-1][2], band[2]))
        else:
            merged.append(band)
    return merged


def furniture(image: Image.Image, scale: float, x0: float, x1: float):
    """the rules: rows that are ink across most of the content column"""
    px = image.load()
    left, right = int(x0 * scale), int(x1 * scale)
    span = right - left
    out, start = [], None
    for y in range(image.height):
        wide = sum(1 for x in range(left, right, 2) if px[x, y][0] < INK) * 2 > span * 0.55
        if wide and start is None:
            start = y
        elif not wide and start is not None:
            out.append((start / scale, (y - 1) / scale))
            start = None
    return out


def bars(image: Image.Image, scale: float, x0: float, x1: float, top: float, bottom: float):
    """the blue bars in the left margin, as (x0, x1, y0, y1)"""
    px = image.load()
    found, start = [], None
    for y in range(int(top * scale), int(bottom * scale)):
        ink = any(px[x, y][0] < 245 for x in range(int(x0 * scale), int(x1 * scale)))
        if ink and start is None:
            start = y
        elif not ink and start is not None:
            found.append((start / scale, (y - 1) / scale))
            start = None
    return found


def main() -> int:
    ours_pdf = Path(sys.argv[1] if len(sys.argv) > 1 else ".work/ordonnance/sheet.pdf")
    ref_pdf = Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/arena-coding-uploads/ORDONNANCE.pdf")
    out = Path(sys.argv[3] if len(sys.argv) > 3 else ".work/ordonnance")
    out.mkdir(parents=True, exist_ok=True)

    ours = render(ours_pdf, out / "ours-200.png")
    ref = render(ref_pdf, out / "ref-200.png")
    print(f"page  ref {pymupdf.open(ref_pdf)[0].rect}   ours {pymupdf.open(ours_pdf)[0].rect}")
    print(f"raster ref {ref.size}  ours {ours.size}")

    side = Image.new("RGB", (ref.width + ours.width + 24, max(ref.height, ours.height)), "white")
    side.paste(ref, (0, 0))
    side.paste(ours, (ref.width + 24, 0))
    side.save(out / "side-by-side.png")

    overlay = Image.blend(ref, ours.resize(ref.size), 0.5)
    overlay.save(out / "overlay.png")

    ours_scale, ref_scale = ours.width / 559.37, ref.width / 559.36

    for name, image, scale in (("ref", ref, ref_scale), ("ours", ours, ours_scale)):
        print(f"\n{name}: rules", ["%.2f..%.2f" % r for r in furniture(image, scale, 33.9, 525.4)])
        print(
            f"{name}: bars ",
            ["%.2f..%.2f" % b for b in bars(image, scale, 33, 37, 60, 780)],
        )

    ref_bands = bands(ref, ref_scale, 33.9, 525.4)
    our_bands = bands(ours, ours_scale, 33.9, 525.4)
    print("\n  #   reference y            this sheet y           Δtop   Δbottom   ink(ref/ours)")
    for i in range(max(len(ref_bands), len(our_bands))):
        r = ref_bands[i] if i < len(ref_bands) else None
        o = our_bands[i] if i < len(our_bands) else None
        if r and o:
            print(
                f" {i:3d}  {r[0]:7.2f}..{r[1]:7.2f}   {o[0]:7.2f}..{o[1]:7.2f}   "
                f"{o[0] - r[0]:+6.2f} {o[1] - r[1]:+8.2f}   {r[2]:4d}/{o[2]:4d}"
            )
        else:
            print(f" {i:3d}  {r or o}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
