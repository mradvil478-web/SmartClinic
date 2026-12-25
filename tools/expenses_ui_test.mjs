import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const output = '.work/expenses-audit';
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const normalize = value => value.replace(/\s+/g, ' ').trim();

async function click(page, selector) { await page.waitForSelector(selector); await page.click(selector); }
async function text(page, selector) { return normalize(await page.$eval(selector, element => element.innerText)); }
async function fill(page, selector, value) { await click(page, selector); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.type(selector, value); }
async function choose(page, selector, option) {
  await click(page, selector); await page.waitForSelector('[cmdk-item]');
  await page.$eval('[cmdk-list]', (list, wanted) => { const found = [...list.querySelectorAll('[cmdk-item]')].find(item => item.textContent.includes(wanted)); if (!found) throw new Error(`Option introuvable : ${wanted}`); found.click(); }, option);
}
async function switchUser(page, name) {
  await click(page, 'button[aria-label^="Profil"]'); await click(page, '[role="menuitem"]::-p-text(Changer de profil de test)');
  await page.waitForSelector('[role="dialog"] input[name="demo-user"]');
  await page.$eval('[role="dialog"]', (dialog, wanted) => { const label = [...dialog.querySelectorAll('label')].find(item => item.textContent.includes(wanted) || item.textContent.includes(wanted.split(' ').at(-1))); if (!label) throw new Error(`Profil introuvable : ${wanted}`); label.querySelector('input').click(); }, name);
  await click(page, '[role="dialog"] button::-p-text(Changer de profil)');
  await page.waitForFunction(wanted => document.querySelector('button[aria-label^="Profil"]')?.getAttribute('aria-label').includes(wanted), {}, name);
}
async function dismissToast(page) { const close = await page.$('[aria-label="Fermer le message"]'); if (close) await close.click(); }
async function summary(page, label) { return page.$$eval('[aria-label="Synthèse des dépenses"] li', (items, wanted) => { const item = items.find(element => element.textContent.includes(wanted)); return item ? Number(item.querySelector('strong').textContent.replace(/[^0-9]/g, '')) : null; }, label); }
async function doctorTotal(page, name) { return page.$$eval('[aria-label="Charges par médecin"] li', (items, wanted) => { const item = items.find(element => element.textContent.includes(wanted)); return item ? Number(item.querySelector('strong').textContent.replace(/[^0-9]/g, '')) : null; }, name); }
async function scan(page, width, scheme, name) {
  await new Promise(resolve => setTimeout(resolve, 260));
  const data = await page.evaluate(async () => ({ violations: (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } })).violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) })), overflow: document.documentElement.scrollWidth > innerWidth + 1 }));
  assert.deepEqual(data.violations, [], `${width} ${scheme} ${name}: ${JSON.stringify(data.violations)}`); assert.equal(data.overflow, false, `${width} ${scheme} ${name}: overflow`);
  if (width === 1440 || width === 390) await page.screenshot({ path: `${output}/${width}-${scheme}-${name}.png` });
}
async function addThird(page) {
  await click(page, 'nav button::-p-text(Équipe)'); await click(page, 'section button::-p-text(Ajouter membre)');
  await page.type('#memberFirstName', 'Samira'); await page.type('#memberLastName', 'Testeur');
  await choose(page, '#memberRole', 'Cardiologie'); await page.type('#memberOrdre', '16/99999');
  await page.type('#memberEmail', 'samira.expense@example.org'); await page.type('#memberPhone', '+213 555 123 456'); await page.type('#memberDemoPassword', 'fictif12345');
  await click(page, '[role="dialog"] button[type="submit"]'); await page.waitForSelector('li button::-p-text(Testeur)');
}

