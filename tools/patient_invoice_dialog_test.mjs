import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
const browser = await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
  for (const [width,height] of [[320,480],[390,700],[768,768],[1440,900]]) {
    const page = await browser.newPage();
    const errors=[]; page.on('pageerror', error=>errors.push(error.message));
    await page.setViewport({width,height,hasTouch:width<=768});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
    await page.addScriptTag({content:axe.source});
    await page.click('nav button::-p-text(Mes patients)');
    await page.type('[aria-label="Rechercher des patients"]','Hugo Lefèvre');
    await page.click('main section ul li button::-p-text(Hugo Lefèvre)');
    await page.click('#record-tab-billing');
    const invoice = await page.$('#record-panel-billing li button'); assert(invoice);
    await invoice.focus(); await page.keyboard.press('Enter');
    await page.waitForSelector('[role=dialog] #invoice-title');
    const text = await page.$eval('[role=dialog]',element=>element.innerText);
    for(const value of ['INV-2026-0143','Hugo Lefèvre','reflux gastro-œsophagien','Montant à payer','Reste à payer']) assert(text.toLocaleLowerCase().includes(value.toLocaleLowerCase()),`${width}: ${value}`);
    assert(!text.includes('Enregistrer un paiement'));
    await new Promise(r=>setTimeout(r,450));
    const result=await page.evaluate(async()=>({violations:(await window.axe.run(document.querySelector('[role=dialog]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id),overflow:document.documentElement.scrollWidth>innerWidth}));
    assert.deepEqual(result.violations,[]); assert.equal(result.overflow,false);
    await page.keyboard.press('Escape'); await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));
    await page.waitForFunction(()=>document.activeElement?.closest('#record-panel-billing li'));
    assert.equal(await page.$eval('#record-tab-billing',e=>e.getAttribute('aria-selected')),'true');
    assert.deepEqual(errors,[]); await page.close(); console.log(`OK facture dossier ${width}×${height}`);
  }
} finally {await browser.close()}
