import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 1366]) {
    const page = await browser.newPage();
    await page.setViewport({width,height:900});
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil:'networkidle0'});
    await page.click('nav button::-p-text(Finances)');
    await page.click('[aria-label="Période de facturation"] button::-p-text(Toutes les dates)');
    const rows = '[aria-label="Journal des factures"] li';
    await page.waitForSelector(rows);
    const summary = '[aria-label="Pagination des factures"]';
    const firstSummary = await page.$eval(summary,el=>el.innerText);
    const total = Number(firstSummary.match(/sur (\d+)/)?.[1] ?? 0);
    assert(total > 10);
    const totalsBefore = await page.$eval('[aria-label="Contenu des finances"] ul.grid.grid-cols-2', el=>el.innerText);
    assert(firstSummary.includes(`Affichage de 1 à 10 sur ${total}`));
    assert.equal(await page.$$eval(rows,es=>es.length),10);
    await page.click(`${summary} button[aria-label="Page 2"]`);
    await page.waitForFunction(()=>document.querySelector('[aria-label="Pagination des factures"] [aria-current="page"]')?.getAttribute('aria-label')==='Page 2');
    assert.equal(await page.$$eval(rows,es=>es.length),10);
    assert.equal(await page.$eval('[aria-label="Contenu des finances"] ul.grid.grid-cols-2',el=>el.innerText),totalsBefore);
    const search='[aria-label="Rechercher dans le journal de facturation"]';
    await page.type(search,'Amira');
    await page.waitForFunction(()=>document.querySelector('[aria-label="Pagination des factures"]')?.innerText.includes('Affichage de 1 à'));
    assert.equal(await page.$(`${summary} button[aria-label="Page 2"]`),null);
    assert(await page.$$eval(rows,es=>es.length)<=10);
    await page.click('[aria-label="Effacer la recherche de factures"]');
    await page.waitForFunction(()=>document.querySelector('[aria-label="Pagination des factures"]')?.innerText.includes('Affichage de 1 à'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    await page.close();
    console.log('OK pagination factures, filtres, totaux et responsive',width,total);
  }
} finally { await browser.close(); }
