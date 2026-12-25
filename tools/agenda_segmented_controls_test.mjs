import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import axe from 'axe-core';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {for(const width of [320,768,1440]){
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width,height:720,hasTouch:width===320});
 await page.goto(process.env.TEST_URL||'http://127.0.0.1:3010/',{waitUntil:'networkidle0'});await page.addScriptTag({content:axe.source});
 const view='[role="group"][aria-label="Vue de l’agenda"]', doctors='[role="group"][aria-label="Filtrer par médecin"]';
 assert.equal(await page.$eval(`${view} button:first-child`,e=>e.getAttribute('aria-pressed')),'true');
 await page.click(`${view} button:nth-child(2)`);assert.equal(await page.$eval(`${view} button:nth-child(2)`,e=>e.getAttribute('aria-pressed')),'true');
 const count=await page.$$eval(`${doctors} button`,e=>e.length);assert(count>1);
 assert(await page.$(`${doctors} button:nth-child(2) img`));
 assert.equal(await page.$eval(`${doctors} button:nth-child(2) img`,e=>e.closest('[aria-hidden="true"]')!==null),true);
 assert((await page.$eval(`${doctors} button:nth-child(3) [aria-hidden="true"]`,e=>e.innerText)).trim().length>0);
 assert(await page.$(`${doctors} button:first-child svg`));
 await page.$eval(`${doctors} button:nth-child(2)`,e=>e.scrollIntoView({inline:'center',block:'nearest'}));await page.click(`${doctors} button:nth-child(2)`);
 assert.equal(await page.$eval(`${doctors} button:nth-child(2)`,e=>e.getAttribute('aria-pressed')),'true');assert.equal(await page.$eval(`${doctors} button:first-child`,e=>e.getAttribute('aria-pressed')),'false');
 await page.$eval(`${doctors} button:first-child`,e=>e.scrollIntoView({inline:'center',block:'nearest'}));await page.focus(`${doctors} button:first-child`);await page.keyboard.press('Enter');assert.equal(await page.$eval(`${doctors} button:first-child`,e=>e.getAttribute('aria-pressed')),'true');
 assert(await page.$('[aria-label="Filtrer les rendez-vous par type"]'));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await new Promise(r=>setTimeout(r,400));
 assert.deepEqual(await page.evaluate(async()=>(await window.axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)),[]);assert.deepEqual(errors,[]);await page.close();console.log('OK contrôles agenda',width);
}}finally{await browser.close()}
