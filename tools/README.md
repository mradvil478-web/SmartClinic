# tools — pixel-fit and asset-bake toolbox

The app is a Next.js UI; these scripts are the measuring rig and the bakers that produced
the values and images the components carry. They are not part of the build.

They were written against the original design screenshot at
`/tmp/arena-coding-uploads/image-1.png` (1024 × 768). Point them elsewhere with the first argument
where a path is accepted.

## Baked assets (rerun these when the artwork has to be rebuilt)

| script                 | writes                    | what it does                                                                                                |
| ---------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `make_panel.py`        | —                         | baked the window's tinted interior field for the fixed-canvas build (the fluid window uses a flat fill now) |
| `make_promo.py`        | `public/assets/promo.png` | the promo card gradient, one colour per row, text rows cleaned                                              |
| `make_badge.py`        | `public/assets/badge.png` | the 26 × 26 brand mark, a 1:1 crop of the design                                                            |
| `make_photo_assets.py` | `public/assets/*.jpg`     | tone-matches the AI stand-in photos in `public/assets/generated/`                                           |
| `make_ref_assets.py`   | `public/assets/ref/*.png` | the reference crops used by `?photos=reference`                                                             |
| `make_backdrop.py`     | —                         | baked the old blue page backdrop; unused now that the app has no background                                 |

## The printed ordonnance

```bash
AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x \
  node tools/ordonnance.mjs "http://127.0.0.1:3000/" .work/ordonnance 1440 900
python3 tools/ordonnance.py .work/ordonnance/sheet.pdf path/to/the-pad.pdf .work/ordonnance
```

`ordonnance.mjs` fills a prescription, switches to print media, and prints the pad to real PDFs —
`sheet.pdf` (the default A5, in the colour the pad now prints in by default), `sheet-gray.pdf`
(Settings → Gray) and `sheet-a4.pdf` (the same pad at √2 on A4) — plus a screenshot of the sheet
clipped to its own box. `ordonnance.py` renders
both PDFs at 200 dpi and compares them the way a proof is checked: the rules, the bars and the foot are
read off the raster, then every band of ink down the page is listed with the offset between the pad and
this sheet, and `side-by-side.png` / `overlay.png` are written next to them.

The pad's own geometry — margins, rules, baselines, dash patterns, inks — is in
`components/PrescriptionSheet.tsx`, each value a measurement of the sheet it was rebuilt from.

## Measuring

```bash
# requires tools/node_modules (@sparticuz/chromium + puppeteer-core)
AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x \
  node tools/shot.mjs "http://127.0.0.1:3000/?photos=reference" .work/render.png 1024 768 1 default
python3 tools/diff.py .work/render.png          # mean / rmse / tail percentages, per region
python3 tools/contrib.py .work/render.png 30    # which boxes and text runs carry the residual
```

`shot.mjs` takes `<url> <out.png> <w> <h> <dpr> <default|nogpu|plain>`.

- `diff.py`, `contrib.py`, `refcov.py` — compare a render with the design.
- `fit_text_gamma.py`, `fit_text_halo.py`, `fit_text.py`, `calibrate_baseline.py` — fitted the
  per-text-run gamma, ink and halo values now in `measurements/reference.json` and in the
  components' class strings.
- `trace_icons.py` — the icon geometry study (the stroke icons are hand-authored on its output).
- `dx_probe.mjs`, `vy_probe.mjs`, `fit-text.mjs` — the sub-pixel sweep probes.
- `measurements/reference.json` — the measured design spec: every box, text run, icon and palette
  value of the original layout.

The pre-Next static build these scripts fed is in git history at commit `3a1b400`.
