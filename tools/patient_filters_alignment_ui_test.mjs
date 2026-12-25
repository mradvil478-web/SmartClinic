import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320,768,1366]) {
    const page=await browser.newPage();
    await page.setViewport({width,height:800});
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
    await page.click('nav button::-p-text(Mes patients)');
    const filters=await page.$eval('[aria-label="Statut des dossiers"]',e=>e.getBoundingClientRect().toJSON());
    const search=await page.$eval('[aria-label="Rechercher des patients"]',e=>e.getBoundingClientRect().toJSON());
    if(width>=640){assert(Math.abs(filters.top-search.top)<16,`desktop alignment ${width}: ${filters.top} / ${search.top}`);assert(search.left>=filters.right-2);}
    else assert(search.top>=filters.bottom,`mobile search below filters ${search.top} / ${filters.bottom}`);
    assert.equal(await page.$eval('[aria-label="Rechercher des patients"]',e=>getComputedStyle(e.parentElement).borderTopWidth),'1px');
    await page.close();
    console.log('OK recherche alignée avec les filtres',width);
  }
} finally { await browser.close(); }
