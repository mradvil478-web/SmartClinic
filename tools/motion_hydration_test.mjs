import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless: true});
const url = process.env.TEST_URL || 'http://127.0.0.1:3000/';
try {
 for (const preference of ['reduce','no-preference']) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:preference}]);
  await page.goto(url, {waitUntil:'networkidle0'});
  const rows = await page.$$eval('section[aria-labelledby^="agenda-"] ol > li', els => els.map(e=>getComputedStyle(e).opacity));
  assert(rows.length > 0); assert(rows.every(o => o === '1'));
  assert(!errors.some(e => /hydrat|server rendered html/i.test(e)), errors.join('\n'));
  assert.deepEqual(errors, []); await page.close();
 }
 const nojs = await browser.newPage(); await nojs.setJavaScriptEnabled(false); await nojs.goto(url, {waitUntil:'networkidle0'});
 const opacity = await nojs.$$eval('section[aria-labelledby^="agenda-"] ol > li', els => els.map(e=>getComputedStyle(e).opacity));
 assert(opacity.length > 0); assert(opacity.every(o=>o==='1')); await nojs.close();
 console.log('OK hydratation agenda, préférences de mouvement et rendu serveur visible');
} finally {await browser.close()}
