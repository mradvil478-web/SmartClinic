import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 1440]) {
    const page = await browser.newPage(); const errors=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.setViewport({width,height:700,hasTouch:width===320});
    await page.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
    await page.click('nav button::-p-text(Mes patients)');
    await page.click('main section ul li button::-p-text(Lucas Moreau)');
    await page.click('[aria-label="Actions du patient"]');
    await page.click('#express-orders-menu button::-p-text(Traitement chronique)');
    await page.waitForSelector('[aria-label="Posologie"]');
    await page.type('[aria-label="Posologie"]','Un comprimé par jour');
    const beforeUnload = await page.evaluate(() => { const e = new Event('beforeunload', {cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented; });
    assert.equal(beforeUnload,true);
    await page.click('nav button::-p-text(Mes patients)');
    await page.waitForSelector('[role=alertdialog]');
    await page.click('[role=alertdialog] button::-p-text(Continuer la saisie)');
    assert.equal(await page.$eval('[aria-label="Posologie"]',e=>e.value),'Un comprimé par jour');
    await page.keyboard.press('Escape');
    await page.waitForSelector('[role=alertdialog]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('[role=alertdialog]',{hidden:true});
    assert.equal(await page.$eval('[aria-label="Posologie"]',e=>e.value),'Un comprimé par jour');
    await page.click('nav button::-p-text(Mes patients)');
    await page.click('[role=alertdialog] button::-p-text(Quitter sans enregistrer)');
    await page.waitForSelector('[aria-label="Posologie"]',{hidden:true});
    assert.deepEqual(errors,[]); await page.close(); console.log('OK dialogue traitement',width);
  }
} finally {await browser.close()}
