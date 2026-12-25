import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import axe from 'axe-core';

const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless: true});
try {
  for (const width of [320, 768, 1440]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width, height: 800});
    await page.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil: 'networkidle0'});
    await page.addScriptTag({content: axe.source});
    const bell = 'button[aria-haspopup="dialog"][aria-label^="Notifications"]';
    const drawer = '#header-notifications';
    assert.match(await page.$eval(bell, e => e.getAttribute('aria-label')), /non lue/);
    await page.click(bell);
    await page.waitForSelector(drawer);
    assert.equal(await page.$eval(drawer, e => e.getAttribute('role')), 'dialog');
    assert.equal(await page.$eval(bell, e => e.getAttribute('aria-label')), 'Notifications');
    const box = await page.$eval(drawer, e => e.getBoundingClientRect().toJSON());
    assert.equal(Math.round(box.right), width);
    assert(box.width <= Math.min(width, 520));
    assert.equal(Math.round(box.height), 800);
    assert(await page.$eval(drawer, e => e.contains(document.activeElement)));
    await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
    assert(await page.$eval(drawer, e => e.contains(document.activeElement)));
    const violations = await page.evaluate(async () => (await window.axe.run(document.querySelector('#header-notifications'), {runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v => v.id));
    assert.deepEqual(violations, []);
    await page.keyboard.press('Escape');
    assert.equal(await page.$(drawer), null);
    assert(await page.$eval(bell, e => e === document.activeElement));
    await page.click(bell);
    let dismiss = await page.$$(`${drawer} button[aria-label^="Masquer la notification"]`);
    assert(dismiss.length > 0);
    while (dismiss.length) {
      await dismiss[0].click();
      dismiss = await page.$$(`${drawer} button[aria-label^="Masquer la notification"]`);
    }
    assert.match(await page.$eval(drawer, e => e.innerText), /Aucune notification/);
    await page.click(`${drawer} button::-p-text(Fermer)`);
    assert.equal(await page.$(drawer), null);
    await page.click(bell);
    assert.match(await page.$eval(drawer, e => e.innerText), /Aucune notification/);
    if (width > 520) {
      await page.mouse.click(2, 400);
      assert.equal(await page.$(drawer), null);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    await page.close();
    console.log('OK tiroir notifications', width);
  }
} finally { await browser.close(); }
