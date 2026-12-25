import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for(const width of [320,390,768,1024,1440]) for(const scheme of ['light','dark']) {
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900,hasTouch:width<=1024});await page.emulateMediaFeatures([{name:'prefers-color-scheme',value:scheme},{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});await page.addScriptTag({content:axe.source});await page.click('nav button::-p-text(Paramètres)');
  async function scan(name){await new Promise(r=>setTimeout(r,300));const result=await page.evaluate(async()=>{const panel=document.querySelector('[role="tabpanel"]:not([hidden])');const r=await window.axe.run(panel,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.html)}))});assert.deepEqual(result,[],`${width} ${scheme} ${name}: ${JSON.stringify(result)}`);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));}
  async function size(selector){const elements=await page.$$(selector);assert(elements.length>0,selector);for(const el of elements){const box=await el.boundingBox();assert(box&&box.height>=(width<=1024?44:40)&&box.width>=24,`${width} ${selector} ${JSON.stringify(box)}`)}}
  const callLanguage='[aria-label="Langue de l’appel vocal en salle d’attente"]';const selectLanguage=async label=>{await page.click(callLanguage);await page.click(`[role=option]::-p-text(${label})`)};assert.equal(await page.$eval(callLanguage,e=>e.innerText.trim()),'Français');await selectLanguage('العربية');assert.equal(await page.$eval(callLanguage,e=>e.innerText.trim()),'العربية');await selectLanguage('Français');
  await scan('cabinet');
  await page.click('#settings-tab-hours');await scan('salles');
  await page.click('#settings-tab-prescriptions');await scan('ordonnances');
  await page.click('#settings-tab-about');await scan('à propos');await page.click('#settings-tab-network');await scan('mode réseau');await size('[role="radiogroup"][aria-label="Mode de fonctionnement"] button');assert.equal(await page.$('#settings-tab-notifications'),null);assert.deepEqual(errors,[]);await page.close();console.log(`OK paramètres ${width}px ${scheme}`);
 }
} finally {await browser.close()}
