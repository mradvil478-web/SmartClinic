import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import axe from 'axe-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
try {
 for(const width of [390,1440]) {
  const p=await browser.newPage();await p.setViewport({width,height:900});await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await p.goto(process.env.TEST_URL||'http://127.0.0.1:3000/',{waitUntil:'networkidle0'});await p.addStyleTag({content:'nextjs-portal{display:none!important}'});await p.addScriptTag({content:axe.source});
  async function scan(label){await new Promise(r=>setTimeout(r,500));const violations=await p.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,targets:v.nodes.map(n=>n.target)}));});assert.deepEqual(violations,[],`${label} ${width}: ${JSON.stringify(violations)}`);}
  await p.click('nav button::-p-text(Équipe)');await p.click('section button::-p-text(Ajouter membre)');await scan('Ajout membre');await p.click('[role=dialog] button[type=submit]');await scan('Ajout membre erreurs');await p.keyboard.press('Escape');
  await p.click('li button[title^="Afficher la fiche de Dr. Olivia"]');await p.click('aside button::-p-text(Gérer les autorisations)');await scan('Autorisations');await p.keyboard.press('Escape');await p.click('button::-p-text(Retour à l’équipe)');
  await p.click('nav button::-p-text(Paramètres)');await p.click('#settings-tab-hours');await scan('Salles');await p.click('#settings-tab-about');await scan('À propos');
  await p.click('button[aria-label*="Alexander Vance"]');await p.click('[role=menuitem]::-p-text(Mon profil)');await p.click('#profile-tab-referentials');await p.click('#profile-tab-vitals');await scan('Constantes');await p.click('#profile-tab-availability');await scan('Disponibilités');
  await p.click('nav button::-p-text(Mes patients)');await p.click('section ul.grid > li:first-child button');await p.click('button::-p-text(Nouvelle consultation)');await p.$eval('[role=dialog] button[type=submit]',e=>e.click());await scan('Consultation erreur');await p.close();
 }
 console.log('OK contrôle axe : 8 états de formulaires et erreurs desktop/mobile');
} finally {await browser.close()}
