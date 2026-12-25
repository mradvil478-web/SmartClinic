import chromium from '@sparticuz/chromium';import puppeteer from 'puppeteer-core';import axe from 'axe-core';import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
  for(const width of [320,1366]) {
    const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width,height:800,hasTouch:width<=768});await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});await page.addScriptTag({content:axe.source});
    await page.click('nav button::-p-text(Mes patients)');await page.click('main section ul li button::-p-text(Amira Haddad)');await page.click('button::-p-text(Nouvelle consultation)');
    await page.click('#consultation-reason');await page.type('[aria-label="Rechercher : Motif de consultation"]','Palpitations');await page.waitForSelector('[cmdk-item]::-p-text(Palpitations)');await page.click('[cmdk-item]::-p-text(Palpitations)');await page.click('[role=dialog] button[type=submit]');await page.click('#tab-prescription');
    await page.waitForFunction(()=>{const e=document.querySelector('#consult-prescription-medicine');return e&&!e.disabled},{timeout:30000});
    await page.click('#consult-prescription-medicine');await page.type('[cmdk-input]','HTA');await page.waitForSelector('[cmdk-item]::-p-text(HTA · exemple à adapter)');await page.click('[cmdk-item]::-p-text(HTA · exemple à adapter)');await page.waitForSelector('[role=dialog] button::-p-text(J’ai vérifié, ajouter le modèle)');await page.click('[role=dialog] button::-p-text(J’ai vérifié, ajouter le modèle)');await page.waitForFunction(()=>document.querySelector('[aria-label="Médicaments prescrits"]')?.innerText.includes('AMLOR'));
    await page.click('[aria-label="Enregistrer modèle"]');await page.waitForSelector('[role=dialog] [aria-label="Nom du modèle"]');
    const footerGap=await page.$eval('[role=dialog] [data-modal-footer]',e=>{const b=e.querySelectorAll('button'),r=b[b.length-1].getBoundingClientRect(),f=e.getBoundingClientRect();return f.right-r.right});assert(footerGap>=15&&footerGap<=25,`footer action inset ${footerGap}`);
    assert(await page.$eval('[role=dialog] button[type=submit]',e=>e.disabled));await page.type('[role=dialog] [aria-label="Nom du modèle"]','Suivi HTA vérifié');assert.equal(await page.$eval('[role=dialog] button[type=submit]',e=>e.disabled),false);
    await new Promise(r=>setTimeout(r,300));assert.deepEqual(await page.evaluate(async()=>(await window.axe.run(document.querySelector('[role=dialog]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)),[]);
    await page.click('[role=dialog] button::-p-text(Annuler)');await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));
    assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.close();console.log('OK modale Enregistrer modèle : validation, accessibilité et annulation',width);
  }
} finally {await browser.close()}
