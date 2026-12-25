import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const url = process.argv[2];
const out = process.argv[3];
const w = parseInt(process.argv[4] || '1024'), h = parseInt(process.argv[5] || '768'), dpr = parseFloat(process.argv[6] || '1');
const mode = process.argv[7] || 'default';
const exe = await chromium.executablePath();
let args = [...chromium.args, '--hide-scrollbars', '--force-color-profile=srgb'];
if (mode === 'nogpu') { chromium.setGraphicsMode = false; args = [...chromium.args, '--hide-scrollbars', '--force-color-profile=srgb', '--disable-gpu']; }
if (mode === 'plain') { args = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']; }
const browser = await puppeteer.launch({ args, executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
page.on('console', m => console.log('console:', m.text()));
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto(url, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out });
await browser.close();
console.log('done', out);
