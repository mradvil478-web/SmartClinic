import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
try {
  for (const width of [320, 390, 768, 1024, 1280, 1366]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 768 });
    await page.emulateTimezone('Africa/Algiers');
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007', {waitUntil:'networkidle0'});
    await page.waitForSelector('header time');
    const data = await page.evaluate(() => {
      const time = document.querySelector('header time');
      const search = document.querySelector('[aria-label="Ouvrir la recherche de patients"]');
      const nav = document.querySelector('nav[aria-label="Navigation principale"]');
      return {visible: time.getClientRects().length > 0, text: time.textContent, iso: time.dateTime, label: time.getAttribute('aria-label'), clock: time.getBoundingClientRect().toJSON(), search: search.getBoundingClientRect().toJSON(), nav: nav.getBoundingClientRect().toJSON(), overflow: document.documentElement.scrollWidth > innerWidth};
    });
    assert.equal(data.visible, width >= 1280);
    assert(!data.overflow);
    assert(data.label.startsWith('Date et heure locales :'));
    const expectedTime = new Intl.DateTimeFormat('fr-FR', {timeZone:'Africa/Algiers',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(data.iso));
    assert(data.text.includes(expectedTime));
    if (data.visible) { assert(data.nav.right <= data.clock.left); assert(data.clock.right <= data.search.left); }
    await page.click('[aria-label="Ouvrir la recherche de patients"]');
    await page.waitForSelector('[aria-label="Rechercher un patient"]');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await page.$eval('header time', e => e.getClientRects().length > 0), false);
    await page.keyboard.press('Escape');
    await page.waitForSelector('[aria-label="Ouvrir la recherche de patients"]');
    assert.equal(await page.$eval('header time', e => e.getClientRects().length > 0), width >= 1280);
    await page.click('[aria-label="Ouvrir la recherche de patients"]');
    await page.click('main h2');
    await page.waitForSelector('[aria-label="Ouvrir la recherche de patients"]');
    assert.equal(await page.$eval('header time', e => e.getClientRects().length > 0), width >= 1280);
    await page.click('[aria-label="Ouvrir la recherche de patients"]');
    await page.click('[aria-label="Fermer la recherche"]');
    assert.equal(await page.$eval('header time', e => e.getClientRects().length > 0), width >= 1280);
    await page.close();
    console.log('OK horloge et recherche', width);
  }
} finally { await browser.close(); }
