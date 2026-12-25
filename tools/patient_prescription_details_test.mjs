import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
try {
  for (const [width, height] of [[320, 480], [390, 700], [768, 768], [1440, 900]]) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height, hasTouch: width <= 768 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/', { waitUntil: 'networkidle0' });
    await page.addScriptTag({ content: axe.source });
    await page.click('nav button::-p-text(Mes patients)');
    await page.click('main section ul li button::-p-text(Amira Haddad)');
    const trigger = await page.evaluateHandle(() => [...document.querySelectorAll('[aria-label="Éléments de l’historique"] button')].find(element => element.textContent.includes('Ordonnance fictive associée')));
    assert(await trigger.asElement());
    assert(!(await page.$eval('[aria-label="Éléments de l’historique"]', element => element.innerText)).includes('Ordonnance · suivi du diabète'));
    await new Promise(resolve => setTimeout(resolve, 400));
    await trigger.focus(); await page.keyboard.press('Enter'); await page.waitForSelector('[role=dialog] #past-consult-title');
    const text = await page.$eval('[role=dialog]', element => element.innerText);
    for (const part of ['12 juin 2026', 'Dr. A. Vance', 'AMLOR', 'GLUCOPHAGE', '1 gél le soir', '1 tabl matin et soir', 'Qsp 1 mois', '3 boîtes']) assert(text.includes(part), `${width} ${part}: ${text}`);
    const layout = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] ol li')].map(li => { const spans = li.querySelectorAll('div > span'); return { name: spans[0].textContent, duration: spans[1].textContent, nameWeight: +getComputedStyle(spans[0]).fontWeight, durationWeight: +getComputedStyle(spans[1]).fontWeight, sameRow: Math.abs(spans[0].getBoundingClientRect().top - spans[1].getBoundingClientRect().top) < 2 }; }));
    assert.equal(layout.length, 2); assert(layout[0].name.includes('AMLOR')); assert(layout[1].name.includes('GLUCOPHAGE')); assert.deepEqual(layout.map(item => item.duration), ['Qsp 1 mois', '3 boîtes']); assert(layout.every(item => item.nameWeight >= 600 && item.durationWeight >= 600), JSON.stringify(layout)); if (width >= 768) assert(layout.every(item => item.sameRow), JSON.stringify(layout));
    await new Promise(resolve => setTimeout(resolve, 300));
    const result = await page.evaluate(async () => ({ violations: (await window.axe.run(document.querySelector('[role=dialog]'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(item => item.id), overflow: document.documentElement.scrollWidth > innerWidth }));
    assert.deepEqual(result.violations, []); assert.equal(result.overflow, false);
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('[role=dialog]')); await page.waitForFunction(() => document.activeElement?.textContent.includes('Ordonnance fictive associée'));
    await page.click('[aria-label="Éléments de l’historique"] button::-p-text(Traitement chronique · dossier patient)'); await page.waitForSelector('[aria-label="Contenu du traitement chronique"]');
    assert.deepEqual(errors, []); await page.close(); console.log(`OK ordonnance historique et traitement chronique ${width}×${height}`);
  }
} finally { await browser.close(); }
