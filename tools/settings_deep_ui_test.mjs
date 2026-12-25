import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const errors = [];
const tab = async (page, id) => {
  await page.click(`#settings-tab-${id}`);
  await page.waitForSelector(`#settings-tab-${id}[aria-selected="true"]`);
  await page.waitForSelector(`#settings-panel-${id}:not([hidden])`);
};
const nav = async (page, label) => {
  await page.click(`nav button::-p-text(${label})`);
  await page.waitForFunction(name => document.querySelector('nav [aria-current="page"]')?.textContent.includes(name), {}, label);
  if (label === 'Paramètres') await page.waitForSelector('#settings-tab-practice');
};
const replace = async (page, selector, value) => {
  await page.click(selector);
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control'); await page.keyboard.press('Backspace');
  if (value) await page.type(selector, value);
};
const value = (page, selector) => page.$eval(selector, element => element.value);
const text = (page, selector) => page.$eval(selector, element => element.innerText);
const scan = async (page, width, name) => {
  await new Promise(resolve => setTimeout(resolve, 180));
  const result = await page.evaluate(async () => {
    const visible = element => !!element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
    const violations = (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] } })).violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) }));
    return { violations, overflow: document.documentElement.scrollWidth > innerWidth + 1, unnamed: [...document.querySelectorAll('button')].filter(visible).filter(button => !(button.getAttribute('aria-label') || (button.getAttribute('aria-labelledby') || '').split(/\s+/).some(id => document.getElementById(id)?.textContent.trim()) || [...(button.labels || [])].some(label => label.textContent.trim()) || button.getAttribute('title') || button.textContent.trim())).length };
  });
  assert.deepEqual(result, { violations: [], overflow: false, unnamed: 0 }, `${width} ${name}: ${JSON.stringify(result)}`);
};
const open = async (width, scheme = 'light') => {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width, height: 900, hasTouch: width <= 768 });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(base, { waitUntil: 'networkidle0', timeout: 90000 });
  await page.addScriptTag({ content: axe.source });
  await nav(page, 'Paramètres');
  return page;
};
const profile = async page => { await page.click('button[aria-label^="Profil"]'); await page.click('[role="menuitem"]::-p-text(Mon profil)'); await page.waitForSelector('[aria-label="Contenu du profil"]'); };
const switchUser = async (page, id) => {
  await page.click('button[aria-label^="Profil"]');
  await page.click('[role="menuitem"]::-p-text(Changer de profil de test)');
  await page.waitForSelector('[role="dialog"]');
  await page.click(`input[name="demo-user"][value="${id}"]`);
  await page.click('[role="dialog"] button::-p-text(Changer de profil)');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
};
const setFile = async (page, selector, kind, name = 'test.png') => page.$eval(selector, (input, data) => {
  let bytes;
  if (data.kind === 'spoof') bytes = new Uint8Array([1, 2, 3, 4]);
  else if (data.kind === 'large') bytes = new Uint8Array(2 * 1024 * 1024 + 1);
  else if (data.kind === 'pixels') {
    const canvas = document.createElement('canvas'); canvas.width = 5001; canvas.height = 4000;
    const context = canvas.getContext('2d'); context.fillStyle = '#123456'; context.fillRect(0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    const binary = atob(dataUrl.split(',')[1]); bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  } else {
    const canvas = document.createElement('canvas'); canvas.width = 16; canvas.height = 8;
    const context = canvas.getContext('2d'); context.fillStyle = '#123456'; context.fillRect(0, 0, 16, 8);
    const dataUrl = canvas.toDataURL(data.kind === 'jpeg' ? 'image/jpeg' : data.kind === 'webp' ? 'image/webp' : 'image/png');
    const binary = atob(dataUrl.split(',')[1]); bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  }
  const type = data.kind === 'jpeg' ? 'image/jpeg' : data.kind === 'webp' ? 'image/webp' : 'image/png';
  const transfer = new DataTransfer(); transfer.items.add(new File([bytes], data.name, { type })); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true }));
}, { kind, name });

