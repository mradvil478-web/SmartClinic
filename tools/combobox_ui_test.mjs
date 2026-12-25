import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for(const width of [1440,390,320]) {
  const page=await browser.newPage(); await page.setViewport({width,height:900,hasTouch:width<500}); await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  await page.click('nav button::-p-text(Équipe)'); await page.click('section button::-p-text(Ajouter membre)');
  await page.click('#memberRole'); await page.waitForSelector('[role=listbox]');
  await page.$eval('[role=listbox]',e=>{e.scrollTop=100; e.dispatchEvent(new Event('scroll'));}); assert(await page.$('[role=listbox]'));
  await page.type('#memberRole','cardiologie'); await page.waitForSelector('[role=option]::-p-text(Cardiologie)'); await page.click('[role=option]::-p-text(Cardiologie)');
  assert.equal(await page.$eval('#memberRole',e=>e.value),'Cardiologie'); assert.equal(await page.$('[role=listbox]'),null); const clear=await page.$('[aria-label="Effacer le champ spécialité"]');const box=await clear.boundingBox();assert(box.width >= (width<500?36:24)); assert(box.height >= (width<500?36:24));
  await page.click('#memberRole'); await page.type('#memberRole','medecine spatiale'); await page.waitForSelector('[role=option]::-p-text(medecine spatiale)'); await page.keyboard.press('Enter'); assert.equal(await page.$eval('#memberRole',e=>e.value),'medecine spatiale'); assert.equal(await page.$('[role=listbox]'),null);
  await page.click('#memberRole'); await page.keyboard.press('Escape'); assert.equal(await page.$('[role=listbox]'),null); assert(await page.$('[role=dialog]'));
  await page.close();
 }
 console.log('OK combobox: recherche, sélection, création, défilement et clavier desktop/mobile');
} finally {await browser.close()}
