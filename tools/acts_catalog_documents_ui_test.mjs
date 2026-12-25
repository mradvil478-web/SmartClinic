import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const output = '.work/acts-catalog-documents';
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const click = async (page, selector) => { await page.waitForSelector(selector); await page.click(selector); };
const setValue = async (page, selector, value) => { await page.focus(selector); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.keyboard.press('Backspace'); if (value) await page.type(selector, value); };
const select = async (page, selector, text) => { await click(page, selector); await page.waitForSelector('[role=option]'); await page.$eval('[role=option]', (option, label) => { const match = [...document.querySelectorAll('[role=option]')].find(item => item.textContent.trim().includes(label)); if (!match) throw new Error(`Option manquante : ${label}`); match.click(); }, text); };
const scan = async (page, selector, name) => {
  await new Promise(resolve => setTimeout(resolve, 250));
  const result = await page.evaluate(async root => ({ violations: (await window.axe.run(root ? document.querySelector(root) : document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } })).violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })), overflow: document.documentElement.scrollWidth > innerWidth + 1 }), selector);
  assert.deepEqual(result.violations, [], name); assert.equal(result.overflow, false, name);
};

try {
  for (const [width, scheme] of [[320,'light'],[390,'dark'],[768,'light'],[858,'light'],[1440,'dark']]) {
    const page = await browser.newPage(); const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 900, hasTouch: width <= 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(base, { waitUntil: 'networkidle0', timeout: 90000 }); await page.addScriptTag({ content: axe.source });
    const nav = await page.$$eval('nav[aria-label="Navigation principale"] button', buttons => buttons.map(button => button.textContent.trim()));
    assert.equal(nav.length, 6); assert(!nav.some(label => label.includes('Documents'))); assert.equal(nav[0], 'Agenda');
    await click(page, 'button[aria-label^="Profil"]'); await click(page, '[role=menuitem]::-p-text(Mon profil)'); await click(page, '#profile-tab-acts');
    await click(page, '[aria-label="Modifier l’acte Consultation de cardiologie"]');
    assert.equal(await page.$eval('#act-name', element => element.value), 'Consultation de cardiologie');
    assert.equal(await page.$eval('#act-price', element => element.value), '4000');
    assert.equal(await page.$eval('form[aria-labelledby="act-form-title"] button[type=submit]', element => element.disabled), true);
    const geometry = await page.evaluate(() => { const name = document.querySelector('#act-name').getBoundingClientRect(); const price = document.querySelector('#act-price').getBoundingClientRect(); return { name: name.toJSON(), price: price.toJSON() }; });
    assert(geometry.name.width >= 120 && geometry.price.width >= 120, `${width}: narrow inputs ${JSON.stringify(geometry)}`);
    if (width >= 640) assert(geometry.name.width > geometry.price.width && geometry.name.top === geometry.price.top && geometry.price.left > geometry.name.left, `${width}: columns ${JSON.stringify(geometry)}`);
    else assert(geometry.price.top >= geometry.name.bottom, `${width}: stack ${JSON.stringify(geometry)}`);
    await scan(page, '#profile-panel-acts', `${width} actes`);
    if (width === 858) await page.screenshot({ path: `${output}/actes-${width}.png` });
    await setValue(page, '#act-price', '4500'); assert.equal(await page.$eval('form[aria-labelledby="act-form-title"] button[type=submit]', element => element.disabled), false);
    await setValue(page, '#act-name', 'Électrocardiogramme'); assert.equal(await page.$eval('form[aria-labelledby="act-form-title"] button[type=submit]', element => element.disabled), true); assert(await page.$('#act-name-error'));
    await setValue(page, '#act-name', 'Consultation de cardiologie'); await click(page, 'form[aria-labelledby="act-form-title"] button[type=submit]');
    await page.waitForFunction(() => !document.querySelector('#act-name'));
    assert((await page.$eval('[aria-label="Actes configurés"]', element => element.innerText)).includes('4 500 DA'));

    await click(page, '#profile-tab-referentials'); await click(page, '#profile-tab-allergen-catalog');
    const panel = '#profile-panel-allergen-catalog'; await page.waitForSelector(panel);
    assert((await page.$eval(panel, element => element.innerText)).includes('168 entrées'));
    assert.equal(await page.$$eval(`${panel} [aria-label="Résultats des allergènes"] li`, items => items.length), 10);
    await click(page, '[aria-label="Page suivante"]'); assert((await page.$eval('[aria-label="Pagination des allergènes"]', element => element.innerText)).includes('11–20'));
    await click(page, '[aria-label="Page précédente"]');
    await select(page, '#allergen-catalog-category', 'Aliments'); await select(page, '#allergen-catalog-group', 'Fruits à coque');
    assert((await page.$eval(panel, element => element.innerText)).includes('Amandes'));
    assert(!(await page.$eval(panel, element => element.innerText)).includes('Pénicilline'));
    await click(page, `${panel} button::-p-text(Réinitialiser les filtres)`);
    await page.type('#allergen-catalog-search', 'acétaminophène');
    assert((await page.$eval(panel, element => element.innerText)).includes('Paracétamol'));
    assert((await page.$eval(panel, element => element.innerText)).includes('1 résultat'));
    const exportHref = await page.$eval(`${panel} a[download]`, element => element.href);
    assert(decodeURIComponent(exportHref).includes('Paracétamol'));
    assert(!decodeURIComponent(exportHref).includes('Arachides'));
    await setValue(page, '#allergen-catalog-search', 'substance absolument absente');
    assert((await page.$eval(panel, element => element.innerText)).includes('Aucun allergène ou substance trouvé'));
    await click(page, `${panel} button::-p-text(Réinitialiser les filtres)`);
    await scan(page, panel, `${width} allergènes`);
    if (width === 1440) await page.screenshot({ path: `${output}/catalogue-${width}.png` });

    await click(page, 'nav button::-p-text(Mes patients)'); await click(page, 'main section ul li button::-p-text(Amira Haddad)');
    const history = await page.$eval('[aria-label="Chronologie du dossier"]', element => element.innerText);
    assert(!history.includes('Ordonnance · suivi du diabète')); assert(!history.includes('Carte d’assurance · CNAS 2026')); assert(!history.includes('Numération formule sanguine')); assert(history.includes('Ordonnance fictive'));
    await click(page, '[aria-label="Actions du patient"]');
    assert.equal(await page.$('#express-orders-menu button::-p-text(Joindre un document)'), null);
    assert.equal(await page.$('#express-orders-menu button::-p-text(Ajouter des documents)'), null);
    await click(page, '[aria-label="Actions du patient"]');
    assert.equal(await page.$('#upload-title'), null);
    assert.equal(await page.$('[aria-label="Fichiers joints au dossier"]'), null);
    assert.equal(await page.$('button[aria-label="Vérifier les résultats biologiques"]'), null, `${width}: the lab-results review is removed`);
    assert.equal(await page.$('[role=dialog] button::-p-text(Vérifier les résultats)'), null);
    assert.deepEqual(errors, [], `${width} ${scheme}: runtime`);
    await page.close(); console.log(`OK actes, catalogue et suppression du dépôt générique ${width}px ${scheme}`);
  }
} finally { await browser.close(); }
