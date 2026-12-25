import chromium from '@sparticuz/chromium';import puppeteer from 'puppeteer-core';import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
  for(const width of [390,1440]) {
    const p=await browser.newPage();await p.setViewport({width,height:900});await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
    const profile=async()=>{await p.click('button[aria-label^="Profil et listes du médecin"]');await p.click('[role=menuitem]::-p-text(Mon profil)');await p.click('#profile-tab-print');};
    await profile();assert.equal(await p.$eval('[aria-label="10 lignes par page"]',e=>e.getAttribute('aria-pressed')),'true');
    await p.click('[aria-label="10 lignes par page"]');await p.click('nav button::-p-text(Mes patients)');assert.equal((await p.$$('section ul.grid > li')).length,10);
    await profile();await p.click('[aria-label="15 lignes par page"]');await p.click('nav button::-p-text(Mes patients)');assert.equal((await p.$$('section ul.grid > li')).length,15);
    await profile();assert.equal(await p.$eval('[aria-label="15 lignes par page"]',e=>e.getAttribute('aria-pressed')),'true');await p.close();
  }
  console.log('OK pagination patient : 10 par défaut, 15 et état de session');
} finally {await browser.close()}
