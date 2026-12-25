import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
 for (const width of [390,1440]) {
  const page = await browser.newPage(), errors = []; page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900}); await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  assert(await page.$('nav button svg.lucide-euro')); await page.click('nav button::-p-text(Équipe)');
  await page.type('[aria-label="Rechercher un membre"]','Alexander');
  await page.evaluate(() => { window.print = () => { window.__printCalled = true; }; window.open = () => { throw new Error('Fenêtre contextuelle inattendue'); }; });
  await page.click('button::-p-text(Imprimer l’équipe)'); assert(await page.evaluate(() => window.__printCalled));
  await page.emulateMediaType('print'); const text = await page.$eval('.team-print-sheet', e=>e.innerText); assert(text.includes('Membres actifs')); assert(text.includes('Olivia Bennett')); assert.equal(await page.$eval('.team-print-sheet',e=>getComputedStyle(e).display),'block'); assert.equal(await page.$eval('nav',e=>getComputedStyle(e.closest('body > *')).display),'none'); await page.emulateMediaType('screen');
  await page.click('button[aria-label*="Alexander Vance"]'); await page.click('[role="menuitem"]::-p-text(Mon profil)'); await page.click('#profile-tab-availability');
  const option = '[aria-label="30 min — rendez-vous de 30 minutes"]'; await page.click(option); assert.equal(await page.$eval(option,e=>e.getAttribute('aria-pressed')),'true'); assert.equal(await page.$eval(option,e=>e.dataset.slot),'button');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)); assert.deepEqual(errors,[]); await page.close();
 }
 console.log('OK euro, impression équipe et durée desktop/mobile');
} finally {await browser.close()}
