import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
try {
  for (const width of [320, 390, 768, 1366]) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', { waitUntil: 'networkidle0' });
    await page.click('nav button::-p-text(Agenda)');
    await page.addScriptTag({ content: axe.source });

    const filters = '#agenda-filter-panel';
    const doctorGroup = `${filters} [role="group"][aria-label="Filtrer par médecin"]`;
    const toggle = 'button[aria-label="Masquer les filtres"], button[aria-label="Afficher les filtres"]';
    assert(await page.$(`${doctorGroup} button`));
    assert.equal(await page.$eval(`${doctorGroup} button:first-child`, element => element.getAttribute('aria-pressed')), 'true');
    assert.equal(await page.$eval('label[for="agenda-date"]', element => getComputedStyle(element).position), 'absolute');
    assert.equal(await page.$eval('#agenda-date', element => element.labels[0].textContent), 'Date sélectionnée');
    assert(await page.$(`${filters} button::-p-text(Aujourd’hui)`));
    assert.equal(await page.$eval(toggle, element => element.getAttribute('aria-expanded')), 'true');

    const info = await page.evaluate(() => {
      const toolbar = [document.querySelector('main h1'), document.querySelector('[aria-label="Vue de l’agenda"]'), document.querySelector('button[aria-controls="agenda-filter-panel"]'), document.querySelector('[aria-label="Rechercher un patient dans l’agenda"]')];
      const boxes = toolbar.map(element => { const rect = element.getBoundingClientRect(); return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }; });
      const sidebar = document.querySelector('#agenda-filter-panel').getBoundingClientRect();
      return { boxes, sidebar: { left: sidebar.left, right: sidebar.right, width: sidebar.width }, overflow: document.documentElement.scrollWidth > innerWidth, text: document.querySelector('main').innerText };
    });
    assert(!info.overflow);
    assert(!info.text.includes('Créneaux de démonstration selon les horaires configurés'));
    if (width === 1366) {
      assert(Math.max(...info.boxes.map(rect => rect.top)) < Math.min(...info.boxes.map(rect => rect.bottom)), 'desktop top controls stay on one row');
      assert(info.sidebar.width >= 220 && info.sidebar.width <= 245, 'desktop filter rail stays compact');
      assert(info.sidebar.right < info.boxes.at(-1).left, 'filter rail and schedule search do not overlap');
    }

    await page.click('[aria-label="Vue de l’agenda"] button::-p-text(Semaine)');
    assert.equal(await page.$eval('[aria-label="Vue de l’agenda"] button::-p-text(Semaine)', element => element.getAttribute('aria-pressed')), 'true');
    assert(await page.$(filters), 'left filter panel stays visible in week view');
    assert(await page.$eval(`${filters} #agenda-date`, element => element.getAttribute('id')));
    assert.equal(await page.$eval(toggle, element => element.getAttribute('aria-expanded')), 'true');
    await page.click(toggle);
    assert.equal(await page.$(filters), null, 'the panel remains manually collapsible');
    assert.equal(await page.$eval(toggle, element => element.getAttribute('aria-expanded')), 'false');
    await page.click(toggle);
    assert(await page.$(filters), 'filters can be reopened in week view');
    await page.click('[aria-label="Vue de l’agenda"] button::-p-text(Jour)');
    const secondDoctor = `${doctorGroup} button:nth-child(2)`;
    await page.$eval(secondDoctor, element => element.click());
    assert.equal(await page.$eval(secondDoctor, element => element.getAttribute('aria-pressed')), 'true');

    await page.mouse.move(0, 0);
    await new Promise(resolve => setTimeout(resolve, 300));
    const violations = await page.evaluate(async () => (await window.axe.run(document.querySelector('main'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(item => item.id));
    assert.deepEqual(violations, []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`OK agenda sidebar ${width}px`);
  }
} finally {
  await browser.close();
}
