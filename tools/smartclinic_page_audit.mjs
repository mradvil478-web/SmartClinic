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
const clickNav = async (page, name) => {
  await page.$eval(nav, (bar, label) => [...bar.querySelectorAll('button')].find(button => button.textContent.trim().includes(label))?.click(), name);
  await page.waitForFunction((label) => document.querySelector('nav[aria-label="Navigation principale"] [aria-current="page"]')?.textContent.includes(label), {}, name);
};
const scan = async (page, width, name) => {
  await new Promise(resolve => setTimeout(resolve, 220));
  const data = await page.evaluate(async () => {
    const visible = element => !!(element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
    const headings = [...document.querySelectorAll('h1,h2,h3')].filter(visible).map(element => ({ level: element.tagName, text: element.textContent.trim().replace(/\s+/g, ' ') })).slice(0, 18);
    const buttons = [...document.querySelectorAll('button')].filter(visible).map(button => {
      const labelledBy = (button.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id)?.textContent || '').join(' ');
      const text = (button.getAttribute('aria-label') || labelledBy || button.textContent || button.getAttribute('title') || '').trim();
      const icons = [...button.querySelectorAll('svg')].filter(icon => icon.getAttribute('aria-hidden') !== 'true' && !icon.getAttribute('aria-label') && !icon.getAttribute('aria-labelledby') && icon.getAttribute('role') !== 'img');
      return { text, icons: icons.map(icon => icon.outerHTML.slice(0, 130)), rect: button.getBoundingClientRect().toJSON() };
    });
    const unnamed = buttons.filter(button => !button.text).length;
    const iconTargets = buttons.filter(button => button.icons.length).map(button => ({ text: button.text, icons: button.icons }));
    const unhiddenIcons = iconTargets.reduce((count, button) => count + button.icons.length, 0);
    const colors = [...document.querySelectorAll('[data-slot="badge"]')].filter(visible).slice(0, 15).map(element => ({ text: element.textContent.trim(), color: getComputedStyle(element).color, bg: getComputedStyle(element).backgroundColor }));
    const violations = (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] } })).violations.map(item => ({ id: item.id, impact: item.impact, description: item.description, nodes: item.nodes.slice(0, 8).map(node => ({ target: node.target, summary: node.failureSummary })) }));
    return { headings, unnamed, unhiddenIcons, iconTargets, colors, overflow: document.documentElement.scrollWidth > innerWidth + 1, width: innerWidth, violations };
  });
  await page.screenshot({ path: `${output}/${width}-${name}.png`, fullPage: false });
  report.push({ width, name, ...data });
  assert.equal(data.overflow, false, `${width} ${name}: horizontal overflow`);
  assert.equal(data.unnamed, 0, `${width} ${name}: unnamed buttons`);
  assert.equal(data.unhiddenIcons, 0, `${width} ${name}: decorative icons ${JSON.stringify(data.iconTargets)}`);
  assert.equal(data.headings.filter(item => item.level === 'H1').length, 1, `${width} ${name}: H1`);
  assert.deepEqual(data.violations, [], `${width} ${name}: axe`);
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
    assert.equal(await page.$('nav button::-p-text(Tableau de bord)'), null);
    assert.equal(await page.$('nav button::-p-text(Documents)'), null);
    assert.equal(await page.$eval('nav [aria-current=page]', element => element.textContent.trim()), 'Agenda');
    for (const [name, label] of [['agenda','Agenda'],['attente','Salle d’attente'],['patients','Mes patients'],['equipe','Équipe'],['finances','Finances'],['parametres','Paramètres']]) {
      await clickNav(page, label);
      if (name === 'finances') {
        const policy = '[aria-label="Répartition des revenus"]';
        assert.equal(await page.$('section[aria-label="Répartition des revenus"]'), null);
        await page.click('button::-p-text(Répartition comptable des paiements)');
        await page.waitForSelector(policy);
        assert((await page.$eval('[role="dialog"]', element => element.textContent)).includes('Individuels par médecin'));
        assert.equal(await page.$$eval(`${policy} input, ${policy} select`, elements => elements.length), 0);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
      }
      await scan(page, width, name);
    }
    await clickNav(page, 'Mes patients');
    await page.click('main section ul li button::-p-text(Amira Haddad)');
    await page.waitForSelector('[aria-label="Contenu du dossier patient"]');
    await scan(page, width, 'dossier');
    await page.click('#record-tab-billing');
    await scan(page, width, 'dossier-facturation');
    await page.click('#record-tab-history');
    await page.click('[aria-label="Actions du patient"]');
    await page.click('#express-orders-menu button::-p-text(Allergies et antécédents)');
    await page.waitForSelector('[aria-label="Allergies et antécédents"]');
    await scan(page, width, 'historique');
    await page.click('[aria-label="Retour au dossier patient"]');
    await page.click('[aria-label="Actions du patient"]');
    await page.click('#express-orders-menu button::-p-text(Traitement chronique)');
    await page.waitForSelector('[aria-label="Contenu du traitement chronique"]');
    await scan(page, width, 'traitement');
    await page.waitForSelector('#chronic-medicine:not([disabled])');
    await page.click('#chronic-medicine');
    await page.waitForSelector('[role="listbox"]');
    await scan(page, width, 'traitement-medicament');
    await page.keyboard.press('Escape');
    await page.click('[aria-label="Retour au dossier patient"]');
    await page.click('button::-p-text(Nouvelle consultation)');
    await page.waitForSelector('#consultation-reason');
    await page.click('#consultation-reason');
    await page.waitForSelector('[role=listbox] [role=option]');
    await scan(page, width, 'consultation-motif');
    await page.keyboard.press('Enter');
    await page.$eval('[role=dialog] button[type=submit]', button => button.click());
    await page.waitForSelector('[role=tab]::-p-text(Consultation)');
    await scan(page, width, 'consultation');
    await page.click('#consultation-diagnosis');
    await page.waitForSelector('[role="listbox"]');
    await scan(page, width, 'consultation-diagnostic');
    await page.keyboard.press('Escape');
    for (const [name, label] of [['ordonnance','Ordonnance'],['biologie','Biologie'],['facturation','Facturation']]) {
      await page.click(`[role=tab]::-p-text(${label})`);
      await scan(page, width, name);
    }
    await page.click('button[aria-label^="Profil"]');
    await page.click('[role=menuitem]::-p-text(Mon profil)');
    await page.waitForSelector('[aria-label="Contenu du profil"]');
    await scan(page, width, 'profil');
    await page.click('[aria-label="Retour à Consultation"]');
    await page.waitForSelector('[role=tab]::-p-text(Consultation)');
    await clickNav(page, 'Mes patients');
    await page.click('main section ul li button::-p-text(Amira Haddad)');
    await page.click('[aria-label="Actions du patient"]');
    assert.equal(await page.$('#express-orders-menu button::-p-text(Joindre un document)'), null);
    assert.equal(await page.$('#express-orders-menu button::-p-text(Ajouter des documents)'), null);
    await page.click('[aria-label="Actions du patient"]');
    assert.equal(await page.$('button[aria-label="Vérifier les résultats biologiques"]'), null, `${width}: lab-results review removed`);
    assert.deepEqual(errors, [], `${width}: runtime errors`);
    await page.close();
  }
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.map(({width,name,headings,violations,overflow,unnamed,unhiddenIcons}) => ({width,name,h1:headings.filter(item=>item.level==='H1').map(item=>item.text),violations:violations.map(item=>`${item.id}:${item.nodes.length}`),overflow,unnamed,unhiddenIcons})),null,2));
} finally { await browser.close(); }
