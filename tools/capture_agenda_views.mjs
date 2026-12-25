import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  const page=await browser.newPage();
  await page.setViewport({width:1366,height:768,deviceScaleFactor:1});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.evaluateOnNewDocument(() => { const D = Date; globalThis.Date = class extends D { constructor(...args) { if (args.length) super(...args); else super('2026-10-19T07:00:00'); } static now() { return new D('2026-10-19T07:00:00').getTime(); } }; });
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
  await page.click('nav button::-p-text(Agenda)');
  await page.mouse.move(0,0);
  await page.waitForSelector('[aria-label="Vue de l’agenda"]');
  assert.equal(await page.$eval('[aria-label="Vue de l’agenda"] button::-p-text(Jour)', e=>e.getAttribute('aria-pressed')),'true');
  await page.screenshot({path:'capture-agenda-jour-refonte-1366x768.png'});
  await page.click('[aria-label="Vue de l’agenda"] button::-p-text(Semaine)');
  assert.equal(await page.$eval('[aria-label="Vue de l’agenda"] button::-p-text(Semaine)', e=>e.getAttribute('aria-pressed')),'true');
  await page.mouse.move(0,0);
  await page.screenshot({path:'capture-agenda-semaine-refonte-1366x768.png'});
  console.log('Deux captures réelles, zone de page 1366 × 768.');
} finally { await browser.close(); }
