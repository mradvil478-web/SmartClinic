import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try { for (const width of [1440,390]) {
 const page=await browser.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message)); await page.setViewport({width,height:900}); await page.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
 await page.click('button::-p-text(Réserver un créneau)'); await page.waitForSelector('#appointment-patient');
 const doctors=await page.$$('[role=group][aria-labelledby="appointment-doctor-label"] button'); assert.equal(doctors.length,2); await doctors[1].click(); assert.equal(await doctors[1].evaluate(e=>e.getAttribute('aria-pressed')),'true'); assert.equal(await doctors[0].evaluate(e=>e.getAttribute('aria-pressed')),'false');
 assert.equal(await page.$('[role=listbox]'),null); assert.equal(await page.$eval('#appointment-patient',e=>e.getAttribute('aria-expanded')),'false');
 assert.equal(await page.$eval('#appointment-patient',e=>e.value),''); assert(await page.$eval('button::-p-text(Réserver le rendez-vous)',e=>e.disabled));
 await page.click('#appointment-patient'); assert.equal(await page.$('[role=listbox]'),null); await page.keyboard.press('ArrowDown'); assert.equal(await page.$('[role=listbox]'),null); await page.type('#appointment-patient','PAT'); await page.waitForSelector('[role=listbox] [role=option]');
 await page.click('button[aria-label="Effacer le champ patient"]'); assert.equal(await page.$('[role=listbox]'),null); await page.type('#appointment-patient','PAT'); await page.waitForSelector('[role=listbox] [role=option]');
 const text=await page.$eval('[role=listbox]',e=>e.innerText); assert(!text.includes('booked')); assert(!text.includes(' y ·'));
 await page.keyboard.press('Enter'); assert(!(await page.$eval('button::-p-text(Réserver le rendez-vous)',e=>e.disabled))); await page.click('button::-p-text(Réserver le rendez-vous)'); await page.waitForFunction(()=>!document.querySelector('#appointment-patient'));
 assert.deepEqual(errors,[]); await page.close();
 } console.log('OK réservation explicite et recherche patient desktop/mobile'); } finally {await browser.close()}
