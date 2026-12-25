import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const output = '.work/smartclinic-audit';
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const report = [];
const nav = 'nav[aria-label="Navigation principale"]';
const clickNav = async (page, label) => {
  await page.$eval(nav, (bar, name) => [...bar.querySelectorAll('button')].find(button => button.textContent.trim().includes(name))?.click(), label);
  await page.waitForFunction(name => document.querySelector('nav[aria-label="Navigation principale"] [aria-current="page"]')?.textContent.includes(name), {}, label);
};
const click = async (page, selector) => { await page.waitForSelector(selector); await page.click(selector); };
const choose = async (page, trigger, value) => {
  await click(page, trigger);
  const selector = '[cmdk-item]';
  await page.waitForSelector(selector);
  await page.$eval(selector, (element, text) => { const option = [...document.querySelectorAll('[cmdk-item]')].find(item => item.textContent.includes(text)); if (!option) throw new Error(`Option absente : ${text}`); option.click(); }, value);
};
const scan = async (page, width, name) => {
  await new Promise(resolve => setTimeout(resolve, 320));
  const data = await page.evaluate(async () => {
    const visible = element => !!(element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
    const h1 = [...document.querySelectorAll('h1')].filter(visible).map(item => item.textContent.trim().replace(/\s+/g, ' '));
    const headings = [...document.querySelectorAll('h1,h2,h3,h4')].filter(visible).map(item => ({ level: item.tagName, text: item.textContent.trim().replace(/\s+/g, ' ') }));
    const violations = (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] } })).violations.map(item => ({ id: item.id, nodes: item.nodes.slice(0, 10).map(node => ({ target: node.target, summary: node.failureSummary })) }));
    return { h1, headings, violations, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  await page.screenshot({ path: `${output}/${width}-${name}.png`, fullPage: false });
  report.push({ width, name, ...data });
  assert.equal(data.overflow, false, `${width} ${name}: overflow`);
  assert.equal(data.h1.length, 1, `${width} ${name}: H1 ${JSON.stringify(data.h1)}`);
};