try {
  for (const width of [320, 390, 768, 1440]) for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 900, hasTouch: width <= 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(base, { waitUntil: 'networkidle0', timeout: 90000 }); await page.addScriptTag({ content: axe.source });
    await click(page, 'nav button::-p-text(Finances)'); await page.waitForSelector('button::-p-text(Répartition comptable des paiements)');
    assert.equal(await page.$eval('#finance-tab-billing', element => element.getAttribute('aria-selected')), 'true');
    await click(page, '#finance-tab-expenses'); await page.waitForSelector('#expense-add');
    assert.equal(await page.$eval('#finance-tab-expenses', element => element.getAttribute('aria-selected')), 'true');
    assert((await text(page, '#finance-panel-expenses')).includes('6 000 DA')); assert.equal(await summary(page, 'Total des dépenses'), 0);
    await scan(page, width, scheme, 'empty');

    if (width === 1440 && scheme === 'light') {
      await click(page, '#expense-add'); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
      await click(page, '#expense-add'); await page.type('#expense-title', 'Brouillon'); await page.keyboard.press('Escape'); await page.waitForSelector('[role="alertdialog"]'); await click(page, '[role="alertdialog"] button::-p-text(Continuer la saisie)'); await page.waitForFunction(() => !document.querySelector('[role="alertdialog"]')); assert.equal(await page.$eval('#expense-title', element => element.value), 'Brouillon'); await page.keyboard.press('Escape'); await page.waitForSelector('[role="alertdialog"]'); await click(page, '[role="alertdialog"] button::-p-text(Abandonner les modifications)'); await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    }

    await click(page, '#expense-add'); await page.waitForSelector('#expense-title');
    await page.waitForFunction(() => document.activeElement?.id === 'expense-title');
    assert.equal(await page.$eval('[role="dialog"] button[type="submit"]', element => element.disabled), true);
    await page.type('#expense-title', 'Loyer du cabinet'); await page.type('#expense-amount', '6 000');
    await choose(page, '#expense-doctor-1', 'Vance'); await click(page, 'button::-p-text(Ajouter un médecin)');
    await choose(page, '#expense-doctor-2', 'Bennett'); await click(page, 'button::-p-text(Répartir également)');
    assert.equal(await page.$eval('#expense-allocation-1', element => element.value), '3000'); assert.equal(await page.$eval('#expense-allocation-2', element => element.value), '3000');
    await fill(page, '#expense-allocation-1', '3500'); await fill(page, '#expense-allocation-2', '2000');
    assert((await text(page, '#expense-allocation-status')).includes('500 DA')); assert.equal(await page.$eval('[role="dialog"] button[type="submit"]', element => element.disabled), true);
    assert((await text(page, '#expense-readiness')).includes('500 DA')); await scan(page, width, scheme, 'mismatch');
    await fill(page, '#expense-allocation-2', '2500'); await page.type('#expense-note', 'Partage de test');
    assert.equal(await page.$eval('[role="dialog"] button[type="submit"]', element => element.disabled), false); await scan(page, width, scheme, 'form');
    await click(page, '[role="dialog"] button[type="submit"]'); await page.waitForSelector('[aria-label="Journal des dépenses"] li button');
    assert((await text(page, '[aria-label="Journal des dépenses"]')).includes('Loyer du cabinet')); assert.equal(await summary(page, 'Total des dépenses'), 6000); assert.equal(await summary(page, 'Ma part'), 3500); assert.equal(await doctorTotal(page, 'Vance'), 3500); assert.equal(await doctorTotal(page, 'Bennett'), 2500);
    await dismissToast(page); await click(page, '[aria-label="Période des dépenses"] button::-p-text(Aujourd’hui)'); assert.equal(await summary(page, 'Dépenses enregistrées'), 1); await click(page, '[aria-label="Période des dépenses"] button::-p-text(Toutes les dates)'); await scan(page, width, scheme, 'list');
    await click(page, '[aria-label="Journal des dépenses"] li button'); await page.waitForSelector('[aria-label="Répartition de la dépense"]');
    const detail = await text(page, '[role="dialog"]'); assert(detail.includes('3 500 DA')); assert(detail.includes('2 500 DA')); assert(detail.includes('Partage de test')); assert(detail.includes('Créée par Dr. Alexander Vance'));
    await scan(page, width, scheme, 'detail'); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    assert.equal(await page.evaluate(() => document.activeElement?.closest('[aria-label="Journal des dépenses"]') !== null), true);
    await page.type('[aria-label="Rechercher dans les dépenses"]', 'inexistant'); await page.waitForSelector('[aria-label="Journal des dépenses"] [role="status"]'); assert((await text(page, '[aria-label="Journal des dépenses"]')).includes('Aucune dépense ne correspond'));
    await click(page, '[aria-label="Effacer la recherche de dépenses"]'); await choose(page, '#expense-filter-doctor', 'Olivia Bennett'); assert.equal(await summary(page, 'Total des dépenses'), 6000); assert((await text(page, '[aria-label="Journal des dépenses"]')).includes('Loyer du cabinet'));
    await switchUser(page, 'Olivia Bennett'); assert.equal(await page.$eval('nav [aria-current="page"]', element => element.textContent.trim()), 'Finances'); assert.equal(await page.$eval('#finance-tab-expenses', element => element.getAttribute('aria-selected')), 'true'); assert.equal(await summary(page, 'Ma part'), 2500); assert.equal(await page.$eval('#expense-add', element => element.disabled), false);
    await choose(page, '#expense-filter-doctor', 'Tous les médecins'); await click(page, '#expense-add'); await page.type('#expense-title', 'Fournitures'); await page.type('#expense-amount', '1200'); await choose(page, '#expense-doctor-1', 'Vance'); await page.type('#expense-allocation-1', '1200'); await click(page, '[role="dialog"] button[type="submit"]'); await page.waitForFunction(() => document.querySelector('[aria-label="Journal des dépenses"]')?.innerText.includes('Fournitures'));
    assert.equal(await summary(page, 'Total des dépenses'), 7200); assert.equal(await doctorTotal(page, 'Vance'), 4700); assert.equal(await doctorTotal(page, 'Bennett'), 2500); assert((await text(page, '[aria-label="Journal des dépenses"] li:first-child')).includes('Créée par Dr. Olivia Bennett'));
    assert.deepEqual(errors, []);

    if (width === 1440 && scheme === 'light') {
      await switchUser(page, 'Alexander Vance'); await addThird(page); await dismissToast(page);
      await click(page, 'button[aria-label*="autorisations de Dr. Samira Testeur"]'); await page.waitForSelector('[id="permission-billing.expenses.view"]'); assert.equal(await page.$eval('[id="permission-billing.expenses.view"]', element => element.getAttribute('aria-checked')), 'true'); assert.equal(await page.$eval('[id="permission-billing.expenses.view"]', element => element.hasAttribute('disabled')), false); await page.waitForSelector('[id="permission-billing.expenses.create"]'); assert.equal(await page.$eval('[id="permission-billing.expenses.create"]', element => element.getAttribute('aria-checked')), 'true'); assert.equal(await page.$eval('[id="permission-billing.expenses.create"]', element => element.hasAttribute('disabled')), false); await click(page, '[id="permission-billing.expenses.create"]'); assert.equal(await page.$eval('[id="permission-billing.expenses.view"]', element => element.getAttribute('aria-checked')), 'true'); assert.equal(await page.$eval('[id="permission-billing.expenses.create"]', element => element.getAttribute('aria-checked')), 'false'); await click(page, '[id="permission-billing.expenses.create"]'); assert.equal(await page.$eval('[id="permission-billing.expenses.create"]', element => element.getAttribute('aria-checked')), 'true'); await page.keyboard.press('Escape');
      await click(page, 'button[data-member-id="m-2"]'); await click(page, 'aside button::-p-text(Gérer les autorisations)'); await click(page, '[id="permission-billing.view"]'); await click(page, '[role="dialog"] button::-p-text(Enregistrer les autorisations)'); await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
      await switchUser(page, 'Olivia Bennett'); await click(page, 'nav button::-p-text(Finances)'); await page.waitForSelector('#expense-add'); assert.equal(await page.$('#finance-tab-billing'), null); assert.equal(await page.$eval('#finance-tab-expenses', element => element.getAttribute('aria-selected')), 'true');
      await click(page, '#expense-add'); await page.type('#expense-title', 'Loyer à trois'); await page.type('#expense-amount', '6000'); await choose(page, '#expense-doctor-1', 'Vance'); await click(page, 'button::-p-text(Ajouter un médecin)'); await choose(page, '#expense-doctor-2', 'Bennett'); await click(page, 'button::-p-text(Ajouter un médecin)'); await choose(page, '#expense-doctor-3', 'Testeur'); await click(page, 'button::-p-text(Répartir également)');
      for (const key of [1, 2, 3]) assert.equal(await page.$eval(`#expense-allocation-${key}`, element => element.value), '2000');
      await click(page, '[role="dialog"] button[type="submit"]'); await page.waitForFunction(() => document.querySelector('[aria-label="Journal des dépenses"]')?.innerText.includes('Loyer à trois')); assert.equal(await doctorTotal(page, 'Testeur'), 2000); assert.equal(await summary(page, 'Ma part'), 4500); await scan(page, width, scheme, 'three');
      await switchUser(page, 'Samira Testeur'); assert.equal(await summary(page, 'Ma part'), 2000); assert.equal(await page.$eval('#expense-add', element => element.disabled), false); await switchUser(page, 'Karim Belkacem'); assert.equal(await page.$('nav button::-p-text(Finances)'), null);
      assert.deepEqual(errors, []);
    }
    await page.close(); console.log(`OK dépenses ${width}px ${scheme}`);
  }
} finally { await browser.close(); }
