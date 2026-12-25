import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless:true});
try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage();
    await page.setViewport({width, height: 700, hasTouch: true});
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3007/', {waitUntil:'networkidle0'});
    await page.addScriptTag({content:axe.source});
    await page.click('button[aria-label*="Alexander Vance"]');
    await page.click('[role=menuitem]::-p-text(Mon profil)');
    for (const tab of ['identity','lists','catalog','acts','availability','vitals','models','learning']) {
      await page.click(`#profile-tab-${tab}`);
      await new Promise(resolve=>setTimeout(resolve, 450));
      const result = await page.evaluate(async tab => {
        const root = document.querySelector(`#profile-panel-${tab}`);
        const violations = (await window.axe.run(root, {runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id);
        const small = [...root.querySelectorAll('button:not([role="checkbox"]),input:not([type="checkbox"]),select')].filter(e=>!e.disabled && e.getClientRects().length && (e.getBoundingClientRect().height < 39.5 || e.getBoundingClientRect().width < 39.5)).map(e=>e.getAttribute('aria-label')||e.textContent.trim());
        return {violations, small, overflow:document.documentElement.scrollWidth > innerWidth};
      }, tab);
      assert.deepEqual(result.violations, [], `${width} ${tab} axe`);
      assert.deepEqual(result.small, [], `${width} ${tab} controls: ${result.small}`);
      assert.equal(result.overflow, false, `${width} ${tab} overflow`);
    }
    await page.click('#profile-tab-identity');
    await page.focus('#profile-tab-identity');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.activeElement?.id === 'profile-tab-lists');
    assert.equal(await page.evaluate(()=>document.activeElement?.id), 'profile-tab-lists');
    console.log(`OK profil ${width}: onglets, clavier, contrôles et axe`);
    await page.close();
  }
} finally { await browser.close(); }
