import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args, executablePath:await chromium.executablePath(), headless:true});
try {
 for (const width of [320, 1440]) {
  const page=await browser.newPage();
  await page.setViewport({width,height:800});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
  await page.click('button[data-agenda-booked="false"]');
  const trigger='[role="dialog"] [role="combobox"]';
  await page.click(trigger);
  await page.waitForSelector('[data-slot="command-input"]');
  await new Promise(resolve => setTimeout(resolve, 250));
  const style=await page.$eval('[data-slot="command-input"]',e=>({active:e===document.activeElement, outline:getComputedStyle(e).outlineStyle, border:getComputedStyle(e.parentElement).borderBottomColor, width:getComputedStyle(e.parentElement).borderBottomWidth, bg:getComputedStyle(e.parentElement).backgroundColor, shadow:getComputedStyle(e.parentElement).boxShadow}));
  assert.equal(style.active,true); assert.equal(style.outline,'none'); assert.equal(style.border,'rgb(35, 59, 99)'); assert.equal(style.width,'2px'); assert.equal(style.bg,'rgb(243, 246, 250)'); assert.equal(style.shadow,'none');
  await page.keyboard.press('Escape');
  assert.equal(await page.$('[data-slot="command-input"]'),null);
  assert(await page.$eval(trigger,e=>e===document.activeElement));
  await page.close(); console.log('OK focus recherche',width);
 }
} finally { await browser.close(); }
