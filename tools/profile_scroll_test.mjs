import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 768, 1440]) {
    const page=await browser.newPage();
    await page.setViewport({width,height:600});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
    await page.click('button[aria-label*="Alexander Vance"]');
    await page.click('[role=menuitem]::-p-text(Mon profil)');
    const region='[aria-label="Contenu du profil"]';
    const dimensions=await page.$eval(region,e=>({height:e.clientHeight,scrollHeight:e.scrollHeight,scrollbar:getComputedStyle(e).scrollbarWidth}));
    assert(dimensions.scrollHeight > dimensions.height); assert.equal(dimensions.scrollbar,'thin');
    await page.focus(region); await page.keyboard.press('End');
    await page.waitForFunction(sel=>{const e=document.querySelector(sel);return e && e.scrollTop>0}, {}, region);
    await page.keyboard.press('Home');
    await page.waitForFunction(sel=>document.querySelector(sel)?.scrollTop === 0, {}, region);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close(); console.log('OK défilement profil au clavier',width);
  }
} finally {await browser.close()}
