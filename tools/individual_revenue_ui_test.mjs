import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const output = '.work/revenue-audit';
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const policyTrigger = 'button::-p-text(Répartition comptable des paiements)';
const policyDialog = '[role="dialog"]';
const policyBody = '[aria-label="Répartition des revenus"]';
const doctorList = '[aria-label="Encaissements par médecin"]';
const normalize = value => value.replace(/\s+/g, ' ').trim();

async function scan(page, width, scheme, name) {
  await new Promise(resolve => setTimeout(resolve, 300));
  const data = await page.evaluate(async () => ({
    violations: (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } })).violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })),
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
  }));
  assert.deepEqual(data.violations, [], `${width} ${scheme} ${name}: ${JSON.stringify(data.violations)}`);
  assert.equal(data.overflow, false, `${width} ${scheme} ${name}: overflow`);
  if (width === 1440 || width === 390) await page.screenshot({ path: `${output}/${width}-${scheme}-${name}.png` });
}

async function checkPolicy(page) {
  assert.equal(await page.$('section[aria-label="Répartition des revenus"]'), null, 'la règle ne doit plus occuper une carte en ligne');
  await page.waitForSelector(policyTrigger);
  await page.click(policyTrigger);
  await page.waitForSelector(policyBody);
  const text = normalize(await page.$eval(policyDialog, element => element.innerText));
  assert(text.includes('Répartition comptable des paiements'));
  assert(text.includes('Individuels par médecin'));
  assert(text.includes('Chaque paiement est attribué au médecin indiqué sur la facture'));
  assert(text.includes('aucune part n’est transférée au titulaire'));
  assert(text.includes('Le solde impayé reste attribué au même médecin'));
  assert.equal(await page.$$eval(`${policyBody} input, ${policyBody} select`, elements => elements.length), 0);
  assert(!text.toLowerCase().includes('mutualis'));
  assert.equal(await page.$('button::-p-text(Enregistrer les règles)'), null);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
}

async function rows(page) {
  return page.$$eval(`${doctorList} li`, elements => elements.map(element => {
    const spans = element.querySelector('span').querySelectorAll('span');
    return { label: spans[0].childNodes[0].textContent.trim(), amount: Number(spans[2].textContent.replace(/[^0-9]/g, '')) };
  }));
}

async function selectInvoice(page, number) {
  await page.click('#payment-invoice');
  await page.waitForSelector('[aria-label="Rechercher : Facture"]');
  await page.type('[aria-label="Rechercher : Facture"]', number);
  await page.waitForFunction(value => [...document.querySelectorAll('[cmdk-item]')].some(item => item.textContent.includes(value)), {}, number.slice(-4));
  await page.$eval('[cmdk-item]', (element, value) => {
    const target = [...document.querySelectorAll('[cmdk-item]')].find(item => item.textContent.includes(value));
    if (!target) throw new Error(`Facture absente : ${value}`);
    target.click();
  }, number.slice(-4));
}

try {
  for (const width of [320, 390, 768, 1440]) for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 900, hasTouch: width <= 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(base, { waitUntil: 'networkidle0', timeout: 90000 });
    await page.addScriptTag({ content: axe.source });
    await page.click('nav button::-p-text(Finances)');
    await checkPolicy(page);
    await page.click('[aria-label="Période de facturation"] button::-p-text(Toutes les dates)');
    await page.click('[aria-label="Regrouper les montants par"] button::-p-text(Médecin)');
    await page.waitForSelector(doctorList);
    let breakdown = await rows(page);
    assert.deepEqual(breakdown.find(row => row.label.includes('Vance'))?.amount, 46500);
    assert.deepEqual(breakdown.find(row => row.label.includes('Bennett'))?.amount, 0);
    assert.deepEqual(breakdown.find(row => row.label === 'Médecin non attribué')?.amount, 13000);
    await scan(page, width, scheme, 'finances-responsable');

    await page.click('button::-p-text(Enregistrer un paiement)');
    await page.waitForSelector('#payment-amount');
    await selectInvoice(page, 'INV-2026-0131');
    await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"] p')].some(element => element.textContent.includes('Médecin bénéficiaire') && element.textContent.includes('O. Bennett')));
    await page.click('#payment-amount');
    await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control');
    await page.type('#payment-amount', '1000');
    await scan(page, width, scheme, 'paiement-beneficiaire');
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#payment-amount'));
    await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Encaissements par médecin"] li')].some(item => item.textContent.includes('Bennett') && item.textContent.includes('1 000 DA')));
    breakdown = await rows(page);
    assert.equal(breakdown.find(row => row.label.includes('Vance'))?.amount, 46500);
    assert.equal(breakdown.find(row => row.label.includes('Bennett'))?.amount, 1000);
    assert.equal(breakdown.find(row => row.label === 'Médecin non attribué')?.amount, 13000);

    await page.type('[aria-label="Rechercher dans le journal de facturation"]', 'INV-2026-0131');
    await page.waitForSelector('[aria-label="Journal des factures"] button');
    await page.click('[aria-label="Journal des factures"] button');
    await page.waitForSelector('[aria-label="Historique des paiements et répartition comptable"]');
    const history = normalize(await page.$eval('[aria-label="Historique des paiements et répartition comptable"]', element => element.innerText));
    assert(history.includes('Attribution individuelle'));
    assert(history.includes('O. Bennett'));
    assert(history.includes('1 000 DA'));
    assert(!history.includes('Vance'));
    assert(!history.toLowerCase().includes('mutualis'));
    await scan(page, width, scheme, 'facture-attribution');
    await page.click('[role="dialog"] [aria-label="Fermer"]');
    await page.click('[aria-label="Effacer la recherche de factures"]');

    await page.click('button[aria-label^="Profil"]');
    await page.click('[role="menuitem"]::-p-text(Changer de profil de test)');
    await page.waitForSelector('[role="dialog"] input[value="m-2"]');
    await page.$eval('[role="dialog"] input[value="m-2"]', element => element.click());
    await page.click('[role="dialog"] button::-p-text(Changer de profil)');
    await page.waitForFunction(() => document.querySelector('button[aria-label^="Profil"]')?.getAttribute('aria-label').includes('Olivia Bennett'));
    assert.equal(await page.$eval('nav [aria-current="page"]', element => element.textContent.trim()), 'Finances');
    await checkPolicy(page);
    await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Encaissements par médecin"] li')].some(item => item.textContent.includes('Bennett') && item.textContent.includes('(Vous)') && item.textContent.includes('1 000 DA')));
    assert.equal(await page.$('nav button::-p-text(Équipe)'), null);
    await scan(page, width, scheme, 'finances-medecin');
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`OK revenus individuels ${width}px ${scheme}`);
  }
} finally { await browser.close(); }