try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 900, hasTouch: width < 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base, { waitUntil: 'networkidle0', timeout: 90000 });
    await page.addScriptTag({ content: axe.source });

    await clickNav(page, 'Paramètres');
    for (const [id, name] of [['hours','parametres-salles'],['prescriptions','parametres-ordonnances'],['about','parametres-apropos'],['network','parametres-reseau']]) {
      await click(page, `#settings-tab-${id}`);
      await page.waitForSelector(`#settings-tab-${id}[aria-selected="true"]`);
      await scan(page, width, name);
    }
    await click(page, 'button[aria-label^="Profil"]');
    await click(page, '[role="menuitem"]::-p-text(Mon profil)');
    for (const [id, name] of [['referentials','profil-referentiels'],['acts','profil-actes'],['availability','profil-horaires'],['models','profil-modeles'],['print','profil-impression'],['learning','profil-statistiques']]) {
      await click(page, `#profile-tab-${id}`);
      await page.waitForSelector(`#profile-tab-${id}[aria-selected="true"]`);
      await scan(page, width, name);
      if (id === 'referentials') for (const [sub, subName] of [['lab-catalog','profil-analyses'],['medicine-catalog','profil-medicaments'],['allergen-catalog','profil-allergenes'],['vitals','profil-constantes']]) {
        await click(page, `#profile-tab-${sub}`);
        await page.waitForSelector(`#profile-tab-${sub}[aria-selected="true"]`);
        if (sub === 'medicine-catalog') await page.waitForFunction(() => !document.querySelector('[aria-label="Référentiel des médicaments"] [aria-busy="true"]'), { timeout: 30000 });
        await scan(page, width, subName);
      }
      if (id === 'models') for (const [sub, subName] of [['prescription','profil-modeles-ordonnances'],['lab','profil-modeles-biologie']]) {
        await click(page, `#model-tab-${sub}`);
        await page.waitForSelector(`#model-tab-${sub}[aria-selected="true"]`);
        await scan(page, width, subName);
      }
    }
    await click(page, 'button[aria-label^="Retour à"]');
    await clickNav(page, 'Mes patients');
    await click(page, 'main section ul li button::-p-text(Sofia Rossi)');
    await click(page, 'button::-p-text(Voir la fiche)');
    await page.waitForSelector('[aria-label="Fiche de préconsultation"]');
    await scan(page, width, 'preconsultation');
    await clickNav(page, 'Mes patients');
    await click(page, 'main section ul li button::-p-text(Amira Haddad)');
    await click(page, '[aria-label="Actions du patient"]');
    assert.equal(await page.$('#express-orders-menu button::-p-text(Joindre un document)'), null);
    assert.equal(await page.$('#express-orders-menu button::-p-text(Ajouter des documents)'), null);
    await click(page, '[aria-label="Actions du patient"]');
    await click(page, 'button[aria-label="Vérifier les résultats biologiques"]');
    await page.waitForSelector('#lab-result-review-title');
    assert.equal(await page.$('#upload-title'), null);
    await click(page, '[role="dialog"] button::-p-text(Ajouter une ligne)');
    await page.type('[aria-label="Paramètre 1"]', 'Test incomplet');
    assert(await page.$eval('[role="dialog"] button::-p-text(Valider et enregistrer)', element => element.disabled));
    assert((await page.$eval('[role="alert"]', element => element.textContent)).includes('Complétez'));
    await scan(page, width, 'validation-resultats');
    await click(page, '[role="dialog"] button::-p-text(Annuler)');
    assert(!(await page.$eval('[aria-label="Chronologie du dossier"]', element => element.innerText)).includes('Test incomplet'));
    {
      await click(page, 'button[aria-label="Vérifier les résultats biologiques"]');
      await click(page, '[role="dialog"] button::-p-text(Tester avec le PDF exemple)');
      await page.waitForFunction(() => document.querySelector('[role="dialog"] [role="status"]')?.textContent.includes('ligne(s) détectée(s)'), { timeout: 30000 });
      assert((await page.$eval('[role="dialog"] [role="status"]', element => element.textContent)).includes('bilan-biologique-diabete-test.pdf'));
      assert(await page.$('[aria-label="Paramètre 1"]'));
      await scan(page, width, 'scanner-biologique');
      await click(page, '[role="dialog"] button::-p-text(Annuler)');
    }

    await clickNav(page, 'Équipe');
    await click(page, '[aria-label="Trier les membres"]');
    await page.waitForSelector('[role="listbox"]');
    await scan(page, width, 'equipe-tri');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Trier les membres');
    await click(page, 'button[data-member-id="m-2"]');
    await click(page, 'aside button::-p-text(Gérer les autorisations)');
    await page.waitForSelector('[role="dialog"]');
    await scan(page, width, 'permissions');
    assert(await page.$eval('[id="permission-team.view"]', element => element.disabled));
    await click(page, '[id="permission-records.view"]');
    assert.equal(await page.$eval('[id="permission-records.edit"]', element => element.getAttribute('aria-checked')), 'false');
    assert.equal(await page.$eval('[id="permission-results.sign"]', element => element.getAttribute('aria-checked')), 'true');
    await click(page, '[id="permission-results.view"]');
    assert.equal(await page.$eval('[id="permission-results.sign"]', element => element.getAttribute('aria-checked')), 'false');
    await click(page, '[id="permission-results.sign"]');
    assert.equal(await page.$eval('[id="permission-results.view"]', element => element.getAttribute('aria-checked')), 'true');
    await click(page, '[role="dialog"] button::-p-text(Annuler)');
    await click(page, 'button[aria-label^="Profil"]');
    await click(page, '[role="menuitem"]::-p-text(Changer de profil de test)');
    await click(page, 'label::-p-text(Karim Belkacem)');
    await click(page, '[role="dialog"] button::-p-text(Changer de profil)');
    await page.waitForFunction(() => ![...document.querySelectorAll('nav button')].some(button => button.textContent.includes('Équipe')));
    assert.equal(await page.$eval(nav + ' [aria-current=page]', element => element.textContent.trim()), 'Agenda');
    assert(await page.$('main h1::-p-text(Agenda)'));
    assert(!await page.$('nav button::-p-text(Mes patients)'));
    assert(!await page.$('nav button::-p-text(Finances)'));
    assert.equal(await page.$('nav button::-p-text(Documents)'), null);
    await clickNav(page, 'Salle d’attente');
    await scan(page, width, 'attente-infirmier');
    assert.deepEqual(errors, [], `${width}: runtime errors`);
    await page.close();
  }
  await writeFile(`${output}/flows.json`, JSON.stringify(report, null, 2));
  const issues = report.flatMap(item => item.violations.map(violation => ({ width: item.width, name: item.name, ...violation })));
  console.log(JSON.stringify({ views: report.length, issues }, null, 2));
  assert.deepEqual(issues, []);
} finally { await browser.close(); }
