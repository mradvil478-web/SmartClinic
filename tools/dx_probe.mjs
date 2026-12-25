// Render index.html with every text run shifted horizontally by each of the given dx values.
//   AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node tools/dx_probe.mjs <out-prefix> <dx> [<dx> ...]
// The reference photos are used (?photos=reference) so that only the text moves.
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const [prefix, ...rest] = process.argv.slice(2);
const dxs = rest.map(Number);
const exe = await chromium.executablePath();
const args = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb'];
const browser = await puppeteer.launch({ args, executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1 });
await page.goto('file:///home/user/Med/index.html?photos=reference', { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  window.__base = {};
  for (const el of document.querySelectorAll('[id^="t-"]')) window.__base[el.id] = parseFloat(getComputedStyle(el).left);
});
let i = 0;
for (const dx of dxs) {
  await page.evaluate((dx) => {
    for (const el of document.querySelectorAll('[id^="t-"]')) el.style.left = (window.__base[el.id] + dx) + 'px';
  }, dx);
  const out = `${prefix}_${i}.png`;
  await page.screenshot({ path: out });
  console.log(out, dx);
  i++;
}
await browser.close();
