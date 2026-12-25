import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const normalize = value => value.replace(/\s+/g, ' ').trim();

async function switchUser(page, name) {
  await page.click('button[aria-label^="Profil"]');
  await page.click('[role="menuitem"]::-p-text(Changer de profil de test)');
  await page.waitForSelector('[role="dialog"] input[name="demo-user"]');
  await page.$eval('[role="dialog"]', (dialog, wanted) => {
    const label = [...dialog.querySelectorAll('label')].find(item => item.textContent.includes(wanted));
    if (!label) throw new Error(`Profil introuvable : ${wanted}`);
    label.querySelector('input').click();
  }, name);
  await page.click('[role="dialog"] button::-p-text(Changer de profil)');
  await page.waitForFunction(wanted => document.querySelector('button[aria-label^="Profil"]')?.getAttribute('aria-label').includes(wanted), {}, name);
}

async function choose(page, selector, option) {
  await page.click(selector);
  await page.waitForSelector('[cmdk-item]');
  await page.$eval('[cmdk-list]', (list, wanted) => {
    const item = [...list.querySelectorAll('[cmdk-item]')].find(element => element.textContent.includes(wanted));
    if (!item) throw new Error(`Option introuvable : ${wanted}`);
    item.click();
  }, option);
}

async function amount(page, selector, value) {
  await page.click(selector);
  await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control');
  await page.type(selector, value);
}

async function receipts(page) {
  return page.$$eval('[aria-label="Encaissements par médecin"] li', elements => elements.map(element => ({
    label: element.querySelector('span > span').childNodes[0].textContent.trim(),
    amount: Number(element.querySelector('span > span:nth-child(2)').textContent.replace(/[^0-9]/g, '')),
  })));
}

async function expectReceipts(page, replacement, expected) {
  await page.waitForFunction(amount => [...document.querySelectorAll('[aria-label="Encaissements par médecin"] li')].some(item => item.textContent.includes('Testeur') && Number(item.querySelector('span > span:nth-child(2)').textContent.replace(/[^0-9]/g, '')) === amount), {}, expected);
  const rows = await receipts(page);
  assert.equal(rows.find(row => row.label.includes('Vance'))?.amount, 46500);
  assert.equal(rows.find(row => row.label.includes(replacement))?.amount, expected);
  assert.equal(rows.find(row => row.label === 'Médecin non attribué')?.amount, 13000);
}

async function scan(page) {
  await new Promise(resolve => setTimeout(resolve, 300));
  const result = await page.evaluate(async () => ({
    issues: (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } })).violations.map(item => item.id),
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
  }));
  assert.deepEqual(result.issues, []);
  assert.equal(result.overflow, false);
}

try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 900, hasTouch: width <= 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(base, { waitUntil: 'networkidle0', timeout: 90000 });
    await page.addScriptTag({ content: axe.source });

    await page.click('nav button::-p-text(Équipe)');
    await page.click('section button::-p-text(Ajouter membre)');
    await page.type('#memberFirstName', 'Samira');
    await page.type('#memberLastName', 'Testeur');
    await page.click('#memberRole');
    await page.type('[aria-label="Rechercher : Spécialité"]', 'Cardiologie');
    await page.waitForSelector('[cmdk-item]::-p-text(Cardiologie)');
    await page.click('[cmdk-item]::-p-text(Cardiologie)');
    await page.type('#memberOrdre', '16/99999');
    await choose(page, '#member-replacement-for', 'Vance');
    assert((await page.$eval('#member-replacement-for', element => element.innerText)).includes('Vance'));
    await page.type('#memberEmail', 'samira.revenue@example.org');
    await page.type('#memberPhone', '+213 555 123 456');
    await page.type('#memberDemoPassword', 'fictif12345');
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForSelector('li button::-p-text(Testeur)');
    await page.click('button[aria-label*="autorisations de Dr. Samira Testeur"]');
    await page.waitForSelector('[id="permission-billing.manage"]');
    await page.click('[id="permission-billing.manage"]');
    await page.click('[id="permission-billing.collect"]');
    await page.click('[role="dialog"] button::-p-text(Enregistrer les autorisations)');
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));

    await switchUser(page, 'Testeur');
    await page.click('nav button::-p-text(Mes patients)');
    await page.click('main section ul li button::-p-text(Amira Haddad)');
    await page.click('button::-p-text(Nouvelle consultation)');
    await page.click('#consultation-reason');
    await page.type('[aria-label="Rechercher : Motif de consultation"]', 'Palpitations');
    await page.waitForSelector('[cmdk-item]::-p-text(Palpitations)');
    await page.click('[cmdk-item]::-p-text(Palpitations)');
    await page.$eval('[role="dialog"] button[type="submit"]', element => element.click());
    await page.click('#tab-billing');
    await page.type('#billing-total', '4000');
    await page.click('button::-p-text(Créer et encaisser)');
    await page.waitForSelector('#consult-payment-amount');
    await amount(page, '#consult-payment-amount', '1500');
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForFunction(() => document.querySelector('#panel-billing')?.innerText.includes('Paiement partiel'));
    const invoice = await page.$eval('#panel-billing', element => element.innerText.match(/INV-\d{4}-\d+/)?.[0]);
    assert(invoice);

    await page.click('nav button::-p-text(Finances)');
    await page.click('[aria-label="Période de facturation"] button::-p-text(Toutes les dates)');
    await page.click('[aria-label="Regrouper les montants par"] button::-p-text(Médecin)');
    await expectReceipts(page, 'Testeur', 1500);
    await scan(page);

    await switchUser(page, 'Vance');
    await page.click('button::-p-text(Enregistrer un paiement)');
    await page.waitForSelector('#payment-amount');
    await page.click('#payment-invoice');
    await page.type('[aria-label="Rechercher : Facture"]', invoice);
    await page.waitForFunction(number => [...document.querySelectorAll('[cmdk-item]')].some(item => item.textContent.includes(number)), {}, invoice.slice(-4));
    await page.$eval('[cmdk-list]', (list, number) => [...list.querySelectorAll('[cmdk-item]')].find(item => item.textContent.includes(number)).click(), invoice.slice(-4));
    assert.equal(await page.$eval('#payment-amount', element => element.value), '2500');
    const beneficiary = normalize(await page.$eval('[role="dialog"] p', element => element.innerText));
    assert(beneficiary.includes('démonstration'));
    assert((await page.$eval('[role="dialog"]', element => element.innerText)).includes('S. Testeur'));
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#payment-amount'));
    await expectReceipts(page, 'Testeur', 4000);

    await page.type('[aria-label="Rechercher dans le journal de facturation"]', invoice);
    await page.waitForSelector('[aria-label="Journal des factures"] button');
    await page.click('[aria-label="Journal des factures"] button');
    await page.waitForSelector('[aria-label="Historique des paiements et répartition comptable"]');
    const facts = normalize(await page.$eval('[role="dialog"] dl', element => element.innerText));
    assert(facts.toLowerCase().includes('médecin remplacé') && facts.includes('Vance'), facts);
    const history = normalize(await page.$eval('[aria-label="Historique des paiements et répartition comptable"]', element => element.innerText));
    assert.equal((history.match(/Attribution individuelle/g) ?? []).length, 2);
    assert.equal((history.match(/S\. Testeur/g) ?? []).length, 2);
    assert(history.includes('1 500 DA') && history.includes('2 500 DA'));
    assert(!history.includes('Vance'));
    await scan(page);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`OK remplaçant, titulaire collecteur et solde ${width}px`);
  }
} finally { await browser.close(); }
