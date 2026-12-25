import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  const page = await browser.newPage();
  await page.setViewport({width:1366,height:850});
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil:'networkidle0'});
  await page.click('nav button::-p-text(Paramètres)');
  await page.click('[role="tab"]::-p-text(Mode réseau)');
  const radio = '[role="radiogroup"][aria-label="Mode de fonctionnement"]';
  assert.equal(await page.$eval(`${radio} [role="radio"][aria-checked="true"]`,el=>el.innerText.includes('Solo')),true);
  await page.click(`${radio} button[role="radio"]::-p-text(Serveur)`);
  const serverInfo=await page.$eval('[aria-label="Aperçu du mode Serveur"]',el=>el.innerText);
  assert(serverInfo.includes('192.168.1.66:3000'));
  assert(serverInfo.includes('ne démarre pas de serveur'));
  await page.click(`${radio} button[role="radio"]::-p-text(Solo)`);
  assert.equal(await page.$('[aria-label="Aperçu du mode Serveur"]'),null);
  await page.click('nav button::-p-text(Équipe)');
  assert(await page.$('main h1::-p-text(Équipe)'));
  await page.click('button[aria-label^="Profil"]');
  await page.click('[role="menuitem"]::-p-text(Changer de profil de test)');
  await page.click('label::-p-text(Karim Belkacem)');
  await page.click('[role="dialog"] button::-p-text(Changer de profil)');
  await page.waitForFunction(()=>![...document.querySelectorAll('nav button')].some(button=>button.innerText.includes('Équipe')));
  assert.equal(await page.$('main h1::-p-text(Équipe)'),null);
  await page.close();
  console.log('OK mode réseau en UI de démonstration et accès Équipe réservé au principal');
} finally { await browser.close(); }
