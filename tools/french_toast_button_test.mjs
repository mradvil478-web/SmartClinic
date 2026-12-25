import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for(const width of [390, 944, 1440]) for(const scheme of ['light','dark']) {
  const page=await browser.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900}); await page.emulateMediaFeatures([{name:'prefers-color-scheme',value:scheme},{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  await page.addScriptTag({content:axe.source});
  async function scan(label) {await new Promise(r=>setTimeout(r, 500));const violations=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,html:v.nodes.map(n=>n.html)}))); assert.deepEqual(violations,[],`${width} ${scheme} ${label}: ${JSON.stringify(violations)}`)}
  await page.hover('[aria-label="Vue de l’agenda"] button[aria-pressed="true"]'); assert.equal(await page.$eval('[aria-label="Vue de l’agenda"] button[aria-pressed="true"]',e=>getComputedStyle(e).backgroundColor),'rgb(35, 44, 68)');
  await page.click('nav button::-p-text(Mes patients)'); const add=await page.$('button::-p-text(Ajouter le patient)'); await add.hover();
  const style=await add.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color})); assert.notEqual(style.bg,'rgba(0, 0, 0, 0)'); assert.notEqual(style.bg,'rgb(241, 244, 248)'); assert.equal(style.color,'rgb(245, 253, 255)');
  await page.waitForFunction(()=>[...document.querySelectorAll('[role=tooltip]')].some(e=>e.textContent.includes('Créer un dossier patient'))); assert(await page.evaluate(()=>[...document.querySelectorAll('[role=tooltip]')].filter(e=>e.textContent.includes('Créer un dossier patient')).every(e=>parseFloat(getComputedStyle(e).fontSize)>=12)));  await page.mouse.move(0,0);
  await page.click('section ul.grid > li:first-child button'); await page.click('button::-p-text(Gérer la photo)');
  const photo=await page.$eval('[role=dialog]',e=>e.innerText); assert(photo.includes('Aperçu de la photo'));assert(photo.includes('Supprimer la photo'));assert(!/photo preview|Remove photo|up à/.test(photo)); await page.click('[role=dialog] [aria-label="Fermer"]');
  await page.click('#record-tab-billing');const billing=await page.$eval('#record-panel-billing',e=>e.innerText);assert(/Facturé/i.test(billing));assert(!/\b(Billed|Paid|Owed|invoice|invoices|overdue)\b/.test(billing));
  await page.click('nav button::-p-text(Finances)');const finances=await page.$eval('main',e=>e.innerText);assert(!/\b(invoices|collected|owed|Nothing overdue|Remind)\b/.test(finances));assert(!/rappels? envoyés?/.test(finances));
  await page.click('nav button::-p-text(Paramètres)');await page.click('button::-p-text(Gérer)');await page.waitForSelector('[role=status] button[aria-label="Fermer le message"]');
  const toast=await page.$eval('[role=status]',e=>({text:e.innerText, font:getComputedStyle(e.querySelector('p')).fontSize}));assert(toast.text.includes('démonstration'));assert(parseFloat(toast.font)>=13);await scan('message');
  await page.hover('[role=status]');await new Promise(r=>setTimeout(r,8100));assert(await page.$('[role=status] button'));await page.click('[role=status] button[aria-label="Fermer le message"]');await page.waitForFunction(()=>!document.querySelector('[role=status] button[aria-label="Fermer le message"]'));
  assert.deepEqual(errors,[]); await page.close();console.log(`OK français, survol, infobulle et message : ${width}px ${scheme}`);
 }
} finally {await browser.close()}
