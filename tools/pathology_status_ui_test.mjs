import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import axe from 'axe-core';
const b=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {for(const width of [320,768,1366]) {
 const p=await b.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width,height:800,hasTouch:width===320}); await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:3007/',{waitUntil:'networkidle0'}); await p.addScriptTag({content:axe.source});
 await p.click('nav button::-p-text(Mes patients)'); await p.click('main section ul li button::-p-text(Amira Haddad)'); await p.click('[aria-label="Actions du patient"]'); await p.click('#express-orders-menu button::-p-text(Allergies et antécédents)');
 assert.equal(await p.$('button::-p-text(Réactiver)'),null); assert.equal(await p.$('button::-p-text(Guéri(e))'),null);
 const change=async (name,status,note) => { await p.click(`[aria-label="Modifier le statut de ${name}"]`); await p.click('#pathology-status'); await p.click(`[role=option]::-p-text(${status})`); if(note) await p.type('#pathology-status-note',note); assert.deepEqual(await p.evaluate(async()=>(await axe.run(document.querySelector('[role=dialog]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)),[]); await p.click('[role=dialog] button[type=submit]'); await p.waitForFunction(()=>!document.querySelector('[role=dialog]')); };
 await change('Diabète de type 2','En rémission','Note clinique');
 let text=await p.$eval('[aria-label="Allergies et antécédents"]',e=>e.innerText); assert(text.includes('En rémission')); assert(text.includes('Note clinique')); assert(text.includes('Résolue')); await p.select('[aria-label="Suivi : Psoriasis"]', 'followed');
 await p.click('[aria-label="Retour au dossier patient"]'); await p.click('[aria-label="Actions du patient"]'); await p.click('#express-orders-menu button::-p-text(Traitement chronique)'); await p.click('[aria-label="Pathologie suivie associée au médicament"]'); let opts=await p.$$eval('[role=option]',es=>es.map(e=>e.innerText)); assert(!opts.some(x=>x.includes('Diabète de type 2'))); assert(opts.some(x=>x.includes('Psoriasis'))); await p.keyboard.press('Escape');
 await p.click('button::-p-text(Dossier patient)'); await p.click('[aria-label="Actions du patient"]'); await p.click('#express-orders-menu button::-p-text(Allergies et antécédents)');
 await change('Diabète de type 2','Rechute',''); text=await p.$eval('[aria-label="Allergies et antécédents"]',e=>e.innerText); assert(text.includes('Rechute')); assert(text.includes('En rémission')); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)); assert.deepEqual(errors,[]); await p.close(); console.log('OK statuts cliniques',width);
}} finally {await b.close();}
