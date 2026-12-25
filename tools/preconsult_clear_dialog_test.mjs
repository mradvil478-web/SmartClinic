import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for (const [width,height] of [[320,568],[390,700],[768,768],[1440,900]]) {
  const p=await browser.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.on('dialog',d=>{errors.push('Unexpected native dialog: '+d.message());d.dismiss()});
  await p.setViewport({width,height,hasTouch:width<=768}); await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'}); await p.addScriptTag({content:axe.source});
  await p.click('nav button::-p-text(Salle d’attente)');
  await p.click('button[aria-label="Voir les détails de Noah Bernard"]');await p.click('[role=dialog] button::-p-text(la préconsultation)');
  await p.waitForSelector('input[aria-label="Pouls"]');
  assert.equal(await p.$$eval('main [title]',els=>els.length),0);
  const text = await p.$eval('main', e => e.innerText); assert(!text.includes('Démonstration uniquement : les mesures')); assert(!text.includes('Données enregistrées pour cette session uniquement'));
  const layout = await p.evaluate(() => {
    const heading = [...document.querySelectorAll('h3')].find(e => e.textContent.trim() === 'Informations du dossier');
    return [...heading.parentElement.querySelectorAll('li')].map(li => {
      const [label, value] = li.children, a = label.getBoundingClientRect(), b = value.getBoundingClientRect();
      return { separated: a.right <= b.left, labelFits: label.scrollWidth <= label.clientWidth, valueFits: value.scrollWidth <= value.clientWidth, singleLine: a.height < 20 };
    });
  });
  assert.equal(layout.length,3); assert(layout.every(row => row.separated && row.labelFits && row.valueFits && row.singleLine));
  await p.focus('input[aria-label="Pouls"]'); await p.keyboard.down('Control'); await p.keyboard.press('KeyA'); await p.keyboard.up('Control'); await p.keyboard.type('77');
  await p.focus('textarea[aria-label="note pour le médecin"]'); await p.keyboard.type('Note test');
  await p.click('button::-p-text(Effacer les champs)'); await p.waitForSelector('[role=alertdialog]');
  assert((await p.$eval('[role=alertdialog]',e=>e.innerText)).includes('déjà enregistrées restent inchangées'));
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Conserver les champs');
  await new Promise(r=>setTimeout(r,450));
  assert.deepEqual(await p.evaluate(async()=>(await window.axe.run(document.querySelector('[role=alertdialog]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)),[]);
  await p.keyboard.press('Escape'); await p.waitForFunction(()=>!document.querySelector('[role=alertdialog]'));
  assert.equal(await p.$eval('input[aria-label="Pouls"]',e=>e.value),'77'); assert((await p.$eval('textarea',e=>e.value)).includes('Note test'));
  assert.equal(await p.evaluate(()=>document.activeElement.textContent.trim()),'Effacer les champs');
  await p.click('button::-p-text(Effacer les champs)'); await p.click('[role=alertdialog] button::-p-text(Conserver les champs)');
  assert.equal(await p.$eval('input[aria-label="Pouls"]',e=>e.value),'77');
  await p.click('button::-p-text(Effacer les champs)'); await p.click('[role=alertdialog] button::-p-text(Effacer les champs)');
  assert((await p.$$eval('main input',es=>es.every(e=>e.value==='')))); assert.equal(await p.$eval('textarea',e=>e.value),'');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)); assert.deepEqual(errors,[]); await p.close(); console.log(`OK préconsultation effacer ${width}x${height}`);
 }
} finally {await browser.close()}
