import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless: true});
try {
 for (const width of [390, 1440]) {
  const page = await browser.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({width, height: 900});
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/', {waitUntil:'networkidle0'});
  await page.click('nav button::-p-text(Paramètres)'); await page.click('#settings-tab-hours');
  const text = await page.$eval('#settings-panel-hours', e => e.innerText);
  assert(text.includes('Salles de consultation')); assert(!text.includes('Horaires du cabinet')); assert(!text.includes('Créneaux de rendez-vous'));
  const room = await page.$('input[aria-label^="Salle de consultation de Dr. Alexander Vance"]'); assert(room);
  await room.click(); await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control'); await room.type('Salle test'); assert.equal(await room.evaluate(e => e.value), 'Salle test');
  await page.click('button[aria-label*="Alexander Vance"]'); await page.click('[role="menuitem"]::-p-text(Mon profil)');
  await page.click('#profile-tab-availability'); await page.waitForSelector('[aria-label="Jours travaillés et durée des rendez-vous"]');
  assert((await page.$eval('#profile-panel-availability', e => e.innerText)).includes('Créneaux de rendez-vous'));
  await page.click('button[aria-label^="Lundi —"]'); await page.click('button::-p-text(Enregistrer les horaires)');
  await page.waitForFunction(() => document.body.innerText.includes('Horaires personnalisés enregistrés pour cette session.'));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)); assert.deepEqual(errors, []); await page.close();
 }
 console.log('OK salles, profil et enregistrement desktop/mobile');
} finally {await browser.close()}
