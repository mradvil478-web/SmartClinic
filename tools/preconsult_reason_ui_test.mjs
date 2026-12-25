import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for (const width of [390, 1366]) {
  const page=await browser.newPage(); await page.setViewport({width,height:768}); await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
  await page.click('nav button::-p-text(Salle d’attente)');
  await page.click('button[aria-label^="Enregistrer l’arrivée de Amira Haddad"]');
  await page.click('button[aria-label="Voir les détails de Amira Haddad"]');
  await page.click('[role=dialog] button::-p-text(Démarrer la préconsultation)');
  await page.waitForSelector('#preconsult-reason');
  await page.click('#preconsult-reason');
  await page.type('input[aria-label="Rechercher : Motif de consultation · facultatif"]','Palpitations');
  await page.click('[role=option]::-p-text(Palpitations)');
  await page.type('input[aria-label="Pouls"]', '72');
  const toast = await page.$('button[aria-label="Fermer le message"]'); if (toast) await toast.click();
  await page.click('button::-p-text(Enregistrer les constantes)');
  await page.waitForSelector('button[aria-label="Voir les détails de Amira Haddad"]');
  await page.click('button[aria-label="Voir les détails de Amira Haddad"]');
  await page.click('[role=dialog] button::-p-text(Voir le dossier)');
  await page.click('button::-p-text(Nouvelle consultation)');
  await page.waitForSelector('#consultation-reason');
  assert((await page.$eval('#consultation-reason',e=>e.textContent)).includes('Palpitations'));
  await page.close();console.log(`OK motif préconsultation ${width}`);
 }
} finally { await browser.close(); }
