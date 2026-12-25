import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 const p=await browser.newPage();await p.emulateTimezone('Africa/Algiers');await p.setViewport({width:1366,height:768,deviceScaleFactor:1});await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
 await p.click('nav button::-p-text(Mes patients)');await p.click('main section ul li button::-p-text(Amira Haddad)');await p.click('button::-p-text(Nouvelle consultation)');await p.click('#consultation-reason');await p.type('[aria-label="Rechercher : Motif de consultation"]','Palpitations');await p.waitForSelector('[cmdk-item]::-p-text(Palpitations)');await p.click('[cmdk-item]::-p-text(Palpitations)');await p.$eval('[role=dialog] button[type=submit]',e=>e.click());await p.waitForSelector('#panel-consultation');
 assert((await p.$eval('#panel-consultation',e=>e.innerText)).includes('Palpitations'));assert((await p.$eval('[aria-label="Contexte clinique de Amira Haddad"]',e=>e.innerText)).includes('Pénicilline · Allergie'));
 await p.click('#tab-labs');
 await p.click('#lab-library-tab-models');await p.click('button::-p-text(HTA et métabolisme · exemple à adapter)');
 await p.waitForFunction(()=>document.querySelector('#panel-labs')?.innerText.toLowerCase().includes('demande d’analyses (9)'));
 await p.click('button::-p-text(Terminer)');await p.click('button::-p-text(Confirmer la fin de consultation)');
 await p.waitForSelector('button::-p-text(Nouvelle consultation)');await p.click('button::-p-text(Nouvelle consultation)');await p.click('#consultation-reason');await p.type('[aria-label="Rechercher : Motif de consultation"]','Palpitations');await p.click('[cmdk-item]::-p-text(Palpitations)');await p.$eval('[role=dialog] button[type=submit]',e=>e.click());await p.click('#tab-labs');
 await p.click('#lab-library-tab-models');await p.click('button::-p-text(Suivi du diabète · exemple à adapter)');
 await p.waitForFunction(()=>document.querySelector('#panel-labs')?.innerText.toLowerCase().includes('demande d’analyses (4)'));
 await p.click('[aria-label="Demandes de bilans précédentes"] summary');
 await p.click('#panel-labs button::-p-text(À jeun)');
 await p.type('#panel-labs textarea','Suivi du diabète · exemple fictif');
 assert((await p.$eval('[aria-label="Demandes de bilans précédentes"]',e=>e.innerText)).includes('impression ou réalisation non confirmée'));
 await p.$eval('#panel-labs textarea',e=>e.blur());await p.waitForFunction(()=>![...document.querySelectorAll('p')].some(e=>e.textContent?.includes('Consultation terminée · Amira Haddad')), {timeout:10000});await new Promise(resolve => setTimeout(resolve, 400));await p.mouse.move(0,0);await p.screenshot({path:'capture-biologie-activite-1366x768.png'});
 console.log('Capture réelle 1366×768 : demande en cours et sélection fictive précédente.');
}finally{await browser.close()}
