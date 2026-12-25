import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 527, 1024]) {
    const page = await browser.newPage();
    await page.setViewport({width, height:641});
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil:'networkidle0'});
    await page.click('nav button::-p-text(Salle d’attente)');
    await page.click('button::-p-text(Récemment sortis)');
    const dialog = '[role="dialog"][aria-labelledby="recently-out-title"]';
    const bounds = await page.$eval(dialog, el => {
      const r=el.getBoundingClientRect();
      return {x:r.x,y:r.y,width:r.width,height:r.height,body:el.querySelector('[data-modal-body]')?.getBoundingClientRect().height};
    });
    const text = await page.$eval(dialog, el=>el.innerText);
    assert(text.includes('Récemment sortis'));
    assert(!text.includes('Filtres appliqués aux listes uniquement'));
    assert.equal(bounds.width, Math.min(width, 520));
    assert.equal(bounds.height, 641, `drawer should match Notifications full-height sizing: ${JSON.stringify(bounds)}`);
    assert(bounds.body > 0, `drawer body should remain visible: ${JSON.stringify(bounds)}`);
    assert(await page.$eval(`${dialog} [data-modal-footer] button`, el => el.getBoundingClientRect().height >= 40));
    await page.close();
    console.log('OK panneau récemment sortis', width, bounds);
  }
} finally { await browser.close(); }
