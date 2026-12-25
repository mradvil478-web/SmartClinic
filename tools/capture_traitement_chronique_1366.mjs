import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 const p=await browser.newPage();await p.emulateTimezone('Africa/Algiers');await p.setViewport({width:1366,height:768,deviceScaleFactor:1});await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'});
 await p.click('nav button::-p-text(Mes patients)');await p.click('main section ul li button::-p-text(Amira Haddad)');await p.click('[aria-label="Actions du patient"]');await p.click('#express-orders-menu button::-p-text(Traitement chronique)');
 await p.waitForFunction(()=>{const e=document.querySelector('#chronic-medicine');return e&&!e.disabled},{timeout:30000});
 const text=await p.$eval('[aria-label="Contenu du traitement chronique"]',e=>e.innerText);assert(text.includes('GLUCOPHAGE')&&text.includes('HISTORIQUE'));
 await new Promise(r=>setTimeout(r,500));await p.mouse.move(0,0);await p.screenshot({path:'capture-traitement-chronique-1366x768.png'});console.log('Capture réelle traitement chronique 1366×768');
}finally{await browser.close()}
