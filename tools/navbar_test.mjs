import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { enterApp } from './session.mjs';
import { mkdir } from 'node:fs/promises';
await mkdir('.work/team', { recursive: true });
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
const page=await browser.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
try {
 await page.setViewport({width:1440,height:900}); await page.goto(process.argv[2] || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'}); await enterApp(page);
 assert(await page.$('header nav[aria-label="Navigation principale"]')); assert.equal(await page.$('aside[aria-label="Barre latérale"]'),null); assert(await page.$('button[aria-label="Ouvrir la recherche de patients"]'));
 await page.click('nav button::-p-text(Équipe)'); assert((await page.$eval('nav [aria-current="page"]',e=>e.innerText)).includes('Équipe'));
 await page.screenshot({path:'.work/team/navbar-desktop.png'});
 await page.setViewport({width:390,height:844});
 assert(await page.$eval('nav[aria-label="Navigation principale"]', e=>e.getBoundingClientRect().width>0));
 await page.$eval('nav button::-p-text(Agenda)',e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
 await page.click('nav button::-p-text(Agenda)'); assert(await page.$('section h1::-p-text(Agenda)'));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 await page.screenshot({path:'.work/team/navbar-mobile.png'});
 assert.deepEqual(errors,[]); console.log('OK navigation horizontale desktop et mobile, sans barre latérale');
} finally {await browser.close()}
