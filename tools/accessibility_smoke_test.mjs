import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import axe from 'axe-core';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for (const width of [390,1440]) {
  const page=await browser.newPage(); await page.setViewport({width,height:900});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'}); await page.addScriptTag({content:axe.source});
  async function scan(label){await new Promise(r=>setTimeout(r,500));const violations=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,targets:v.nodes.map(n=>n.target)}));});assert.deepEqual(violations,[],`${label} ${width}: ${JSON.stringify(violations)}`);}
  await scan('Agenda');
  for(const name of ['Salle d’attente','Mes patients','Équipe','Finances','Paramètres']){await page.click(`nav button::-p-text(${name})`);await scan(name)}
  await page.click('nav button::-p-text(Mes patients)');await page.click('section ul.grid > li:first-child button');await scan('Dossier');
  await page.click('button::-p-text(Nouvelle consultation)');await scan('Démarrer consultation');await page.click('#consultation-reason');await page.waitForSelector('[role=listbox] [role=option]');await page.keyboard.press('Enter');await page.$eval('[role=dialog] button[type=submit]',e=>e.click());await page.waitForSelector('#tab-consultation');await scan('Consultation');
  await page.click('#tab-prescription');await scan('Ordonnance');await page.click('#tab-labs');await scan('Bilan');await page.close();
 }
 console.log('OK contrôle axe WCAG A/AA sur 11 états desktop et mobile');
} finally {await browser.close();}
