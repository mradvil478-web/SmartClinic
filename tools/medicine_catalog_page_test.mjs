import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
const browser = await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
  for (const width of [320, 768, 1440]) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width,height:800,hasTouch:width<=768});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
    await page.addScriptTag({content:axe.source});
    await page.click('button[aria-label*="Profil et listes du médecin"]');
    await page.click('[role=menuitem]::-p-text(Mon profil)');
    await page.click('#profile-tab-referentials');await page.click('#profile-tab-medicine-catalog');
    const panel='#profile-panel-medicine-catalog', list='[aria-label="Résultats des médicaments"] li', search='[aria-label="Rechercher dans le référentiel des médicaments"]';
    await page.waitForFunction(() => document.querySelector('#profile-panel-medicine-catalog')?.innerText.includes('5425 résultats'), {timeout:30000});
    assert((await page.$eval(panel,e=>e.innerText)).includes('provenance et date de mise à jour non vérifiées'));
    await page.type(search,'artiz cetirizine 10mg');
    assert((await page.$eval(list,e=>e.innerText)).includes('ARTIZ'));
    assert((await page.$eval(list,e=>e.innerText)).includes('CETIRIZINE'));
    await page.click(`${list} summary`);
    assert((await page.$eval(list,e=>e.innerText)).includes('352/01 A 003/06/22'));
    await page.click('button::-p-text(Réinitialiser les filtres)');
    assert.equal(await page.$('[aria-label="Statut selon le fichier"]'), null);
    assert(await page.$$eval(list,els=>els.every(e=>e.innerText.includes('Actif selon le fichier'))));
    assert.equal(await page.$$eval(list,els=>els.length),8);
    await page.click('[aria-label="Pagination du référentiel des médicaments"] [aria-label="Page suivante"]');
    assert.equal(await page.$$eval(list,els=>els.length),8);
    await page.type(search,'zzinexistant');
    assert((await page.$eval(panel,e=>e.innerText)).includes('Aucun résultat'));
    await page.click('button::-p-text(Réinitialiser les filtres)');
    const audit=await page.evaluate(async()=>({violations:(await window.axe.run(document.querySelector('#profile-panel-medicine-catalog'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id),overflow:document.documentElement.scrollWidth>innerWidth}));
    assert.deepEqual(audit.violations,[]);assert.equal(audit.overflow,false);assert.deepEqual(errors,[]);
    await page.click('button::-p-text(Mes patients)');
    await page.click('button[aria-label*="Profil et listes du médecin"]');
    await page.click('[role=menuitem]::-p-text(Mon profil)');
    await page.click("#profile-tab-print");await page.click('[aria-label="10 lignes par page"]');
    await page.click('#profile-tab-referentials');await page.click('#profile-tab-medicine-catalog');
    await page.waitForFunction(() => document.querySelector('#profile-panel-medicine-catalog')?.innerText.includes('5425 résultats'), {timeout:30000});
    assert.equal(await page.$$eval(list,els=>els.length),10);
    await page.close();console.log('OK référentiel médicaments',width);
  }
} finally {await browser.close()}