try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await open(width, width === 390 ? 'dark' : 'light');
    const tabs = await page.$$eval('[role="tablist"][aria-label="Paramètres"] [role="tab"]', elements => elements.map(element => ({ id: element.id, controls: element.getAttribute('aria-controls'), exists: !!document.getElementById(element.getAttribute('aria-controls')), labelled: document.getElementById(element.getAttribute('aria-controls'))?.getAttribute('aria-labelledby') })));
    assert.equal(tabs.length, 5); assert(tabs.every(item => item.exists && item.labelled === item.id));
    assert.equal(await page.$$eval('[role="tabpanel"]:not([hidden])', elements => elements.length), 1);
    await page.focus('#settings-tab-practice'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement?.id), 'settings-panel-practice'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement?.id), 'cabinet-name');
    assert.equal(await page.$eval('#cabinet-email', element => element.type), 'email'); assert.equal(await page.$eval('#cabinet-mobile', element => element.type), 'tel'); assert.equal(await page.$eval('#cabinet-name', element => element.maxLength), 120);
    const language = '[aria-label="Langue de l’appel vocal en salle d’attente"]'; await page.click(language); await page.click('[role="option"]::-p-text(العربية)'); await tab(page, 'hours'); await tab(page, 'practice'); assert.equal(await page.$eval(language, element => element.innerText.trim()), 'العربية'); await page.click(language); await page.click('[role="option"]::-p-text(Français)');
    await replace(page, '#cabinet-name', '  Cabinet test  '); assert.equal(await value(page, '#cabinet-name'), '  Cabinet test  ');
    await replace(page, '#cabinet-city', 'Sétif'); await replace(page, '#cabinet-address', '12 rue des tests');
    await replace(page, '#cabinet-email', 'invalide'); assert.equal(await page.$eval('#cabinet-email', element => element.getAttribute('aria-invalid')), 'true'); assert.match(await text(page, '#cabinet-email-error'), /e-mail valide/);
    assert.equal(await page.evaluate(() => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; }), true);
    await page.click('#settings-tab-hours'); await page.waitForSelector('[role="alertdialog"]'); assert.equal(await page.$eval('#settings-tab-practice', element => element.getAttribute('aria-selected')), 'true'); assert.equal(await value(page, '#cabinet-email'), 'invalide');
    await page.click('[role="alertdialog"] button::-p-text(Continuer la saisie)'); await page.waitForFunction(() => !document.querySelector('[role="alertdialog"]')); assert.equal(await value(page, '#cabinet-email'), 'invalide'); await page.focus('#cabinet-email'); await page.keyboard.press('Escape'); assert.equal(await value(page, '#cabinet-email'), 'contact@cabinet-cardio.dz');
    await replace(page, '#cabinet-email', 'cabinet@example.dz'); await page.keyboard.press('Enter'); assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'cabinet-email'); await replace(page, '#cabinet-mobile', '+213 555 12 34 56');
    await tab(page, 'hours'); await tab(page, 'practice'); assert.equal(await value(page, '#cabinet-email'), 'cabinet@example.dz'); assert.equal(await value(page, '#cabinet-name'), 'Cabinet test');
    await replace(page, '#cabinet-mobile', '123'); await page.click('nav button::-p-text(Agenda)'); await page.waitForSelector('[role="alertdialog"]'); await page.click('[role="alertdialog"] button::-p-text(Abandonner les modifications)'); await page.waitForFunction(() => document.querySelector('nav [aria-current="page"]')?.textContent.includes('Agenda'));
    await nav(page, 'Paramètres'); assert.equal(await value(page, '#cabinet-mobile'), '+213 555 12 34 56'); assert.equal(await value(page, '#cabinet-name'), 'Cabinet test');
    await profile(page); assert.match(await text(page, '#profile-panel-identity'), /Cabinet test/); assert.match(await text(page, '#profile-panel-identity'), /Sétif/); await nav(page, 'Paramètres');
    await page.click('#cabinet-specialities'); await page.type('[cmdk-input]', 'cArDiOlOgIe'); await page.waitForSelector('[cmdk-item]::-p-text(Créer)'); await page.click('[cmdk-item]::-p-text(Créer)'); await page.waitForSelector('#cabinet-speciality-feedback[role="alert"]'); assert.match(await text(page, '#cabinet-speciality-feedback'), /déjà sélectionnée/);
    await page.click('#cabinet-specialities'); await page.type('[cmdk-input]', 'neurologie'); await page.waitForSelector('[cmdk-item]::-p-text(Neurologie)'); await page.click('[cmdk-item]::-p-text(Neurologie)'); assert.match(await text(page, '[aria-label="Spécialités du cabinet"]'), /Neurologie/); await page.click('[aria-label="Retirer la spécialité Neurologie"]'); assert.doesNotMatch(await text(page, '[aria-label="Spécialités du cabinet"]'), /Neurologie/);
    await scan(page, width, 'cabinet');

    await tab(page, 'hours'); const room1 = 'input[aria-label^="Salle de consultation de Dr. Alexander Vance"]', room2 = 'input[aria-label^="Salle de consultation de Dr. Olivia Bennett"]';
    assert.equal(await value(page, room1), 'Salle 1'); assert.equal(await value(page, room2), 'Salle 2'); assert(await page.$eval('button::-p-text(Rétablir les salles de consultation)', element => element.disabled));
    await replace(page, room1, '  SALLE   2  '); assert.equal(await value(page, room1), '  SALLE   2  '); assert.match(await text(page, '#settings-rooms-hint'), /partagent la salle de consultation/);
    await profile(page); assert.match(await text(page, '#profile-panel-identity'), /SALLE\s+2/); await nav(page, 'Paramètres'); await tab(page, 'hours'); await replace(page, room1, ''); await profile(page); assert.match(await text(page, '#profile-panel-identity'), /Aucune salle de consultation attribuée/); await nav(page, 'Paramètres'); await tab(page, 'hours');
    await page.click('button::-p-text(Rétablir les salles de consultation)'); assert.equal(await value(page, room1), 'Salle 1'); assert(await page.$eval('button::-p-text(Rétablir les salles de consultation)', element => element.disabled)); await scan(page, width, 'salles');

    await tab(page, 'prescriptions'); assert.equal(await value(page, '#prescription-next'), '1'); await replace(page, '#prescription-next', '0'); await page.keyboard.press('Tab'); await page.waitForSelector('#prescription-next-error'); assert.match(await text(page, '#prescription-next-error'), /entier positif/); assert.match(await text(page, '#settings-panel-prescriptions'), /N°0000001/);
    await page.click('#settings-tab-about'); await page.waitForSelector('[role="alertdialog"]'); await page.click('[role="alertdialog"] button::-p-text(Continuer la saisie)'); await page.waitForFunction(() => !document.querySelector('[role="alertdialog"]'));
    await replace(page, '#prescription-next', '12'); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('#settings-panel-prescriptions')?.innerText.includes('N°0000012')); await tab(page, 'hours'); await tab(page, 'prescriptions'); assert.equal(await value(page, '#prescription-next'), '12');
    const inputs = await page.$$('#settings-panel-prescriptions input[type="file"]'); assert.equal(inputs.length, 2);
    await setFile(page, '#settings-panel-prescriptions input[type="file"]', 'spoof'); await page.waitForSelector('#settings-panel-prescriptions [role="alert"]'); assert.match(await text(page, '#settings-panel-prescriptions [role="alert"]'), /ne correspond pas/); assert.equal(await page.$eval('img[alt="Aperçu de l’en-tête"]', element => element.getAttribute('src')), '/assets/prescription-entete.png');
    await setFile(page, '#settings-panel-prescriptions input[type="file"]', 'large'); await page.waitForFunction(() => document.querySelector('#settings-panel-prescriptions [role="alert"]')?.textContent.includes('2 Mo'));
    await setFile(page, '#settings-panel-prescriptions input[type="file"]', 'jpeg', 'test.jpg'); await page.waitForFunction(() => document.querySelector('img[alt="Aperçu de l’en-tête"]')?.getAttribute('src')?.startsWith('data:image/jpeg')); await page.click('[aria-label="Rétablir en-tête"]'); await page.waitForFunction(() => document.querySelector('img[alt="Aperçu de l’en-tête"]')?.getAttribute('src') === '/assets/prescription-entete.png');
    await setFile(page, '#settings-panel-prescriptions > section input[type="file"]', 'png'); await page.waitForFunction(() => document.querySelector('img[alt="Aperçu de l’en-tête"]')?.getAttribute('src')?.startsWith('data:image/png')); await page.click('[aria-label="Rétablir en-tête"]');
    await setFile(page, '#settings-panel-prescriptions .grid > div:nth-child(2) input[type="file"]', 'webp', 'test.webp'); await page.waitForFunction(() => document.querySelector('img[alt="Aperçu du pied de page"]')?.getAttribute('src')?.startsWith('data:image/webp')); await page.click('[aria-label="Rétablir pied de page"]'); await page.waitForFunction(() => document.querySelector('img[alt="Aperçu du pied de page"]')?.getAttribute('src') === '/assets/prescription-pied.png');
    if (width === 1440) { await setFile(page, '#settings-panel-prescriptions input[type="file"]', 'pixels'); await page.waitForFunction(() => document.querySelector('#settings-panel-prescriptions [role="alert"]')?.textContent.includes('20 mégapixels'), { timeout: 30000 }); await page.evaluate(() => { window.__decode = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { return new Promise((resolve, reject) => setTimeout(() => window.__decode.call(this).then(resolve, reject), 650)); }; }); await setFile(page, '#settings-panel-prescriptions input[type="file"]', 'png'); await tab(page, 'about'); await new Promise(resolve => setTimeout(resolve, 800)); await tab(page, 'prescriptions'); assert.equal(await page.$eval('img[alt="Aperçu de l’en-tête"]', element => element.getAttribute('src')), '/assets/prescription-entete.png'); await page.evaluate(() => { HTMLImageElement.prototype.decode = window.__decode; delete window.__decode; }); }
    await scan(page, width, 'ordonnances');

    await tab(page, 'about'); assert.match(await text(page, '#settings-panel-about'), /Version 1\.0\.0/); assert.match(await text(page, '#settings-panel-about'), /ne fournit ni authentification/); await scan(page, width, 'à propos');
    await tab(page, 'network'); const radios = '[role="radiogroup"][aria-label="Mode de fonctionnement"] [role="radio"]'; assert.equal(await page.$$eval(radios, elements => elements.filter(element => element.tabIndex === 0).length), 1); await page.focus(`${radios}:nth-child(1)`); await page.keyboard.press('ArrowRight'); assert.equal(await page.$eval(`${radios}:nth-child(2)`, element => element.getAttribute('aria-checked')), 'true'); assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-labelledby')), 'network-mode-server-label'); assert.match(await text(page, '[aria-label="Aperçu du mode Serveur"]'), /ne démarre pas de serveur/); await page.keyboard.press('ArrowRight'); assert.equal(await page.$eval(`${radios}:nth-child(1)`, element => element.getAttribute('aria-checked')), 'true'); await page.keyboard.press('End'); assert.equal(await page.$eval(`${radios}:nth-child(2)`, element => element.getAttribute('aria-checked')), 'true'); await page.keyboard.press('Home'); assert.equal(await page.$eval(`${radios}:nth-child(1)`, element => element.getAttribute('aria-checked')), 'true'); await page.focus(`${radios}:nth-child(2)`); await page.keyboard.press('Space'); assert.equal(await page.$eval(`${radios}:nth-child(2)`, element => element.getAttribute('aria-checked')), 'true'); await page.focus(`${radios}:nth-child(1)`); await page.keyboard.press('Enter'); assert.equal(await page.$eval(`${radios}:nth-child(1)`, element => element.getAttribute('aria-checked')), 'true'); await scan(page, width, 'réseau');
    if (width === 1440) { await page.keyboard.press('End'); await page.reload({ waitUntil: 'networkidle0' }); await nav(page, 'Paramètres'); assert.equal(await value(page, '#cabinet-name'), 'CABINET DE CARDIOLOGIE'); await tab(page, 'prescriptions'); assert.equal(await value(page, '#prescription-next'), '1'); await tab(page, 'network'); assert.equal(await page.$eval(`${radios}:nth-child(1)`, element => element.getAttribute('aria-checked')), 'true'); }
    assert.deepEqual(errors, []); await page.close(); console.log(`OK audit profond paramètres ${width}px`);
  }

  const page = await open(1440);
  await nav(page, 'Équipe'); await page.click('button[aria-label*="autorisations de Dr. Olivia Bennett"]'); await page.click('[id="permission-settings.manage"]'); await page.click('[role="dialog"] button::-p-text(Enregistrer les autorisations)'); await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await switchUser(page, 'm-2'); await nav(page, 'Paramètres'); assert.equal(await page.$('#settings-tab-network'), null); assert(await page.$eval('[aria-label="Langue de l’appel vocal en salle d’attente"]', element => element.disabled)); assert.equal(await page.$eval('#cabinet-name', element => element.disabled), false); await tab(page, 'prescriptions'); assert.equal(await page.$eval('#settings-panel-prescriptions input[type="file"]', element => element.disabled), false); await profile(page); await page.click('#profile-tab-print'); assert.equal(await page.$eval('[aria-label="15 lignes par page"]', element => element.disabled), false);
  await switchUser(page, 'm-1'); await nav(page, 'Équipe'); await page.click('button[aria-label*="autorisations de Dr. Olivia Bennett"]'); await page.click('[id="permission-settings.manage"]'); await page.click('[role="dialog"] button::-p-text(Enregistrer les autorisations)'); await page.waitForFunction(() => !document.querySelector('[role="dialog"]')); await switchUser(page, 'm-2'); assert.equal(await page.$('nav button::-p-text(Paramètres)'), null); await profile(page); await page.click('#profile-tab-print'); assert(await page.$eval('[aria-label="15 lignes par page"]', element => element.disabled)); assert.match(await text(page, '#profile-panel-print'), /autorisation de gérer les paramètres/); await scan(page, 1440, 'permissions'); assert.deepEqual(errors, []); await page.close(); console.log('OK audit profond paramètres : permissions déléguées et retrait immédiat');
} finally { await browser.close(); }
