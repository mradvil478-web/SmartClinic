#!/usr/bin/env python3
"""Hold the three souches against the rule they are printed under.

A psychotropic ordonnance leaves in three copies, one to a page. The first copy must be the pad the
practice already prints — not a redraw of it — so this compares the plain print's page pixel for
pixel with the first page of the three. The second and third must be on their own tinted stock, each
saying which exemplaire it is at the foot, and neither may spill onto a fourth page.

    python3 tools/souches.py .work/souches/plain.pdf .work/souches/souches.pdf

Prints a line per check and exits 1 if one of them fails.
"""

import sys
from pathlib import Path

import pymupdf

DPI = 150
PAPER = {(420.0, 595.9): "A5", (595.9, 841.9): "A4"}


def page(pdf: Path, index: int):
    return pymupdf.open(pdf)[index]


def paper_name(rect) -> str:
    return PAPER.get(
        (round(rect.width, 1), round(rect.height, 1)), f"{rect.width:.1f}x{rect.height:.1f}pt"
    )


def main() -> int:
    plain_pdf = Path(sys.argv[1] if len(sys.argv) > 1 else ".work/souches/plain.pdf")
    souches_pdf = Path(sys.argv[2] if len(sys.argv) > 2 else ".work/souches/souches.pdf")

    plain = pymupdf.open(plain_pdf)
    souches = pymupdf.open(souches_pdf)
    ok = True

    def check(name: str, passed: bool, detail: str = "") -> None:
        nonlocal ok
        ok = ok and passed
        print(f"{'ok  ' if passed else 'FAIL'} {name}{' — ' + detail if detail else ''}")

    check("plain print is one page", plain.page_count == 1, str(plain.page_count))
    check("three souches, three pages", souches.page_count == 3, str(souches.page_count))

    first, second, third = (souches[i] for i in range(min(3, souches.page_count)))
    check(
        "the three share a paper size",
        paper_name(first.rect) == paper_name(second.rect) == paper_name(third.rect),
        paper_name(first.rect),
    )
    check(
        "the paper is the one Settings prints",
        paper_name(first.rect) in ("A5", "A4"),
        paper_name(first.rect),
    )

    # the first copy is the plain print: same raster, not merely the same layout
    a = plain[0].get_pixmap(dpi=DPI)
    b = first.get_pixmap(dpi=DPI)
    same = (a.width, a.height, a.samples) == (b.width, b.height, b.samples)
    check("souche 1 is the plain print, pixel for pixel", same, f"{a.width}x{a.height}")

    # each page's paper, read well away from any ink: the tint is the whole sheet
    tints = []
    for index, pdf_page in enumerate((first, second, third), start=1):
        pix = pdf_page.get_pixmap(dpi=72)
        tints.append(tuple(pix.pixel(pix.width // 2, pix.height // 2))[:3])
    check("souche 1 prints on white", tints[0] == (255, 255, 255), str(tints[0]))
    check(
        "souches 2 and 3 print on tinted stock",
        tints[1] != tints[0] and tints[2] != tints[0] and tints[1] != tints[2],
        " / ".join(str(t) for t in tints),
    )

    # the second is yellow paper and the third pink: read off the hue, not off a remembered hex
    def paper_of(tint):
        r, g, b = tint
        if r > 250 and g > 250 and b > 250:
            return "white"
        if r - b > 15 and g - b > 10:
            return "jaune"
        if r - g > 8 and b - g > 0:
            return "rose"
        return "other"

    named = [paper_of(tint) for tint in tints]
    check("souche 1 is white", len(named) == 3 and named[0] == "white", named[0] if named else "")
    check("souche 2 is jaune", len(named) == 3 and named[1] == "jaune", named[1] if named else "")
    check("souche 3 is rose", len(named) == 3 and named[2] == "rose", named[2] if named else "")

    # and the same sheet is printed on each: the same lines, in the same place — the page's own
    # coordinates, so nothing but the paper is allowed to move
    def blocks(pdf_page):
        return [
            (round(block[0], 1), round(block[1], 1), round(block[2], 1), round(block[3], 1), block[4])
            for block in pdf_page.get_text("blocks")
            if block[4].strip()
        ]

    base_blocks = blocks(first)
    for index, pdf_page in enumerate((second, third), start=2):
        check(
            f"souche {index} carries the same lines in the same places",
            blocks(pdf_page) == base_blocks,
            f"{len(blocks(pdf_page))} blocks against {len(base_blocks)}",
        )

    # the ink itself, to a hundredth of a percent: the differences are the glyph edges, where a
    # black pixel blended into yellow rounds a little differently from one blended into white
    def ink(pdf_page):
        pix = pdf_page.get_pixmap(dpi=DPI)
        data = pix.samples
        return [1 if data[i] < 64 else 0 for i in range(0, len(data), 3)]

    base = ink(first)
    for index, pdf_page in enumerate((second, third), start=2):
        other = ink(pdf_page)
        off = sum(1 for a, b in zip(base, other) if a != b)
        check(
            f"souche {index} prints the same ink as souche 1",
            off <= len(base) / 10000,
            f"{off} pixels differ of {len(base)} ({off / len(base) * 100:.4f}%)",
        )

    # nothing of the pad falls off the sheet
    for index, pdf_page in enumerate((first, second, third), start=1):
        out = [
            block
            for block in pdf_page.get_text("blocks")
            if block[3] > pdf_page.rect.height + 0.5
        ]
        check(f"souche {index} fits its page", not out, f"{len(out)} blocks past the edge")

    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
