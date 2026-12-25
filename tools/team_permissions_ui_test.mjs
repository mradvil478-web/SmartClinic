import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
try {
 for (const width of [390, 1440]) for (const preference of ['reduce', 'no-preference']) {
  const page = await browser.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({ width, height: 900 }); await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: preference }]);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/', {waitUntil: 'networkidle0'});
  await page.addStyleTag({content: 'nextjs-portal { display: none !important; }'});
  await page.click('nav button::-p-text(Équipe)'); await page.click('button[data-member-id="m-2"]');
  await page.click('aside button::-p-text(Modifier la fiche)'); assert.equal(await page.$eval('#edit-email', e=>e.dataset.slot),'input');
  await page.click('[role="dialog"] button::-p-text(Annuler)');
  await page.click('aside button::-p-text(Gérer les autorisations)');
  const box = '[role="dialog"] [role="checkbox"][id="permission-billing.view"]'; await page.waitForSelector(box);
  const original = await page.$eval(box,e=>e.getAttribute('aria-checked')); await page.focus(box); await page.keyboard.press('Space');
  assert.notEqual(await page.$eval(box,e=>e.getAttribute('aria-checked')),original);
  assert.equal(await page.$eval(box,e=>e.dataset.slot),'checkbox');
  await page.click('[role="dialog"] button::-p-text(Annuler)'); await page.click('aside button::-p-text(Gérer les autorisations)');
  assert.equal(await page.$eval(box,e=>e.getAttribute('aria-checked')),original);
  await page.click('[role="dialog"] label::-p-text(Consulter la facturation)'); await page.click('[role="dialog"] button::-p-text(Enregistrer les autorisations)');
  await page.waitForFunction(()=>!document.querySelector('[role="dialog"]')); if(await page.$('[aria-label="Fermer le message"]')) await page.click('[aria-label="Fermer le message"]'); await page.click('aside button::-p-text(Gérer les autorisations)');
  assert.notEqual(await page.$eval(box,e=>e.getAttribute('aria-checked')),original); const collect='[role="dialog"] [role="checkbox"][id="permission-billing.collect"]';await page.click(collect);assert.equal(await page.$eval(box,e=>e.getAttribute('aria-checked')),'true');assert.equal(await page.$eval(collect,e=>e.getAttribute('aria-checked')),'true');await page.click('[role="dialog"] button::-p-text(Enregistrer les autorisations)');await page.waitForFunction(()=>!document.querySelector('[role="dialog"]'));await page.click('aside button::-p-text(Gérer les autorisations)');assert.equal(await page.$eval(collect,e=>e.getAttribute('aria-checked')),'true');await page.keyboard.press('Escape');
  await page.click('button::-p-text(Retour à l’équipe)'); await page.click('button[data-member-id="m-4"]'); await page.click('aside button::-p-text(Gérer les autorisations)');
  assert.equal(await page.$eval('[id="permission-records.view"]',e=>!e.hasAttribute('disabled') && e.getAttribute('aria-checked')==='false'),true);await page.focus('[id="permission-records.view"]');await page.keyboard.press('Space');await page.click('[role=dialog] button::-p-text(Enregistrer les autorisations)');await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));await page.click('aside button::-p-text(Gérer les autorisations)');assert.equal(await page.$eval('[id="permission-records.view"]',e=>e.getAttribute('aria-checked')),'true');assert.equal(await page.$eval('[id="permission-records.edit"]',e=>e.hasAttribute('disabled') && e.getAttribute('aria-checked')==='false'),true);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)); assert.deepEqual(errors,[]); await page.close();
 }
 console.log('OK équipe : formulaires, clavier, autorisations et mouvement réduit desktop/mobile');
} finally { await browser.close(); }
