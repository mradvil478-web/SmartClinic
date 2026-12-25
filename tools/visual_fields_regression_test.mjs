import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless: true});
const url = process.env.TEST_URL || 'http://127.0.0.1:3000/';
try {
  for (const width of [390, 944, 1440]) for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width, height: 900});
    await page.emulateMediaFeatures([{name:'prefers-color-scheme', value:scheme}, {name:'prefers-reduced-motion', value:'reduce'}]);
    await page.goto(url, {waitUntil:'networkidle0'});
    await page.addStyleTag({content:'nextjs-portal{display:none!important}'});
    const background = selector => page.$eval(selector, el => getComputedStyle(el).backgroundColor);
    await page.click('button[aria-label="Ouvrir la recherche de patients"]');
    assert.equal(await background('[aria-label="Rechercher un patient"]'), 'rgba(0, 0, 0, 0)');
    await page.click('button[aria-label="Fermer la recherche"]');
    await page.click('button[data-agenda-booked="false"]');
    assert.equal(await background('[role="dialog"] [role="combobox"]'), 'rgb(247, 249, 251)');
    await page.click('[role="dialog"] [aria-label="Fermer"]');
    await page.click('nav button::-p-text(Finances)');
    assert.equal(await background('[aria-label="Rechercher dans le journal de facturation"]'), 'rgba(0, 0, 0, 0)');
    await page.click('nav button::-p-text(Équipe)');
    assert.equal(await background('[aria-label="Rechercher un membre"]'), 'rgb(247, 249, 251)');
    await page.click('section button::-p-text(Ajouter membre)');
    assert.equal(await background('#memberFirstName'), 'rgb(247, 249, 251)');
    await page.type('#memberFirstName', 'Samira');
    assert.equal(await page.$eval('#memberFirstName', el => el.value), 'Samira');
    await page.click('[role="dialog"] [aria-label="Fermer"]');
    await page.click('nav button::-p-text(Mes patients)');
    await page.click('main section ul li button::-p-text(Lucas Moreau)');
    await page.click('[aria-label="Actions du patient"]');await page.click('#express-orders-menu button::-p-text(Allergies et antécédents)');await page.click('button::-p-text(Ajouter une allergie ou intolérance)');
    const radios = await page.$$('[role="dialog"] [role="radio"]');
    assert.equal(radios.length, 2);
    const boxes = await Promise.all(radios.map(r => r.boundingBox()));
    assert(boxes.every(b => b.width >= 44 && b.height >= 24));
    assert(boxes[0].x + boxes[0].width <= boxes[1].x + 0.1, `radios superposés à ${width}px en ${scheme}`);
    await radios[1].click();
    assert.equal(await radios[1].evaluate(el => el.getAttribute('aria-checked')), 'true');
    await page.type('#allergen-name', 'Arachide');
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    assert((await page.evaluate(() => document.body.innerText)).includes('Arachide'));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`OK champs et sélection allergie : ${width}px, thème système ${scheme}`);
  }
} finally { await browser.close(); }
