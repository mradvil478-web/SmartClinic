import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for(const width of [320,390,944,1440]) {
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height:900});await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});await page.addScriptTag({content:axe.source});
  await page.click('nav button::-p-text(Paramètres)');await page.click('#settings-tab-hours');
  const panelText=await page.$eval('#settings-panel-hours', e=>e.innerText);for(const value of ['Salles de consultation','Une salle de consultation par médecin','Dr. A. Vance','Cardiologie','Dr. O. Bennett','Dermatologie','OB']) assert(panelText.includes(value),value);
  assert.equal(await page.$eval('input[aria-label="Salle de consultation de Dr. Alexander Vance (Vous)"]',e=>e.value),'Salle 1');assert.equal(await page.$eval('input[aria-label="Salle de consultation de Dr. Olivia Bennett"]',e=>e.value),'Salle 2');
  const avatar=await page.$eval('#settings-panel-hours img[alt="Photo de Alexander Vance"]',e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}));assert.equal(avatar.width,32);assert.equal(avatar.height,32);
  const room=await page.$('input[aria-label^="Salle de consultation de Dr. Alexander Vance"]');assert(room);const initial=await room.evaluate(e=>e.value);await room.click();await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await room.type('Salle test');assert.equal(await room.evaluate(e=>e.value),'Salle test');await page.click('button::-p-text(Rétablir les salles)');assert.equal(await room.evaluate(e=>e.value),initial);
  assert.equal(await page.$('#settings-tab-notifications'),null);
  assert(!(await page.$eval('main',e=>e.innerText)).includes('Partager les dossiers avec les médecins'));
  await new Promise(r=>setTimeout(r,300));const violations=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.html)})));assert.deepEqual(violations,[],JSON.stringify(violations));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));assert.deepEqual(errors,[]);await page.close();console.log(`OK salles et absence du réglage de partage ${width}px`);
 }
} finally {await browser.close()}
