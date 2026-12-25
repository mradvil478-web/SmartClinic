/**
 * fit-text.mjs — pin every text run to its reference ink box.
 *
 * Each element with data-fit="x0,y0,x1,y1" (stage pixels, measured on the
 * reference screenshot at 50 % ink coverage) is measured in the browser with
 * canvas TextMetrics — same font, size, weight and shaping as the DOM — and
 *   • letter-spacing is solved so the rendered ink width equals x1 - x0
 *   • left / top are solved so the rendered ink starts at (x0, y0)
 * The resulting values are written back into the Tailwind arbitrary-value
 * classes (left-[…] top-[…] tracking-[…]) of index.html.
 *
 *   node fit-text.mjs [htmlPath] [--dry]
 */
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const htmlPath = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'index.html');
const dry = process.argv.includes('--dry');

const browser = await puppeteer.launch({
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
  executablePath: await chromium.executablePath(),
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);

const fits = await page.evaluate(() => {
  const stage = document.getElementById('stage').getBoundingClientRect();
  const kCache = new Map();
  // baseline position inside a line-height:1 box, as a fraction of font-size
  function baselineK(font, fs) {
    if (kCache.has(font)) return kCache.get(font);
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;line-height:1;white-space:nowrap;font:' + font;
    probe.innerHTML = 'H<span style="display:inline-block;width:0;height:0;vertical-align:baseline"></span>';
    document.body.appendChild(probe);
    const k = (probe.querySelector('span').getBoundingClientRect().top - probe.getBoundingClientRect().top) / fs;
    probe.remove();
    kCache.set(font, k);
    return k;
  }
  const ctx = document.createElement('canvas').getContext('2d');
  const out = [];
  for (const el of document.querySelectorAll('[data-fit]')) {
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const k = baselineK(font, fs);
    const [x0, y0, x1, y1] = el.dataset.fit.split(',').map(Number);
    const text = el.textContent.trim();
    // Canvas metrics are quantised to whole device pixels, so measure at 100×
    // the font size and scale back for 0.01 px resolution.
    const S = 100;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs * S}px ${cs.fontFamily}`;
    ctx.textBaseline = 'alphabetic';
    ctx.letterSpacing = '0px';
    const m0 = ctx.measureText(text);
    const w0 = (m0.actualBoundingBoxLeft + m0.actualBoundingBoxRight) / S;
    const ls = (x1 - x0 - w0) / (text.length - 1);
    ctx.letterSpacing = (ls * S).toFixed(3) + 'px';
    const m = ctx.measureText(text);
    const inkLeft = -m.actualBoundingBoxLeft / S;
    const inkTop = -m.actualBoundingBoxAscent / S;
    const inkW = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / S;
    const inkH = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / S;
    const r = el.getBoundingClientRect();
    const curInkLeft = r.left - stage.left + inkLeft;
    const curInkTop = r.top - stage.top + k * fs + inkTop;
    out.push({
      id: el.id,
      text,
      fs,
      left: (parseFloat(cs.left) || 0) + (x0 - curInkLeft),
      top: (parseFloat(cs.top) || 0) + (y0 - curInkTop),
      lsEm: ls / fs,
      inkW,
      inkH,
      targetW: x1 - x0,
      targetH: y1 - y0,
    });
  }
  return out;
});
await browser.close();

const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 10000) / 10000;
let html = fs.readFileSync(htmlPath, 'utf8');
for (const f of fits) {
  console.log(
    `${f.id.padEnd(18)} fs=${String(f.fs).padEnd(5)} left=${r2(f.left).toFixed(2).padStart(8)} top=${r2(f.top).toFixed(2).padStart(8)}` +
      ` ls=${(f.lsEm * 100).toFixed(2).padStart(6)}%  ink ${f.inkW.toFixed(2)}×${f.inkH.toFixed(2)}  target ${f.targetW}×${f.targetH}` +
      `  dh=${(f.inkH - f.targetH).toFixed(2)}`,
  );
  if (dry) continue;
  // locate the element's opening tag and rewrite the three utilities
  const re = new RegExp(`(<[a-z0-9]+[^>]*\\bid="${f.id}"[^>]*>)`);
  const m = html.match(re);
  if (!m) throw new Error('tag not found for ' + f.id);
  let tag = m[1];
  const set = (cls, val) => {
    const cre = new RegExp(`\\b${cls}-\\[[^\\]]*\\]`);
    if (!cre.test(tag)) throw new Error(`class ${cls}-[…] not found on ${f.id}`);
    tag = tag.replace(cre, `${cls}-[${val}]`);
  };
  set('left', r2(f.left) + 'px');
  set('top', r2(f.top) + 'px');
  set('tracking', r4(f.lsEm) + 'em');
  html = html.replace(m[1], tag);
}
if (!dry) fs.writeFileSync(htmlPath, html);
