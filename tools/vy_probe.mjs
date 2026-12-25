// Render index.html with every text run moved by a sub-pixel vertical offset and optionally
// sharpened vertically (an approximation of stem snapping).
//   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/vy_probe.mjs <out-prefix> <shift>,<amount>[,<h-amount>] [...]
// The filter is an SVG feConvolveMatrix applied to the run: a two-row blend for the offset,
// convolved with [-a, 1+2a, -a] for the sharpening.  Reference photos are used (?photos=reference).
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const [prefix, ...rest] = process.argv.slice(2);
const combos = rest.map((c) => c.split(',').map(Number));   // [shift, vertical sharpening, horizontal sharpening]
const exe = await chromium.executablePath();
const args = [...chromium.args, '--hide-scrollbars', '--force-color-profile=srgb'];
const browser = await puppeteer.launch({ args, executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1 });
await page.goto('file:///home/user/Med/index.html?photos=reference', { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  const f = document.createElementNS(ns, 'filter');
  f.setAttribute('id', 'vprobe');
  f.setAttribute('x', '-20%'); f.setAttribute('y', '-100%'); f.setAttribute('width', '140%'); f.setAttribute('height', '300%');
  f.setAttribute('color-interpolation-filters', 'sRGB');
  const c = document.createElementNS(ns, 'feConvolveMatrix');
  c.setAttribute('edgeMode', 'duplicate');
  f.appendChild(c); svg.appendChild(f); document.body.appendChild(svg);
  for (const el of document.querySelectorAll('[id^="t-"]')) el.style.filter = 'url(#vprobe)';
});
// 1-D kernel (rows -2..+2 around the output row; order "1 5" anchors the third tap on it) for a
// downward offset d (px) convolved with the sharpening kernel [-a, 1+2a, -a].
function kernel(d, a) {
  const k = [0, 0, 0, 0, 0];
  const put = (row, v) => { k[row + 2] += v; };
  if (d >= 0) {
    put(-1, -a * (1 - d)); put(0, (1 + 2 * a) * (1 - d) - a * d); put(1, (1 + 2 * a) * d - a * (1 - d)); put(2, -a * d);
  } else {
    const t = -d;
    put(-2, -a * t); put(-1, (1 + 2 * a) * t - a * (1 - t)); put(0, (1 + 2 * a) * (1 - t) - a * t); put(1, -a * (1 - t));
  }
  return k;
}
let i = 0;
for (const [s, a, h = 0] of combos) {
  const kv = kernel(s, a);
  const kh = [-h, 1 + 2 * h, -h];
  const k = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) k.push(kv[r] * kh[c]);
  await page.evaluate((k) => {
    const c = document.querySelector('#vprobe feConvolveMatrix');
    c.setAttribute('order', '3 5');
    c.setAttribute('kernelMatrix', k.map((v) => v.toFixed(6)).join(' '));
  }, k);
  const out = `${prefix}_${i}.png`;
  await page.screenshot({ path: out });
  console.log(out, s, a, h);
  i++;
}
await browser.close();
