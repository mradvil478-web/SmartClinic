import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 768, 1440]) {
    const page = await browser.newPage();
    await page.setViewport({width, height:800});
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil:'networkidle0'});
    await page.click('nav button::-p-text(Mes patients)');
    const input = '[aria-label="Rechercher des patients"]';
    await page.keyboard.press('Tab');
    await page.focus(input);
    await page.type(input, 'Amine');
    await page.$eval(input, e => e.parentElement.getAnimations().forEach(animation => animation.finish()));
    const styles = await page.$eval(input, e => ({outline:getComputedStyle(e).outlineStyle, ring:getComputedStyle(e.parentElement).boxShadow, value:e.value}));
    assert.equal(styles.outline, 'none');
    assert.match(styles.ring, /2px/);
    assert.equal(styles.value, 'Amine');
    assert.match(await page.$eval('[aria-live="polite"]', e=>e.textContent), /Amine/);
    await page.click('[aria-label="Effacer la recherche de patients"]');
    assert.equal(await page.$eval(input, e=>e.value), '');
    await page.type(input, 'Amine');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval(input, e=>e.value), '');
    await page.close();
    console.log('OK recherche et focus', width);
  }
} finally {await browser.close();}
