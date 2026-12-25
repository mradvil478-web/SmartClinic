import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 const p=await browser.newPage();await p.emulateTimezone('Africa/Algiers');await p.setViewport({width:1366,height:768,deviceScaleFactor:1});await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
 await p.click('nav button::-p-text(Mes patients)');await p.click('main section ul li button::-p-text(Amira Haddad)');await p.click('button::-p-text(Nouvelle consultation)');await p.click('#consultation-reason');await p.type('[aria-label="Rechercher : Motif de consultation"]','Palpitations');await p.waitForSelector('[cmdk-item]::-p-text(Palpitations)');await p.click('[cmdk-item]::-p-text(Palpitations)');await p.$eval('[role=dialog] button[type=submit]',e=>e.click());await p.waitForSelector('#panel-consultation');
 assert((await p.$eval('#panel-consultation',e=>e.innerText)).includes('Palpitations'));assert((await p.$eval('[aria-label="Contexte clinique de Amira Haddad"]',e=>e.innerText)).includes('Pénicilline · Allergie'));
 await p.click('#tab-prescription'); await p.waitForSelector('#panel-prescription');
 assert((await p.$eval('#tab-prescription',e=>e.getAttribute('aria-selected'))) === 'true');
 await new Promise(resolve => setTimeout(resolve, 500));
 await p.mouse.move(0,0); await p.screenshot({path:'capture-consultation-ordonnance-1366x768.png'});
 console.log('Capture réelle de l’onglet Ordonnance, page 1366×768.');
}finally{await browser.close()}
