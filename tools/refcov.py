"""Shared helpers: ink coverage of a text run inside a window (reference or render)."""
import numpy as np
from PIL import Image

REF = '/tmp/arena-coding-uploads/image-1.png'


def load(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float64)


def background(a, bgmode='ring'):
    """Background model of a window.

    ring  flat background = median of the window border
    rows  per-row background = median of the 4 left + 4 right columns (pills on a gradient)
    left  per-row background = median of the 6 left columns (text on the promo card)
    """
    if bgmode == 'rows':
        bg = np.median(np.concatenate([a[:, :4], a[:, -4:]], axis=1), axis=1)
        return np.repeat(bg[:, None, :], a.shape[1], axis=1)
    if bgmode == 'left':
        bg = np.median(a[:, :6], axis=1)
        return np.repeat(bg[:, None, :], a.shape[1], axis=1)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    return np.median(border, axis=0)


def ink_color(a, bgmode='ring', frac=0.9):
    """Median colour of the glyph cores (the reference is a resampled screenshot, so the
    pixels next to a stroke are darker/lighter than the stroke itself)."""
    bg = background(a, bgmode)
    d = np.sqrt(((a - bg) ** 2).sum(2))
    core = d >= frac * np.percentile(d, 99.5)
    if core.sum() < 3:
        core = d >= np.percentile(d, 99.0)
    return np.median(a[core], axis=0)


def coverage(a, bgmode='ring', ink=None):
    bg = background(a, bgmode)
    if ink is None:
        ink = ink_color(a, bgmode)
    v = ink - bg
    den = (v * v).sum() if v.ndim == 1 else (v * v).sum(2)
    return np.clip(((a - bg) * v).sum(2) / np.maximum(den, 1e-6), 0, 1)


def ncc(x, y):
    x = x - x.mean()
    y = y - y.mean()
    d = np.sqrt((x * x).sum() * (y * y).sum())
    return float((x * y).sum() / d) if d > 0 else float('nan')


def hexcolor(c):
    return '#%02x%02x%02x' % tuple(int(round(float(v))) for v in c)
