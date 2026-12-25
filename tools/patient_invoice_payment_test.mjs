import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const normalize = text => text.replace(/\s+/g, ' ').trim();
async function amount(page, value) {
  await page.click('#payment-amount');
  await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control');
  await page.type('#payment-amount', value);
}
async function openPayment(page) {
  await page.click('[role=dialog] button::-p-text(Enregistrer un paiement)');
  await page.waitForSelector('#payment-amount');
}
async function submit(page) {
  await page.click('[role=dialog] button[type=submit]');
  await page.waitForSelector('#invoice-title');
}

try {
  for (const [width, height] of [[320, 568], [768, 768], [1440, 900]]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height, hasTouch: width <= 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/', { waitUntil: 'networkidle0' });
    await page.addScriptTag({ content: axe.source });
    await page.click('nav button::-p-text(Mes patients)');
    await page.click('main section ul li button::-p-text(Sofia Rossi)');
    await page.click('#record-tab-billing');
    await page.click('#record-panel-billing button::-p-text(INV-2026-0139)');
    await page.waitForSelector('#invoice-title');
    await openPayment(page);
    assert.equal(await page.$eval('#payment-amount', element => element.value), '3500');
    assert.equal(await page.$eval('[aria-label="Mode de paiement"] button::-p-text(Espèces)', element => element.closest('button').getAttribute('aria-pressed')), 'true');
    assert((await page.$eval('[role=dialog]', element => element.innerText)).includes('Médecin bénéficiaire : Médecin non attribué'));
    await page.click('[role=dialog] button::-p-text(Annuler)');
    await page.waitForSelector('#invoice-title');
    await openPayment(page);
    await amount(page, '2450');
    await submit(page);
    assert((normalize(await page.$eval('[role=dialog]', element => element.innerText))).includes('Reste à payer 1 050 DA'));
    await openPayment(page);
    assert.equal(await page.$eval('#payment-amount', element => element.value), '1050');
    await amount(page, '2000');
    await page.click('[role=dialog] button[type=submit]');
    assert((await page.$eval('#payment-error', element => element.textContent)).includes('dépasse'));
    await amount(page, '400');
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run(document.querySelector('[role=dialog]'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(violation => violation.id)), []);
    await submit(page);
    let text = normalize(await page.$eval('[role=dialog]', element => element.innerText));
    assert(text.includes('650 DA'));
    assert(text.includes('Espèces'));
    await openPayment(page);
    assert.equal(await page.$eval('#payment-amount', element => element.value), '650');
    await submit(page);
    text = normalize(await page.$eval('[role=dialog]', element => element.innerText));
    assert(text.includes('Payée'));
    assert(text.includes('Reste à payer 0 DA'));
    const history = normalize(await page.$eval('[aria-label="Historique des paiements et répartition comptable"]', element => element.innerText));
    assert.equal((history.match(/Attribution individuelle/g) ?? []).length, 3);
    assert.equal((history.match(/Médecin non attribué/g) ?? []).length, 3);
    assert(!history.includes('Vance'));
    assert.equal(await page.$('[role=dialog] button::-p-text(Enregistrer un paiement)'), null);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
    await page.waitForFunction(() => document.activeElement?.textContent.includes('INV-2026-0139'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('OK paiement dossier partiel et total', width);
  }
} finally { await browser.close(); }
