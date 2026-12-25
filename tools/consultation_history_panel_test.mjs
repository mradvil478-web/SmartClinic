import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
const browser = await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for (const width of [320,390,768,1024,1280,1366]) {
  const p=await browser.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.setViewport({width,height:768}); await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await p.evaluateOnNewDocument(()=>{const D=Date;globalThis.Date=class extends D{constructor(...args){if(args.length)super(...args);else super('2026-10-19T07:00:00')}static now(){return new D('2026-10-19T07:00:00').getTime()}}});
  await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'}); await p.addScriptTag({content:axe.source});
  await p.click('nav button::-p-text(Mes patients)'); await p.click('main section ul li button::-p-text(Amira Haddad)'); await p.click('button::-p-text(Nouvelle consultation)'); await p.click('#consultation-reason'); await p.type('[aria-label="Rechercher : Motif de consultation"]','Palpitations'); await p.click('[cmdk-item]::-p-text(Palpitations)'); await p.$eval('[role=dialog] button[type=submit]',e=>e.click());
  const h='[aria-label="Consultations précédentes"]'; await p.waitForSelector(`${h} summary`);
  const before=await p.$eval(h,e=>e.innerText); assert(before.includes('12 juin 2026')); assert(before.includes('Données de démonstration')); assert(!before.includes('Vigil et en bon état'));
  const geometry=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {a:r('[aria-label="Constantes de la consultation"]'),b:r('[aria-label="Résultats biologiques"]'),c:r('[aria-label="Consultations précédentes"]'),overflow:document.documentElement.scrollWidth>innerWidth}});
  assert(!geometry.overflow); if(width>=1280){assert(Math.abs(geometry.a.top-geometry.c.top)<2);assert(geometry.a.right<=geometry.b.left && geometry.b.right<=geometry.c.left)}
  await p.click(`${h} summary`); assert((await p.$eval(h,e=>e.innerText)).includes('Vigil et en bon état')); assert((await p.$eval(h,e=>e.innerText)).includes('Ordonnance fictive associée')); const details = await p.$eval(h,e=>e.innerText); assert(details.includes('Diagnostics : Diabète de type 2, Hypertension essentielle')); assert(!details.includes('Diagnostics (codes)')); assert(!details.includes('Poursuivre les deux traitements')); assert(!details.includes('Note :'));  assert(!/\b(?:E11|I10)\b/.test(details)); assert(!details.includes('Résultats biologiques fictifs'));assert(!details.includes('6,9 %')); assert(!details.includes('Médicaments prescrits :')); assert(!details.includes('Autres médicaments mentionnés :')); assert.equal((details.match(/GLUCOPHAGE/g)||[]).length,1); assert.equal((details.match(/AMLOR/g)||[]).length,1);
  const flagged = await p.$$eval(`${h} details[open] li`, nodes => nodes.map(n => ({text:n.innerText, cls:n.className}))); assert(flagged.some(n => n.text.includes('Glycémie : 1.32 g/L') && !n.text.includes('hors plage') && n.cls.includes('text-[#8d2020]'))); assert(!flagged.some(n => n.text.includes('Tension artérielle : 138/84') && n.text.includes('hors plage')));
  assert.equal(await p.$('[aria-label="Résultats biologiques fictifs"]'), null);

  assert.deepEqual(await p.evaluate(async()=>(await window.axe.run(document.querySelector('[aria-label="Consultations précédentes"]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)),[]);
  if (width === 1366) {
   await p.type('[aria-label="Examen clinique de la consultation"]','Examen de session sauvegardé');
   await p.click('#consultation-diagnosis'); await p.type('[aria-label="Rechercher un diagnostic"]','diabète de type 2'); await p.click('[cmdk-item]::-p-text(Diabète de type 2)'); await p.keyboard.press('Escape');
   const diagnosticText=await p.$eval('#panel-consultation',e=>e.innerText); assert(diagnosticText.includes('Diabète de type 2')); assert(!diagnosticText.includes('DIA-0005'));

   await p.click('button::-p-text(Terminer)'); await p.click('button::-p-text(Confirmer la fin de consultation)');
   await p.waitForSelector('button::-p-text(Nouvelle consultation)'); await p.click('button::-p-text(Nouvelle consultation)');
   await p.click('#consultation-reason'); await p.type('[aria-label="Rechercher : Motif de consultation"]','Palpitations'); await p.click('[cmdk-item]::-p-text(Palpitations)'); await p.$eval('[role=dialog] button[type=submit]',e=>e.click());
   await p.waitForSelector(`${h} summary`); assert((await p.$eval(h,e=>e.innerText)).includes('Consultation terminée'));
   await p.click(`${h} summary`); const currentDetail = await p.$eval(h,e=>e.innerText); assert(currentDetail.includes('Examen de session sauvegardé')); assert(currentDetail.includes('Diagnostics : Diabète de type 2')); assert(!currentDetail.includes('DIA-0005'));
  }
  assert.deepEqual(errors,[]); await p.close(); console.log('OK historique consultation',width);
 }
} finally { await browser.close(); }
