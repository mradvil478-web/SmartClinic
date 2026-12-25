import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { enterApp } from './session.mjs';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
const page=await browser.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
try {
 await page.setViewport({width:1440,height:900}); await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'}); await enterApp(page);
 const input='header input[aria-label="Rechercher un patient"]';
 assert.equal(await page.$(input),null); await page.click('button[aria-label="Ouvrir la recherche de patients"]'); await page.type(input,'elodie'); await page.waitForSelector('[role="option"]::-p-text(Élodie Roux)');
 assert.equal(await page.$$eval('[role="listbox"] [role="option"]',e=>e.length),1); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
 await page.waitForSelector('section::-p-text(Dossier patient)'); assert((await page.evaluate(()=>document.body.innerText)).includes('Élodie Roux'));
 assert((await page.$eval('nav [aria-current="page"]',e=>e.innerText)).includes('Mes patients'));
 await page.click('nav button::-p-text(Équipe)'); await page.click('button[aria-label="Ouvrir la recherche de patients"]'); await page.focus(input); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.keyboard.press('Backspace'); await page.type(input,'PAT-2026-0182');
 assert(await page.$('[role="option"]::-p-text(Amira Haddad)')); await page.keyboard.press('Escape'); assert.equal(await page.$('[role="listbox"]'),null); assert.equal(await page.$(input),null);
 await page.setViewport({width:390,height:844}); await page.click('button[aria-label="Ouvrir la recherche de patients"]'); await page.type(input,'Amira'); await page.waitForSelector('[role="option"]::-p-text(Amira Haddad)');
 const box=await page.$eval('[role="listbox"]',e=>({left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right,width:window.innerWidth})); assert(box.left>=0 && box.right<=box.width); await page.screenshot({path:'.work/team/header-search-mobile.png'});
 await page.click('[role="option"]::-p-text(Amira Haddad)'); assert((await page.evaluate(()=>document.body.innerText)).includes('Amira Haddad'));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 assert.deepEqual(errors,[]); console.log('OK champ dans la barre, recherche nom et numéro, ouverture du dossier, clavier et mobile');
} finally { await browser.close(); }
