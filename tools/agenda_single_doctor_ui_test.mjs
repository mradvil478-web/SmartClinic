import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 1366]) {
    const page = await browser.newPage();
    await page.setViewport({width,height:768});
    await page.evaluateOnNewDocument(() => {
      const RealDate = Date;
      const now = new RealDate(2026,11,14,8,0,0).valueOf();
      class FixedDate extends RealDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
      window.Date = FixedDate;
    });
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil:'networkidle0'});
    await page.click('nav button::-p-text(Agenda)');
    const group = '[aria-label="Filtrer par médecin"]';
    assert.equal(await page.$eval(`${group} button:first-child`, e=>e.getAttribute('aria-pressed')), 'true');
    let main = await page.$eval('main', e=>e.innerText);
    assert(main.includes('Amira Haddad') && main.includes('Farid Meziane'));
    assert(!main.includes('Idris Bensalem') && !main.includes('Clara Petit'));
    await page.$eval(`${group} button:nth-child(2)`, e=>e.click());
    main = await page.$eval('main', e=>e.innerText);
    assert(main.includes('Idris Bensalem') && main.includes('Clara Petit'));
    assert(!main.includes('Amira Haddad') && !main.includes('Farid Meziane'));
    await page.click('[aria-label="Vue de l’agenda"] button::-p-text(Semaine)');
    main = await page.$eval('main', e=>e.innerText);
    assert(main.includes('Idris Bensalem') && !main.includes('Amira Haddad'));
    await page.click('[aria-label="Vue de l’agenda"] button::-p-text(Jour)');
    if (width >= 1024) {
      const scrollPanels = await page.$$eval('[aria-label^="Créneaux "]', nodes => nodes.map(node => ({overflow:getComputedStyle(node).overflowY, height:node.clientHeight, scrollHeight:node.scrollHeight})));
      assert.equal(scrollPanels.length, 2);
      assert.deepEqual(scrollPanels.map(panel=>panel.overflow), ['auto','auto']);
      const isolation = await page.evaluate(() => {
        const panels=[...document.querySelectorAll('[aria-label^="Créneaux "]')];
        const outer=panels[0].parentElement;
        const before=outer.scrollTop;
        panels[0].scrollTop=panels[0].scrollHeight;
        return {outerBefore:before,outerAfter:outer.scrollTop,first:panels[0].scrollTop,second:panels[1].scrollTop};
      });
      assert.equal(isolation.outerAfter,isolation.outerBefore);
      assert(isolation.first>0);
    }
    await page.type('[aria-label="Rechercher un patient dans l’agenda"]', 'Amira');
    main = await page.$eval('main', e=>e.innerText);
    assert(!main.includes('Amira Haddad'));
    await page.$eval(`${group} button:first-child`, e=>e.click());
    main = await page.$eval('main', e=>e.innerText);
    assert(main.includes('Amira Haddad'));
    await page.close(); console.log('OK agenda un médecin, jour/semaine et recherche',width);
  }
} finally { await browser.close(); }
