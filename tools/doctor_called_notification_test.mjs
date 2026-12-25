import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless: true});
try {
 for (const width of [320, 1440]) {
  const page = await browser.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({width, height:800});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.evaluateOnNewDocument(()=>{const R=Date;globalThis.Date=class extends R{constructor(...a){if(a.length)super(...a);else super('2026-12-10T07:00:00')}static now(){return new R('2026-12-10T07:00:00').getTime()}}});
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
  await page.click('nav button::-p-text(Salle d’attente)');
  await page.click('[role=group][aria-label="À venir"] button[aria-label^="Enregistrer l’arrivée de Amira Haddad"]');
  await page.click('[role=group][aria-label="Salle d’attente"] button[aria-label^="Appeler Amira Haddad"]');
  assert.equal(await page.$('[data-called-patient]'), null);
  const bell='button[aria-haspopup="dialog"][aria-label^="Notifications"]';
  assert.match(await page.$eval(bell,e=>e.getAttribute('aria-label')), /patient appelé/);
  await page.click(bell);
  const card='#header-notifications [aria-label="Patient appelé pour votre salle"]';
  assert.match(await page.$eval(card,e=>e.innerText), /Amira Haddad/);
  await page.click(`${card} button::-p-text(Remettre en attente)`);
  assert(await page.$(`${card} [aria-label="Confirmer la remise en attente"]`));
  await page.click(`${card} button::-p-text(Conserver l’appel)`);
  await page.click(`${card} button::-p-text(Confirmer l’arrivée)`);
  await page.waitForSelector('#record-panel-history');
  await page.waitForFunction(()=>!document.querySelector('#header-notifications'));
  assert((await page.$eval('main',e=>e.textContent)).includes('Amira Haddad'));
  assert.deepEqual(errors, []);
  await page.close(); console.log('OK patient appelé dans notifications',width);
 }
} finally {await browser.close()}
