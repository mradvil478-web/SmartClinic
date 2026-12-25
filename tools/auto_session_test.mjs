import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args: chromium.args, executablePath: await chromium.executablePath(), headless:true});
const page = await browser.newPage(); const errors=[]; page.on('pageerror', e=>errors.push(e.message));
try {
 for (const width of [1440,390]) {
  await page.setViewport({width,height:900}); await page.goto('http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  assert.equal(await page.$('form[aria-label="Se connecter"]'), null);
  await page.waitForSelector('nav[aria-label="Navigation principale"]');
  const avatar = await page.$('button[aria-label*="Alexander Vance"]'); assert(avatar);
  await avatar.click(); assert(await page.$('[role="menu"]::-p-text(Alexander Vance)'));
  assert.equal(await page.$('[role="menuitem"]::-p-text(Se déconnecter)'),null);
  assert(await page.$('[role="menuitem"]::-p-text(Mon profil)'));
 }
 assert.deepEqual(errors,[]); console.log('OK accès automatique Dr Alexander Vance, sans connexion ni déconnexion, desktop et mobile');
} finally { await browser.close(); }
