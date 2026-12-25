import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for (const width of [1440,390]) {
  const page=await browser.newPage(); await page.setViewport({width,height:900}); await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  const input='header input[aria-label="Rechercher un patient"]';
  assert.equal(await page.$(input),null); await page.click('button[aria-label="Ouvrir la recherche de patients"]'); await page.type(input,'elodie'); await page.waitForSelector('[role="option"]::-p-text(Élodie Roux)');
  assert.equal((await page.$$('[role=search] button')).length,1); await page.click('button[aria-label="Fermer la recherche"]'); assert.equal(await page.$(input),null); await page.click('button[aria-label="Ouvrir la recherche de patients"]'); assert.equal(await page.$eval(input,e=>e.value),''); await page.click('button[aria-label="Fermer la recherche"]');
  await page.click('button[aria-label="Ouvrir la recherche de patients"]'); await page.type(input,'Amira'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); assert((await page.evaluate(()=>document.body.innerText)).includes('Amira Haddad'));
  await page.click('button[aria-label^="Notifications"]'); await page.waitForSelector('[aria-label="Notifications du cabinet"]'); await page.click('header [aria-label="SmartClinic"]'); assert.equal(await page.$('[aria-label="Notifications du cabinet"]'),null);
  await page.click('button[aria-label^="Profil"]'); await page.waitForSelector('[role="menu"]'); await page.click('header [aria-label="SmartClinic"]'); assert.equal(await page.$('[role="menu"]'),null);
  await page.click('nav button::-p-text(Agenda)'); assert(await page.$('button::-p-text(Aujourd’hui)')); assert(!(await page.evaluate(()=>document.body.innerText)).includes('Aujourd’hui · lun.'));
  assert.equal(await page.$eval('header [aria-label="SmartClinic"] img',e=>e.getAttribute('src')),'/assets/smartclinic-mark.png');
  await page.close();
 }
 console.log('OK search toggle, outside dismissal, agenda labels and new logo desktop/mobile');
} finally {await browser.close()}
