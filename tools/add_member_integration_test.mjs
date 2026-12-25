import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for (const width of [390,1440]) for (const preference of ['reduce','no-preference']) {
  const page=await browser.newPage(),errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900}); await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:preference}]);
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'}); await page.addStyleTag({content:'nextjs-portal{display:none!important}'});
  await page.click('nav button::-p-text(Équipe)'); await page.click('section button::-p-text(Ajouter membre)');
  assert.equal(await page.$eval('#memberFirstName',e=>e.dataset.slot),'input');
  await page.click('[role="dialog"] button[type="submit"]'); assert(await page.$('#err-memberFirstName')); assert.equal(await page.evaluate(()=>document.activeElement.id),'memberFirstName');
  await page.type('#memberFirstName','Samira'); await page.type('#memberLastName','Testeur');
  const radios='[role="dialog"] [role="radio"]'; await page.focus(`${radios}[aria-checked="true"]`); await page.keyboard.press('ArrowRight');
  assert.equal(await page.$eval(`${radios}[aria-checked="true"]`,e=>e.textContent.trim()),'Infirmier');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),'Infirmier');
  assert.equal(await page.$eval('#memberRole',e=>e.dataset.slot),'input');
  await page.type('#memberRole','Soins'); await page.type('#memberEmail','samira.test@example.org'); await page.type('#memberPhone','+213555123456');
  await page.click('[role="dialog"] button[type="submit"]'); await page.waitForFunction(()=>!document.querySelector('[role="dialog"]'));
  assert(await page.$('li::-p-text(Samira Testeur)')); assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  assert.deepEqual(errors,[]); await page.close();
 }
 console.log('OK ajout de membre : saisie, validation, clavier et mouvement réduit desktop/mobile');
} finally {await browser.close()}
