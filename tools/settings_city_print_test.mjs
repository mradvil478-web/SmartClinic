import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
try {
  for (const city of ['Sétif', '']) {
    const page = await browser.newPage(); const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width: 1440, height: 900 }); await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(base, { waitUntil: 'networkidle0' }); await page.click('nav button::-p-text(Paramètres)');
    await page.$eval('#cabinet-city', element => { element.focus(); element.select(); }); await page.keyboard.press('Backspace'); if (city) await page.type('#cabinet-city', city); await page.keyboard.press('Tab');
    await page.click('nav button::-p-text(Mes patients)'); await page.click('main section ul li button::-p-text(Amira Haddad)'); await page.click('button::-p-text(Nouvelle consultation)'); await page.click('#consultation-reason'); await page.type('[aria-label="Rechercher : Motif de consultation"]', 'Palpitations'); await page.click('[cmdk-item]::-p-text(Palpitations)'); await page.click('[role="dialog"] button[type="submit"]');
    await page.click('#tab-labs'); await page.type('[aria-label="Rechercher une analyse"]', 'Numération formule sanguine'); await page.click('#panel-labs button::-p-text(Numération formule sanguine)'); await page.evaluate(() => { window.__prints = 0; window.print = () => window.__prints++; }); await page.click('button[aria-label^="Imprimer le bilan biologique"]'); await page.waitForFunction(() => window.__prints === 1);
    const date = await page.$eval('.lab-order-sheet', element => [...element.querySelectorAll('span')].find(span => span.textContent.includes('le ') || span.textContent.includes('Date :'))?.textContent.trim());
    if (city) assert.match(date, /Sétif, le /); else assert.match(date, /^Date : /);
    assert.deepEqual(errors, []); await page.close(); console.log(`OK ville du bilan : ${city || 'non renseignée'}`);
  }
} finally { await browser.close(); }
